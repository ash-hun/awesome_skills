"""Render every slide of a deck to PNG, optionally next to the original image.

Usage: run.sh scripts/render.py deck.pptx outdir/ [--compare original.png] [--slide N] [--dpi 144]

LibreOffice is used when installed, PowerPoint for Mac otherwise.
Exit codes: 0 done, 2 cannot render, 3 PowerPoint is waiting for the user to grant folder access.
"""

import argparse
import shutil
import subprocess
import sys
import uuid
from pathlib import Path

from PIL import Image

POWERPOINT = Path("/Applications/Microsoft PowerPoint.app")
# One fixed folder, so that the user grants PowerPoint access only once.
EXCHANGE = Path.home() / "Library" / "Caches" / "convert_ppt"
EXPORT = """on run argv
  tell application "Microsoft PowerPoint"
    repeat 60 times
      if (count of presentations) > 0 then
        if name of active presentation is (item 1 of argv) then exit repeat
      end if
      delay 0.25
    end repeat
    if name of active presentation is not (item 1 of argv) then error "deck did not open"
    delay 2 -- a save right after opening does nothing and reports no error
    save active presentation in (POSIX file (item 2 of argv)) as save as PDF
    if name of active presentation is (item 1 of argv) then close active presentation saving no
  end tell
end run"""


def fail(message: str, code: int = 2) -> None:
    print(message, file=sys.stderr)
    sys.exit(code)


def with_libreoffice(deck: Path, pdf: Path) -> None:
    sys.path.insert(0, str(Path(__file__).parent))
    from office.soffice import run_soffice

    run_soffice(["--headless", "--convert-to", "pdf", "--outdir", str(pdf.parent), str(deck)], timeout=120)
    made = pdf.parent / f"{deck.stem}.pdf"
    if not made.exists():
        fail("LibreOffice 가 PDF 를 만들지 못했습니다.")
    made.replace(pdf)


def with_powerpoint(deck: Path, pdf: Path) -> None:
    EXCHANGE.mkdir(parents=True, exist_ok=True)
    copy = EXCHANGE / f"render-{uuid.uuid4().hex[:8]}.pptx"
    made = copy.with_suffix(".pdf")
    shutil.copyfile(deck, copy)
    try:
        # Opening through macOS, as a double click does, needs no extra permission. Saving may.
        subprocess.run(["open", "-g", "-a", str(POWERPOINT), str(copy)], check=True, timeout=20)
        run = subprocess.run(
            ["osascript", "-e", EXPORT, copy.name, str(made)],
            capture_output=True, text=True, timeout=45,
        )
    except subprocess.TimeoutExpired:
        fail(
            "PowerPoint 가 응답을 기다리고 있습니다. '파일 액세스 부여' 창이 떠 있으면 사용자가 '선택...'을 눌러 "
            f"{EXCHANGE} 폴더를 허용해야 합니다. 한 번 허용한 뒤 {copy.name} 을 저장하지 않고 닫고 다시 실행하세요.",
            3,
        )
    if not made.exists():
        fail(
            f"PowerPoint 가 PDF 를 만들지 못했습니다. {run.stderr.strip()} 파일이 손상됐다는 복구 창이나 허용 창이 떠 있는지 "
            "사용자에게 확인을 부탁하세요. 차트가 있는 슬라이드를 복제했다면 split_charts.py 를 먼저 돌립니다."
        )
    shutil.copyfile(made, pdf)
    made.unlink()
    copy.unlink()


def side_by_side(original: Path, rendered: Path, out: Path) -> None:
    left, right = Image.open(original).convert("RGB"), Image.open(rendered).convert("RGB")
    left = left.resize((round(left.width * right.height / left.height), right.height))
    sheet = Image.new("RGB", (left.width + right.width + 20, right.height), "#FF00FF")
    sheet.paste(left, (0, 0))
    sheet.paste(right, (left.width + 20, 0))
    sheet.save(out)


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("deck", type=Path)
    parser.add_argument("outdir", type=Path)
    parser.add_argument("--compare", type=Path, help="original image to put on the left")
    parser.add_argument("--slide", type=int, default=1, help="slide to compare")
    parser.add_argument("--dpi", type=int, default=144)
    args = parser.parse_args()
    if not args.deck.is_file():
        fail(f"파일이 없습니다: {args.deck}")
    if not shutil.which("pdftoppm"):
        fail("pdftoppm 이 없습니다. macOS 는 brew install poppler 로 설치합니다.")
    outdir = args.outdir.resolve()
    outdir.mkdir(parents=True, exist_ok=True)
    for old in outdir.glob("slide-*.png"):
        old.unlink()
    pdf = outdir / "deck.pdf"
    if shutil.which("soffice"):
        with_libreoffice(args.deck.resolve(), pdf)
    elif POWERPOINT.exists():
        with_powerpoint(args.deck.resolve(), pdf)
    else:
        fail("LibreOffice 나 Mac 용 PowerPoint 가 있어야 그림으로 바꿀 수 있습니다.")
    subprocess.run(["pdftoppm", "-png", "-r", str(args.dpi), str(pdf), str(outdir / "slide")], check=True)
    slides = sorted(outdir.glob("slide-*.png"))
    for slide in slides:
        print(slide)
    if args.compare:
        if not 1 <= args.slide <= len(slides):
            fail(f"{args.slide}번 슬라이드가 없습니다.")
        sheet = outdir / f"compare-{args.slide}.png"
        side_by_side(args.compare, slides[args.slide - 1], sheet)
        print(sheet)


if __name__ == "__main__":
    main()
