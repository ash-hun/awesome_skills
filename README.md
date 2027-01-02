<div align="center">

# Awesome Skills

A curated collection of Claude Code skills, installable system-wide with a single command.

[![skills](https://img.shields.io/badge/skills-12-8A2BE2?style=flat)](.claude/skills) [![contributors](https://img.shields.io/github/contributors/ash-hun/awesome_skills?style=flat&logo=github&color=blue)](https://github.com/ash-hun/awesome_skills/graphs/contributors) [![forks](https://img.shields.io/github/forks/ash-hun/awesome_skills?style=flat&logo=github&color=blue)](https://github.com/ash-hun/awesome_skills/network/members) [![stars](https://img.shields.io/github/stars/ash-hun/awesome_skills?style=flat&logo=github&color=yellow)](https://github.com/ash-hun/awesome_skills/stargazers) [![issues](https://img.shields.io/github/issues/ash-hun/awesome_skills?style=flat&logo=github&color=red)](https://github.com/ash-hun/awesome_skills/issues) [![last commit](https://img.shields.io/github/last-commit/ash-hun/awesome_skills?style=flat&logo=github)](https://github.com/ash-hun/awesome_skills/commits/main) [![license](https://img.shields.io/github/license/ash-hun/awesome_skills?style=flat&color=green)](LICENSE)

</div>

---

## 무엇인가

[Claude Code](https://claude.com/claude-code)에서 쓰는 **Custom Skill** 을 모아둔 저장소다. 설치하면 어느 디렉토리에서 Claude Code를 열든 모든 스킬이 로드된다.

각 스킬은 `SKILL.md` 를 라우터로 두고 상세 절차를 `references/` 에 둔다. 트리거될 때 읽히는 건 `SKILL.md` 뿐이고 참조 문서는 필요한 때만 읽는다.

**요구사항**: macOS 또는 Linux, `git`, `bash`, 설치된 Claude Code.

---

## 설치

```bash
curl -fsSL https://raw.githubusercontent.com/ash-hun/awesome_skills/main/install.sh | bash
```

1. 저장소를 `~/.awesome-skills` 에 클론한다. 이미 있으면 최신 커밋으로 갱신한다.
2. 각 스킬을 `~/.claude/skills/<name>` 으로 심볼릭 링크한다.
3. 관리 명령어를 `~/.local/bin/awesome-skills` 에 설치한다.

설치 후 Claude Code를 재시작해야 스킬이 목록에 잡힌다. 실제 파일은 클론 한 곳에만 있고 `~/.claude/skills` 에는 링크만 놓이므로, 클론에서 고친 내용은 곧바로 전역에 반영된다.

### 관리 명령어

| 명령 | 동작 |
|---|---|
| `awesome-skills link` | 심볼릭 링크를 만들거나 갱신한다 |
| `awesome-skills update` | 최신 커밋을 받아온 뒤 다시 링크한다 |
| `awesome-skills list` | 스킬별 링크 상태를 출력한다 |
| `awesome-skills uninstall [--purge]` | 이 도구가 만든 링크만 제거한다. `--purge` 는 클론까지 지운다 |
| `awesome-skills brief [on\|off\|status]` | `humanism_talk` 의 `brief` 모드를 모든 세션에 적용하거나 해제한다 |

모든 명령은 여러 번 실행해도 결과가 같다.

<details>
<summary>brief 모드 항상 켜기</summary>

```bash
awesome-skills brief on
```

`~/.claude/settings.json` 에 `SessionStart` 와 `PostCompact` 훅을 등록해서, 세션이 시작될 때와 컨텍스트가 압축된 뒤에 `humanism_talk/references/brief.md` 의 규칙을 주입한다. 기존 설정과 다른 훅은 그대로 둔다. `jq` 가 필요하다. 설치 스크립트는 이 명령을 자동으로 실행하지 않는다.

| 끄는 방법 | 범위 |
|---|---|
| `awesome-skills brief off` | 훅 자체를 제거 |
| `<project>/.claude/humanism_talk.off` 파일 생성 | 그 프로젝트에서만 무시 |
| `~/.claude/humanism_talk.off` 파일 생성 | 훅은 두고 전역으로 무시 |
| 세션에서 `"stop caveman"`, `"normal mode"`, `/humanism_talk off` | 그 세션에서만 해제 |

</details>

<details>
<summary>이름이 겹칠 때, 설정 파일, 환경 변수</summary>

**이름이 겹칠 때**: `~/.claude/skills/<name>` 에 실제 디렉토리가 이미 있으면 그 스킬은 건너뛰고 목록을 출력한다. 직접 만든 전역 스킬을 덮어쓰지 않기 위해서다. 저장소 쪽을 쓰려면 그 디렉토리를 옮긴 뒤 `awesome-skills link` 를 다시 실행한다. `uninstall` 도 링크가 `~/.awesome-skills` 안을 가리킬 때만 지운다.

**설정 파일**: 설치 스크립트는 `~/.claude/settings.json` 을 건드리지 않는다. 이 저장소의 `.claude/settings.json` 에 등록된 [obra/superpowers](https://github.com/obra/superpowers) 플러그인을 쓰려면 Claude Code에서 직접 마켓플레이스를 추가한다.

**환경 변수**

| 변수 | 기본값 | 용도 |
|---|---|---|
| `AWESOME_SKILLS_HOME` | `~/.awesome-skills` | 클론 위치 |
| `AWESOME_SKILLS_BRANCH` | `main` | 추적할 브랜치 |
| `AWESOME_SKILLS_BIN` | `~/.local/bin` | CLI 설치 위치 |
| `AWESOME_SKILLS_REPO` | 이 저장소의 GitHub URL | 클론할 원격 (포크에서 쓸 때) |
| `CLAUDE_CONFIG_DIR` | `~/.claude` | Claude Code 설정 디렉토리 |

</details>

---

<!-- skills:start -->
## 설치된 스킬

| 스킬 | 호출 | 한 줄 요약 | 출처 |
|---|---|---|---|
| [`common`](.claude/skills/common/SKILL.md) | `/common [create\|eval\|describe\|docs]` | 스킬 자체를 만들고 검증하고 문서화하는 메타 스킬 | [anthropics/skills](https://github.com/anthropics/skills) + 이 저장소 |
| [`humanism_talk`](.claude/skills/humanism_talk/SKILL.md) | `/humanism_talk [brief\|grill\|ask <작업>\|aar [decision <주제>]\|off]` | 대화 규율. 시작 전 계획을 라운드로 캐묻고, 진행 중 응답을 압축하고, 끝난 뒤 회고해 교훈은 규칙 파일에, 결정은 ADR 로 남긴다 | [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) + [mattpocock/skills](https://github.com/mattpocock/skills) + [coopersimson96/aar-loop](https://github.com/coopersimson96/aar-loop) + [adr/madr](https://github.com/adr/madr) |
| [`dev_principle`](.claude/skills/dev_principle/SKILL.md) | `/dev_principle [refactor\|review\|audit\|debt\|docs\|handoff]` | 절대 개발 원칙. 기획, 아키텍처, 구현 순서와 코드, 테스트, 문서, 보안 규칙을 강제하고 리팩토링 모드를 포함한다 | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) + [mattpocock/skills](https://github.com/mattpocock/skills) + [CodeGuard](https://github.com/cosai-oasis/project-codeguard) + [agamm/claude-code-owasp](https://github.com/agamm/claude-code-owasp) + 이 저장소 |
| [`msg_check`](.claude/skills/msg_check/SKILL.md) | `/msg_check` | 커밋, PR, 진행 보고 문안을 네 기준으로 검수하고 수정안을 낸다 | 이 저장소 |
| [`research_kit`](.claude/skills/research_kit/SKILL.md) | `/research_kit` | 가설 하나를 조사, 설계, 검증, 평가, 판단 다섯 단계로 확인하고 고정 템플릿의 실험 보고서를 낸다 | 이 저장소 + Anthropic `deep-research` |
| [`paper_write`](.claude/skills/paper_write/SKILL.md) | `/paper_write` | 실험 결과를 논문 원고로 쓴다. contribution 승인이 먼저고, TeX 컴파일, claude 와 codex 모의심사, 윤문, 투고 점검까지 잇는다 | 이 저장소 |
| [`circular-grid-logo`](.claude/skills/circular-grid-logo/SKILL.md) | `/circular-grid-logo` | 원형 컨스트럭션 그리드로 로고, 엠블럼, 워드마크를 설계하고 SVG, PNG, 파비콘으로 내보낸다 | 이 저장소 |
| [`blueprint`](.claude/skills/blueprint/SKILL.md) | `/blueprint` | 아키텍처, 인프라 IN/OUT 흐름, 시퀀스, 담당 조직별 관계도, ERD, 상태도, 클래스도를 모델 하나에서 그리고, 빠진 담당, 포트, 실행 위치를 그림에 드러낸다 | 이 저장소 + [kieler/elkjs](https://github.com/kieler/elkjs) + [meta/astryx](https://github.com/meta/astryx) |
| [`create_video`](.claude/skills/create_video/SKILL.md) | `/create_video [영상 설명]` | 모션 그래픽과 자막은 Remotion, 절차적 영상은 직접 렌더, 실사 3D 한 샷은 Code2Video harness 로 만든다. 방식을 고르고 승인받은 뒤 제작하고, 프레임을 확인해 mp4 로 낸다 | [NVlabs/nanolize](https://github.com/NVlabs/nanolize) + [haidrrrry/claude-remotion-skill](https://github.com/haidrrrry/claude-remotion-skill) + 이 저장소 |
| [`convert_ppt`](.claude/skills/convert_ppt/SKILL.md) | `/convert_ppt` | 이미지나 PDF 슬라이드를 편집 가능한 pptx 로 똑같이 다시 그리고, 새 pptx 를 만들고, 기존 pptx 와 템플릿을 고친다 | 이 저장소, Anthropic `pptx` |
| [`yunmun`](.claude/skills/yunmun/SKILL.md) | `/yunmun` | 이미 쓰인 글을 의미를 바꾸지 않고 읽기 쉽게 다듬는다. 문서 파일은 수치, 링크, 표가 그대로인지 스크립트로 대조한다 | 이 저장소 |

모든 스킬이 대화 문맥에서도 자동으로 잡힌다. `create_video` 는 제작 전에 승인을 받고, 비용이 큰 실사 방식은 예상 시간과 비용을 따로 알린다.

## 스킬 상세

<details>
<summary><code>common</code>: 스킬 라이프사이클</summary>

스킬을 만들고, 검증하고, 트리거 문구를 다듬고, 문서에 올리는 네 단계를 한 흐름으로 잡는다. 각 모드는 끝날 때 다음 단계를 제안한다.

| 모드 | 하는 일 |
|---|---|
| `create` | 의도 파악, 인터뷰, `SKILL.md` 초안, 테스트 케이스 작성 |
| `eval` | 테스트 실행, 채점, 브라우저 뷰어로 사람 리뷰, 개선 루프. 벤치마크는 양쪽 다 돌린 eval 만 짝지어 비교하고 delta 는 항상 스킬 쪽 빼기 기준선, 단일 실행이면 `provisional` 로 표시 |
| `describe` | 트리거 평가 쿼리를 만들어 `description` 을 최적화 |
| `docs` | 이 README 의 카탈로그 구간을 갱신 |

범위 밖: 스킬이 아닌 일반 코드와 문서 작성, `.skill` 패키징.

부속: `references/` 5개, `agents/` 3개, `scripts/` 9개, `assets/` 1개, `eval-viewer/`.

</details>

<details>
<summary><code>humanism_talk</code>: 대화 규율</summary>

말은 줄이고, 구조는 드러내고, 추측은 질문으로 바꾸고, 판단은 근거로 한다.

**`brief`** (기본, 지속 모드): 필러, 인사치레, 헤지를 걷어내고, 실질적인 지시문은 실행 전에 세 요소로 분해해 보여준다.

- **목표**: 그 요청이 이루려는 최종 상태
- **원인과 결과**: 왜 이 상황이고, Claude 가 무엇을 해서 어떻게 되는지. 확인된 사실과 추정을 구분하고, 되돌릴 수 없는 일은 `[비가역]` 표시
- **사용자가 해야 할 액션**: 사용자만 할 수 있는 일. 없으면 "없음"

`[비가역]` 항목이 있으면 원인과 결과에 실패 경로를 한 줄 붙이고, 실행 뒤에도 추정이 남으면 무엇을 보면 다시 판단할지 재검토 조건을 남긴다.

함께 강제하는 태도는 셋이다. 물은 만큼만 답한다. 근거 없이 동의하지 않는다. 긴 대시, 가운뎃점, 지어낸 식별자 같은 말버릇을 쓰지 않는다. 여기에 더해 사용자 메시지의 형태(수정, 승인, 지시어)를 지시로 읽고, 이름을 짓지 않고 가리키며, 다른 프로젝트에 옮겨도 말이 되는 문장을 쓰지 않는다. 부정어, 숫자, 코드, 사용자의 언어는 압축하지 않는다.

여러 단계나 여러 주체가 얽힌 작업은 단계별 책임, 입출력 계약, 블랙박스, 느슨한 결합 순으로 나눠 다루고, 확인되지 않은 전제는 `[가정]`으로 표시한다. 계약 정의와 대역 기반 병렬 작업의 절차는 `references/blackbox_contract.md` 에 있다.

한국어 문장은 번역투, 형식명사 종결, AI 상투구, 비유 직역, 거친 구어 동사를 피한다. 문서나 PR 본문을 쓸 때는 표현 사전과 grep 점검 절차(`references/writing_style.md`)를 따른다.

**`grill`** (단발): 먼저 premortem 으로 계획이 실패했다고 가정하고 원인을 찾아, 아직 내리지 않은 결정을 드러낸다. 그다음 계획과 설계를 design tree 로 매핑하고, 지금 물을 수 있는 질문을 한 라운드에 모아 AskUserQuestion 으로 묻는다. 첫 선택지가 추천 답안이다. 사용자가 합의를 확인하기 전까지 실행하지 않는다.

**`ask`** (단발): 작업 하나를 맡기 전에 의중이 갈리는 지점만 1~4개 묻고, 답을 받으면 바로 실행한다. 기존 `task` 스킬을 합친 것이다.

**`aar`** (단발): 끝난 작업을 After Action Review 네 질문(무엇을 기대했나, 실제로 무엇이 일어났나, 왜 달랐나, 다음엔 무엇을 하나)으로 돌아본다. 대화 기록, 에러, git 이력을 근거로 쓰고, `brief` 의 마무리 블록 "가설 X, 실제 Y" 가 1차 근거다. 나온 것을 교훈과 결정으로 나눈다. 교훈은 다음 세션이 따를 규칙이라 특정 도구, 명령, 파일, 조건이 들어간 것만 남기고 프로젝트 `CLAUDE.md`, 해당 스킬의 `SKILL.md`, Claude Code 메모리 중 범위에 맞는 곳에 넣는다. 별도 LESSONS 파일은 만들지 않는다. 결정은 대안 중 하나를 고르고 무엇을 감수했는가다. 되돌리기 비용이 있고 실제 대안이 있었던 것만 ADR(Architecture Decision Record)로 `docs/decisions/NNNN-제목.md` 에 남긴다. 대안에 "지금대로 둔다"를 넣고, 나쁜 결과와 다시 생각할 조건을 반드시 쓰고, 받아들인 기록은 고치지 않고 새 번호로 대체한다. `aar decision <주제>` 는 회고 없이 결정 하나만 기록한다. 대상 파일과 넣을 문장을 제시하고 승인받은 뒤에만 고친다.

모드는 이어져 있다. `grill` 에서 고른 선택지는 `aar` 의 ADR 후보이고, ADR 의 "확인" 절은 다음 회고의 첫 질문이자 다음 `grill` 의 선행 결정이다.

해제: `/humanism_talk off`, `"stop caveman"`, `"normal mode"`.

범위 밖: 프로덕션 장애의 공식 포스트모템 문서, 코드 리뷰, 아직 정하지 않은 안의 RFC.

부속: `references/` 3개, `assets/` 1개(ADR 양식), `evals/`.

</details>

<details>
<summary><code>dev_principle</code>: 절대 개발 원칙</summary>

코드를 짓고 고치는 모든 작업에 적용한다. "~ 만들거야" 같은 개발 착수 선언에 자동으로 켜진다. 옛 `develop_rule` 과 `refactoring_service` 를 합친 스킬이다.

1. 기획과 기능 정의(`docs/features.md` 초안)를 승인받는다
2. 아키텍처(디렉토리 트리, 기능별 atomic 모듈과 파이프라인)를 승인받는다
3. 하위 모듈을 구현한다. 이 단계에서는 묻지 않고 갈린 지점을 끝에 모아 보고한다

| 영역 | 규칙 |
|---|---|
| 코드 | 층 구조와 단방향 의존, `<대상>_<역할>.py`, 길이순 import, 타입 힌트, 기능 단위 객체화(추상 클래스 금지), 최대 2줄 모듈 docstring, 멱등성, 패키지 관리는 uv, 환경 관리는 Docker Compose |
| 슬롭 금지 | 지워도 깨지지 않는 코드를 넣지 않는다. 파사드 잔재와 호환 별칭, 일회용 구조, 중복 검사, 변경 감지 테스트, 딕셔너리 곁가지, 과정 주석, 유의어 사전식 이름. 리팩토링에서는 기존 슬롭을 계획에 올려 지운다 |
| 로깅 | `common/logger.py` 의 structlog 커스텀 로거. 개발은 rich, 운영은 JSON, 비밀값 마스킹 |
| 에이전트 | LangGraph 만. Deepagents 금지. checkpointer, `thread_id`, `recursion_limit` |
| 테스트 | `tests/unit/test_{기능명}_{모듈명}.py`, `tests/integ/test_{기능명}.py`. 외부 API 는 항상 mock. 주석과 분량 최소 |
| 문서 | `docs/features.md`, `docs/api_spec.md`, 화면이 있으면 `docs/view_spec.md`. 작업마다 갱신 |
| 보안 | XSS, 인젝션, 비밀값, SSRF, 공급망, Docker, 프롬프트 인젝션 점검표 |
| 크리티컬 포인트 | 작업마다 API 부하, 자원 점유, 보안, 구조 효율을 점검하고 보고 |

| 단발 모드 | 하는 일 |
|---|---|
| `refactor [설계문서]` | 기존 서비스를 동작 변경 없이 리팩토링. 계획 승인, 특성 테스트, `docs/refactoring/` 변경 문서 |
| `review`, `audit` | diff 또는 저장소 전체의 과잉설계와 슬롭 찾기 |
| `debt` | `ponytail:` 과 `idempotent:` 마커 장부 |
| `docs` | 문서 3종 생성과 갱신 |
| `handoff` | 대화를 인수인계 문서로 압축 |

처음 켤 때 원칙 카드를 프로젝트의 `CLAUDE.md` 에 마커로 고정한다. 예전 `develop_rule` 카드가 있으면 교체한다.

부속: `references/` 16개, `assets/` 6개(로거 템플릿 포함), `evals/`.

</details>

<details>
<summary><code>msg_check</code>: 작업 메시지 검수</summary>

커밋 메시지, PR 제목과 본문, 진행 보고를 맥락 없이 빠르게 읽는 독자 입장에서 검수한다. 사용자가 쓴 문안이 입력이고 지적 사항과 수정안이 출력이다.

| 기준 | 보는 것 |
|---|---|
| 가시성 | 첫 줄만 읽어도 무엇을 했는지 알 수 있는가 |
| 자연스러운 한국어 | "~를 진행했습니다", "~되어지다" 같은 번역투 |
| 과잉 설명 | 작업 내용, 결과, 특이사항 셋만 남았는가 |
| 지칭 표현 | "그거", "해당 부분"을 독자가 알아볼 이름으로 |

수정안은 원문에 없는 사실을 채우지 않는다. 커밋과 PR 은 AskUserQuestion 으로 승인받은 뒤에만 실행한다.

범위 밖: 초안 작성, 코드 리뷰, 이슈와 릴리스 노트.

부속: `references/` 4개, `evals/`.

</details>

<details>
<summary><code>research_kit</code>: 가설 하나를 실험으로 검증하는 키트</summary>

가설을 입력으로 받아 다섯 단계를 거치고, "이 결과를 본 연구에 쓸 수 있는가"에 답한다. 사용자가 있는 단계부터 시작하고 산출물은 `research/<slug>/` 에 모은다. 연구 하나 아래 실험이 여러 개 달리고 보고서는 연구 단위로 하나다.

| 단계 | 산출물 | 핵심 |
|---|---|---|
| 조사 | `survey.md` | 가설을 지지하거나 반박하는 보고, 가져다 쓸 자원, 동향, 방향 제안. light(기본, 직접 검색) 또는 full(조사 서브에이전트 병렬) |
| 설계 | `design.md` | 실험 목록(목표 한 문장, 바꾸는 것 하나, 고정하는 것), 평가 기준마다 출력 형식, 산출 규칙, 신뢰 근거 한 줄, 임계값 |
| 검증 | `experiments/<exp-id>/` | 모듈 또는 노트북, seed 고정, 진행바, 항목 단위 `metrics.jsonl`, 실행 카드, figure |
| 평가 | `evaluation.md` | 설계한 기준을 그대로 적용. 기준이 정확히 충족되지 않으면 멈추고 사용자 확인. seed 분산 표기, 통계 검정 없음 |
| 판단 | `decision.md`, `report.md` | 채택, 조건부 채택, 기각, 판정 불가. 보고서는 metainfo 표, 개요, 실험내용(목표, 변인 통제, 결과와 figure, 결론), 결론 고정 템플릿 |

가설 수립은 범위 밖이다. 숫자는 실행 결과나 출처 있는 문헌에서만 나온다.

</details>

<details>
<summary><code>paper_write</code>: 실험 결과를 논문으로</summary>

`research_kit` 의 보고서나 임의의 실험 폴더를 받아 LaTeX 원고를 쓴다. contribution 을 사용자가 승인하기 전에는 원고의 글을 쓰지 않는다. 승인 뒤 contribution 이 바뀌면 다시 승인받는다.

| 단계 | 핵심 |
|---|---|
| contribution 확정 | 후보마다 근거 파일, 선행 연구와의 차이, 예상 반론. `check_gate.py` 가 승인 기록을 확인 |
| 주장과 수치 연결 | 주장별 허용 표현, 결과 파일에서 만든 표와 매크로 |
| 초안 | 방법과 결과부터, 초록은 마지막 |
| 컴파일 | 임시 사본에서 빌드. `tectonic` 이 없으면 설치하고, 실패하면 `latexmk`. 글꼴 대체, 끊긴 인용, 본문 쪽수 점검 |
| 모의심사 | `claude` 와 `codex` CLI 가 서로 모르게 심사. 원고 전송 동의가 있어야 실행 |
| 윤문 | 수치, 인용, 수식, 한정어를 보존했는지 전후 비교 |
| 투고 점검 | 남은 TODO, 익명성, 인용, 손으로 쓴 숫자 |

`codex` 는 사용자가 설치하고 로그인해야 한다. 없으면 `claude` 단독 심사로 표시한다. 쪽수와 글꼴 점검에는 poppler 가 필요하다.

범위 밖: 새 실험, 학회 시스템 제출, 다른 사람의 논문 심사.

부속: `references/` 8개, `scripts/` 5개, `assets/` 4개, `evals/`.

</details>

<details>
<summary><code>circular-grid-logo</code>: 원형 그리드 로고 설계</summary>

로고의 곡선과 꼭짓점을 원 3~5종으로 규정하고, 좌표를 계산으로 확정해 SVG 로 그린다. 구성도에는 실제로 형태를 결정한 원만 표시한다.

| 구성 방식 | 쓰는 경우 |
|---|---|
| 원호형 | 부드럽고 기하학적인 워드마크, 소문자 |
| 각진형 | 날카로운 엠블럼, 문장, SF 분위기 |

산출물은 로고 본체, 컨스트럭션 그리드, 어두운 배경용과 밝은 배경용, 정사각형 심볼, 파비콘이다. 참고 이미지에서는 분위기만 가져오고 기존 로고를 옮기지 않는다.

PNG 출력에는 `rsvg-convert`, ICO 출력에는 Pillow 가 필요하다.

</details>

<details>
<summary><code>blueprint</code>: 빠진 것이 보이는 설계도</summary>

프로젝트에서 사실을 찾아 JSON 모델로 적고, 그 모델에서 여러 그림을 뽑는다. 찾지 못한 값은 그리기 전에 묻고, 그래도 모르면 미정이나 추정으로 표시한다.

| 뷰 | 답하는 질문 |
|---|---|
| `structure` | 무엇이 어디에 있고 무엇을 주고받나. 러프와 상세, 담당 조직별 묶음, 호출 순서 번호 |
| `flow` | 무엇이 들어오고 나가며 어느 포트를 열어야 하나 |
| `sequence` | 이 기능은 누가 누구를 어떤 순서로 부르나 |
| `erd` | 어떤 데이터가 어느 DB 에 있고 무엇으로 이어지나. FK 제약과 논리 참조를 구분한다 |
| `state` | 상태는 언제 누가 바꾸나. 빠져나갈 수 없는 상태를 드러낸다 |
| `class` | 이 코드를 바꾸면 어느 클래스가 걸리나 |

`scripts/blueprint.mjs` 의 명령은 `context`(읽을 파일 찾기), `questions`(물을 빈칸), `check`(모순과 누락 검사), `build`(SVG 와 `index.html` 생성) 넷이다. 모델은 `docs/blueprint/model/`, 그림은 `docs/blueprint/out/` 에 둔다. `--strict` 를 켜면 미정이나 추정이 남았을 때 종료 코드 2 로 끝난다.

Node.js 18.17 이상이 필요하다. 설치할 패키지는 없다.

범위 밖: 타임라인, 간트, 트리, 코드 의존 분석, 숫자 차트, 화면 시안, 실제 코드나 인프라와 모델이 같은지에 대한 증명.

부속: `references/` 5개, `scripts/`(외부 코드는 `scripts/vendor/`), `assets/` 2개, `evals/`.

</details>

<details>
<summary><code>create_video</code>: 말로 설명한 영상을 mp4 로</summary>

| 방식 | 만드는 영상 | 필요한 것 |
|---|---|---|
| Remotion | 로고, 인트로, 릴스, 홍보와 설명 영상, 기존 영상에 자막과 그래픽 | Node.js. 직원 4명 이상 회사의 업무용은 [Remotion 회사 라이선스](https://www.remotion.dev/license) |
| 직접 렌더 | 셰이더, Three.js, Blender, 파이썬, C++ 로 그리는 절차적 영상 | 고른 도구와 ffmpeg |
| 실사 harness | 사진 같은 3D 한 샷, 2~8초, 960x540 또는 1920x1080 | Apple silicon Mac, Docker Desktop, 여유 공간 15GB, 로그인한 Codex CLI 와 Claude Code |

1. 요청에 맞는 방식을 고르고 길이, 크기, 소리를 한 번에 물어 승인받는다
2. 제작하고, 주요 프레임을 뽑아 눈으로 확인해 고친다
3. 완성본을 `~/Movies/code2video/<이름>.mp4` 로 저장한다

실사 harness 는 [NVlabs/nanolize](https://github.com/NVlabs/nanolize) 의 Code2Video harness 를 Slurm 과 NVIDIA GPU 없이 Mac 한 대에서 돌린다. 실측 한 건(M4 Pro, 4초, 960x540)은 91분, API 단가 환산 약 64달러였다. 구독 사용량에서 차감되고 실행 중 상한은 없어서 예상 시간과 비용을 알리고 승인받는다. 처음 쓸 때 `scripts/install.sh` 로 `~/c2v-mac` 에 설치한다. 갱신용 토큰을 비운 로그인 사본이 `~/c2v-logins` 와 장면의 작업 폴더에 남는다.

범위 밖: 웹 화면의 CSS 애니메이션, 영상 형식 변환, 영상 요약.

부속: `references/` 11개, `assets/` 3개, `scripts/`, `evals/`, `NOTICE`, 라이선스 2개.

</details>

## 디렉토리 구조

```
awesome_skills/
├── install.sh                     # 부트스트랩 (클론 또는 갱신 후 링크)
├── bin/awesome-skills             # link / update / list / uninstall / brief
├── hooks/inject-brief.sh          # SessionStart, PostCompact 에 brief 규칙 주입
└── .claude/
    ├── settings.json              # 마켓플레이스, 플러그인 활성화
    └── skills/
        ├── common/                # SKILL.md + references(5) + agents(3) + scripts(9) + assets(1) + eval-viewer
        ├── humanism_talk/         # SKILL.md + references(4) + assets(1) + evals + README.md
        ├── dev_principle/         # SKILL.md + references(16) + assets(6) + evals
        ├── msg_check/             # SKILL.md + references(4) + evals
        ├── research_kit/          # SKILL.md + references(6) + assets(7) + scripts(1) + evals
        ├── paper_write/           # SKILL.md + references(8) + scripts(5) + assets(4) + evals
        ├── circular-grid-logo/    # SKILL.md
        ├── blueprint/             # SKILL.md + references(5) + scripts + assets(2) + evals
        └── create_video/          # SKILL.md + references(11) + assets(3) + scripts + evals + NOTICE
```

`.claude/settings.json` 에 활성화된 [obra/superpowers](https://github.com/obra/superpowers) 는 로컬 `SKILL.md` 가 아니라 플러그인이라 위 목록과 별개로 관리된다.

## 스킬 추가하기

새 기능은 먼저 기존 스킬의 모드로 붙일 수 있는지 본다. 스킬이 늘어나면 모델이 어느 것을 켤지 헷갈려 트리거 정확도가 떨어진다. 새 스킬이 맞다면 `/common create` 로 시작한다.

- **frontmatter**: `name` 은 디렉토리 이름과 같아야 한다. `description` 은 모델이 언제 켤지 판단하는 근거다.
- **참조 파일**: 스크립트와 템플릿은 스킬 디렉토리 안에 두고 상대 경로로 참조한다.
- **이름 보존**: 기존 스킬을 고칠 때 이름을 바꾸지 않는다.

작업이 끝나면 `/common docs` 로 이 카탈로그를 갱신하고, 커밋과 푸시 후 `awesome-skills update` 로 전역에 반영한다.

## 크레딧

기존 오픈소스 스킬을 실사용 기준으로 재구성했다. 원저작권은 각 원저작자에게 있다.

| 출처 | 라이선스 | 흡수된 곳 |
|---|---|---|
| [anthropics/skills](https://github.com/anthropics/skills) `skill-creator` | Apache-2.0 ([전문](.claude/skills/common/LICENSE.txt)) | `common` 의 `create`, `eval`, `describe` |
| [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail) | MIT | `dev_principle` 의 최소 축, `review`, `audit`, `debt` |
| [JuliusBrussee/caveman](https://github.com/JuliusBrussee/caveman) | MIT | `humanism_talk` 의 `brief` |
| [coopersimson96/aar-loop](https://github.com/coopersimson96/aar-loop) | MIT | `humanism_talk` 의 `aar` 네 질문, 교훈 기준, 수정 계획 절차. 기록 스크립트는 옮기지 않음 |
| [neurofoo/agent-skills](https://github.com/neurofoo/agent-skills) | MIT | `humanism_talk` 의 `grill` premortem 과 `aar` 의 유지와 개선 구분 |
| [adr/madr](https://github.com/adr/madr) | MIT OR CC0-1.0 | `humanism_talk` `aar` 의 ADR 양식 절 구성과 `docs/decisions/` 관례. Michael Nygard 의 원 양식과 Olaf Zimmermann 의 Y 문장도 참고 |
| [affaan-m/ECC](https://github.com/affaan-m/ECC) `architecture-decision-records` | MIT | `humanism_talk` `aar` 의 대화 속 결정 신호 찾기, 자동 생성 금지, 맥락 10줄 제한 |
| [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) `documentation-and-adrs` | MIT | `humanism_talk` `aar` 의 있는 관례 먼저 따르기 |
| [vercel/ai](https://github.com/vercel/ai) `adr-skill` | Apache-2.0 | `humanism_talk` `aar` 의 날짜 붙인 덧붙임, 다시 생각할 조건, 대안을 지어내지 않기 |
| [epoko77-ai/im-not-ai](https://github.com/epoko77-ai/im-not-ai) | MIT | `yunmun` 의 문서 절차에서 변경률 기준과 반복 패턴 목록을 참고. 코드는 옮기지 않음 |
| [dvy1987/agent-loom](https://github.com/dvy1987/agent-loom) `ooda` | MIT | `humanism_talk` 의 `brief` 가역성 표시와 재검토 조건 |
| [mattpocock/skills](https://github.com/mattpocock/skills) | MIT | `humanism_talk` 의 `grill`, `dev_principle` 의 `handoff` |
| [cosai-oasis/project-codeguard](https://github.com/cosai-oasis/project-codeguard) | CC-BY-4.0 | `dev_principle` 의 보안 점검표 |
| [agamm/claude-code-owasp](https://github.com/agamm/claude-code-owasp) | MIT | `dev_principle` 의 보안 점검표(OWASP, LLM) |
| [OpenSSF AI Code Assistant 가이드](https://best.openssf.org/Security-Focused-Guide-for-AI-Code-Assistant-Instructions) | Apache-2.0 | `dev_principle` 의 보안 점검표 |
| [OWASP Cheat Sheet Series](https://github.com/OWASP/CheatSheetSeries) | CC-BY-SA-4.0 | `dev_principle` 의 에이전트 보안 항목. 원문을 옮기지 않고 다시 씀 |
| Anthropic `deep-research` 스킬 (Claude 내장) | 미확인 | `research_kit` 의 full 조사 절차. 원문을 옮기지 않고 다시 씀 |
| [kieler/elkjs](https://github.com/kieler/elkjs) 0.12.2 | EPL-2.0 ([전문](.claude/skills/blueprint/scripts/vendor/ELK-LICENSE.md)) | `blueprint` 의 자동 배치. 원본 파일을 고치지 않고 포함 |
| [meta/astryx](https://github.com/meta/astryx) | MIT ([전문](.claude/skills/blueprint/scripts/vendor/ASTRYX-LICENSE.txt)) | `blueprint` 의 `astryx` 테마 값 |
| [tt-a1i/archify](https://github.com/tt-a1i/archify) 3.5 | Apache-2.0 | `blueprint` 의 ERD, 상태도, 클래스도에서 다룰 표기 항목을 참고. 코드는 옮기지 않고 다시 씀 |
| [erikdkennedy/figtree](https://github.com/erikdkennedy/figtree) | OFL-1.1 ([전문](.claude/skills/blueprint/scripts/vendor/FIGTREE-LICENSE.txt)) | `blueprint` 그림의 라틴 글꼴 |
| [NVlabs/nanolize](https://github.com/NVlabs/nanolize) `nano-code2video` | Apache-2.0 ([전문](.claude/skills/create_video/LICENSE-APACHE.txt)) | `create_video` 의 직접 렌더와 실사 harness. harness 원본은 설치할 때 내려받고 macOS 용 패치만 포함 |
| Anthropic `pptx` 스킬 | Apache-2.0 ([전문](.claude/skills/convert_ppt/LICENSE-APACHE.txt)) | `convert_ppt` 의 새로 만들기, 고치기, 검사 문서와 스크립트. 바꾼 곳은 [NOTICE](.claude/skills/convert_ppt/NOTICE) 에 적음 |
| [haidrrrry/claude-remotion-skill](https://github.com/haidrrrry/claude-remotion-skill) | MIT ([전문](.claude/skills/create_video/LICENSE-REMOTION-SKILL.txt)) | `create_video` 의 Remotion 부품, 디자인 기준, 효과음 합성 |
| 이 저장소 | MIT | `common` 의 `docs`, `dev_principle` 의 수렴과 투영 축, 리팩토링, 테스트와 문서 규칙, `msg_check`, `research_kit`, `paper_write`, `circular-grid-logo`, `blueprint`, `create_video` 의 방식 선택과 macOS 실행 스크립트 |

ponytail 의 `ponytail-help` 와 `ponytail-gain` 은 옮기지 않았다. 필요하면 원본 저장소를 쓴다.
<!-- skills:end -->

---

## 기여하기

스킬 추가, 문서 수정, 버그 제보 모두 환영한다.

1. 저장소를 포크하고 위 **스킬 추가하기** 를 따라 작업한다.
2. 외부에서 가져온 스킬이면 원저작자와 라이선스를 PR 본문에 밝힌다. MIT, Apache-2.0 계열이 아니면 먼저 이슈로 논의한다.
3. `awesome-skills link` 실행 후 Claude Code를 재시작해 스킬이 목록에 잡히는지 확인하고 PR 을 연다.

버그 제보와 스킬 제안은 [Issues](https://github.com/ash-hun/awesome_skills/issues)로.

## 라이선스

설치 스크립트와 자체 작성 스킬은 [MIT 라이선스](LICENSE)를 따른다. 외부에서 가져온 스킬의 저작권은 원저작자에게 있으며 출처는 위 **크레딧** 표에 있다.
