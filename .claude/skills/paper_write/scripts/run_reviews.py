"""Run independent mock reviews of a paper PDF through the claude and codex CLIs and merge them into one file.
The manuscript text leaves this machine, so nothing is sent without --consent-send."""
from __future__ import annotations

import os
import re
import sys
import json
import shutil
import argparse
import tempfile
import subprocess
from pathlib import Path
from concurrent.futures import ThreadPoolExecutor

ASSETS = Path(__file__).resolve().parent.parent / "assets"
VENDOR = {"claude": "Anthropic", "codex": "OpenAI"}


def pdf_text(pdf: Path) -> str:
    result = subprocess.run(["pdftotext", str(pdf), "-"], text=True, capture_output=True)
    if result.returncode or not result.stdout.strip():
        raise SystemExit(f"PDF 에서 글을 뽑지 못함: {result.stderr.strip()}")
    pages = result.stdout.rstrip("\f").split("\f")
    return "\n".join(f"[page {i}]\n{page}" for i, page in enumerate(pages, 1))


def available(name: str) -> str | None:
    """None when usable, otherwise the reason it is not."""
    if not shutil.which(name):
        return "설치되지 않음"
    if name == "codex" and subprocess.run(["codex", "login", "status"], capture_output=True).returncode:
        return "로그인 안 됨 (codex login)"
    return None


def review(name: str, prompt: str, schema: Path, model: str | None, timeout: int) -> dict[str, object]:
    # An empty working folder keeps the reviewer away from the repository and the drafting history.
    with tempfile.TemporaryDirectory(prefix=f"review_{name}_") as tmp:
        last = Path(tmp) / "last.json"
        if name == "claude":
            cmd = ["claude", "-p", "--safe-mode", "--strict-mcp-config", "--no-session-persistence", "--tools", "",
                   "--output-format", "json", "--json-schema", schema.read_text(encoding="utf-8")]
        else:
            cmd = ["codex", "exec", "--sandbox", "read-only", "--skip-git-repo-check", "--ephemeral",
                   "--ignore-user-config", "--output-schema", str(schema), "-o", str(last)]
        if model:
            cmd += ["--model", model]
        if name == "codex":
            cmd.append("-")
        env = {k: v for k, v in os.environ.items() if k != "CLAUDECODE"}
        try:
            done = subprocess.run(cmd, input=prompt, cwd=tmp, env=env, text=True, capture_output=True, timeout=timeout)
        except subprocess.TimeoutExpired:
            raise RuntimeError(f"{timeout}초 안에 끝나지 않음") from None
        if done.returncode:
            raise RuntimeError((done.stderr.strip() or done.stdout.strip())[-600:])
        if name == "codex":
            return json.loads(last.read_text(encoding="utf-8"))
        answer = json.loads(done.stdout)
        return answer.get("structured_output") or json.loads(answer["result"])


def squash(text: str) -> str:
    text = text.replace("\ufb01", "fi").replace("\ufb02", "fl").replace("\u2019", "'")
    return re.sub(r"[\W_]+", "", re.sub(r"-\s*\n\s*", "", text)).lower()


def merged(reviews: dict[str, dict[str, object]], missing: dict[str, str], paper: str) -> str:
    haystack = squash(re.sub(r"^\s*\d{3}\s*$", "", paper, flags=re.M))
    lines = ["# 모의심사", "", "심사자: " + ", ".join(reviews)]
    if len(reviews) == 1:
        lines.append("단독 심사. 두 심사자의 공통 지적은 확인할 수 없음")
    lines += [f"빠진 심사자: {k} ({v})" for k, v in missing.items()]
    lines.append("심사자는 PDF 에서 뽑은 글만 읽음. 그림의 모양과 조판은 심사 대상이 아님")
    for name, data in reviews.items():
        lines += ["", f"## {name}", "", f"요약: {data['summary']}", "", "읽어 낸 contribution:"]
        lines += [f"- {c['statement']} (근거 {c['support']}): {c['reason']}" for c in data["contributions"]]
        lines += ["", "강점:"] + [f"- {s}" for s in data["strengths"]] + ["", "지적:"]
        order = {"major": 0, "minor": 1}
        for issue in sorted(data["issues"], key=lambda i: order[i["severity"]]):
            quote = squash(issue["quote"])
            found = "" if quote and quote in haystack else " **[원고에서 인용을 찾지 못함]**"
            lines += [f"- [{issue['severity']}] {issue['category']}, {issue['location']}: {issue['problem']}{found}",
                      f"  - 인용: \"{issue['quote']}\"", f"  - 제안: {issue['suggestion']}",
                      "  - 처리: (수용, 일부 수용, 반박 중 하나와 이유)"]
        lines += ["", "저자에게 묻는 것:"] + [f"- {q}" for q in data["questions"]]
    return "\n".join(lines) + "\n"


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("pdf", type=Path)
    parser.add_argument("--out", type=Path, required=True, help="예: paper/planning/reviews/2026-12-23")
    parser.add_argument("--venue", default="ACL Rolling Review (long paper)")
    parser.add_argument("--reviewers", nargs="+", choices=list(VENDOR), default=list(VENDOR))
    parser.add_argument("--claude-model")
    parser.add_argument("--codex-model")
    parser.add_argument("--timeout", type=int, default=1800)
    parser.add_argument("--consent-send", action="store_true", help="사용자가 원고 전송에 동의했을 때만 붙임")
    args = parser.parse_args()

    paper = pdf_text(args.pdf)
    missing = {name: why for name in args.reviewers if (why := available(name))}
    ready = [name for name in args.reviewers if name not in missing]
    for name, why in missing.items():
        print(f"{name}: {why}")
    if not ready:
        return 1
    if not args.consent_send:
        print(f"보내지 않음. {args.pdf.name} 의 글 {len(paper):,}자가 "
              f"{', '.join(VENDOR[n] for n in ready)} 로 전송됨. 사용자 동의를 받은 뒤 --consent-send 를 붙일 것")
        return 3
    if (args.out / "reviews.md").exists():
        parser.error(f"{args.out} 에 이전 심사가 있음. 처리 기록을 덮어쓰지 않도록 새 폴더를 지정할 것")

    prompt = (ASSETS / "review-prompt.md").read_text(encoding="utf-8").replace("{venue}", args.venue) \
        .replace("{paper}", paper)
    models = {"claude": args.claude_model, "codex": args.codex_model}
    schema = ASSETS / "review-schema.json"
    reviews: dict[str, dict[str, object]] = {}
    with ThreadPoolExecutor() as pool:
        jobs = {n: pool.submit(review, n, prompt, schema, models[n], args.timeout) for n in ready}
        for name, job in jobs.items():
            try:
                reviews[name] = job.result()
            except (RuntimeError, ValueError, KeyError, OSError) as error:
                missing[name] = f"실행 실패: {error}"
                print(f"{name}: {missing[name]}")
    if not reviews:
        return 1
    args.out.mkdir(parents=True, exist_ok=True)
    for name, data in reviews.items():
        (args.out / f"{name}.json").write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    (args.out / "reviews.md").write_text(merged(reviews, missing, paper), encoding="utf-8")
    print(f"저장: {args.out / 'reviews.md'} (심사자 {', '.join(reviews)})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
