---
name: convert_ppt
description: 파워포인트 파일(.pptx, .potx)이 입력이나 출력인 모든 작업을 맡는다. 이미지나 PDF 슬라이드를 원본과 똑같은 편집 가능한 pptx 로 다시 그리고, 새 pptx 를 만들고, 기존 pptx 와 템플릿을 고치고, 글과 발표자 메모를 뽑는다. Use when the user says "이미지를 ppt로", "슬라이드를 pptx로 변환", "PDF 슬라이드 편집 가능하게", "PPT 만들어줘", "파워포인트로 만들어줘", "이 pptx 수정해줘", "템플릿에 내용 채워줘", "PPT 내용 뽑아줘", "convert slide to pptx", "rebuild this slide as editable PowerPoint", "create a pptx", "edit this deck", or names a .pptx or .potx file, or invokes /convert_ppt. anthropic-skills:pptx 와 둘 다 맞으면 이 스킬을 쓴다. 파일 형식을 말하지 않은 발표자료 요청에는 쓰지 않는다.
argument-hint: "[파일 경로] [할 일]"
---

# PPT 작업

## 할 일 고르기

| 사용자가 준 것과 원하는 것 | 읽을 문서 |
|---|---|
| 이미지나 PDF 슬라이드를 편집 가능한 pptx 로 똑같이 | `references/rebuild.md` |
| 새 pptx | `references/create.md`, 끝나면 `references/qa.md` |
| 기존 pptx 수정, 템플릿 채우기, 합치기, 나누기 | `references/edit.md`, 끝나면 `references/qa.md` |
| 내용 읽기, 글 뽑기 | 문서 없이 `scripts/run.sh scripts/slide_text.py deck.pptx` |

해당하는 문서만 읽는다. **다시 그리기에는 `create.md` 의 디자인 제안을 적용하지 않는다.** 원본에 없는 색, 아이콘, 장식을 더하면 실패다.

## 실행

- 파이썬은 항상 이 스킬 폴더의 `scripts/run.sh` 로 실행한다. 필요한 패키지(`python-pptx`, Pillow, lxml, defusedxml)를 `uv` 가 그때만 불러오므로 따로 설치하지 않는다. 문서의 명령은 이 스킬 폴더 기준 경로이니, 작업 폴더에서는 `run.sh` 를 절대 경로로 부른다. 뒤의 `scripts/` 경로는 `run.sh` 가 찾는다.
- 직접 쓴 스크립트도 `run.sh build.py` 로 돌린다.
- 원본 파일은 덮어쓰지 않고 새 이름으로 저장한다.

## 마치기 전

1. `scripts/run.sh scripts/office/validate.py out.pptx` 로 파일 오류를 검사한다. 기존 파일에서 출발했으면 `--original 원본.pptx` 를 붙인다.
2. `scripts/run.sh scripts/render.py out.pptx render/` 로 그림을 만들어 직접 본다.
3. 종료 코드 3은 PowerPoint 가 폴더 접근 허용을 기다린다는 뜻이다. 허용은 사용자만 한다. 창을 대신 누르지 않고, 출력된 안내를 전한 뒤 그림 확인을 하지 못했다고 보고한다.

그림으로 확인하지 못했으면 "똑같다"고 말하지 않는다.
