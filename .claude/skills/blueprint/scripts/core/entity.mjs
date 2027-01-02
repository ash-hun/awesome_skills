// erd, class, state 뷰의 투영, 모순, 빈칸. 좌표는 모른다.
// 관계는 따로 적지 않는다. 컬럼의 ref, 클래스의 extends 처럼 그 사실을 가진 쪽에서 끌어낸다.
export const ENTITY_VIEWS = ['erd', 'class', 'state'];
const list = (x) => (x === undefined || x === null ? [] : [].concat(x));
const keysOf = (c) => list(c.key);
const SOURCE = { erd: 'tables', class: 'classes' };
export const ENDS = ['end', 'fail'];

// 묶음의 경계. 기본은 데이터를 가진 서비스다.
export function groupOf(m, view, item) {
  const by = view.group_by ?? 'service';
  if (by === 'owner') return item.service ? m.ownerOf(item.service).v ?? '' : '';
  return item.service ?? '';
}

export function entitiesOf(m, view) {
  if (view.type === 'state') return { items: [], hidden: 0 };
  const all = m[SOURCE[view.type]];
  const picked = (x) => !view.include?.length || view.include.includes(x.id)
    || (x.service && (m.lineage(x.service).some((s) => view.include.includes(s.id)) || m.zones_of(m.zoneOf(x.service).v).some((z) => view.include.includes(z.id))));
  const items = all.filter(picked);
  return { items, hidden: all.length - items.length };
}

// 참조하는 컬럼에서 관계를 끌어낸다. 복합 키는 선 하나로 합친다.
//   NULL 을 허용하면 부모가 없을 수 있다. 참조 컬럼이 통째로 유일하면 자식은 하나까지다.
//   key 에 fk 가 없는 ref 는 DB 가 강제하지 않는 논리 참조다.
export function referencesOf(m, tables) {
  const shown = new Set(tables.map((t) => t.id)), out = [];
  for (const t of tables) {
    const by = new Map();
    for (const c of t.columns ?? []) {
      if (!c.ref) continue;
      const [to, column] = c.ref.split('.');
      if (!shown.has(to)) continue;
      const fk = keysOf(c).includes('fk'), same = fk && !keysOf(c).includes('uk') && [...by.values()].find((x) => x.fk && x.to === to && x.composite && !x.columns.some((y) => y.ref === c.ref));
      if (same) { same.columns.push(c); same.targets.push(column); } else by.set(c.name, { from: t.id, to, columns: [c], targets: [column], fk, composite: (m.index.tables.get(to).columns ?? []).filter((x) => keysOf(x).includes('pk')).length > 1 });
    }
    const pk = (t.columns ?? []).filter((c) => keysOf(c).includes('pk')).map((c) => c.name);
    for (const r of by.values()) {
      const names = r.columns.map((c) => c.name);
      out.push({ ...r, optional: r.columns.some((c) => c.null), single: (r.columns.length === 1 && keysOf(r.columns[0]).includes('uk')) || (pk.length > 0 && pk.every((n) => names.includes(n))), label: r.columns.find((c) => c.rel)?.rel });
    }
  }
  return out;
}

export function classLinks(items) {
  const shown = new Set(items.map((x) => x.id)), out = [];
  for (const c of items) {
    for (const to of list(c.extends)) out.push({ from: c.id, to, kind: 'extends' });
    for (const to of list(c.implements)) out.push({ from: c.id, to, kind: 'implements' });
    for (const u of c.uses ?? []) out.push({ from: c.id, to: u.to, kind: u.kind ?? 'association', label: u.label });
  }
  return out.filter((l) => shown.has(l.to));
}

export const crossesEntity = (m, view, a, b) => groupOf(m, view, a) !== groupOf(m, view, b) || !groupOf(m, view, a);
export const byOf = (machine, t) => t.by ?? machine.by;
export const onMain = (machine, t) => { const i = (machine.main ?? []).indexOf(t.from); return i >= 0 && machine.main[i + 1] === t.to; };

// 같은 타입의 다른 표기를 하나로 본다. 자동 증가와 길이는 참조를 막지 않는다.
const ALIAS = { bigserial: 'bigint', serial8: 'bigint', int8: 'bigint', serial: 'int', serial4: 'int', int4: 'int', integer: 'int', smallserial: 'smallint', int2: 'smallint', 'character varying': 'varchar', decimal: 'numeric' };
const baseType = (t) => { const s = t.toLowerCase().replace(/\(.*?\)|\b(auto_increment|identity|generated.*)\b/g, '').replace(/\s+/g, ' ').trim(); return ALIAS[s] ?? s; };

const COLUMN = ['name', 'type', 'key', 'ref', 'null', 'rel', 'assumed'];
const STATE = ['id', 'label', 'kind', 'note'];
const TRANSITION = ['from', 'to', 'label', 'guard', 'by', 'assumed'];
const USE = ['to', 'kind', 'label'];
const KIND = { state: ['start', 'active', 'wait', ...ENDS], use: ['association', 'aggregation', 'composition', 'dependency'], key: ['pk', 'fk', 'uk'] };

export function checkEntities(m, where) {
  const errors = [];
  const fields = (at, x, allowed) => { for (const f of Object.keys(x)) if (!allowed.includes(f)) errors.push(`${at}: 모르는 필드 "${f}"`); for (const f of x.assumed ?? []) if (x[f] === undefined) errors.push(`${at}: assumed 에 적힌 ${f} 의 값이 없다`); };
  const unique = (at, ids, what) => { for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) errors.push(`${at}: ${what} "${id}" 가 두 번 나온다`); };
  const service = (c, x, field = 'service') => { if (x[field] && !m.service(x[field])) errors.push(`${where(c, x)}: ${field} "${x[field]}" 가 services 에 없다`); };
  const arrays = (c, x, names) => names.every((f) => { const ok = x[f] === undefined || Array.isArray(x[f]); if (!ok) errors.push(`${where(c, x)}: ${f} 는 배열이어야 한다`); return ok; });

  for (const t of m.tables) {
    service('tables', t);
    if (!arrays('tables', t, ['columns'])) continue;
    unique(where('tables', t), (t.columns ?? []).map((c) => c.name), '컬럼');
    for (const c of t.columns ?? []) {
      const at = `${where('tables', t)}.${c.name ?? '(이름 없음)'}`;
      fields(at, c, COLUMN);
      if (!c.name) errors.push(`${at}: name 이 없다`);
      for (const k of keysOf(c)) if (!KIND.key.includes(k)) errors.push(`${at}: key 는 ${KIND.key.join(', ')} 중에서 쓴다`);
      if (keysOf(c).includes('pk') && c.null) errors.push(`${at}: PK 는 NULL 일 수 없다`);
      if (!c.ref) continue;
      const [id, column] = String(c.ref).split('.'), target = m.index.tables.get(id);
      const hit = (Array.isArray(target?.columns) ? target.columns : []).find((x) => x.name === column);
      if (!target || !hit) { errors.push(`${at}: ref "${c.ref}" 가 없다. "테이블 id.컬럼 이름" 으로 쓴다`); continue; }
      if (!keysOf(c).includes('fk')) continue;
      if (!keysOf(hit).some((k) => k !== 'fk')) errors.push(`${at}: FK 가 가리키는 ${c.ref} 가 PK 도 UK 도 아니다`);
      if (c.type && hit.type && baseType(c.type) !== baseType(hit.type)) errors.push(`${at}: 타입 ${c.type} 이 ${c.ref} 의 ${hit.type} 과 다르다`);
      const a = t.service && m.service(m.root(t.service)), b = target.service && m.service(m.root(target.service));
      if (a?.kind === 'store' && b?.kind === 'store' && a !== b) errors.push(`${at}: ${a.label} 와 ${b.label} 는 다른 저장소라 FK 제약을 걸 수 없다. 논리 참조면 key 에서 fk 를 뺀다`);
    }
  }

  for (const c of m.classes) {
    service('classes', c);
    if (!arrays('classes', c, ['fields', 'methods', 'uses'])) continue;
    const at = where('classes', c), target = (to, what) => { const x = m.index.classes.get(to); if (!x) errors.push(`${at}: ${what} "${to}" 가 classes 에 없다`); return x; };
    for (const f of ['fields', 'methods']) if ((c[f] ?? []).some((x) => typeof x !== 'string')) errors.push(`${at}: ${f} 는 "+name: Type" 같은 문자열의 배열이다`);
    for (const to of list(c.extends)) { const x = target(to, 'extends'); if (x && (x.kind === 'interface') !== (c.kind === 'interface')) errors.push(`${at}: extends "${to}" 는 종류가 맞지 않는다. 인터페이스를 구현하면 implements 를 쓴다`); }
    for (const to of list(c.implements)) { const x = target(to, 'implements'); if (x && x.kind !== 'interface') errors.push(`${at}: implements "${to}" 는 interface 가 아니다`); }
    for (const u of c.uses ?? []) { fields(at, u, USE); target(u.to, 'uses'); if (u.kind && !KIND.use.includes(u.kind)) errors.push(`${at}: uses 의 kind 는 ${KIND.use.join(', ')} 중 하나다`); }
    const seen = new Set(), up = (id) => list(m.index.classes.get(id)?.extends).some((p) => { if (p === c.id) return true; if (seen.has(p)) return false; seen.add(p); return up(p); });
    if (up(c.id)) errors.push(`${at}: extends 가 순환한다`);
  }

  for (const x of m.machines) {
    service('machines', x); service('machines', x, 'by');
    const at = where('machines', x);
    if (!arrays('machines', x, ['states', 'transitions', 'main'])) continue;
    const states = new Map((x.states ?? []).map((s) => [s.id, s]));
    unique(at, (x.states ?? []).map((s) => s.id), '상태');
    for (const s of x.states ?? []) { fields(at, s, STATE); if (!s.id) errors.push(`${at}: 상태에 id 가 없다`); if (s.kind && !KIND.state.includes(s.kind)) errors.push(`${at}: 상태 "${s.id}" 의 kind 는 ${KIND.state.join(', ')} 중 하나다`); }
    if (!(x.states ?? []).some((s) => s.kind === 'start')) errors.push(`${at}: kind 가 start 인 상태가 없다. 어디서 시작하는지 알 수 없다`);
    for (const t of x.transitions ?? []) {
      fields(at, t, TRANSITION);
      const lost = ['from', 'to'].filter((f) => !states.has(t[f]));
      for (const f of lost) errors.push(`${at}: 전이 "${t.label ?? ''}" 의 ${f} "${t[f]}" 가 states 에 없다`);
      if (t.by && !m.service(t.by)) errors.push(`${at}: 전이 "${t.label ?? ''}" 의 by "${t.by}" 가 services 에 없다`);
      if (!lost.length && ENDS.includes(states.get(t.from).kind)) errors.push(`${at}: "${t.from}" 은 끝난 상태인데 "${t.to}" 로 나간다. 끝이 아니면 kind 를 바꾼다`);
    }
    for (const [i, id] of (x.main ?? []).entries()) {
      if (!states.has(id)) errors.push(`${at}: main "${id}" 가 states 에 없다`);
      else if (i && !(x.transitions ?? []).some((t) => t.from === x.main[i - 1] && t.to === id)) errors.push(`${at}: main 의 ${x.main[i - 1]} 에서 ${id} 로 가는 전이가 없다`);
    }
    if (x.field) { const [t, c] = String(x.field).split('.'), table = m.index.tables.get(t); if (!table || !(table.columns ?? []).some((y) => y.name === c)) errors.push(`${at}: field "${x.field}" 가 tables 에 없다. "테이블 id.컬럼 이름" 으로 쓴다`); }
  }
  return errors;
}

export function checkEntityView(m, v, at) {
  const errors = [], own = m[SOURCE[v.type]];
  for (const f of ['focus', 'feature', 'order', 'participants', 'steps']) if (v[f]) errors.push(`${at}: ${v.type} 에는 ${f} 를 쓰지 않는다`);
  if (v.type === 'state') {
    for (const f of ['include', 'group_by', 'detail']) if (v[f]) errors.push(`${at}: state 에는 ${f} 를 쓰지 않는다`);
    if (!v.machine) errors.push(`${at}: state 는 machine 이 필요하다`); else if (!m.index.machines.has(v.machine)) errors.push(`${at}: machine "${v.machine}" 이 machines 에 없다`);
    return errors;
  }
  if (v.type === 'erd' && v.direction) errors.push(`${at}: erd 는 선이 컬럼 옆에 닿아야 하므로 direction 을 쓰지 않는다`);
  if (v.group_by && !['service', 'owner', 'none'].includes(v.group_by)) errors.push(`${at}: ${v.type} 의 group_by 는 service, owner, none 중 하나다`);
  for (const id of v.include ?? []) if (!own.some((x) => x.id === id) && !m.service(id) && !m.zone(id)) errors.push(`${at}: include "${id}" 가 ${SOURCE[v.type]}, services, zones 에 없다`);
  if (!entitiesOf(m, v).items.length) errors.push(`${at}: 그릴 ${SOURCE[v.type]} 가 없다`);
  return errors;
}

export function entityGaps(m, view, test, add) {
  const belongs = (name, x) => {
    test(name, '포함된 서비스', m.fact(x, 'service'), '어느 서비스를 고쳐야 하는지 알 수 없다');
    if (x.service) test(m.service(x.service).label, '담당', m.ownerOf(x.service), '누구에게 물어야 하는지 알 수 없다');
  };
  for (const x of entitiesOf(m, view).items) {
    belongs(x.label, x);
    if (view.type !== 'erd') continue;
    if (!x.columns?.length) { add(x.label, '컬럼', 'missing', '무엇을 저장하는지 알 수 없다'); continue; }
    if (x.pk !== '-' && !x.columns.some((c) => keysOf(c).includes('pk'))) add(x.label, 'PK', 'missing', '행을 무엇으로 구분하는지 알 수 없다');
    for (const c of x.columns) {
      if (view.detail !== 'rough') test(`${x.label}.${c.name}`, '컬럼 타입', m.fact(c, 'type'), '마이그레이션을 쓸 수 없다');
      if (keysOf(c).includes('fk') || c.assumed?.includes('ref')) test(`${x.label}.${c.name}`, '참조 대상', m.fact(c, 'ref'), '어느 테이블과 이어지는지 알 수 없다');
      if (c.assumed?.includes('key')) add(`${x.label}.${c.name}`, '키', 'assumed', '제약이 실제로 걸려 있는지 알 수 없다');
    }
  }
  if (view.type !== 'state') return;
  const x = m.index.machines.get(view.machine), name = (id) => x.states.find((s) => s.id === id).label ?? id;
  belongs(x.label, x);
  for (const t of x.transitions ?? []) {
    const at = `${name(t.from)} → ${name(t.to)}`;
    if (t.assumed?.some((f) => f === 'from' || f === 'to')) add(at, '전이', 'assumed', '실제로 이렇게 바뀌는지 알 수 없다');
    test(at, '전이 조건', m.fact(t, 'label'), '언제 바뀌는지 알 수 없다');
    test(at, '전이 주체', t.by ? m.fact(t, 'by') : m.fact(x, 'by'), '어느 서비스가 상태를 바꾸는지 알 수 없다');
  }
  const reached = new Set(x.states.filter((s) => s.kind === 'start').map((s) => s.id));
  for (let n = -1; n !== reached.size;) { n = reached.size; for (const t of x.transitions ?? []) if (reached.has(t.from)) reached.add(t.to); }
  for (const s of x.states) {
    if (!reached.has(s.id)) add(name(s.id), '들어오는 전이', 'missing', '시작에서 이 상태에 닿는 길이 없다');
    if (!ENDS.includes(s.kind) && !(x.transitions ?? []).some((t) => t.from === s.id)) add(name(s.id), '나가는 전이', 'missing', '끝난 상태가 아닌데 빠져나갈 길이 없다');
  }
}
