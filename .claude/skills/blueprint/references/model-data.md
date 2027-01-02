# 데이터, 상태, 클래스 모델

`erd`, `state`, `class` 뷰를 쓸 때 읽는다. 완성된 예시는 `assets/example-data.json` 이다. `meta`, `owners`, `zones`, `services` 와 모르는 값을 적는 법은 `model.md` 와 같다. 굵은 필드는 없으면 그리지 않는다.

세 모델 모두 `service` 로 소속을 적는다. 담당은 그 서비스의 `owner` 를 물려받으므로 따로 적지 않는다. 이미 구조도 모델이 있으면 그 `services` 의 id 를 그대로 쓴다.

## tables

- **`id`**(영문, 숫자, `-`, `_`), **`label`**(실제 테이블 이름), `service`(테이블이 든 DB), `columns`, `source`, `assumed`
- `pk`: PK 가 없는 것이 확실한 테이블이면 `"-"`

컬럼: **`name`**, `type`, `key`, `ref`, `null`, `rel`, `assumed`

```json
{ "name": "order_id", "type": "bigint", "key": "fk", "ref": "orders.id" }
{ "name": "order_id", "type": "bigint", "key": ["pk", "fk"], "ref": "orders.id" }
{ "name": "member_id", "type": "bigint", "ref": "members.id" }
```

- `ref` 는 `"테이블 id.컬럼 이름"` 이다. 선은 여기서 나온다.
- `key` 에 `fk` 가 있으면 DB 가 강제하는 제약이고 실선이다. `ref` 만 있으면 코드가 지키는 논리 참조이고 점선이다. 마이그레이션이나 DDL 에서 제약을 확인하지 못했으면 `fk` 를 쓰지 않는다.
- `null: true` 는 NULL 을 허용한다는 뜻이다. 부모 쪽 기호가 "없거나 하나" 로 바뀐다.
- 자식 쪽은 "없거나 여럿" 이 기본이고, 참조 컬럼이 `uk` 이거나 그것만으로 PK 면 "없거나 하나" 다.
- 선에 글자가 꼭 필요하면 `rel` 에 짧게 적는다.

다음은 모순으로 보고 그리지 않는다. 다른 저장소(`kind: store`) 사이의 FK, PK 나 UK 가 아닌 컬럼을 가리키는 FK, 양쪽의 타입이 다른 FK, NULL 을 허용하는 PK, 없는 컬럼 참조.

찾는 곳은 실제 DB 의 스키마, 마이그레이션, DDL, ORM 모델 순이다. ORM 모델에만 있는 관계는 DB 제약이 아닐 수 있다.

## machines

상태를 가진 대상 하나가 `machines` 의 항목 하나다.

- **`id`**, **`label`**, `service`(상태를 소유한 서비스), `field`(상태가 저장되는 `"테이블 id.컬럼 이름"`, `tables` 에 있을 때만), `by`(따로 적지 않은 전이를 일으키는 서비스), **`states`**, `transitions`, `main`(정상 경로의 상태 id 를 순서대로)
- 상태: **`id`**(코드에 적힌 값 그대로), `label`, `kind`, `note`
- `kind`: `start`, `active`(기본), `wait`(바깥의 일을 기다림), `end`(정상으로 끝남), `fail`(실패로 끝남)
- 전이: **`from`**, **`to`**, `label`(계기), `guard`(조건), `by`(이 전이만 주체가 다를 때), `assumed`(출발이나 도착이 짐작이면 `["from"]`, `["to"]`)

`start` 가 하나는 있어야 한다. `end` 와 `fail` 은 더 바뀌지 않는 상태다. 재시도할 수 있는 실패는 `active` 로 둔다. 끝난 상태가 아닌데 나가는 전이가 없거나, 시작에서 닿지 않는 상태는 미정으로 드러난다. 대개 빠뜨린 전이거나 실제 결함이므로 코드를 다시 확인하고 보고한다.

찾는 곳은 상태를 UPDATE 하는 코드, 상태 enum, 배치와 타임아웃 처리다. enum 에만 있고 쓰는 곳이 없는 상태도 그대로 옮긴다.

## classes

- **`id`**, **`label`**, `kind`(`class`, `interface`, `abstract`, `enum`, `record`), `service`
- `fields`, `methods`: `"-gateway: PaymentGateway"`, `"+place(order: Order): OrderId"` 같은 문자열의 배열. 앞의 `+`, `-`, `#` 은 공개, 비공개, 상속에만 공개다.
- `extends`, `implements`: 클래스 id 하나나 배열. `implements` 의 대상은 `interface` 여야 한다. 파이썬의 `Protocol` 은 `interface`, `ABC` 는 `abstract` 로 적는다.
- `uses`: `[{ "to": "order", "kind": "composition", "label": "저장" }]`. `kind` 는 `association`(기본), `aggregation`, `composition`(부모가 사라지면 함께 사라짐), `dependency`(인자나 지역 변수로만 씀)

질문에 답하는 클래스만 옮긴다. 필드와 메서드도 답에 필요한 것만 적고, 뺐으면 보고할 때 알린다. 저장소 전체를 옮기면 읽을 수 없는 그림이 된다.

## views

- `erd`, `class`: `include`(테이블, 클래스, 서비스, 영역의 id), `group_by`(`service` 기본, `owner`, `none`), `detail`(`rough` 면 키나 이름만)
- `state`: **`machine`**
- `direction`: `class`, `state` 에만 쓴다.
