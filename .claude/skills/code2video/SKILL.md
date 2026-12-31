---
name: code2video
description: 장면을 말로 설명하면 이 Mac의 Code2Video harness(~/c2v-mac)로 실사풍 3D 영상 한 샷을 제작하고, 완성본을 ~/Movies/code2video 에 저장한다. Codex 와 Claude 사용량을 많이 쓰므로 사용자가 /code2video 로 직접 부를 때만 쓴다.
argument-hint: "[장면 설명] [길이 2~8초] [540p|1080p] | status 이름 | stop 이름"
license: MIT AND Apache-2.0
disable-model-invocation: true
---

# code2video

입력: $ARGUMENTS

장면 설명을 받아 여러 모델 세션이 기획, 제작, 비교, 수정을 거쳐 영상을 만들게 한다. 모든 일은 `~/c2v-mac/run-scene.sh` 가 한다.
이 스크립트는 Docker, 키체인, `~/c2v-mac`, `~/Movies` 를 쓰므로 Bash 샌드박스 안에서는 실패한다. 권한 검사가 실행을 거부하면 우회하지 말고 사용자에게 `! <명령>` 으로 직접 실행해 달라고 한다.

## 설치 확인

`~/c2v-mac/run-scene.sh` 가 없으면 먼저 설치한다. Apple silicon Mac, Docker Desktop, 여유 공간 15GB, ChatGPT 계정으로 로그인한 Codex CLI, 로그인한 Claude Code 가 필요하다. 무엇을 내려받는지(NVlabs/nanolize 의 harness, Blender 4.5.17, Docker 이미지 약 5GB) 알리고 승인받은 뒤 실행한다.

```bash
bash <이 SKILL.md 가 있는 폴더>/scripts/install.sh   # 몇 분 걸린다. 토큰을 쓰지 않는다
~/c2v-mac/check.sh                                    # 약 1분. 토큰을 쓰지 않는다. CHECK PASS 가 나와야 한다
```

설치할 때의 `CLAUDE_CONFIG_DIR`, `CODEX_HOME` 이 `~/c2v-mac/logins.json` 에 기록되고, 제작에는 그 계정의 사용량을 쓴다. 계정이 여러 개면 어느 계정인지 사용자에게 확인한다. 전체 과정을 모델 없이 시험하려면 `~/c2v-mac/smoke.sh`(약 13분)를 실행한다.

로그인은 갱신용 토큰을 비운 사본이 `~/c2v-logins` 와 장면의 작업 폴더에 남는다. 처음 제작하기 전에 이 사실을 알린다.

## 입력에 따라

- `status 이름`: `run-scene.sh status 이름` 을 실행하고 상태를 짧게 알린다.
- `stop 이름`: `run-scene.sh stop 이름`. 멈춘 장면은 `run-scene.sh start 이름 --go` 로 이어진다. 이어서 하면 사용량을 더 쓰므로 AskUserQuestion 으로 지금까지 끝난 단계와 남은 시간, 추가 비용(추정)을 알리고 승인받는다.
- 2D, 모션 그래픽, 설명 영상: 이 스킬의 대상이 아니라고 알린다.
- 장면 설명: 아래 "제작 순서".
- 비어 있으면 어떤 장면을 만들지 묻는다.

## 제작 순서

1. **장면 설명서 작성.** 스크래치패드에 영어로 `brief.md` 를 쓴다. `~/c2v-mac/harness-metal/examples/minimal/brief.md` 의 구성을 따른다: 제목과 한 줄 요약, 무엇이 있고 무슨 일이 일어나는지, **What counts.**(실제처럼 보여야 하는 것), **The picture.**(카메라, 빛), **Sound.** Format 단락은 쓰지 않는다. 스크립트가 붙인다.
   - 사용자가 말한 것은 모두 담고, 정하지 않은 것은 장면에 맞게 정한다.
   - 한 장소, 끊지 않는 한 샷, 주된 움직임 하나로 쓴다. 소리는 장소의 분위기 소리만 나오고 화면의 동작과 정확히 맞지는 않는다.
   - 사용자가 두 샷 이상, 8초 초과, 4K, 대사, 실존 인물이나 상표를 원하면 이 스킬로는 만들지 못한다고 말하고 한 샷으로 줄인 안을 낸다.
2. **설정 생성.** 이름은 영문 소문자, 숫자, `-` 로 30자 이내.

   ```bash
   ~/c2v-mac/run-scene.sh new 이름 /절대경로/brief.md --seconds 4 --size 960x540
   ```

   기본값은 4초, 960x540 이다. 길이는 2~8초, 크기는 `960x540` 이나 `1920x1080`.
3. **승인. 건너뛰지 않는다.** 반드시 AskUserQuestion 도구로 묻는다. 대화 문장으로 묻는 것으로 대신하지 않고, 사용자가 "바로 만들어줘"라고 했어도 묻는다. 스킬을 불렀다는 것만으로는 승인이 아니다.
   - 질문 본문에 다음을 모두 쓴다: 장면 한 줄 요약, 길이와 크기, **예상 소요 시간**, **예상 비용**(API 단가 환산이며 Codex 와 Claude 구독 사용량에서 차감된다는 점), 실행 중 사용량 상한이 없다는 점. 시간과 비용은 2번 명령이 출력한 `ESTIMATE` 줄의 값을 그대로 쓰고 직접 지어내지 않는다.
   - `ESTIMATE` 줄에 `NOT MEASURED` 가 있으면 측정한 적 없는 추정이고 더 들 수 있다고 질문에 함께 쓴다.
   - 선택지는 "제작 시작"(설명에 시간과 비용을 다시 쓴다), "장면이나 설정 수정", "취소" 세 가지다.
   - 질문 예: "돌길 웅덩이의 종이배, 4초, 960x540 영상을 제작할까요? 예상 시간 80~110분, 예상 비용 약 64~110달러 상당(Codex, Claude 구독 사용량에서 차감). 실행 중 사용량 상한은 없습니다."
   - "제작 시작"을 고른 경우에만 4번으로 간다. 수정이면 새 이름으로 1번부터 다시 하고 다시 묻는다. 답을 받지 못하면 시작하지 않는다.
4. **시작.** 승인을 받으면 실행한다. Docker 가 꺼져 있으면 Docker Desktop 을 켜 달라고 한다. 로그인이 짧게 남았다고 나오면 그 안내를 그대로 전한다.

   ```bash
   ~/c2v-mac/run-scene.sh start 이름 --go
   ```

5. **기다림.** `~/c2v-mac/run-scene.sh wait 이름` 을 백그라운드로 실행한다. 장면이 끝나면 돌아온다. 그동안 반복해서 확인하지 않는다. 사용자에게는 이 Mac 을 끄거나 덮개를 닫지 말고, 이 Mac 의 Claude Code 를 켜 두라고 알린다(Claude 로그인을 이 앱이 갱신한다). 제작은 이 세션을 닫아도 계속되고, 완성본도 저절로 복사된다.
6. **확인과 보고.** 끝나면 `wait` 가 상태와 `film:` 경로를 출력한다.
   - `finished`: `ffprobe` 로 길이와 프레임 수를 확인하고, `ffmpeg` 로 여섯 장면을 뽑아 직접 본다. `~/c2v-mac/work/이름/exp/c2vruns/pool/scene/film/delivery.json` 이 있으면 빠진 것이 적혀 있으니 함께 알린다. 영상 경로와 여는 명령 `open 경로`, 걸린 시간, 화면에서 본 문제를 보고한다. 소리는 들을 수 없으니 사용자에게 확인을 부탁한다.
   - `failed`, `waits for a person`: 적힌 이유와 `~/c2v-mac/work/이름/scene.log` 의 마지막 부분을 읽고 원인을 알린다. 다시 실행하려면 3번처럼 AskUserQuestion 으로 시간과 비용을 알리고 승인받는다.

## 저장 위치

- 완성본: `~/Movies/code2video/이름.mp4` (1920x1080. 540p 로 만들었으면 확대한 것이다). 같은 이름이 있으면 `이름-2.mp4` 로 저장하고 덮어쓰지 않는다.
- 다른 폴더를 원하면 `start` 앞에 `C2V_OUT=/절대경로` 를 붙인다.
- 작업 파일: `~/c2v-mac/work/이름` (장면당 약 1GB). 삭제는 사용자가 요청할 때만 한다. 이 안의 `homes` 에는 로그인 사본이 있을 수 있으니 공유하지 않는다.

장면은 한 번에 하나만 돌아간다.

## 구성과 출처

- `scripts/install.sh` 가 나머지 스크립트를 `~/c2v-mac` 에 복사하고 harness, Blender, Docker 이미지를 준비한다. 스크립트를 고쳤으면 다시 실행해 반영한다.
- 노드와 모델 세션은 권한을 줄인 Docker 컨테이너에서 돌고, 바깥으로는 `api.anthropic.com`, `api.openai.com`, `chatgpt.com` 만 연결된다. 최종 프레임은 Mac 의 Blender 가 Metal 로 렌더한다.
- harness 는 [NVlabs/nanolize](https://github.com/NVlabs/nanolize)(Apache-2.0)의 `nano-code2video/harness` 다. 이 폴더에는 원본이 없고 macOS 용 변경분 `scripts/harness.patch` 만 있다. 바꾼 파일은 `NOTICE` 에 있다.
