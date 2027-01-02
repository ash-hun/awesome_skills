# Remotion 방식

Remotion 은 React 컴포넌트를 프레임마다 그려 영상으로 만든다. 코드는 쉽게 돌아가지만, 기본값대로 쓰면 일정한 속도의 움직임, 투명도만 바뀌는 등장, 한꺼번에 나타나는 요소, 단색 배경이 나와 싸구려로 보인다. 아래 규칙이 그것을 막는다.

함께 읽을 것: 부품 코드는 `remotion-patterns.md`, 색과 글자와 소리는 `design.md`.

## 사용 조건

Remotion 은 개인, 직원 3명 이하 회사, 비영리 단체만 무료다. 그보다 큰 회사의 업무용 영상이면 회사 라이선스가 필요하다(평가 목적은 무료). 회사 일로 보이면 승인 질문에 이 사실을 한 줄로 쓴다. 회사 라이선스가 없으면 직접 렌더를 대신 제안한다.

## 움직임 규칙

1. `interpolate()` 에는 항상 easing 과 양쪽 `clamp` 를 준다. 등장은 `spring()` 을 먼저 고려한다.
2. 등장할 때 두세 속성을 함께 움직인다(투명도, 위치, 크기). 투명도만 바꾸지 않는다.
3. 목록, 단어, 카드는 3~6프레임씩 어긋나게 등장시킨다.
4. 퇴장도 움직인다. 등장(약 20프레임)보다 빠르게 약 10프레임으로 한다.
5. 장면마다 다섯 층을 쌓는다. 아래부터 움직이는 배경, 이미지와 영상, 그래픽과 글자, 색 보정, 그레인과 비네트.
6. 정지 이미지는 천천히 확대하거나 민다. 영상 파일은 `<Video>` 가 아니라 `<OffthreadVideo>` 로 넣는다.
7. 2초 넘게 화면에 있는 요소는 미세하게 움직인다. 단, 강조 직후의 15~20프레임 정지는 지킨다.
8. 시간은 `useVideoConfig()` 의 `fps` 로 계산한다.
9. 색, easing, spring, 글꼴은 `theme.ts` 한 곳에 둔다.

브랜드 지침이나 사용자의 취향이 다섯 층, 그레인, 어두운 배경과 맞지 않으면 그쪽을 따른다. 공공기관 설명 영상에 필름 그레인은 어울리지 않는다.

## 만들기

기존 프로젝트면 `src/` 를 먼저 다 읽고 그 구조와 테마를 따른다. 요청받지 않은 장면까지 규칙에 맞춰 고치지 않는다.

새 프로젝트:

```bash
mkdir -p 이름/src 이름/public && cd 이름 && npm init -y
npm install --no-audit --no-fund remotion @remotion/cli @remotion/google-fonts react react-dom typescript @types/react
# 쓸 때만: @remotion/transitions @remotion/motion-blur @remotion/captions
cp <스킬 폴더>/assets/theme.ts src/theme.ts               # 색을 브랜드에 맞춘다
node <스킬 폴더>/assets/gen-sfx.mjs public/sfx <영상 길이 초>   # whoosh, pop, tick, bass, pad
```

`@remotion/*` 패키지는 모두 `remotion` 과 같은 버전이어야 한다.

구성: `src/index.ts`(registerRoot), `src/Root.tsx`(길이, fps, 크기), `src/scenes/*.tsx`, `src/components/*.tsx`. 사용자 파일은 `public/` 에 복사하고 `staticFile()` 로 읽는다. 한 파일에 몰아 쓰면 장면 하나를 고칠 때마다 전체를 다시 읽게 된다.

글꼴은 `theme.ts` 가 Noto Sans KR 을 불러온다. 다른 글꼴로 바꾸면 그 글꼴도 `@remotion/google-fonts` 나 `@font-face` 로 불러온다. 이름만 적으면 오류 없이 시스템 글꼴로 그려진다. 한글 문장에는 `wordBreak: "keep-all"` 을 준다.

## 기존 영상 고치기

1. `ffprobe` 로 길이, fps, 크기, 회전 정보를 확인하고 컴포지션을 그 값에 맞춘다.
2. 원본을 `public/` 에 복사해 `<OffthreadVideo src={staticFile("clip.mp4")} />` 로 맨 아래에 두고, 그래픽과 보정을 위에 쌓는다. 원본 파일은 고치지 않는다.
3. 말 자막은 단어별 시각이 있어야 맞는다. 사용자가 SRT 나 대본을 주지 않았으면 Whisper 로 뽑는다. 모델을 내려받아야 하면 크기를 알린다. 부품은 `remotion-patterns.md` 17번이다.

## 렌더와 확인

렌더하기 전에 정지 화면부터 본다. 전체 렌더보다 훨씬 빨리 문제를 찾는다.

```bash
npx tsc --noEmit --jsx react-jsx --skipLibCheck --esModuleInterop --moduleResolution bundler --module esnext --target es2022 src/index.ts
for f in 15 45 90 140; do npx remotion still src/index.ts <컴포지션> out/check_$f.png --frame $f --scale 0.5 --overwrite; done
npx remotion render src/index.ts <컴포지션> out/이름.mp4 --codec h264 --crf 17 --overwrite
```

장면마다 등장 중, 정지, 퇴장 중 프레임이 하나씩은 들어가게 고른다. 완성본에서도 확인한다.

```bash
ffmpeg -v error -y -i out/이름.mp4 -vf "fps=8/<길이 초>,scale=480:-2,tile=4x2" -frames:v 1 out/sheet.jpg
ffprobe -v error -show_entries stream=codec_type,width,height,nb_frames,duration -of compact out/이름.mp4
ffmpeg -v info -i out/이름.mp4 -af volumedetect -vn -f null - 2>&1 | grep max_volume   # -91 dB 면 무음
```

자주 나오는 문제:

- 큰 글자 사이 간격이 거의 없음: `gap` 을 `em` 으로 주면 부모의 글자 크기(보통 16px)로 계산된다. `px` 로 준다.
- 글자가 잘리거나 화면 끝에 닿음. 세로 영상은 위아래를 앱 화면이 가리므로 중요한 글자는 가운데 75% 안에 둔다.
- 등장 전이나 퇴장 후에 요소가 보임: `clamp` 누락.
- 이모지가 색을 깨뜨림: 이모지는 테마 색을 따르지 않는다. 도형이나 SVG 로 그린다.
- 끝에 빈 화면: 컴포지션의 `durationInFrames` 가 장면 길이의 합과 다르다. 전환을 쓰면 겹친 만큼 짧아진다.
- 고쳤는데 그대로임: `--overwrite` 가 빠져 옛 파일을 보고 있다.

Remotion 은 처음 렌더할 때 전용 브라우저를 내려받는다. 실패하면 `--browser-executable=<Chrome Headless Shell 경로>` 를 준다.
