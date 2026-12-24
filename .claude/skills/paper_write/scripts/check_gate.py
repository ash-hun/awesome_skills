"""Gate for paper_write: the manuscript may be written only after the user approved the contributions.
The approval stores a digest of the file body, so any later edit of a contribution withdraws it."""
from __future__ import annotations

import re
import sys
import hashlib
import argparse
from datetime import date
from pathlib import Path

GATE_FILE = "planning/contributions.md"
FIELDS = ("유형", "주장", "근거", "증거 상태", "가장 가까운 선행 연구", "차이", "예상 반론", "포함")
STATES = ("확정", "탐색")
FRONT = re.compile(r"\A---\n(.*?)\n---\n", re.S)


def split(text: str) -> tuple[dict[str, str], str]:
    match = FRONT.match(text)
    if not match:
        raise SystemExit("contributions.md 머리말(--- 구간)이 없음. assets/contributions-template.md 로 시작할 것")
    meta = dict(line.split(":", 1) for line in match.group(1).splitlines() if ":" in line)
    return {k.strip(): v.strip() for k, v in meta.items()}, text[match.end():]


def digest(body: str) -> str:
    lines = [line.rstrip() for line in body.strip().splitlines()]
    return hashlib.sha256("\n".join(lines).encode()).hexdigest()[:16]


def entries(body: str) -> dict[str, dict[str, str]]:
    body = re.sub(r"<!--.*?-->", "", body, flags=re.S)
    out: dict[str, dict[str, str]] = {}
    for block in re.split(r"^## ", body, flags=re.M)[1:]:
        title, _, rest = block.partition("\n")
        out[title.strip()] = {k.strip(): v.strip() for k, v in re.findall(r"^- ([^:\n]+):[ \t]*(.*)$", rest, re.M)}
    return out


def problems(body: str, evidence_root: Path) -> list[str]:
    found: list[str] = []
    items = entries(body)
    chosen = {k: v for k, v in items.items() if v.get("포함") == "예"}
    if not chosen:
        found.append("'포함: 예' 인 contribution 이 없음")
    for name, item in chosen.items():
        found += [f"{name}: '{f}' 가 비어 있음" for f in FIELDS if not item.get(f)]
        if item.get("증거 상태") and item["증거 상태"] not in STATES:
            found.append(f"{name}: '증거 상태' 는 확정 또는 탐색")
        paths = re.findall(r"`([^`]+)`", item.get("근거", ""))
        if item.get("근거") and not paths:
            found.append(f"{name}: '근거' 에 파일 경로를 `백틱` 으로 적을 것")
        found += [f"{name}: 근거 파일 없음 {p}" for p in paths if not (evidence_root / p).exists()]
    return found


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=["check", "approve"])
    parser.add_argument("paper", type=Path, help="논문 폴더")
    parser.add_argument("--evidence-root", type=Path, default=Path("."), help="근거 경로의 기준 폴더")
    parser.add_argument("--by", help="approve 전용. 승인한 사용자")
    args = parser.parse_args()

    path = args.paper / GATE_FILE
    if not path.is_file():
        print(f"막힘: {path} 가 없음. contribution 확정부터 할 것")
        return 1
    meta, body = split(path.read_text(encoding="utf-8"))
    found = problems(body, args.evidence_root)
    if found:
        print("막힘:\n" + "\n".join(f"- {p}" for p in found))
        return 1

    current = digest(body)
    if args.command == "approve":
        if not args.by:
            parser.error("approve 에는 --by 가 필요함")
        if meta.get("status") == "approved" and meta.get("digest") == current:
            print("이미 승인됨")
            return 0
        path.write_text(f"---\nstatus: approved\napproved_by: {args.by}\napproved_on: {date.today()}\n"
                        f"digest: {current}\n---\n{body}", encoding="utf-8")
        print(f"승인 기록함: {path}")
        return 0

    if meta.get("status") != "approved":
        print("막힘: 사용자 승인 전")
        return 1
    if meta.get("digest") != current:
        print("막힘: 승인 뒤 contributions.md 가 바뀜. 바뀐 내용을 보여주고 다시 승인받을 것")
        return 1
    print("통과: " + ", ".join(k for k, v in entries(body).items() if v.get("포함") == "예"))
    return 0


if __name__ == "__main__":
    sys.exit(main())
