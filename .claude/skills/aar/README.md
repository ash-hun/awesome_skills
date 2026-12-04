# aar

끝난 작업을 After Action Review 네 질문으로 돌아보고, 교훈은 다음 세션이 실제로 읽는 파일에, 되돌리기 어려운 결정은 ADR(Architecture Decision Record)로 남긴다.

```
/aar                       # 방금 끝난 작업이나 세션을 회고. 교훈과 결정을 함께 가려낸다
/aar decision <주제>       # 회고 없이 결정 하나를 ADR 로 기록
```

"회고하자", "이번 세션 돌아보자", "같은 실수 안 하게 해줘", "이 결정 기록해", "왜 X 로 했었지"로도 켜진다. 요청에 "바로 적용해"가 있으면 승인 질문 없이 반영한다.

## 하는 일

1. 네 질문에 답한다: 무엇을 기대했나, 실제로 무엇이 일어났나, 왜 달랐나, 다음엔 무엇을 하나. 기억이 아니라 대화 기록, 에러, git 이력을 근거로 쓴다.
2. 교훈과 결정을 가려낸다. 교훈은 다음 세션이 따를 규칙, 결정은 대안 중 하나를 고르고 무엇을 감수했는가다.
3. 교훈은 0개에서 3개. 특정 도구, 명령, 숫자, 파일, 조건이 없는 교훈은 버린다.
4. 결정은 되돌리기 비용이 있고, 실제 대안이 있었고, 앞으로의 작업에 영향을 줄 때만 ADR 로 쓴다. 변수 이름, 포매팅, 버그 수정 방법은 아니다.
5. 중복과 충돌을 확인하고, 대상 파일과 넣을 문장을 제시해 승인받은 뒤 반영한다.

## 저장 위치

별도 LESSONS 파일을 만들지 않는다. 교훈은 다음 세션이 자동으로 읽는 곳에 넣는다.

| 범위 | 대상 |
|---|---|
| 이 프로젝트의 규칙 | 프로젝트 `CLAUDE.md` |
| 특정 스킬의 절차 | 그 스킬의 `SKILL.md` |
| 사용자의 작업 방식과 선호 | Claude Code 메모리 |
| 모든 프로젝트 공통 | `~/.claude/CLAUDE.md` |

결정은 `docs/decisions/NNNN-제목.md` 와 색인 `README.md` 에 둔다. 저장소에 `docs/adr/` 같은 다른 관례가 있으면 그쪽을 따르고 번호를 이어 붙인다. `CLAUDE.md` 에는 결정 기록 위치를 가리키는 한 줄만 둔다.

## ADR 에서 지키는 것

- 대안은 둘 이상이고 "지금대로 둔다"가 그중 하나다.
- 나쁜 결과를 반드시 쓴다. 전부 좋으면 아직 결정이 아니다.
- 확인 방법과 다시 생각할 조건을 쓴다. 다음 회고가 그것을 첫 질문으로 삼는다.
- 받아들인 기록은 고치지 않고 새 번호로 대체한다. 회고 결과는 날짜를 붙여 덧붙인다.

양식은 `assets/adr-template.md`.

## 하지 않는 일

- 승인 없이 파일을 고치지 않는다. 사용자가 "기록해"라고 명시한 결정만 ADR 을 바로 쓴다.
- 맥락뿐인 교훈으로 규칙 파일을 채우지 않고, 사소한 선택으로 결정 기록을 채우지 않는다.
- 프로덕션 장애의 공식 포스트모템, 코드 리뷰, 아직 정하지 않은 안의 RFC 는 쓰지 않는다.

## 크레딧

- [coopersimson96/aar-loop](https://github.com/coopersimson96/aar-loop) (MIT)
- [neurofoo/agent-skills](https://github.com/neurofoo/agent-skills) (MIT)
- [adr/madr](https://github.com/adr/madr) (MIT OR CC0-1.0), Michael Nygard 의 원 양식, Olaf Zimmermann 의 Y 문장
- [affaan-m/ECC](https://github.com/affaan-m/ECC) (MIT), [addyosmani/agent-skills](https://github.com/addyosmani/agent-skills) (MIT), [vercel/ai](https://github.com/vercel/ai) (Apache-2.0) 의 ADR 스킬
