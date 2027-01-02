"""Give every slide its own copy of a chart that several slides share.

Usage: run.sh scripts/split_charts.py deck.pptx -o out.pptx

add_slide.py makes a duplicated slide point at the original chart. PowerPoint reports such a deck as damaged.
"""

import argparse
import re

from pptx import Presentation
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.opc.package import Part
from pptx.opc.packuri import PackURI
from pptx.parts.chart import ChartPart


def numbered(package, part) -> PackURI:
    return package.next_partname(re.sub(r"\d*(\.\w+)$", r"%d\1", str(part.partname)))


def copy_chart(package, chart: ChartPart) -> ChartPart:
    blob = chart.blob
    copy = ChartPart.load(numbered(package, chart), chart.content_type, package, blob)
    for old_id, rel in chart.rels.items():
        if rel.is_external:
            new_id = copy.relate_to(rel.target_ref, rel.reltype, is_external=True)
        else:
            part = rel.target_part
            child = Part(numbered(package, part), part.content_type, package, part.blob)
            new_id = copy.relate_to(child, rel.reltype)
        for node in copy._element.iter():
            for name, value in node.attrib.items():
                if value == old_id and name.startswith("{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"):
                    node.set(name, f"new:{new_id}")
    for node in copy._element.iter():
        for name, value in node.attrib.items():
            if value.startswith("new:rId"):
                node.set(name, value[4:])
    return copy


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("deck")
    parser.add_argument("-o", "--out", required=True)
    args = parser.parse_args()
    deck = Presentation(args.deck)
    package = deck.part.package
    seen, copied = set(), 0
    for slide in deck.slides:
        for old_id, rel in list(slide.part.rels.items()):
            if rel.reltype != RT.CHART:
                continue
            if rel.target_part.partname not in seen:
                seen.add(rel.target_part.partname)
                continue
            copy = copy_chart(package, rel.target_part)
            new_id = slide.part.relate_to(copy, RT.CHART)
            for node in slide._element.iter("{http://schemas.openxmlformats.org/drawingml/2006/chart}chart"):
                for name, value in node.attrib.items():
                    if value == old_id:
                        node.set(name, new_id)
            slide.part.rels.pop(old_id)
            seen.add(copy.partname)
            copied += 1
    deck.save(args.out)
    print(f"나눈 차트 {copied}개: {args.out}")


if __name__ == "__main__":
    main()
