# JSON Schemas

This document defines the JSON schemas used by the `common` skill.

---

## evals.json

Defines the evals for a skill. Located at `evals/evals.json` within the skill directory.

```json
{
  "skill_name": "example-skill",
  "evals": [
    {
      "id": 1,
      "prompt": "User's example prompt",
      "expected_output": "Description of expected result",
      "files": ["evals/files/sample1.pdf"],
      "expectations": [
        "The output includes X",
        "The skill used script Y"
      ]
    }
  ]
}
```

**Fields:**
- `skill_name`: Name matching the skill's frontmatter
- `evals[].id`: Unique integer identifier
- `evals[].prompt`: The task to execute
- `evals[].expected_output`: Human-readable description of success
- `evals[].files`: Optional list of input file paths (relative to skill root)
- `evals[].expectations`: List of verifiable statements

---

## history.json

Tracks version progression in Improve mode. Located at workspace root.

```json
{
  "started_at": "2026-01-15T10:30:00Z",
  "skill_name": "pdf",
  "current_best": "v2",
  "iterations": [
    {
      "version": "v0",
      "parent": null,
      "expectation_pass_rate": 0.65,
      "grading_result": "baseline",
      "is_current_best": false
    },
    {
      "version": "v1",
      "parent": "v0",
      "expectation_pass_rate": 0.75,
      "grading_result": "won",
      "is_current_best": false
    },
    {
      "version": "v2",
      "parent": "v1",
      "expectation_pass_rate": 0.85,
      "grading_result": "won",
      "is_current_best": true
    }
  ]
}
```

**Fields:**
- `started_at`: ISO timestamp of when improvement started
- `skill_name`: Name of the skill being improved
- `current_best`: Version identifier of the best performer
- `iterations[].version`: Version identifier (v0, v1, ...)
- `iterations[].parent`: Parent version this was derived from
- `iterations[].expectation_pass_rate`: Pass rate from grading
- `iterations[].grading_result`: "baseline", "won", "lost", or "tie"
- `iterations[].is_current_best`: Whether this is the current best version

---

## grading.json

Output from the grader agent. Located at `<run-dir>/grading.json`.

```json
{
  "expectations": [
    {
      "text": "The output includes the name 'John Smith'",
      "passed": true,
      "evidence": "Found in transcript Step 3: 'Extracted names: John Smith, Sarah Johnson'"
    },
    {
      "text": "The spreadsheet has a SUM formula in cell B10",
      "passed": false,
      "evidence": "No spreadsheet was created. The output was a text file."
    }
  ],
  "summary": {
    "passed": 2,
    "failed": 1,
    "total": 3,
    "pass_rate": 0.67
  },
  "execution_metrics": {
    "tool_calls": {
      "Read": 5,
      "Write": 2,
      "Bash": 8
    },
    "total_tool_calls": 15,
    "total_steps": 6,
    "errors_encountered": 0,
    "output_chars": 12450,
    "transcript_chars": 3200
  },
  "timing": {
    "executor_duration_seconds": 165.0,
    "grader_duration_seconds": 26.0,
    "total_duration_seconds": 191.0
  },
  "claims": [
    {
      "claim": "The form has 12 fillable fields",
      "type": "factual",
      "verified": true,
      "evidence": "Counted 12 fields in field_info.json"
    }
  ],
  "user_notes_summary": {
    "uncertainties": ["Used 2023 data, may be stale"],
    "needs_review": [],
    "workarounds": ["Fell back to text overlay for non-fillable fields"]
  },
  "eval_feedback": {
    "suggestions": [
      {
        "assertion": "The output includes the name 'John Smith'",
        "reason": "A hallucinated document that mentions the name would also pass"
      }
    ],
    "overall": "Assertions check presence but not correctness."
  }
}
```

**Fields:**
- `expectations[]`: Graded expectations with evidence
- `summary`: Aggregate pass/fail counts
- `execution_metrics`: Tool usage and output size (from executor's metrics.json)
- `timing`: Wall clock timing (from timing.json)
- `claims`: Extracted and verified claims from the output
- `user_notes_summary`: Issues flagged by the executor
- `eval_feedback`: (optional) Improvement suggestions for the evals, only present when the grader identifies issues worth raising

---

## metrics.json

Output from the executor agent. Located at `<run-dir>/outputs/metrics.json`.

```json
{
  "tool_calls": {
    "Read": 5,
    "Write": 2,
    "Bash": 8,
    "Edit": 1,
    "Glob": 2,
    "Grep": 0
  },
  "total_tool_calls": 18,
  "total_steps": 6,
  "files_created": ["filled_form.pdf", "field_values.json"],
  "errors_encountered": 0,
  "output_chars": 12450,
  "transcript_chars": 3200
}
```

**Fields:**
- `tool_calls`: Count per tool type
- `total_tool_calls`: Sum of all tool calls
- `total_steps`: Number of major execution steps
- `files_created`: List of output files created
- `errors_encountered`: Number of errors during execution
- `output_chars`: Total character count of output files
- `transcript_chars`: Character count of transcript

---

## timing.json

Wall clock timing for a run. Located at `<run-dir>/timing.json`.

**How to capture:** When a subagent task completes, the task notification includes `total_tokens` and `duration_ms`. Save these immediately — they are not persisted anywhere else and cannot be recovered after the fact.

```json
{
  "total_tokens": 84852,
  "duration_ms": 23332,
  "total_duration_seconds": 23.3,
  "executor_start": "2026-01-15T10:30:00Z",
  "executor_end": "2026-01-15T10:32:45Z",
  "executor_duration_seconds": 165.0,
  "grader_start": "2026-01-15T10:32:46Z",
  "grader_end": "2026-01-15T10:33:12Z",
  "grader_duration_seconds": 26.0
}
```

---

## benchmark.json

Output of `scripts/aggregate_benchmark.py`. Located at `<workspace>/iteration-N/benchmark.json`, with `benchmark.md` beside it.

```json
{
  "metadata": {
    "skill_name": "dev_principle",
    "skill_path": "",
    "executor_model": "claude-fable-5-1",
    "analyzer_model": "scripts/aggregate_benchmark.py",
    "timestamp": "2026-12-04T03:53:05Z",
    "evals_run": [3, 5],
    "runs_per_configuration": 1,
    "primary": "with_skill",
    "baseline": "old_skill",
    "reliability": {
      "status": "provisional",
      "runs_per_eval": {"with_skill": {"3": 1, "5": 1}, "old_skill": {"3": 1, "5": 1}},
      "min_runs_per_eval": 1,
      "evals": 2,
      "reasons": ["구성별 실행이 eval 당 최소 1회. ...", "eval 이 2개. ..."]
    }
  },

  "runs": [
    {
      "eval_id": 5,
      "eval_name": "slop-refactor",
      "configuration": "with_skill",
      "run_number": 1,
      "result": {
        "pass_rate": 0.91, "passed": 10, "failed": 1, "total": 11,
        "time_seconds": 563.8, "tokens": 132007, "tool_calls": 0, "errors": 0
      },
      "expectations": [
        {"text": "...", "passed": true, "evidence": "..."}
      ],
      "notes": [],
      "reused_from": "<previous iteration dir, only when --baseline-from supplied this run>"
    }
  ],

  "run_summary": {
    "with_skill": {
      "pass_rate": {"mean": 0.91, "stddev": null, "min": 0.91, "max": 0.91, "n": 1},
      "time_seconds": {"mean": 563.8, "stddev": null, "min": 563.8, "max": 563.8, "n": 1},
      "tokens": {"mean": 132007, "stddev": null, "min": 132007, "max": 132007, "n": 1}
    },
    "old_skill": { "...": "same shape" },
    "delta": {
      "pass_rate": "+36pt",
      "pass_rate_value": 0.36,
      "time_seconds": "-68.4",
      "tokens": "+9114"
    },
    "delta_definition": "with_skill - old_skill, 양쪽 모두 돌린 eval 2개 기준. ...",
    "paired_evals": [3, 5],
    "unpaired_evals": [],
    "verdict": "pass"
  },

  "per_eval": [
    {
      "eval_id": 5,
      "eval_name": "slop-refactor",
      "configurations": {"with_skill": {"pass_rate": {"...": "stats"}}, "old_skill": {"...": "stats"}},
      "delta": {"pass_rate": "+36pt", "pass_rate_value": 0.36, "time_seconds": "-68.4", "tokens": "+9114"}
    }
  ],

  "assertions": [
    {
      "eval_id": 5,
      "eval_name": "slop-refactor",
      "text": "정규식으로 JSON 에서 title 을 뽑는 코드를 report 의 필드 접근으로 바꾼다",
      "arms": {"with_skill": {"passed": 0, "runs": 1}, "old_skill": {"passed": 0, "runs": 1}},
      "primary_pass_rate": 0.0,
      "baseline_pass_rate": 0.0,
      "category": "always_fail"
    }
  ],

  "notes": [
    "구성별 실행이 eval 당 최소 1회. 표준편차를 계산할 수 없고 delta 는 참고용이다.",
    "판정 pass: pass rate delta +36pt (기준: +5pt 이상 pass, -10pt 이하 fail, 사이는 neutral). 단일 실행 기반이므로 추정.",
    "양쪽 다 항상 실패하는 기준 1개. 기준이 잘못됐거나 모델 능력 밖: [5] 정규식으로 JSON 에서 title 을 뽑는 코드를 ..."
  ]
}
```

**Fields:**
- `metadata`
  - `executor_model`: from `--model`, else the `model` field of the runs' `timing.json`, else `"unknown"` with a warning. Never a placeholder.
  - `runs_per_configuration`: the largest number of runs any configuration has for one eval. Derived, not assumed.
  - `primary` / `baseline`: which configuration is which. `without_skill`, `old_skill`, `baseline` are baselines; anything else is primary.
  - `reliability.status`: `sufficient` needs 2+ runs per configuration per eval and 3+ evals; otherwise `provisional` with `reasons`.
- `runs[]`: one entry per run. `configuration` is the directory name; the viewer colors `without_skill` and `old_skill` as baselines. `reused_from` appears only on baseline runs pulled in with `--baseline-from`.
- `run_summary`
  - Per-configuration stats over **paired evals only**. `stddev` is `null` when `n` is 1.
  - `delta`: primary minus baseline. `pass_rate` is a percentage-point string (`"+36pt"`); `pass_rate_value` is the raw fraction for code. Positive means the skill helped.
  - `paired_evals` / `unpaired_evals`: which evals entered the comparison and which were excluded for lacking a counterpart.
  - `verdict`: `pass` (≥ +0.05), `neutral`, `fail` (≤ −0.10), or `no_baseline`. Advisory.
- `per_eval[]`: the same comparison per eval.
- `assertions[]`: each assertion text within an eval, with pass counts per arm and a `category`: `helps`, `hurts`, `non_discriminating`, `always_fail`, `flaky`, `unknown`.
- `notes`: reliability reasons, verdict line, time/token increases over 30%, evals where the skill hurt, and assertion lists by category (five names then a count). The analyst pass appends to this array.

**Important:** The viewer reads `runs[].configuration`, `runs[].result.*`, `run_summary.<config>.{pass_rate,time_seconds,tokens}.{mean,stddev,n}`, `run_summary.delta`, `run_summary.verdict`, `run_summary.delta_definition`, `metadata.executor_model`, `metadata.reliability.status` and `notes`. Keep those names when editing by hand.

---

## comparison.json

Output from blind comparator. Located at `<grading-dir>/comparison-N.json`.

```json
{
  "winner": "A",
  "reasoning": "Output A provides a complete solution with proper formatting and all required fields. Output B is missing the date field and has formatting inconsistencies.",
  "rubric": {
    "A": {
      "content": {
        "correctness": 5,
        "completeness": 5,
        "accuracy": 4
      },
      "structure": {
        "organization": 4,
        "formatting": 5,
        "usability": 4
      },
      "content_score": 4.7,
      "structure_score": 4.3,
      "overall_score": 9.0
    },
    "B": {
      "content": {
        "correctness": 3,
        "completeness": 2,
        "accuracy": 3
      },
      "structure": {
        "organization": 3,
        "formatting": 2,
        "usability": 3
      },
      "content_score": 2.7,
      "structure_score": 2.7,
      "overall_score": 5.4
    }
  },
  "output_quality": {
    "A": {
      "score": 9,
      "strengths": ["Complete solution", "Well-formatted", "All fields present"],
      "weaknesses": ["Minor style inconsistency in header"]
    },
    "B": {
      "score": 5,
      "strengths": ["Readable output", "Correct basic structure"],
      "weaknesses": ["Missing date field", "Formatting inconsistencies", "Partial data extraction"]
    }
  },
  "expectation_results": {
    "A": {
      "passed": 4,
      "total": 5,
      "pass_rate": 0.80,
      "details": [
        {"text": "Output includes name", "passed": true}
      ]
    },
    "B": {
      "passed": 3,
      "total": 5,
      "pass_rate": 0.60,
      "details": [
        {"text": "Output includes name", "passed": true}
      ]
    }
  }
}
```

---

## analysis.json

Output from post-hoc analyzer. Located at `<grading-dir>/analysis.json`.

```json
{
  "comparison_summary": {
    "winner": "A",
    "winner_skill": "path/to/winner/skill",
    "loser_skill": "path/to/loser/skill",
    "comparator_reasoning": "Brief summary of why comparator chose winner"
  },
  "winner_strengths": [
    "Clear step-by-step instructions for handling multi-page documents",
    "Included validation script that caught formatting errors"
  ],
  "loser_weaknesses": [
    "Vague instruction 'process the document appropriately' led to inconsistent behavior",
    "No script for validation, agent had to improvise"
  ],
  "instruction_following": {
    "winner": {
      "score": 9,
      "issues": ["Minor: skipped optional logging step"]
    },
    "loser": {
      "score": 6,
      "issues": [
        "Did not use the skill's formatting template",
        "Invented own approach instead of following step 3"
      ]
    }
  },
  "improvement_suggestions": [
    {
      "priority": "high",
      "category": "instructions",
      "suggestion": "Replace 'process the document appropriately' with explicit steps",
      "expected_impact": "Would eliminate ambiguity that caused inconsistent behavior"
    }
  ],
  "transcript_insights": {
    "winner_execution_pattern": "Read skill -> Followed 5-step process -> Used validation script",
    "loser_execution_pattern": "Read skill -> Unclear on approach -> Tried 3 different methods"
  }
}
```
