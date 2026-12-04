#!/usr/bin/env python3
"""
Aggregate individual run results into benchmark summary statistics.

Reads grading.json files from an iteration directory and produces benchmark.json
and benchmark.md with:
- run_summary: mean, stddev, min, max per configuration, plus the delta
  (primary minus baseline; positive pass-rate delta = the skill helped)
- per_eval: the same comparison broken down by eval
- assertions: per-assertion discrimination (helps / hurts / non-discriminating / flaky)
- reliability: whether the numbers rest on enough runs to be read as more than a hint
- notes: analyst observations derived from the data above

Usage:
    python -m scripts.aggregate_benchmark <iteration_dir> --skill-name <name> --model <id>
        [--baseline-from <previous_iteration_dir>]

Directory layout (the one references/evaluation.md prescribes):

    <iteration_dir>/
    └── <eval-name>/                 # any directory holding eval_metadata.json (eval-N also works)
        ├── eval_metadata.json       # eval_id, eval_name, prompt, assertions
        ├── with_skill/
        │   ├── grading.json         # single run: grading.json sits directly in the config dir
        │   ├── timing.json
        │   └── outputs/
        └── old_skill/               # or without_skill
            ├── run-1/grading.json   # repeated runs: one run-N directory each
            └── run-2/grading.json

Both shapes may be mixed. A legacy <iteration_dir>/runs/<eval>/... layout is also accepted.

Configuration names: `without_skill`, `old_skill`, `baseline` are baselines; anything
else (`with_skill`, `new_skill`) is the primary. The primary is always listed first and
delta = primary - baseline, regardless of alphabetical order.
"""

from __future__ import annotations

import argparse
import json
import math
import sys
from datetime import datetime, timezone
from pathlib import Path

BASELINE_CONFIGS = {"without_skill", "old_skill", "baseline"}
# NVIDIA SkillEvaluator lift bands, adopted as an advisory verdict.
LIFT_PASS = 0.05
LIFT_FAIL = -0.10
# Below this many runs per configuration per eval, stddev is meaningless and the
# delta is reported as provisional.
MIN_RUNS_FOR_SUFFICIENT = 2
MIN_EVALS_FOR_SUFFICIENT = 3
SUMMARY_META_KEYS = ("delta", "delta_definition", "verdict", "paired_evals", "unpaired_evals")
# How many assertion names a note lists before collapsing to a count
NOTE_LIST_LIMIT = 5


def _sort_key(value):
    return (str(type(value)), value)


def calculate_stats(values: list[float]) -> dict:
    """Mean, sample stddev, min, max. stddev is None (not 0) when n < 2."""
    if not values:
        return {"mean": 0.0, "stddev": None, "min": 0.0, "max": 0.0, "n": 0}

    n = len(values)
    mean = sum(values) / n
    if n > 1:
        variance = sum((x - mean) ** 2 for x in values) / (n - 1)
        stddev = round(math.sqrt(variance), 4)
    else:
        stddev = None

    return {
        "mean": round(mean, 4),
        "stddev": stddev,
        "min": round(min(values), 4),
        "max": round(max(values), 4),
        "n": n,
    }


def _read_json(path: Path) -> dict | None:
    try:
        with open(path) as f:
            return json.load(f)
    except (json.JSONDecodeError, OSError) as e:
        print(f"Warning: cannot read {path}: {e}")
        return None


def _discover_eval_dirs(iteration_dir: Path) -> list[Path]:
    runs_dir = iteration_dir / "runs"
    search_dir = runs_dir if runs_dir.is_dir() else iteration_dir
    found = []
    for child in sorted(search_dir.iterdir()):
        if not child.is_dir():
            continue
        if (child / "eval_metadata.json").exists() or child.name.startswith("eval-"):
            found.append(child)
    return found


def _discover_run_dirs(config_dir: Path) -> list[tuple[int, Path]]:
    """A config dir either holds run-N subdirectories or is itself the single run."""
    run_dirs = sorted(config_dir.glob("run-*"))
    if run_dirs:
        out = []
        for run_dir in run_dirs:
            try:
                out.append((int(run_dir.name.split("-")[1]), run_dir))
            except (IndexError, ValueError):
                print(f"Warning: skipping oddly named run dir {run_dir}")
        return out
    if (config_dir / "grading.json").exists():
        return [(1, config_dir)]
    return []


def _load_run(run_dir: Path, eval_id, eval_name: str, run_number: int, config: str) -> dict | None:
    grading = _read_json(run_dir / "grading.json")
    if grading is None:
        return None

    summary = grading.get("summary", {})
    result = {
        "eval_id": eval_id,
        "eval_name": eval_name,
        "configuration": config,
        "run_number": run_number,
        "pass_rate": summary.get("pass_rate", 0.0),
        "passed": summary.get("passed", 0),
        "failed": summary.get("failed", 0),
        "total": summary.get("total", 0),
        "time_seconds": grading.get("timing", {}).get("total_duration_seconds", 0.0),
        "tokens": 0,
        "model": None,
    }

    timing_file = run_dir / "timing.json"
    if timing_file.exists():
        timing = _read_json(timing_file) or {}
        if not result["time_seconds"]:
            result["time_seconds"] = timing.get("total_duration_seconds", 0.0)
        result["tokens"] = timing.get("total_tokens", 0)
        result["model"] = timing.get("model")

    metrics = grading.get("execution_metrics", {})
    result["tool_calls"] = metrics.get("total_tool_calls", 0)
    if not result["tokens"]:
        result["tokens"] = metrics.get("output_chars", 0)
    result["errors"] = metrics.get("errors_encountered", 0)

    expectations = grading.get("expectations", [])
    for exp in expectations:
        if "text" not in exp or "passed" not in exp:
            print(f"Warning: expectation in {run_dir / 'grading.json'} missing text/passed: {exp}")
    result["expectations"] = expectations

    notes_summary = grading.get("user_notes_summary", {})
    result["notes"] = (
        notes_summary.get("uncertainties", [])
        + notes_summary.get("needs_review", [])
        + notes_summary.get("workarounds", [])
    )
    return result


def load_run_results(iteration_dir: Path) -> dict:
    """
    Returns dict keyed by config name, each a list of run results.
    Eval id/name come from eval_metadata.json, falling back to the directory name.
    """
    eval_dirs = _discover_eval_dirs(iteration_dir)
    if not eval_dirs:
        print(f"No eval directories found in {iteration_dir}")
        return {}

    results: dict[str, list] = {}
    for idx, eval_dir in enumerate(eval_dirs):
        meta = _read_json(eval_dir / "eval_metadata.json") or {}
        eval_id = meta.get("eval_id")
        if eval_id is None:
            try:
                eval_id = int(eval_dir.name.split("-")[1])
            except (IndexError, ValueError):
                eval_id = idx
        eval_name = meta.get("eval_name") or eval_dir.name

        for config_dir in sorted(eval_dir.iterdir()):
            if not config_dir.is_dir():
                continue
            runs = _discover_run_dirs(config_dir)
            if not runs:
                continue
            config = config_dir.name
            for run_number, run_dir in runs:
                run = _load_run(run_dir, eval_id, eval_name, run_number, config)
                if run is not None:
                    results.setdefault(config, []).append(run)

    return results


def reuse_baseline(results: dict, previous_dir: Path) -> list[str]:
    """
    Pull baseline runs from a previous iteration for evals that lack them here.
    Mirrors SkillEvaluator's --reuse-baseline: the baseline arm rarely changes between
    iterations, and rerunning it costs as much as the with-skill arm. Returns notes.
    """
    previous = load_run_results(previous_dir)
    notes = []
    for config, runs in previous.items():
        if config not in BASELINE_CONFIGS:
            continue
        have = {r["eval_id"] for r in results.get(config, [])}
        reused = [r for r in runs if r["eval_id"] not in have]
        if not reused:
            continue
        for r in reused:
            r["reused_from"] = str(previous_dir)
        results.setdefault(config, []).extend(reused)
        ids = sorted({r["eval_id"] for r in reused}, key=str)
        notes.append(
            f"{config} 의 eval {', '.join(map(str, ids))} 은 {previous_dir.name} 에서 재사용했다. "
            "프롬프트나 기준이 바뀐 eval 이면 다시 돌려야 한다."
        )
    return notes


def order_configs(configs: list[str]) -> tuple[str | None, str | None]:
    """Primary first, baseline second. Alphabetical order carries no meaning here."""
    primaries = [c for c in configs if c not in BASELINE_CONFIGS]
    baselines = [c for c in configs if c in BASELINE_CONFIGS]
    primary = primaries[0] if primaries else (configs[0] if configs else None)
    baseline = baselines[0] if baselines else (configs[1] if len(configs) > 1 else None)
    if primary == baseline:
        baseline = None
    return primary, baseline


def _delta(primary_stats: dict, baseline_stats: dict) -> dict:
    def diff(key):
        if not baseline_stats or not primary_stats:
            return None
        return primary_stats.get(key, {}).get("mean", 0) - baseline_stats.get(key, {}).get("mean", 0)

    pr, t, tok = diff("pass_rate"), diff("time_seconds"), diff("tokens")
    return {
        "pass_rate": f"{pr * 100:+.0f}pt" if pr is not None else "—",
        "pass_rate_value": round(pr, 4) if pr is not None else None,
        "time_seconds": f"{t:+.1f}" if t is not None else "—",
        "tokens": f"{tok:+.0f}" if tok is not None else "—",
    }


def _summarize(runs: list[dict]) -> dict:
    return {
        "pass_rate": calculate_stats([r["pass_rate"] for r in runs]),
        "time_seconds": calculate_stats([r["time_seconds"] for r in runs]),
        "tokens": calculate_stats([r.get("tokens", 0) for r in runs]),
    }


def lift_verdict(delta_value: float | None) -> str:
    if delta_value is None:
        return "no_baseline"
    if delta_value >= LIFT_PASS:
        return "pass"
    if delta_value <= LIFT_FAIL:
        return "fail"
    return "neutral"


def paired_eval_ids(results: dict, primary: str | None, baseline: str | None) -> tuple[set, set]:
    """Evals both arms ran, and evals only one arm ran. Only the former can be compared."""
    ids = {c: {r["eval_id"] for r in runs} for c, runs in results.items()}
    if not primary or not baseline:
        return set().union(*ids.values()) if ids else set(), set()
    paired = ids[primary] & ids[baseline]
    unpaired = ids[primary] ^ ids[baseline]
    return paired, unpaired


def aggregate_results(results: dict) -> dict:
    """
    run_summary: per-config stats (primary first), delta, verdict.
    Stats and delta cover paired evals only, following SkillEvaluator's rule that lift is
    computed on cases both arms scored. Comparing 6 baseline evals against 2 with-skill
    evals is a different-population difference, not a lift.
    """
    primary, baseline = order_configs(list(results.keys()))
    paired, unpaired = paired_eval_ids(results, primary, baseline)
    ordered = [c for c in (primary, baseline) if c] + [
        c for c in results if c not in (primary, baseline)
    ]

    run_summary = {}
    for config in ordered:
        runs = results[config]
        if baseline:
            runs = [r for r in runs if r["eval_id"] in paired]
        run_summary[config] = _summarize(runs)

    delta = _delta(run_summary.get(primary, {}), run_summary.get(baseline, {}) if baseline else {})
    run_summary["delta"] = delta
    run_summary["delta_definition"] = (
        f"{primary} - {baseline}, 양쪽 모두 돌린 eval {len(paired)}개 기준. pass_rate 는 퍼센트포인트. 양수면 스킬이 도움."
        if baseline else f"{primary} 만 있음. 비교 대상 없음."
    )
    run_summary["paired_evals"] = sorted(paired, key=_sort_key)
    run_summary["unpaired_evals"] = sorted(unpaired, key=_sort_key)
    run_summary["verdict"] = lift_verdict(delta["pass_rate_value"])
    return run_summary


def per_eval_summary(results: dict, primary: str | None, baseline: str | None) -> list[dict]:
    by_eval: dict = {}
    for config, runs in results.items():
        for r in runs:
            entry = by_eval.setdefault(
                r["eval_id"], {"eval_id": r["eval_id"], "eval_name": r["eval_name"], "configs": {}}
            )
            entry["configs"].setdefault(config, []).append(r)

    out = []
    for eval_id in sorted(by_eval, key=_sort_key):
        entry = by_eval[eval_id]
        configs = {c: _summarize(rs) for c, rs in entry["configs"].items()}
        p = configs.get(primary, {}) if primary else {}
        b = configs.get(baseline, {}) if baseline else {}
        out.append(
            {
                "eval_id": eval_id,
                "eval_name": entry["eval_name"],
                "configurations": configs,
                "delta": _delta(p, b),
            }
        )
    return out


def _classify(primary_rate, baseline_rate) -> str:
    rates = [r for r in (primary_rate, baseline_rate) if r is not None]
    if any(0 < r < 1 for r in rates):
        return "flaky"
    if primary_rate == 1 and baseline_rate == 1:
        return "non_discriminating"
    if primary_rate == 0 and baseline_rate == 0:
        return "always_fail"
    if primary_rate == 1 and baseline_rate in (0, None):
        return "helps"
    if primary_rate == 0 and baseline_rate == 1:
        return "hurts"
    return "unknown"


def assertion_analysis(results: dict, primary: str | None, baseline: str | None) -> list[dict]:
    """
    Per assertion (matched by text within an eval), count passes in each arm and classify.
    Categories follow agents/analyzer.md: helps, hurts, non_discriminating, always_fail, flaky.
    """
    table: dict = {}
    for config, runs in results.items():
        for r in runs:
            for exp in r.get("expectations", []):
                key = (r["eval_id"], exp.get("text", ""))
                row = table.setdefault(
                    key, {"eval_id": r["eval_id"], "eval_name": r["eval_name"], "text": exp.get("text", ""), "arms": {}}
                )
                arm = row["arms"].setdefault(config, {"passed": 0, "runs": 0})
                arm["runs"] += 1
                arm["passed"] += 1 if exp.get("passed") else 0

    def rate(arm):
        return (arm["passed"] / arm["runs"]) if arm and arm["runs"] else None

    out = []
    for row in table.values():
        pr = rate(row["arms"].get(primary)) if primary else None
        br = rate(row["arms"].get(baseline)) if baseline else None
        row["primary_pass_rate"] = pr
        row["baseline_pass_rate"] = br
        row["category"] = _classify(pr, br)
        out.append(row)
    return out


def reliability(results: dict, eval_ids: list) -> dict:
    """
    Report whether the numbers can carry weight. Adopted from SkillEvaluator's
    dataset-sufficiency idea, scaled to this repo: at least 2 runs per config per eval
    and at least 3 evals, otherwise 'provisional'. This is a reporting flag, not a test.
    """
    runs_per_eval: dict[str, dict] = {}
    for config, runs in results.items():
        counts: dict = {}
        for r in runs:
            counts[str(r["eval_id"])] = counts.get(str(r["eval_id"]), 0) + 1
        runs_per_eval[config] = counts

    min_runs = min((n for c in runs_per_eval.values() for n in c.values()), default=0)
    reasons = []
    if min_runs < MIN_RUNS_FOR_SUFFICIENT:
        reasons.append(f"구성별 실행이 eval 당 최소 {min_runs}회. 표준편차를 계산할 수 없고 delta 는 참고용이다.")
    if len(eval_ids) < MIN_EVALS_FOR_SUFFICIENT:
        reasons.append(f"eval 이 {len(eval_ids)}개. 스킬 전체가 아니라 그 케이스에 대한 결과다.")
    expected = {str(e) for e in eval_ids}
    missing = [c for c, counts in runs_per_eval.items() if set(counts) != expected]
    if missing:
        reasons.append(f"{', '.join(missing)} 에 일부 eval 의 실행이 없다. 한쪽만 돌린 eval 은 Summary 와 delta 에서 뺐다.")

    return {
        "status": "provisional" if reasons else "sufficient",
        "runs_per_eval": runs_per_eval,
        "min_runs_per_eval": min_runs,
        "evals": len(eval_ids),
        "reasons": reasons,
    }


def analyst_notes(run_summary: dict, per_eval: list, assertions: list, rel: dict, primary, baseline) -> list[str]:
    notes = list(rel["reasons"])

    verdict = run_summary.get("verdict")
    delta = run_summary.get("delta", {}).get("pass_rate", "—")
    if verdict != "no_baseline":
        suffix = " 단일 실행 기반이므로 추정." if rel["status"] == "provisional" else ""
        notes.append(
            f"판정 {verdict}: pass rate delta {delta} (기준: +5pt 이상 pass, -10pt 이하 fail, 사이는 neutral).{suffix}"
        )

    if baseline:
        p_time = run_summary.get(primary, {}).get("time_seconds", {}).get("mean", 0)
        b_time = run_summary.get(baseline, {}).get("time_seconds", {}).get("mean", 0)
        p_tok = run_summary.get(primary, {}).get("tokens", {}).get("mean", 0)
        b_tok = run_summary.get(baseline, {}).get("tokens", {}).get("mean", 0)
        if b_time and p_time > b_time * 1.3:
            notes.append(f"스킬이 실행 시간을 {((p_time / b_time) - 1) * 100:.0f}% 늘린다 ({p_time:.0f}s vs {b_time:.0f}s).")
        if b_tok and p_tok > b_tok * 1.3:
            notes.append(f"스킬이 토큰을 {((p_tok / b_tok) - 1) * 100:.0f}% 늘린다 ({p_tok:.0f} vs {b_tok:.0f}).")

    for e in per_eval:
        v = e["delta"].get("pass_rate_value")
        if v is not None and v <= LIFT_FAIL:
            notes.append(f"eval {e['eval_id']} ({e['eval_name']}): 스킬이 있을 때 더 나쁘다 ({e['delta']['pass_rate']}).")

    def names(cat):
        items = [f"[{a['eval_id']}] {a['text'][:50]}" for a in assertions if a["category"] == cat]
        if len(items) > NOTE_LIST_LIMIT:
            items = items[:NOTE_LIST_LIMIT] + [f"외 {len(items) - NOTE_LIST_LIMIT}개 (Assertions 표 참고)"]
        return items

    for cat, phrase in (
        ("non_discriminating", "양쪽 다 항상 통과하는 기준 {n}개. 스킬 효과를 가르지 못한다: "),
        ("always_fail", "양쪽 다 항상 실패하는 기준 {n}개. 기준이 잘못됐거나 모델 능력 밖: "),
        ("hurts", "스킬이 있을 때만 실패하는 기준 {n}개: "),
        ("flaky", "실행마다 결과가 갈리는 기준 {n}개: "),
    ):
        total = sum(1 for a in assertions if a["category"] == cat)
        if total:
            notes.append(phrase.format(n=total) + "; ".join(names(cat)))
    return notes


def generate_benchmark(
    iteration_dir: Path,
    skill_name: str = "",
    skill_path: str = "",
    model: str = "",
    baseline_from: Path | None = None,
) -> dict:
    results = load_run_results(iteration_dir)
    reuse_notes = reuse_baseline(results, baseline_from) if baseline_from else []

    primary, baseline = order_configs(list(results.keys()))
    run_summary = aggregate_results(results)
    per_eval = per_eval_summary(results, primary, baseline)
    assertions = assertion_analysis(results, primary, baseline)

    eval_ids = sorted({r["eval_id"] for runs in results.values() for r in runs}, key=_sort_key)
    rel = reliability(results, eval_ids)

    models = {r["model"] for runs in results.values() for r in runs if r.get("model")}
    executor_model = model or (", ".join(sorted(models)) if models else "unknown")
    if executor_model == "unknown":
        print("Warning: no --model given and no timing.json carries a model field. Pass --model <id>.")

    runs = []
    for config in [c for c in run_summary if c not in SUMMARY_META_KEYS]:
        for r in results.get(config, []):
            entry = {
                "eval_id": r["eval_id"],
                "eval_name": r["eval_name"],
                "configuration": config,
                "run_number": r["run_number"],
                "result": {
                    "pass_rate": r["pass_rate"],
                    "passed": r["passed"],
                    "failed": r["failed"],
                    "total": r["total"],
                    "time_seconds": r["time_seconds"],
                    "tokens": r.get("tokens", 0),
                    "tool_calls": r.get("tool_calls", 0),
                    "errors": r.get("errors", 0),
                },
                "expectations": r["expectations"],
                "notes": r["notes"],
            }
            if r.get("reused_from"):
                entry["reused_from"] = r["reused_from"]
            runs.append(entry)

    runs_per_configuration = max(
        (n for counts in rel["runs_per_eval"].values() for n in counts.values()), default=0
    )

    return {
        "metadata": {
            "skill_name": skill_name or iteration_dir.resolve().parent.name.replace("-workspace", ""),
            "skill_path": skill_path or "",
            "executor_model": executor_model,
            "analyzer_model": "scripts/aggregate_benchmark.py",
            "timestamp": datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ"),
            "evals_run": eval_ids,
            "runs_per_configuration": runs_per_configuration,
            "primary": primary,
            "baseline": baseline,
            "reliability": rel,
        },
        "runs": runs,
        "run_summary": run_summary,
        "per_eval": per_eval,
        "assertions": assertions,
        "notes": reuse_notes + analyst_notes(run_summary, per_eval, assertions, rel, primary, baseline),
    }


def _fmt(stat: dict | None, pct: bool, decimals: int = 1) -> str:
    if not stat or not stat.get("n"):
        return "—"

    def num(v):
        return f"{v * 100:.0f}%" if pct else f"{v:.{decimals}f}"

    mean = num(stat["mean"])
    if stat.get("stddev") is None:
        return f"{mean} (n={stat['n']})"
    return f"{mean} ± {num(stat['stddev'])} (n={stat['n']})"


def _pct(v) -> str:
    return "—" if v is None else f"{v * 100:.0f}%"


def generate_markdown(benchmark: dict) -> str:
    md = benchmark["metadata"]
    rs = benchmark["run_summary"]
    primary, baseline = md.get("primary"), md.get("baseline")
    rel = md["reliability"]

    def label(c):
        return c.replace("_", " ").title() if c else "—"

    lines = [
        f"# Skill Benchmark: {md['skill_name']}",
        "",
        f"**Model**: {md['executor_model']}",
        f"**Date**: {md['timestamp']}",
        f"**Evals**: {', '.join(map(str, md['evals_run']))}",
        f"**Runs per configuration per eval**: 최대 {md['runs_per_configuration']}, 최소 {rel['min_runs_per_eval']}",
        f"**Reliability**: {rel['status']}",
        f"**Delta**: {rs.get('delta_definition', '')}",
        f"**Unpaired evals (excluded)**: {', '.join(map(str, rs.get('unpaired_evals', []))) or '없음'}",
        f"**Verdict**: {rs.get('verdict', '—')}",
        "",
        "## Summary",
        "",
        f"| Metric | {label(primary)} | {label(baseline)} | Delta |",
        "|---|---|---|---|",
    ]
    p = rs.get(primary, {}) if primary else {}
    b = rs.get(baseline, {}) if baseline else {}
    d = rs.get("delta", {})
    lines.append(f"| Pass Rate | {_fmt(p.get('pass_rate'), True)} | {_fmt(b.get('pass_rate'), True)} | {d.get('pass_rate', '—')} |")
    lines.append(f"| Time (s) | {_fmt(p.get('time_seconds'), False)} | {_fmt(b.get('time_seconds'), False)} | {d.get('time_seconds', '—')} |")
    lines.append(f"| Tokens | {_fmt(p.get('tokens'), False, 0)} | {_fmt(b.get('tokens'), False, 0)} | {d.get('tokens', '—')} |")

    if benchmark.get("per_eval"):
        lines += ["", "## Per Eval", "", f"| Eval | {label(primary)} | {label(baseline)} | Delta |", "|---|---|---|---|"]
        for e in benchmark["per_eval"]:
            pe = e["configurations"].get(primary, {}) if primary else {}
            be = e["configurations"].get(baseline, {}) if baseline else {}
            lines.append(
                f"| {e['eval_id']} {e['eval_name']} | {_fmt(pe.get('pass_rate'), True)} | {_fmt(be.get('pass_rate'), True)} | {e['delta'].get('pass_rate', '—')} |"
            )

    interesting = [a for a in benchmark.get("assertions", []) if a["category"] != "helps"]
    if interesting:
        lines += ["", "## Assertions needing attention", "", "| Eval | Assertion | Primary | Baseline | Category |", "|---|---|---|---|---|"]
        for a in interesting:
            lines.append(f"| {a['eval_id']} | {a['text'][:70]} | {_pct(a['primary_pass_rate'])} | {_pct(a['baseline_pass_rate'])} | {a['category']} |")

    if benchmark.get("notes"):
        lines += ["", "## Notes", ""]
        lines += [f"- {n}" for n in benchmark["notes"]]

    return "\n".join(lines) + "\n"


def main():
    parser = argparse.ArgumentParser(description="Aggregate benchmark run results into summary statistics")
    parser.add_argument("iteration_dir", type=Path, help="Path to <skill>-workspace/iteration-N")
    parser.add_argument("--skill-name", default="", help="Name of the skill being benchmarked")
    parser.add_argument("--skill-path", default="", help="Path to the skill being benchmarked")
    parser.add_argument("--model", default="", help="Executor model id (the model the subagents ran on)")
    parser.add_argument(
        "--baseline-from",
        type=Path,
        help="Previous iteration dir whose baseline runs are reused for evals missing a baseline here",
    )
    parser.add_argument("--output", "-o", type=Path, help="Output path for benchmark.json (default: <iteration_dir>/benchmark.json)")
    args = parser.parse_args()

    if not args.iteration_dir.exists():
        print(f"Directory not found: {args.iteration_dir}")
        sys.exit(1)
    if args.baseline_from and not args.baseline_from.exists():
        print(f"Directory not found: {args.baseline_from}")
        sys.exit(1)

    benchmark = generate_benchmark(args.iteration_dir, args.skill_name, args.skill_path, args.model, args.baseline_from)

    output_json = args.output or (args.iteration_dir / "benchmark.json")
    output_md = output_json.with_suffix(".md")
    with open(output_json, "w") as f:
        json.dump(benchmark, f, indent=2, ensure_ascii=False)
    with open(output_md, "w") as f:
        f.write(generate_markdown(benchmark))
    print(f"Generated: {output_json}")
    print(f"Generated: {output_md}")

    rs = benchmark["run_summary"]
    md = benchmark["metadata"]
    print("\nSummary:")
    for config in (md["primary"], md["baseline"]):
        if config and config in rs:
            print(f"  {config}: {rs[config]['pass_rate']['mean'] * 100:.1f}% pass rate (n={rs[config]['pass_rate']['n']})")
    print(f"  Delta ({rs.get('delta_definition', '')}): {rs['delta'].get('pass_rate', '—')}")
    print(f"  Verdict: {rs.get('verdict')}  Reliability: {md['reliability']['status']}")
    for note in benchmark["notes"]:
        print(f"  - {note}")


if __name__ == "__main__":
    main()
