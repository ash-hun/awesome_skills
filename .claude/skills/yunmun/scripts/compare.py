#!/usr/bin/env python3
"""윤문 전후 문서를 대조해 사라지거나 새로 생긴 사실 표지와 변경률을 알린다.

사용: python3 compare.py <원문> <수정본>
종료 코드: 0 통과, 1 확인할 곳 있음, 2 절반 이상 바뀜(채택하지 않음), 3 실행 오류
"""
import re
import sys
from collections import Counter
from difflib import SequenceMatcher
from pathlib import Path

WARN, STOP = 0.30, 0.50
FENCE = re.compile(r"^(```|~~~).*?^\1[^\n]*$", re.M | re.S)
EXACT = {
    "인라인 코드": re.compile(r"`[^`\n]+`"),
    "링크": re.compile(r"\]\(([^)\s]+)|(?<![(\w])(https?://[^\s)>\]]+)"),
    "각주": re.compile(r"\[\^[^\]]+\]:?"),
    "인용": re.compile(r"[\"“]([^\"“”\n]{2,})[\"”]"),
    "수": re.compile(r"\d+(?:[.,:/-]\d+)*\s?(?:%p|%|[a-zA-Z]{1,3}\b|[가-힣])?"),
}
STRENGTH = {
    "가능과 추정": re.compile(r"수 있|수도 있|가능성|것으로 보|듯하|추정|예상"),
    "당위": re.compile(r"해야|여야|어야|필요하|필수"),
    "부정": re.compile(r"않|없|아니|못하|못했|금지|제외"),
}


def found(pattern: re.Pattern, text: str) -> Counter:
    return Counter(next((g for g in m.groups() if g), m[0]).strip() for m in pattern.finditer(text))


def compare(before: str, after: str) -> tuple[float, list[str]]:
    """변경률과 확인할 곳 목록을 돌려준다."""
    notes: list[str] = []
    fences = [Counter(m[0] for m in FENCE.finditer(t)) for t in (before, after)]
    if fences[0] != fences[1]:
        notes.append("코드 블록이 바뀌었다")
    prose = [FENCE.sub("", t) for t in (before, after)]
    for name, pattern in EXACT.items():
        # 인라인 코드와 주소 안의 글자는 그 항목에서만 본다
        texts = prose if name in ("인라인 코드", "링크") else [EXACT["링크"].sub("", EXACT["인라인 코드"].sub("", t)) for t in prose]
        old, new = (found(pattern, t) for t in texts)
        lost, added = sorted(set(old) - set(new)), sorted(set(new) - set(old))
        if lost:
            notes.append(f"{name} 사라짐: " + ", ".join(lost[:12]))
        if added:
            notes.append(f"{name} 새로 생김: " + ", ".join(added[:12]))
    heads = [re.findall(r"^#{1,6} .+$", t, re.M) for t in prose]
    if len(heads[0]) != len(heads[1]):
        notes.append(f"제목 수: {len(heads[0])}개에서 {len(heads[1])}개")
    rows = [len(re.findall(r"^\s*\|.+\|\s*$", t, re.M)) for t in prose]
    if rows[0] != rows[1]:
        notes.append(f"표의 행 수: {rows[0]}개에서 {rows[1]}개")
    for name, pattern in STRENGTH.items():
        old_n, new_n = (len(pattern.findall(t)) for t in prose)
        if abs(old_n - new_n) > max(1, old_n * 0.1):
            notes.append(f"{name} 표현 수: {old_n}개에서 {new_n}개. 단정 강도가 바뀌었는지 확인")
    words = [t.split() for t in prose]
    return 1 - SequenceMatcher(None, *words, autojunk=False).ratio(), notes


def main(argv: list[str]) -> int:
    if len(argv) != 2:
        print(__doc__)
        return 3
    try:
        before, after = (Path(a).read_text(encoding="utf-8") for a in argv)
    except (OSError, UnicodeDecodeError) as error:
        print(f"읽지 못했다: {error}")
        return 3
    rate, notes = compare(before, after)
    print(f"변경률 {rate:.0%} (30%부터 확인, 50%부터 채택하지 않음)")
    for note in notes:
        print(f"- {note}")
    if rate >= STOP:
        return 2
    return 1 if notes or rate >= WARN else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
