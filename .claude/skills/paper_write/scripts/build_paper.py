"""Build a LaTeX paper in a temporary copy, install tectonic when it is missing, and report what the build hides.
The source folder is not touched unless --publish is given."""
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

LOCAL_BIN = Path.home() / ".local/bin"
DROP_URL = "https://drop-sh.fullyjustified.net"  # official installer named in the tectonic book
SKIP = shutil.ignore_patterns(".git", "*.aux", "*.bbl", "*.blg", "*.fdb_latexmk", "*.fls", "*.log", "*.out",
                              "*.synctex.gz", "*.xdv", "planning")


def run(cmd: list[str], cwd: Path | None = None, timeout: int = 900) -> subprocess.CompletedProcess[str]:
    return subprocess.run(cmd, cwd=cwd, timeout=timeout, text=True, errors="replace",
                          stdout=subprocess.PIPE, stderr=subprocess.STDOUT)


def find_tectonic() -> str | None:
    local = LOCAL_BIN / "tectonic"
    return shutil.which("tectonic") or (str(local) if os.access(local, os.X_OK) else None)


def ensure_tectonic() -> tuple[str | None, str]:
    """Return (path, note). Does nothing when tectonic is already there."""
    if path := find_tectonic():
        return path, "이미 설치됨"
    notes: list[str] = []
    managers = [("brew", ["brew", "install", "tectonic"]),
                ("conda", ["conda", "install", "-y", "-c", "conda-forge", "tectonic"])]
    for name, cmd in managers:
        if not shutil.which(name):
            continue
        print(f"tectonic 없음. 설치: {' '.join(cmd)}", file=sys.stderr)
        result = run(cmd, timeout=1800)
        if result.returncode == 0 and (path := find_tectonic()):
            return path, f"{name} 로 설치함"
        notes.append(f"{name} 실패: {(result.stdout.strip().splitlines() or ['출력 없음'])[-1]}")
    if shutil.which("curl"):
        print(f"tectonic 없음. 공식 설치 스크립트 사용: {DROP_URL}", file=sys.stderr)
        with tempfile.TemporaryDirectory() as tmp:
            script = Path(tmp) / "install.sh"
            got = run(["curl", "--proto", "=https", "--tlsv1.2", "-fsSL", "-o", str(script), DROP_URL], timeout=120)
            if got.returncode == 0:
                result = run(["sh", str(script)], cwd=Path(tmp), timeout=900)
                binary = Path(tmp) / "tectonic"
                if binary.is_file():
                    LOCAL_BIN.mkdir(parents=True, exist_ok=True)
                    shutil.move(str(binary), LOCAL_BIN / "tectonic")
                    return str(LOCAL_BIN / "tectonic"), f"공식 스크립트로 {LOCAL_BIN} 에 설치함"
                got = result
            notes.append(f"공식 스크립트 실패: {(got.stdout.strip().splitlines() or ['출력 없음'])[-1]}")
    return None, "; ".join(notes) or "설치 수단(brew, conda, curl)이 없음"


def strip_comments(tex: str) -> str:
    return re.sub(r"(?<!\\)%.*", "", tex)


def program(main_tex: str) -> str:
    """The engine the manuscript asks for: xelatex, lualatex, pdflatex, or any."""
    if magic := re.search(r"^%\s*!TEX\s+(?:TS-)?program\s*=\s*(\w+)", main_tex, re.M | re.I):
        return magic.group(1).lower()
    code = strip_comments(main_tex)
    if re.search(r"\\Require(?:LuaTeX|LuaHBTeX)|\{luacode\}|\\directlua", code):
        return "lualatex"
    if re.search(r"\\RequirePDFTeX", code):
        return "pdflatex"
    if re.search(r"\\RequireXeTeX|\{fontspec\}|\{xeCJK\}|\\babelfont", code):
        return "xelatex"
    return "any"


def first_error(text: str, work: Path) -> dict[str, object] | None:
    # tectonic prints included files without their extension ("sections/method:20: ...").
    for pattern in (r"^error: (?P<f>[^\s:]+):(?P<n>\d+): (?P<m>.+)$", r"^(?P<f>[^\s:]+\.\w+):(?P<n>\d+): (?P<m>.+)$"):
        if hit := re.search(pattern, text, re.M):
            name, line = hit["f"], int(hit["n"])
            if not (work / name).is_file() and (work / f"{name}.tex").is_file():
                name += ".tex"
            source = work / name
            context = ""
            if source.is_file():
                lines = source.read_text(encoding="utf-8", errors="replace").splitlines()
                context = "\n".join(f"{i + 1}: {lines[i]}" for i in range(max(0, line - 3), min(len(lines), line + 2)))
            return {"file": name, "line": line, "message": hit["m"], "context": context}
    if hit := re.search(r"^(?:!|error:) (.+)$", text, re.M):
        return {"file": None, "line": None, "message": hit[1], "context": ""}
    return None


def log_findings(log: str) -> dict[str, list[str]]:
    joined = log.replace("\n", " ")
    boxes = re.findall(r"Overfull \\hbox \(([\d.]+)pt too wide\)[^\n]*", log)
    lines = re.findall(r"Overfull \\hbox \([\d.]+pt too wide\)[^\n]*", log)
    return {
        "undefined_citations": sorted(set(re.findall(r"Citation [`'\"]?([^\s'\"]+)'? .{0,40}?undefined", joined))),
        "undefined_references": sorted(set(re.findall(r"Reference [`'\"]([^\s'\"]+)' .{0,40}?undefined", joined))),
        "duplicate_labels": sorted(set(re.findall(r"Label [`'\"]([^\s'\"]+)' multiply defined", joined))),
        "missing_characters": sorted(set(re.findall(r"Missing character: (There is no .+? in font [^!\n]+)", log))),
        "overfull_over_5pt": [line for width, line in zip(boxes, lines) if float(width) > 5],
        "font_warnings": sorted(set(re.findall(r"LaTeX Font Warning: (Font shape .+? undefined)", log))),
    }


def pdf_fonts(pdf: Path) -> tuple[list[str], list[str]]:
    names, loose = set(), set()
    for row in run(["pdffonts", str(pdf)]).stdout.splitlines()[2:]:
        name = re.sub(r"^[A-Z]{6}\+", "", row.split()[0]) if row.split() else ""
        flags = re.search(r"\s(yes|no)\s+(yes|no)\s+(yes|no)\s+\d+\s+\d+\s*$", row)
        if name:
            names.add(name.replace("-Identity-H", ""))
            if flags and flags[1] == "no":
                loose.add(name)
    return sorted(names), sorted(loose)


def absent_fonts(sources: str) -> list[str]:
    """Fonts the source asks for behind \\IfFontExistsTF that this machine lacks: the build silently substitutes them."""
    wanted = set(re.findall(r"\\IfFontExistsTF\{([^}]+)\}", sources))
    if not wanted or not shutil.which("fc-list"):
        return []
    installed = run(["fc-list", ":", "family"]).stdout
    return sorted(f for f in wanted if f not in installed)


def heading_page(pdf: Path, heading: str) -> int | None:
    pages = run(["pdftotext", str(pdf), "-"]).stdout.split("\f")
    pattern = re.compile(rf"^\s*(?:[\dA-Z.]+\s+)?{re.escape(heading)}\s*$", re.M)
    return next((i for i, page in enumerate(pages, 1) if pattern.search(page)), None)


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("paper", type=Path)
    parser.add_argument("--main", default="main.tex")
    parser.add_argument("--engine", choices=["auto", "tectonic", "latexmk"], default="auto")
    parser.add_argument("--no-install", action="store_true", help="tectonic 이 없어도 설치하지 않음")
    parser.add_argument("--root", type=Path, help="원고가 폴더 밖 파일을 읽을 때 함께 복사할 상위 폴더")
    parser.add_argument("--out", type=Path, help="PDF, 로그, 페이지 이미지를 둘 폴더. 기본은 새 임시 폴더")
    parser.add_argument("--body-end", help="본문 쪽수를 셀 때 끝으로 볼 제목. 예: Limitations")
    parser.add_argument("--max-pages", type=int, help="본문 쪽수 제한")
    parser.add_argument("--reference-pdf", type=Path, help="글꼴을 비교할 기존 PDF")
    parser.add_argument("--render", action="store_true", help="페이지를 PNG 로 저장")
    parser.add_argument("--publish", type=Path, help="성공하면 PDF 를 이 경로로 복사")
    args = parser.parse_args()

    paper = args.paper.resolve()
    source = paper / args.main
    if not source.is_file():
        parser.error(f"{source} 가 없음")
    root = (args.root or paper).resolve()
    wants = program(source.read_text(encoding="utf-8"))
    report: dict[str, object] = {"program": wants}

    tectonic: str | None = None
    if args.engine != "latexmk" and (wants in ("any", "xelatex", "tectonic") or args.engine == "tectonic"):
        tectonic, note = (find_tectonic(), "설치 안 함") if args.no_install else ensure_tectonic()
        report["tectonic"] = note
    if not tectonic and (args.engine == "tectonic" or not shutil.which("latexmk")):
        report.update(ok=False, first_error={"message": "쓸 수 있는 컴파일러가 없음"})
        print(json.dumps(report, ensure_ascii=False, indent=2))
        return 1

    out = (args.out or Path(tempfile.mkdtemp(prefix="paper_build_"))).resolve()
    out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix="paper_src_") as tmp:
        shutil.copytree(root, Path(tmp) / "src", ignore=SKIP)
        work = Path(tmp) / "src" / paper.relative_to(root)
        stem = Path(args.main).stem
        # A committed PDF in the copy would pass for a fresh one if the build failed.
        (work / f"{stem}.pdf").unlink(missing_ok=True)
        if tectonic:
            cmd = [tectonic, "-X", "compile", "--keep-logs", args.main]
        else:
            flag = {"xelatex": "-xelatex", "lualatex": "-lualatex"}.get(wants, "-pdf")
            cmd = ["latexmk", flag, "-interaction=nonstopmode", "-halt-on-error", "-file-line-error", args.main]
        result = run(cmd, cwd=work)
        log_file, pdf_file = work / f"{stem}.log", work / f"{stem}.pdf"
        log = log_file.read_text(encoding="utf-8", errors="replace") if log_file.is_file() else ""
        (out / "build.out").write_text(result.stdout, encoding="utf-8")
        (out / f"{stem}.log").write_text(log, encoding="utf-8")
        ok = result.returncode == 0 and pdf_file.is_file()
        report.update(engine="tectonic" if tectonic else f"latexmk {flag}", ok=ok, out=str(out))
        if not ok:
            report["first_error"] = first_error(result.stdout + "\n" + log, work)
            if r"{../" in "".join(p.read_text(encoding="utf-8", errors="replace") for p in work.rglob("*.tex")):
                report["hint"] = "원고가 폴더 밖(../)을 읽음. --root 로 상위 폴더를 지정할 것"
            print(json.dumps(report, ensure_ascii=False, indent=2))
            return 1
        pdf = out / f"{stem}.pdf"
        shutil.copy2(pdf_file, pdf)
        sources = "\n".join(p.read_text(encoding="utf-8", errors="replace") for p in sorted(work.rglob("*.tex")))

    report["pdf"] = str(pdf)
    findings: dict[str, object] = dict(log_findings(log))
    findings["fonts_requested_but_absent"] = absent_fonts(strip_comments(sources))
    failures = [k for k in ("undefined_citations", "undefined_references", "duplicate_labels", "missing_characters")
                if findings[k]]
    if shutil.which("pdfinfo"):
        pages = re.search(r"^Pages:\s+(\d+)", run(["pdfinfo", str(pdf)]).stdout, re.M)
        report["pages"] = int(pages[1]) if pages else None
        report["fonts"], findings["fonts_not_embedded"] = pdf_fonts(pdf)
        if findings["fonts_not_embedded"]:
            failures.append("fonts_not_embedded")
        if args.reference_pdf:
            findings["fonts_only_in_reference"] = sorted(set(pdf_fonts(args.reference_pdf)[0]) - set(report["fonts"]))
        if args.body_end:
            page = heading_page(pdf, args.body_end)
            report["body_end_page"] = page
            if page is None or (args.max_pages and page > args.max_pages):
                failures.append("body_pages")
        if args.render:
            run(["pdftoppm", "-r", "80", "-png", str(pdf), str(out / "page")])
    else:
        report["skipped"] = "poppler(pdfinfo, pdffonts)가 없어 쪽수와 글꼴 포함 여부를 확인하지 못함"
    report["findings"] = {k: v for k, v in findings.items() if v}
    report["failures"] = failures
    if args.publish and not failures:
        shutil.copy2(pdf, args.publish)
        report["published"] = str(args.publish)
    print(json.dumps(report, ensure_ascii=False, indent=2))
    return 2 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
