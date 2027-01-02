# 이미지나 PDF 슬라이드를 편집 가능한 pptx 로 다시 그리기

원본 옆에 놓았을 때 보는 사람이 알아챌 차이가 없고, 모든 글과 도형을 고칠 수 있으면 끝이다. 픽셀 단위로 맞추지는 않는다.

## 순서

1. **원본 준비**: PDF 는 `pdftoppm -png -r 144 in.pdf page` 로 그림을 만든다. 글자를 뽑을 수 있는 PDF 면 `pdftotext -layout` 결과로 글을 대조한다.
2. **관찰**: 실제로 있는 요소만 적는다. 템플릿에 흔한 요소를 짐작해 더하지 않는다.
3. **측정**: 요소의 위치, 크기, 색, 글자 크기를 원본 픽셀로 잰다. 색은 눈대중하지 않고 그림의 픽셀 값을 읽는다. 작은 요소는 잘라 확대해서 본다.
4. **환산**: 슬라이드 폭(pt) ÷ 원본 폭(px)을 모든 좌표와 글자 크기에 똑같이 곱한다.
5. **작성**: `python-pptx` 로 만든다. 글은 텍스트 상자, 장식은 기본 도형으로 만든다.
6. **확인**: `scripts/run.sh scripts/office/validate.py out.pptx` 로 검사하고, `scripts/run.sh scripts/render.py out.pptx render/ --compare 원본.png` 로 원본과 나란히 본다. 눈에 띄는 차이만 고치고 최대 3번 반복한다.

## 캔버스와 도형

- 슬라이드는 16:9, 13.333 x 7.5 인치다. 원본 비율이 다르면 원본을 따른다.
- 도형은 하나씩 선택하고 옮기고 크기를 바꿀 수 있어야 한다.
- 글을 그림, 윤곽선, SmartArt 로 바꾸지 않는다. SVG 를 넣지 않는다. 슬라이드 전체를 덮는 그림을 배경으로도 쓰지 않는다. 사진과 로고처럼 원래 그림인 부분만 잘라 넣는다.
- 점선 테두리는 채우기 없는 도형에 `prstDash`(`dash`, `sysDash`, `sysDot`)와 1~2pt 선으로 만든다. 짧은 선이나 점을 늘어놓지 않는다.
- 둥근 모서리는 `adjustments[0] = 반지름 / 짧은 변` 으로 맞춘다.
- `python-pptx` 도형은 테마의 그림자를 물려받는다. 원본에 없으면 `shape.shadow.inherit = False` 로 끈다.

## 글

- 글자, 기호, 괄호, 따옴표, 문장 부호, 전각과 반각을 원본 그대로 옮긴다. 읽히지 않는 글자는 짐작하지 않고 사용자에게 알린다.
- 굵기는 원본에서 굵은 곳에만 쓴다.
- 텍스트 상자의 안쪽 여백은 0 으로 두고, 오른쪽을 30~100pt 넓게 잡고 `word_wrap = False` 로 둔다. 마지막 글자가 잘리거나 혼자 다음 줄로 넘어가는 일을 막는다. 가운데나 오른쪽 정렬이면 기준선이 움직이지 않게 상자를 넓힌다.

### 한글

- 글꼴은 원본과 같은 것을 쓴다. 알 수 없으면 글자 모양이 가까운 것을 고르고 추정이라고 알린다. 후보는 `fc-list :lang=ko family` 로 본다.
- `run.font.name` 은 영문 글꼴(`a:latin`)만 바꾼다. 한글은 `a:ea` 를 따르므로 둘 다 같은 이름으로 지정하고 `lang` 을 `ko-KR` 로 둔다. 일본어도 `ja-JP` 로 똑같이 한다.

  ```python
  from pptx.oxml.ns import qn

  def set_font(run, name, lang="ko-KR"):
      """색을 먼저 지정한 뒤 부른다. 글꼴 요소는 색 요소 뒤에 와야 한다."""
      run.font.name = name
      r_pr = run._r.get_or_add_rPr()
      r_pr.set("lang", lang)
      previous = r_pr.find(qn("a:latin"))
      for tag in ("a:ea", "a:cs"):
          node = r_pr.find(qn(tag))
          if node is None:
              node = r_pr.makeelement(qn(tag), {})
              previous.addnext(node)
          node.set("typeface", name)
          previous = node
  ```

- 줄이 바뀌는 자리를 원본과 똑같이 맞춘다. 자동 줄바꿈에 맡기지 않고 한 문단 안에서 `paragraph.add_line_break()` 로 나눈다. 줄마다 상자를 따로 만들지 않는다.
- 줄 간격은 `paragraph.line_spacing = Pt(값)` 으로 고정한다. 배수로 두면 글꼴마다 높이가 달라진다.
- Pretendard 처럼 Office 에 없는 글꼴을 썼으면, 그 글꼴이 없는 컴퓨터에서는 다른 글꼴로 보인다고 알린다.

## 보고

만든 파일, 나란히 비교했는지, 추정한 글꼴, 읽지 못한 글자, 남은 차이를 쓴다.
