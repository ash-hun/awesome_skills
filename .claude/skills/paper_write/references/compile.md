# 컴파일

```bash
python3 <스킬 폴더>/scripts/build_paper.py <논문 폴더> \
  --body-end Limitations --max-pages 8 --reference-pdf <기존 PDF> --render --out <임시 폴더>
```

임시 사본에서 빌드하므로 논문 폴더에 부산물이 남지 않는다. PDF 를 논문 폴더에 두려면 `--publish <경로>` 를 붙인다. 점검에 실패하면 복사하지 않는다. `--body-end` 와 `--max-pages` 는 대상 학회의 규정으로 바꾼다.

실행 전에 `README.md` 와 `Makefile` 에서 표 생성 같은 사전 작업이 있는지 확인한다.

## 컴파일러

- 원고가 요구하는 엔진을 읽는다(`% !TEX program`, `\RequireXeTeX`, `fontspec`). LuaLaTeX 이나 pdfLaTeX 을 요구하면 `latexmk` 를 쓴다. 엔진을 바꾸려고 원고를 고치지 않는다.
- 그 밖에는 `tectonic` 을 쓴다. **없으면 설치한다.** Homebrew, conda, 공식 설치 스크립트(`~/.local/bin`) 순으로 시도하고 이미 있으면 아무것도 하지 않는다. 설치했으면 결과의 `tectonic` 항목에 방법이 나오므로 사용자에게 알린다.
- 설치에 실패하면 `latexmk` 로 빌드하고 실패 이유를 알린다. 둘 다 없으면 멈춘다. `sudo` 로 설치하지 않는다.
- `tectonic` 은 첫 빌드에서 패키지를 내려받아 몇 분 걸릴 수 있다. 네트워크가 없으면 실패한다.

## 오류 고치기

종료 코드 1은 빌드 실패, 2는 PDF 는 나왔지만 점검 실패다.

1. `first_error` 하나만 본다. 뒤따르는 오류는 대부분 첫 오류의 결과다.
2. 파일과 줄을 열어 원인을 고친다. 내용을 지워서 통과시키지 않는다.
3. 다시 빌드한다. 같은 오류가 세 번 남으면 멈추고 시도한 것과 함께 보고한다.

자주 나오는 원인:

- `Undefined control sequence`: 매크로 오타, 빠진 패키지, 다시 만들지 않은 `numbers.tex`
- `Missing $ inserted`: 본문의 `_`, `^`, `%`, `&`, `#` 를 이스케이프하지 않음
- `File ... not found`: 대소문자, 확장자, 폴더 밖 파일. 폴더 밖 파일이면 `--root`
- `Runaway argument`: 닫지 않은 중괄호. 표시된 줄보다 앞에 있을 때가 많다

## 빌드가 숨기는 문제

PDF 가 나왔다고 끝난 것이 아니다. `findings` 를 확인한다.

- **끊긴 인용과 참조, 중복 라벨, 빠진 글자, 포함되지 않은 글꼴**: 실패로 본다
- **fonts_requested_but_absent**: 원고가 찾는 글꼴이 이 컴퓨터에 없어 다른 글꼴로 바뀌었다. 줄바꿈과 쪽수가 달라질 수 있다. 투고용 PDF 는 그 글꼴이 있는 환경(Overleaf, 서버)에서 만들거나 글꼴을 설치하고 만든다
- **fonts_only_in_reference**: 기존 PDF 와 글꼴이 다르다. 같은 원인인지 확인한다
- **overfull_over_5pt**: 글이나 표가 단 밖으로 나갔다. 이미지로 확인한다

마지막으로 `--render` 로 만든 이미지를 연다. 첫 쪽, 그림과 표가 있는 쪽, 본문 마지막 쪽은 반드시 본다. 표가 잘리거나 그림이 겹치는 문제는 로그에 나오지 않는다.
