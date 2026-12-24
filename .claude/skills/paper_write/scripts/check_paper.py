"""Static submission check of a LaTeX paper folder: citations, references, TODOs, anonymity, hand-typed numbers.
Errors block submission; warnings need a human look. Compile-time problems are found by build_paper.py."""
from __future__ import annotations

import re
import sys
import argparse
from pathlib import Path

CITE = re.compile(r"\\[cC]ite\w*\*?(?:\[[^\]]*\])*\{([^}]*)\}")
REFS = re.compile(r"\\(?:auto|c|C|eq|page)?ref\*?\{([^}]*)\}")
IDENTITY = re.compile(r"github\.com/[\w.-]+|huggingface\.co/[\w.-]+|/(?:home|Users)/[\w.-]+|[\w.+-]+@[\w-]+\.[\w.]+")
NUMBER = re.compile(r"(?<![\w\\.{-])\d+(?:[.,]\d+)*(?:\\?%)?")
NOT_PROSE = re.compile(r"\\(?:[cC]ite\w*|\w*ref|label|input|includegraphics|vspace|hspace|setlength|url|href)\*?"
                       r"(?:\[[^\]]*\])*\{[^}]*\}|\$[^$]*\$|\\begin\{tabular\}.*?\\end\{tabular\}")


def uncomment(line: str) -> str:
    return re.sub(r"(?<!\\)%.*", "", line)


def reachable(folder: Path, main: str) -> list[Path]:
    """Files actually included from the main file, so leftovers in the folder do not raise findings."""
    queue, seen = [folder / main], []
    while queue:
        path = queue.pop(0)
        if path in seen or not path.is_file():
            continue
        seen.append(path)
        code = "\n".join(uncomment(line) for line in path.read_text(encoding="utf-8").splitlines())
        for name in re.findall(r"\\(?:input|include|subfile)\{([^}]+)\}", code):
            queue.append(folder / (name if name.endswith(".tex") else f"{name}.tex"))
    return seen


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paper", type=Path)
    parser.add_argument("--main", default="main.tex")
    parser.add_argument("--camera-ready", action="store_true", help="익명성 검사를 끔")
    parser.add_argument("--generated", default="tables", help="스크립트가 만드는 표 폴더. 숫자 검사에서 제외")
    args = parser.parse_args()
    files = reachable(args.paper, args.main)
    if not files:
        parser.error(f"{args.paper / args.main} 가 없음")

    errors: list[str] = []
    warnings: list[str] = []
    cites: dict[str, str] = {}
    refs: dict[str, str] = {}
    labels: set[str] = set()
    code = ""
    for path in files:
        name = path.relative_to(args.paper)
        in_body = path.name != args.main
        for number, raw in enumerate(path.read_text(encoding="utf-8").splitlines(), 1):
            line, where = uncomment(raw), f"{name}:{number}"
            code += line + "\n"
            in_body = in_body or r"\begin{document}" in line
            for match in CITE.finditer(line):
                cites.update({k.strip(): where for k in match[1].split(",") if k.strip() not in cites})
            for match in REFS.finditer(line):
                refs.update({k.strip(): where for k in match[1].split(",") if k.strip() not in refs})
            labels.update(re.findall(r"\\label\{([^}]+)\}", line))
            if re.search(r"\b(?:TODO|FIXME|TBD|XXX)\b", raw):
                errors.append(f"{where} 남은 TODO: {raw.strip()[:90]}")
            if not args.camera_ready and (hit := IDENTITY.search(raw)):
                (errors if IDENTITY.search(line) else warnings).append(f"{where} 신원이나 경로 노출 후보: {hit[0]}")
            if in_body and args.generated not in name.parts and not line.lstrip().startswith("\\newcommand"):
                typed = NUMBER.findall(NOT_PROSE.sub(" ", line))
                if typed:
                    warnings.append(f"{where} 손으로 쓴 숫자 후보: {', '.join(typed)}")

    bib_names = [b.strip() for m in re.findall(r"\\(?:bibliography|addbibresource)\{([^}]+)\}", code)
                 for b in m.split(",")]
    keys: list[str] = []
    for bib in bib_names:
        path = args.paper / (bib if bib.endswith(".bib") else f"{bib}.bib")
        if not path.is_file():
            errors.append(f"참고문헌 파일 없음: {path.name}")
            continue
        above = ""
        for line in path.read_text(encoding="utf-8").splitlines():
            if entry := re.match(r"@(?!comment|string|preamble)\w+\{\s*([^,\s]+)", line, re.I):
                keys.append(entry[1])
                if "http" not in above:
                    warnings.append(f"{path.name} {entry[1]}: 항목 위에 출처 URL 주석이 없음")
                above = ""
            elif line.startswith("%"):
                above += line
    errors += [f"{at} bib 에 없는 인용: {k}" for k, at in cites.items() if k not in keys]
    errors += [f"bib 키 중복: {k}" for k in sorted({k for k in keys if keys.count(k) > 1})]
    errors += [f"{at} 없는 라벨 참조: {k}" for k, at in refs.items() if k not in labels]

    if not args.camera_ready:
        author = re.search(r"\\author\{((?:[^{}]|\{[^{}]*\})*)\}", code)
        if author and author[1].strip() and "anonymous" not in author[1].lower():
            errors.append("\\author 에 내용이 있음")
        if re.search(r"\\usepackage(?:\[[^\]]*\])?\{acl\}", code) and not re.search(r"\\usepackage\[[^\]]*review", code):
            errors.append("acl 패키지가 review 모드가 아님")
        if re.search(r"\\section\*?\{Acknowledg", code):
            errors.append("익명 심사본에 감사의 글이 있음")

    print(f"오류 {len(errors)}개" + "".join(f"\n- {e}" for e in errors))
    print(f"경고 {len(warnings)}개" + "".join(f"\n- {w}" for w in warnings))
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
