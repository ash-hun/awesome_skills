"""Compare a LaTeX file before and after polishing: protected tokens must be identical, claim strength is flagged.
Exit 0: same. Exit 1: a protected token changed. Exit 2: only hedges, quantifiers or negations changed."""
from __future__ import annotations

import re
import sys
import argparse
import subprocess
from pathlib import Path
from collections import Counter

STYLE_ONLY = {"emph", "textit", "textbf", "paragraph", "item", "begin", "end", "noindent", "ldots", "dots"}
STRENGTH = ("may", "might", "can", "could", "would", "should", "must", "suggest", "suggests", "indicate", "indicates",
            "show", "shows", "demonstrate", "demonstrates", "prove", "proves", "appear", "appears", "seem", "seems",
            "likely", "possibly", "probably", "often", "usually", "generally", "sometimes", "always", "never", "all",
            "every", "most", "many", "some", "few", "several", "nearly", "almost", "about", "approximately", "at least",
            "at most", "only", "not", "no", "none", "neither", "nor", "without", "except", "cannot", "significant",
            "significantly", "cause", "causes", "because", "associated", "exploratory", "preregistered")
REF = r"\\(?:[cC]ite\w*|(?:auto|c|C|eq|page)?ref|label|input|include|includegraphics|url|href)\*?(?:\[[^\]]*\])*\{([^}]*)\}"
MATH = r"\$\$.+?\$\$|(?<!\\)\$.+?(?<!\\)\$|\\\(.+?\\\)|\\\[.+?\\\]|\\begin\{(equation|align|gather)\*?\}.+?\\end\{\1\*?\}"


def clean(tex: str) -> str:
    return re.sub(r"(?<!\\)%.*", "", tex)


def tokens(tex: str) -> dict[str, Counter[str]]:
    tex = clean(tex)
    math = [re.sub(r"\s+", "", m.group(0)) for m in re.finditer(MATH, tex, re.S)]
    rest = re.sub(MATH, " ", tex, flags=re.S)
    keys = [f"{re.match(r'.[A-Za-z]+', m.group(0))[0]}:{key.strip()}" for m in re.finditer(REF, rest)
            for key in m.group(1).split(",")]
    rest = re.sub(REF, " ", rest)
    macros = [m for m in re.findall(r"\\([A-Za-z]+)", rest) if m not in STYLE_ONLY]
    prose = re.sub(r"\\[A-Za-z]+", " ", rest)
    return {"수식": Counter(math), "인용, 참조, 라벨": Counter(keys), "매크로": Counter(macros),
            "숫자": Counter(re.findall(r"\d+(?:[.,]\d+)*", prose))}


def strength(tex: str) -> Counter[str]:
    prose = re.sub(r"\s+", " ", clean(tex).lower())
    return Counter({w: n for w in STRENGTH if (n := len(re.findall(rf"\b{w}\b", prose)))})


def change(before: Counter[str], after: Counter[str]) -> str:
    lost = [f"{k} x{n}" for k, n in (before - after).items()]
    new = [f"{k} x{n}" for k, n in (after - before).items()]
    return "; ".join(part for part in (f"사라짐 {lost}" if lost else "", f"생김 {new}" if new else "") if part)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("after", type=Path)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--before", type=Path)
    group.add_argument("--git-ref", help="윤문 전 버전의 커밋. 예: HEAD")
    args = parser.parse_args()

    if args.before:
        before = args.before.read_text(encoding="utf-8")
    else:
        shown = subprocess.run(["git", "show", f"{args.git_ref}:./{args.after.name}"], cwd=args.after.resolve().parent,
                               text=True, capture_output=True)
        if shown.returncode:
            parser.error(shown.stderr.strip())
        before = shown.stdout
    after = args.after.read_text(encoding="utf-8")

    old, new = tokens(before), tokens(after)
    broken = [f"- {kind}: {diff}" for kind in old if (diff := change(old[kind], new[kind]))]
    if broken:
        print("보존 대상이 바뀜. 해당 문장을 원문대로 되돌릴 것\n" + "\n".join(broken))
    shifted = change(strength(before), strength(after))
    if shifted:
        print(f"주장 강도에 닿는 낱말이 바뀜. 문장별로 의미가 같은지 확인할 것\n- {shifted}")
    if not broken and not shifted:
        print("보존 대상과 강도 낱말이 모두 같음")
    return 1 if broken else 2 if shifted else 0


if __name__ == "__main__":
    sys.exit(main())
