# 모델 형식

모델을 새로 쓰거나 고칠 때 읽는다. 완성된 예시는 `assets/example.json` 이다.

최상위 항목은 `meta`, `owners`, `zones`, `services`, `links`, `features`, `views` 다. ERD, 상태도, 클래스도에 쓰는 `tables`, `machines`, `classes` 는 `model-data.md` 에 있다. 여러 파일에 나눠 적어도 합쳐서 읽는다. 표에 없는 필드는 오타로 보고 막는다. 굵은 필드는 없으면 그리지 않는다.

## 모르는 값과 짐작한 값

```json
{ "id": "db", "label": "주문 DB", "zone": "vpc", "assumed": ["zone"] }
```

- **모르면** 필드를 쓰지 않는다. 그림에 "미정"으로 나온다. `"unknown"` 이나 `"TBD"` 를 값으로 넣으면 확정된 값으로 읽히므로 쓰지 않는다.
- **짐작했으면** 값을 쓰고 필드 이름을 `assumed` 에 넣는다. 그림에 "추정"으로 나온다.
- **해당 없음이 확실하면** `protocol`, `port`, `unit` 에 `"-"` 를 쓴다.

## 항목

**meta**: **`title`**, `project`(프로젝트명), `author`(작성 담당자), **`updated`**(갱신일), `basis`(근거가 된 문서나 저장소 목록). `project`, `author`, `updated` 는 모든 그림의 제목 아래에 나온다.

**owners**: 담당 조직이나 사람. **`id`**, **`label`**, `kind`, `contact`

**zones**: 실행 위치. 안팎이 있으면 `parent` 로 쌓는다(VPC, 서브넷, 호스트 순).
- **`id`**, **`label`**, `parent`, `owner`(그 인프라의 운영 담당)
- `kind`: `host`, `cluster`, `network`, `platform`, `external`

**services**: 실행되거나 저장하는 것 전부.
- **`id`**, **`label`**, `zone`, `owner`, `tech`(기술스택), `tags`
- `kind`: `actor`(사람), `service`, `module`(서비스의 일부), `store`, `gateway`, `external`(우리가 고칠 수 없는 것)
- `part_of`: 이 모듈이 들어 있는 서비스. 러프에서는 상위 서비스로 접히고 상세에서는 상자 안에 펼쳐진다.
- `unit`: 배포 단위. `"Deployment x3"`, `"Docker 컨테이너"`, `"EC2"` 처럼 쓴다.
- `ports`: 받는 포트만. `[{ "port": 8000, "protocol": "HTTP" }]`

**links**: 부르는 쪽에서 불리는 쪽으로 긋는다. 응답은 따로 긋지 않는다.
- **`id`**, **`from`**, **`to`**, **`label`**(용도), `protocol`, `port`, `data`(전달 내용), `auth`(인증 방식의 이름만), `mode`(`sync`, `async`)
- 콜백처럼 반대쪽이 먼저 부르면 별개의 연결이다. 방화벽도 따로 열어야 한다.

**features**: 기능. **`id`**, **`label`**, `service`(이 기능이 속한 서비스), `owner`

모든 항목에 `source`(근거)를 적을 수 있다. 그림에는 나오지 않고 모델을 검토할 때 쓴다.

## 물려받는 값

- 모듈은 상위 서비스의 `zone`, `owner`, `unit` 을 물려받는다. `ports` 는 호출을 받는 모듈만 물려받는다.
- `owner` 가 끝까지 없으면 배치된 영역의 `owner` 를 쓴다. 인프라 운영팀과 서비스 개발팀이 다르면 서비스에 `owner` 를 직접 적는다.

## views

공통: **`id`**, **`title`**, **`type`**, **`question`**, `group_by`

`question` 은 그림에 찍히지 않는다. 무엇을 그리고 뺄지 정하는 기준이고 SVG 의 설명으로 들어간다.

`group_by` 는 `zone`(기본), `owner`, `none`, 또는 `tags` 의 이름이다. `"tags": {"신뢰구역": "내부망"}` 을 적고 `"group_by": "신뢰구역"` 으로 묶을 수 있다.

**structure, flow**
- `detail`: `rough` 또는 `detail`. structure 에 필수다.
- `focus`: IN/OUT 의 기준이 되는 영역. flow 에 필수다.
- `include`: 그릴 서비스나 영역의 id. 비우면 전부 그린다. 빼면 그림에 몇 개를 뺐는지 적힌다.
- `order`: 연결 id 를 부르는 순서대로 쓴다. 적은 연결만 번호와 함께 그린다.
- `direction`: `horizontal`(기본), `vertical`. 이 그림만 방향을 바꿀 때 쓴다. sequence 에는 쓰지 않는다.

**sequence**
- `detail`: `rough` 는 모듈을 서비스로 접고 영역을 넘는 호출만 화살표로 남긴다. `detail` 이나 빈 값은 모든 호출을 화살표로 그린다. 두 뷰가 같은 `steps` 를 써야 하면 내용을 똑같이 유지한다.
- **`feature`**, **`steps`**, `participants`(순서를 정하고 싶을 때). 같은 영역의 참여자는 자동으로 붙는다.
- 단계마다 그 호출을 설명하는 `links` 가 있어야 한다. 모듈의 호출은 상위 서비스의 연결로도 인정한다.

```json
{ "from": "api", "to": "db", "label": "주문 저장" }
{ "from": "db", "to": "api", "label": "주문 번호", "return": true }
{ "from": "api", "to": "queue", "label": "알림 발행", "async": true }
{ "note": "여기서부터 멱등 키가 필요하다", "over": ["api", "db"] }
{ "fragment": "loop", "when": "Polling, Interval 3s, MAX 300s", "steps": [] }
{ "fragment": "alt", "branches": [{ "when": "성공", "steps": [] }, { "when": "실패", "steps": [] }] }
```

`fragment` 는 `loop`, `alt`, `opt`, `par` 이고 겹쳐 쓸 수 있다. 실제 모델에서 `steps` 는 비워 두지 않는다.
