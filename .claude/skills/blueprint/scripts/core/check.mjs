// 두 가지를 구분한다.
//   error: 모델이 스스로 모순이다. 그릴 수 없다.
//   gap  : 아직 모르는 사실이다. 그리되 그림에 "미정"으로 드러낸다.
import { COLLECTIONS, walkSteps } from './model.mjs';
import { project } from './view.mjs';
import { width, LINE } from './svg.mjs';
import { ENTITY_VIEWS, checkEntities, checkEntityView, entityGaps } from './entity.mjs';

const FIELDS = {
  owners: ['id', 'label', 'kind', 'contact', 'source', 'assumed'],
  zones: ['id', 'label', 'kind', 'parent', 'owner', 'source', 'assumed'],
  services: ['id', 'label', 'kind', 'zone', 'owner', 'part_of', 'tech', 'unit', 'ports', 'tags', 'source', 'assumed'],
  links: ['id', 'from', 'to', 'label', 'protocol', 'port', 'data', 'auth', 'mode', 'source', 'assumed'],
  features: ['id', 'label', 'service', 'owner', 'source', 'assumed'],
  tables: ['id', 'label', 'service', 'columns', 'pk', 'source', 'assumed'],
  classes: ['id', 'label', 'kind', 'service', 'fields', 'methods', 'extends', 'implements', 'uses', 'source', 'assumed'],
  machines: ['id', 'label', 'service', 'field', 'by', 'states', 'transitions', 'main', 'source', 'assumed'],
  views: ['id', 'title', 'type', 'machine', 'question', 'detail', 'group_by', 'focus', 'feature', 'include', 'order', 'direction', 'participants', 'steps'],
};
const REQUIRED = { owners: ['label'], zones: ['label'], services: ['label'], links: ['from', 'to', 'label'], features: ['label'], tables: ['label'], classes: ['label'], machines: ['label', 'states'], views: ['title', 'type', 'question'] };
const ENUM = {
  zones: { kind: ['host', 'cluster', 'network', 'platform', 'external'] },
  services: { kind: ['actor', 'service', 'module', 'store', 'gateway', 'external'] },
  links: { mode: ['sync', 'async'] },
  classes: { kind: ['class', 'interface', 'abstract', 'enum', 'record'] },
  views: { type: ['structure', 'flow', 'sequence', ...ENTITY_VIEWS], detail: ['rough', 'detail'], direction: ['horizontal', 'vertical'] },
};

export function checkModel(m) {
  const errors = [];
  const where = (c, x) => `${c}/${x.id ?? '(id 없음)'}${x.$file ? ` [${x.$file}]` : ''}`;
  if (!m.meta.title) errors.push('meta.title 이 없다');
  if (!m.meta.updated) errors.push('meta.updated 가 없다. 언제 기준의 그림인지 알 수 없다');

  for (const f of Object.keys(m.meta)) if (!['title', 'project', 'author', 'updated', 'basis', 'assumed'].includes(f)) errors.push(`meta: 모르는 필드 "${f}"`);

  for (const c of COLLECTIONS) {
    const seen = new Map();
    for (const x of m[c]) {
      if (typeof x.id !== 'string' || !/^[a-z0-9][a-z0-9_-]*$/i.test(x.id)) errors.push(`${where(c, x)}: id 는 영문, 숫자, -, _ 로 쓴다`);
      if (seen.has(x.id)) errors.push(`${where(c, x)}: id 가 ${seen.get(x.id)} 와 겹친다`);
      seen.set(x.id, x.$file ?? '같은 파일');
      for (const f of REQUIRED[c]) if (!x[f]) errors.push(`${where(c, x)}: ${f} 가 없다`);
      for (const f of Object.keys(x)) if (!FIELDS[c].includes(f)) errors.push(`${where(c, x)}: 모르는 필드 "${f}"`);
      for (const [f, allowed] of Object.entries(ENUM[c] ?? {})) if (x[f] && !allowed.includes(x[f])) errors.push(`${where(c, x)}: ${f} 는 ${allowed.join(', ')} 중 하나다`);
      for (const f of x.assumed ?? []) if (x[f] === undefined) errors.push(`${where(c, x)}: assumed 에 적힌 ${f} 의 값이 없다`);
    }
  }
  const ref = (c, x, field, target) => { if (x[field] && !m.index[target].has(x[field])) errors.push(`${where(c, x)}: ${field} "${x[field]}" 가 ${target} 에 없다`); };
  const cyclic = (c, x, up) => { const s = new Set(); for (let y = x; y; y = m.index[c].get(y[up])) { if (s.has(y.id)) return true; s.add(y.id); } return false; };
  for (const z of m.zones) { ref('zones', z, 'parent', 'zones'); ref('zones', z, 'owner', 'owners'); if (cyclic('zones', z, 'parent')) errors.push(`${where('zones', z)}: parent 가 순환한다`); }
  for (const s of m.services) {
    ref('services', s, 'zone', 'zones'); ref('services', s, 'owner', 'owners'); ref('services', s, 'part_of', 'services');
    if (cyclic('services', s, 'part_of')) errors.push(`${where('services', s)}: part_of 가 순환한다`);
    if (s.ports && !(Array.isArray(s.ports) && s.ports.every((p) => p && typeof p === 'object' && p.port))) errors.push(`${where('services', s)}: ports 는 [{"port": 8000, "protocol": "HTTP"}] 형식이다`);
  }
  for (const f of m.features) { ref('features', f, 'service', 'services'); ref('features', f, 'owner', 'owners'); }
  for (const l of m.links) {
    ref('links', l, 'from', 'services'); ref('links', l, 'to', 'services');
    if (l.from === l.to) errors.push(`${where('links', l)}: from 과 to 가 같다`);
    else if (m.lineage(l.from).some((x) => x.id === l.to) || m.lineage(l.to).some((x) => x.id === l.from)) errors.push(`${where('links', l)}: 서비스와 그 안의 모듈을 잇는 연결은 쓰지 않는다. 포함 관계는 part_of 가 말한다`);
    // 받는 쪽이 여는 포트와 연결이 부르는 포트가 어긋나면 둘 중 하나는 틀렸다.
    const open = m.inherited(l.to, 'ports').v;
    if (l.port && l.port !== '-' && Array.isArray(open) && open.length && !open.some((p) => String(p.port) === String(l.port))) errors.push(`${where('links', l)}: 포트 ${l.port} 를 부르지만 ${l.to} 는 ${open.map((p) => p.port).join(', ')} 만 연다`);
  }
  errors.push(...checkEntities(m, where));
  if (!m.views.length) errors.push('views 가 비어 있다. 어떤 질문에 답할지 먼저 정한다');
  for (const v of m.views) {
    if (ENTITY_VIEWS.includes(v.type)) { errors.push(...checkEntityView(m, v, where('views', v))); continue; }
    if (v.machine) errors.push(`${where('views', v)}: machine 은 state 에만 쓴다`);
    ref('views', v, 'feature', 'features');
    for (const id of v.include ?? []) if (!m.service(id) && !m.zone(id)) errors.push(`${where('views', v)}: include "${id}" 가 services, zones 에 없다`);
    for (const id of v.order ?? []) if (!m.link(id)) errors.push(`${where('views', v)}: order "${id}" 가 links 에 없다`);
    for (const id of v.participants ?? []) if (!m.service(id)) errors.push(`${where('views', v)}: participants "${id}" 가 services 에 없다`);
    if (v.group_by && !['zone', 'owner', 'none'].includes(v.group_by) && !m.services.some((s) => s.tags?.[v.group_by])) errors.push(`${where('views', v)}: group_by "${v.group_by}" 를 tags 에 가진 서비스가 없다`);
    if (v.type === 'flow') { if (!v.focus) errors.push(`${where('views', v)}: flow 는 focus(IN/OUT 의 기준이 되는 영역)가 필요하다`); else ref('views', v, 'focus', 'zones'); }
    if (v.type === 'structure' && !v.detail) errors.push(`${where('views', v)}: structure 는 detail 을 rough 또는 detail 로 정한다`);
    if (v.type === 'sequence') {
      if (v.direction) errors.push(`${where('views', v)}: sequence 는 시간이 항상 아래로 흐르므로 direction 을 쓰지 않는다`);
      if (!v.feature) errors.push(`${where('views', v)}: sequence 는 feature 가 필요하다. 어느 서비스의 기능인지 드러나야 한다`);
      if (!v.steps?.length) errors.push(`${where('views', v)}: steps 가 비어 있다`);
      walkSteps(v.steps, (s) => {
        if (s.fragment) {
          if (!['loop', 'alt', 'opt', 'par'].includes(s.fragment)) errors.push(`${where('views', v)}: fragment 는 loop, alt, opt, par 중 하나다`);
          if (!s.steps?.length && !s.branches?.length) errors.push(`${where('views', v)}: ${s.fragment} 안이 비어 있다`);
          return;
        }
        if (s.note) { for (const id of s.over ?? []) if (!m.service(id)) errors.push(`${where('views', v)}: note 의 over "${id}" 가 services 에 없다`); return; }
        for (const f of ['from', 'to']) if (!m.service(s[f])) { errors.push(`${where('views', v)}: 단계 "${s.label ?? ''}" 의 ${f} "${s[f]}" 가 services 에 없다`); return; }
        if (!s.label) errors.push(`${where('views', v)}: ${s.from} -> ${s.to} 단계에 label 이 없다`);
        if (s.from !== s.to && !(s.return ? m.linkBetween(s.to, s.from) : m.linkBetween(s.from, s.to))) errors.push(`${where('views', v)}: 단계 "${s.label}" (${s.from} -> ${s.to}) 를 설명하는 연결이 links 에 없다. 구조도에 없는 호출이다`);
      });
    }
  }
  return errors;
}

// 뷰에 실제로 그려지는 것에 대해서만 묻는다.
export function gapsOf(m, view) {
  const out = [];
  const add = (target, field, state, why) => out.push({ target, field, state, why });
  const test = (target, field, f, why) => { if (f.state !== 'ok') add(target, field, f.state, why); };
  const { nodes, links } = project(m, view);
  test('문서', '프로젝트명', m.fact(m.meta, 'project'), '어느 프로젝트의 그림인지 알 수 없다');
  test('문서', '작성자', m.fact(m.meta, 'author'), '그림이 틀렸을 때 알릴 사람이 없다');
  if (ENTITY_VIEWS.includes(view.type)) { entityGaps(m, view, test, add); return out.filter((g, i) => out.findIndex((x) => x.target === g.target && x.field === g.field) === i); }
  const detailed = view.type === 'flow' || (view.type === 'structure' && view.detail === 'detail');
  if (view.feature) {
    const f = m.index.features.get(view.feature);
    test(`기능 ${f.label}`, '포함된 서비스', m.fact(f, 'service'), '어느 서비스를 고쳐야 하는지 알 수 없다');
    test(`기능 ${f.label}`, '담당', m.fact(f, 'owner').v ? m.fact(f, 'owner') : f.service ? m.ownerOf(f.service) : { state: 'missing' }, '누구에게 물어야 하는지 알 수 없다');
  }
  for (const id of nodes) {
    const s = m.service(id);
    if (s.kind === 'actor') continue;
    test(s.label, '실행 위치', m.zoneOf(id), '어느 호스트에 배포할지 알 수 없다');
    test(s.label, '담당', m.ownerOf(id), '누구에게 물어야 하는지 알 수 없다');
    if (s.assumed?.includes('part_of')) add(s.label, '소속 서비스', 'assumed', '어느 서비스를 고쳐야 하는지 알 수 없다');
    if (view.detail === 'rough') for (const x of m.services) if (x.id !== id && m.root(x.id) === id && x.assumed?.includes('part_of')) add(x.label, '소속 서비스', 'assumed', '어느 서비스를 고쳐야 하는지 알 수 없다');
    if (view.type === 'structure' && s.kind !== 'external') test(s.label, '기술스택', m.fact(s, 'tech'), '무엇으로 만들어졌는지 알 수 없다');
    if (!detailed || m.services.some((x) => x.part_of === id)) continue;
    test(s.label, '배포 단위', m.inherited(id, 'unit'), '컨테이너인지 K8s 인지 VM 인지 알 수 없다');
    if (links.some((l) => l.to === id)) test(s.label, '여는 포트', m.inherited(id, 'ports'), '방화벽을 열 수 없다');
  }
  for (const { link: l } of links) {
    if (!m.crosses(l.from, l.to)) continue;
    const name = `${m.service(l.from).label} → ${m.service(l.to).label} (${l.label})`;
    test(name, '프로토콜', m.fact(l, 'protocol'), '경계를 넘는 약속이 비어 있다');
    if (detailed) test(name, '포트', m.fact(l, 'port'), '방화벽을 열 수 없다');
  }
  return out;
}

// 뷰마다 되풀이되는 빈칸을 사실 하나로 합치고, 틀렸을 때 다시 그릴 범위가 큰 순서로 세운다.
const ORDER = ['프로젝트명', '작성자', '실행 위치', '소속 서비스', '포함된 서비스', '담당', '프로토콜', '포트', '여는 포트', '배포 단위', '기술스택', 'PK', '참조 대상', '키', '컬럼', '컬럼 타입', '전이', '전이 주체', '전이 조건', '나가는 전이', '들어오는 전이'];
export function questionsOf(m, views) {
  const by = new Map();
  for (const g of views.flatMap((v) => gapsOf(m, v))) {
    if (!by.has(g.field)) by.set(g.field, { field: g.field, why: g.why, missing: new Set(), assumed: new Set() });
    by.get(g.field)[g.state].add(g.target);
  }
  return [...by.values()].sort((a, b) => ORDER.indexOf(a.field) - ORDER.indexOf(b.field)).map((q) => ({ ...q, missing: [...q.missing], assumed: [...q.assumed] }));
}

// 한 줄에 들어가지 않아 줄이 바뀔 문구. 그리는 것을 막지는 않는다.
export function longLabels(m, view) {
  const out = new Set(), test = (t, size) => { if (t && width(t, size) > LINE) out.add(t); };
  const { nodes, links } = project(m, view);
  for (const id of nodes) test(m.service(id).label, 13);
  if (view.type === 'structure') for (const { link } of links) test(link.label, 11);
  walkSteps(view.steps, (s) => { test(s.label, 11.5); test(s.when && `[${s.when}]`, 11.6); for (const b of s.branches ?? []) test(b.when && `[${b.when}]`, 11.6); });
  return [...out];
}
