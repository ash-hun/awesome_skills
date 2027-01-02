// erd, class, state 뷰를 그린다. 배치는 ELK 에 맡긴다.
import { createRequire } from 'node:module';
import { entitiesOf, referencesOf, classLinks, groupOf, crossesEntity, byOf, onMain, ENDS } from './entity.mjs';
import { S, title, C, TINTS, UNKNOWN, LINE, width, wrap, text, rect, path, pill, frame, r } from './svg.mjs';

const ELK = createRequire(import.meta.url)('../vendor/elk.bundled.cjs');
const KEY = { pk: 'PK', fk: 'FK', uk: 'UK' };
const CLASS_KIND = { interface: '«interface»', abstract: '«abstract»', enum: '«enum»', record: '«record»' };
const STATE_KIND = { start: '시작', wait: '대기', end: '완료', fail: '실패' };
const ROW = 20;
const guess = (x, f) => (x.assumed?.includes(f) ? ' (추정)' : '');
const line = (x1, y1, x2, y2, color) => path(`M${r(x1)} ${r(y1)}L${r(x2)} ${r(y2)}`, { stroke: color, sw: 1.4 });
const ring = (x, y, color) => `<circle cx="${r(x)}" cy="${r(y)}" r="3.6" fill="${C.paper}" stroke="${color}" stroke-width="1.4"/>`;

function tableCard(view, t) {
  const cols = (t.columns ?? []).filter((c) => view.detail !== 'rough' || c.key || c.ref);
  const rows = cols.map((c) => ({ column: c.name, key: [].concat(c.key ?? []).map((k) => KEY[k]).join(' ') + guess(c, 'key'), left: c.name, right: view.detail === 'rough' ? '' : (c.type ? c.type + guess(c, 'type') : '미정') + (c.null ? ' NULL' : ''), gap: view.detail !== 'rough' && !c.type }));
  if (!t.columns?.length) rows.push({ left: '컬럼 미정', right: '', key: '', gap: true });
  const keyW = Math.max(0, ...rows.map((x) => width(x.key, 10))) + 10;
  const w = Math.max(width(t.label, 13, true) + 28, ...rows.map((x) => keyW + width(x.left, 11.5) + width(x.right, 11) + 46));
  return { title: t.label, rows, keyW, w };
}
function classCard(view, c) {
  const rows = [];
  if (view.detail !== 'rough') for (const part of [c.fields, c.methods]) {
    (part ?? []).forEach((s, i) => wrap(s, 11.5, 420).forEach((t, j) => rows.push({ left: t, indent: j ? 14 : 0, right: '', key: '', rule: !i && !j && rows.length > 0 })));
  }
  const kind = CLASS_KIND[c.kind];
  return { title: c.label, kind, rows, keyW: 0, w: Math.max(110, width(c.label, 13, true) + 28, kind ? width(kind, 10.5) + 28 : 0, ...rows.map((x) => width(x.left, 11.5) + 28 + (x.indent ?? 0))) };
}

const SPACING = {
  'elk.spacing.nodeNode': '30', 'elk.layered.spacing.nodeNodeBetweenLayers': '64', 'elk.spacing.edgeNode': '20', 'elk.spacing.edgeEdge': '14', 'elk.layered.spacing.edgeEdgeBetweenLayers': '14', 'elk.layered.spacing.edgeNodeBetweenLayers': '28',
};
const layoutOptions = (direction) => ({
  ...SPACING,
  'elk.algorithm': 'layered', 'elk.direction': direction, 'elk.hierarchyHandling': 'INCLUDE_CHILDREN', 'elk.edgeRouting': 'ORTHOGONAL', 'elk.json.edgeCoords': 'ROOT', 'elk.json.shapeCoords': 'ROOT',
  'elk.spacing.edgeLabel': '4', 'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES', 'elk.padding': '[top=4,left=4,bottom=4,right=4]', 'elk.randomSeed': '1', 'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',
});
const allEdges = (n) => [...(n.edges ?? []), ...(n.children ?? []).flatMap(allEdges)];
function pointsOf(e) {
  return (e.sections ?? []).map((s) => {
    const p = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint].map((q) => ({ ...q }));
    for (let i = 1; i < p.length; i++) for (const k of ['x', 'y']) if (Math.abs(p[i][k] - p[i - 1][k]) < 2.5) p[i][k] = p[i - 1][k];
    return p;
  });
}
const drawn = (pts) => pts.map((p, i) => `${i ? 'L' : 'M'}${r(p.x)} ${r(p.y)}`).join('');
const labelOf = (id, rows) => (rows.length ? [{ id: `l:${id}`, text: ' ', width: Math.max(...rows.map((x) => width(x.t, 11))) + 8, height: rows.length * 14 + 4 }] : []);

export async function renderEntities(m, view, notes = []) {
  const erd = view.type === 'erd', by = view.group_by ?? 'service';
  const { items, hidden } = entitiesOf(m, view);
  const byId = new Map(items.map((x) => [x.id, x]));
  const direction = erd || view.direction === 'horizontal' ? 'RIGHT' : 'DOWN';
  const elk = { id: 'root', children: [], edges: [], layoutOptions: layoutOptions(direction) };
  const groups = new Map(), cards = new Map();

  for (const x of items) {
    const card = (erd ? tableCard : classCard)(view, x);
    card.pills = [];
    const owner = x.service ? m.ownerOf(x.service) : { v: null, state: 'missing' };
    if (by !== 'service') card.pills.push(x.service ? { label: m.service(x.service).label + guess(x, 'service'), state: x.assumed?.includes('service') ? 'assumed' : 'ok' } : { label: '서비스 미정', state: 'missing' });
    else if (x.assumed?.includes('service')) card.pills.push({ label: '소속 추정', state: 'assumed' });
    if (by === 'none') card.pills.push({ label: m.ownerLabel(owner), state: owner.state });
    card.head = 30 + (card.kind ? 13 : 0) + card.pills.length * 22;
    card.w = Math.max(card.w, ...card.pills.map((p) => width(p.label, 10.5) + 42));
    const h = card.head + (card.rows.length ? card.rows.length * ROW + 8 : 0);
    const node = { id: `n:${x.id}`, width: card.w, height: h, ports: [], layoutOptions: erd ? { 'elk.portConstraints': 'FIXED_POS' } : {} };
    cards.set(x.id, { ...card, node });
    if (by === 'none') { elk.children.push(node); continue; }
    const key = groupOf(m, view, x);
    if (!groups.has(key)) {
      const name = by === 'owner' ? (key ? m.owner(key)?.label ?? key : '담당 미정') : key ? m.service(key).label : '서비스 미정';
      const g = { title: name, tint: key ? TINTS[[...groups.keys()].filter(Boolean).length % TINTS.length] : UNKNOWN, dash: key ? '' : '5 4', pills: by === 'service' && key ? [{ label: m.ownerLabel(owner), state: owner.state }] : [] };
      const min = Math.max(width(name, 12.5, true), ...g.pills.map((p) => width(p.label, 10.5) + 14)) + 40;
      // ELK 는 간격을 안쪽 상자에 물려주지 않는다.
      g.node = { id: `g:${key}`, children: [], layoutOptions: { ...SPACING, 'elk.padding': `[top=${g.pills.length ? 64 : 42},left=20,bottom=20,right=20]`, 'elk.nodeSize.constraints': 'MINIMUM_SIZE', 'elk.nodeSize.minimum': direction === 'DOWN' ? `(60,${min})` : `(${min},60)` } };
      groups.set(key, g); elk.children.push(g.node);
    }
    groups.get(key).node.children.push(node);
  }

  // ERD 의 선은 컬럼 옆에 닿는다. 부모는 오른쪽, 자식은 왼쪽이라 기호를 그릴 자리가 정해진다.
  // 한 컬럼을 반드시 하나와 없거나 하나로 함께 참조하면 기호가 겹치지 않게 위아래로 나눈다.
  const refs = erd ? referencesOf(m, items) : [];
  const columnPort = (id, column, side, optional) => {
    const mixed = side === 'EAST' && new Set(refs.filter((l) => l.to === id && l.targets[0] === column).map((l) => l.optional)).size > 1;
    const c = cards.get(id), key = `p:${id}:${column}:${side}${mixed ? optional : ''}`;
    if (!c.node.ports.some((p) => p.id === key)) {
      const i = Math.max(0, c.rows.findIndex((x) => x.column === column));
      c.node.ports.push({ id: key, width: 0, height: 0, x: side === 'EAST' ? c.w : 0, y: c.head + 4 + i * ROW + ROW / 2 + (mixed ? (optional ? 5 : -5) : 0), layoutOptions: { 'elk.port.side': side } });
    }
    return key;
  };
  const stem = (id, name) => { const c = cards.get(id), key = `p:${id}:${name}`; if (!c.node.ports.some((p) => p.id === key)) c.node.ports.push({ id: key, width: 0, height: 0 }); return key; };
  const info = new Map();
  (erd ? refs : classLinks(items)).forEach((l, i) => {
    const id = `e:${i}`, cat = by !== 'none' && crossesEntity(m, view, byId.get(l.from), byId.get(l.to)) ? 'cross' : 'edge';
    const rows = l.label ? wrap(l.label, 11, LINE).map((t) => ({ t })) : [];
    info.set(id, { ...l, cat, rows });
    const up = l.kind === 'extends' || l.kind === 'implements';
    elk.edges.push({
      id, labels: labelOf(i, rows),
      sources: [erd ? columnPort(l.to, l.targets[0], 'EAST', l.optional) : up ? stem(l.to, `${l.kind}:${cat}`) : `n:${l.from}`],
      targets: [erd ? columnPort(l.from, l.columns[0].name, 'WEST') : up ? `n:${l.from}` : `n:${l.to}`],
    });
  });
  const g = await new ELK().layout(elk);

  const under = [], lines = [], over = [], tags = [];
  const visit = (n) => {
    if (n.id.startsWith('g:')) {
      const b = groups.get(n.id.slice(2)), t = b.tint;
      under.push(rect(n.x, n.y, n.width, n.height, { fill: t.bg, stroke: b.dash ? t.dash ?? t.line : t.line, rx: S.zone, dash: b.dash, sw: 1.4 }));
      over.push(title(n.x + 14, n.y + 23, b.title, t));
      b.pills.forEach((p) => over.push(pill(n.x + 14, n.y + 34, p.label, p.state)));
      n.children.forEach(visit);
      return;
    }
    const c = cards.get(n.id.slice(2));
    over.push(rect(n.x, n.y, n.width, n.height, { fill: C.paper, stroke: C.box, rx: S.node }));
    let y = n.y + 20;
    if (c.kind) { over.push(text(n.x + n.width / 2, y - 3, c.kind, { size: 10.5, color: C.sub, anchor: 'middle' })); y += 13; }
    over.push(text(n.x + n.width / 2, y, c.title, { size: 13, weight: 700, anchor: 'middle' }));
    c.pills.forEach((p, i) => over.push(pill(n.x + (n.width - width(p.label, 10.5) - 14) / 2, y + 8 + i * 22, p.label, p.state)));
    if (c.rows.length) over.push(path(`M${r(n.x)} ${r(n.y + c.head)}H${r(n.x + n.width)}`, { stroke: C.box, sw: 1 }));
    c.rows.forEach((row, i) => {
      const top = n.y + c.head + 4 + i * ROW, base = top + 14;
      if (row.rule) over.push(path(`M${r(n.x)} ${r(top)}H${r(n.x + n.width)}`, { stroke: C.box, sw: 1 }));
      if (row.key) over.push(text(n.x + 12, base, row.key, { size: 10, weight: 700, color: C.sub }));
      over.push(text(n.x + 12 + c.keyW + (row.indent ?? 0), base, row.left, { size: 11.5, weight: /PK/.test(row.key) ? 700 : 400, color: row.gap && !row.right ? C.gap : C.ink }));
      if (row.right) over.push(text(n.x + n.width - 12, base, row.right, { size: 11, color: row.gap ? C.gap : C.sub, weight: row.gap ? 700 : 400, anchor: 'end' }));
    });
  };
  g.children.forEach(visit);

  for (const e of allEdges(g)) {
    const l = info.get(e.id), color = C[l.cat], sw = l.cat === 'cross' ? 1.8 : 1.3;
    for (const pts of pointsOf(e)) {
      if (erd) {
        lines.push(path(drawn(pts), { stroke: color, sw, dash: l.fk ? '' : '6 4' }));
        const a = pts[0], b = pts.at(-1);
        over.push(line(a.x + 7, a.y - 4, a.x + 7, a.y + 4, color), l.optional ? ring(a.x + 14, a.y, color) : line(a.x + 11, a.y - 4, a.x + 11, a.y + 4, color));
        if (l.single) over.push(line(b.x - 7, b.y - 5, b.x - 7, b.y + 5, color), ring(b.x - 14, b.y, color));
        else over.push(line(b.x - 11, b.y, b.x, b.y - 6, color), line(b.x - 11, b.y, b.x, b.y + 6, color), ring(b.x - 15, b.y, color));
      } else {
        const up = l.kind === 'extends' || l.kind === 'implements', whole = { aggregation: 'a', composition: 'd' }[l.kind];
        lines.push(path(drawn(pts), { stroke: color, sw, dash: ['implements', 'dependency'].includes(l.kind) ? '6 4' : '', tail: up ? `t-${l.cat}` : whole ? `${whole}-${l.cat}` : '', head: up ? '' : `o-${l.cat}` }));
      }
    }
    for (const q of e.labels ?? []) l.rows.forEach((row, i) => tags.push(text(q.x + q.width / 2, q.y + 12 + i * 14, row.t, { size: 11, anchor: 'middle', halo: true })));
  }
  const all = [...info.values()], has = (f) => all.some(f), axis = by === 'owner' ? '담당' : '서비스';
  const legend = (erd
    ? [has((l) => l.fk) && { color: C.edge, label: 'FK 제약' }, has((l) => !l.fk) && { color: C.edge, dash: '6 4', label: '논리 참조(제약 없음)' }]
    : [has((l) => l.kind === 'extends') && { color: C.edge, tail: 't-edge', label: '상속' }, has((l) => l.kind === 'implements') && { color: C.edge, dash: '6 4', tail: 't-edge', label: '구현' },
      has((l) => l.kind === 'composition') && { color: C.edge, tail: 'd-edge', head: 'o-edge', label: '합성' }, has((l) => l.kind === 'aggregation') && { color: C.edge, tail: 'a-edge', head: 'o-edge', label: '집합' },
      has((l) => l.kind === 'association') && { color: C.edge, head: 'o-edge', label: '연관' }, has((l) => l.kind === 'dependency') && { color: C.edge, dash: '6 4', head: 'o-edge', label: '의존' }])
    .concat(has((l) => l.cat === 'cross') && { color: C.cross, sw: 1.8, label: `다른 ${axis}로 가는 참조` }).filter(Boolean);
  const reading = erd && all.length ? '세로줄 둘은 반드시 하나, 원과 세로줄은 없거나 하나, 원과 갈래는 없거나 여럿' : '';
  return frame({ meta: m.meta, view, body: under.join('') + lines.join('') + over.join('') + tags.join(''), w: g.width, h: g.height, legend, notes: [reading, hidden ? `이 그림에서 뺀 ${erd ? '테이블' : '클래스'} ${hidden}개` : '', ...notes] });
}

export async function renderState(m, view, notes = []) {
  const x = m.index.machines.get(view.machine), states = new Map(x.states.map((s) => [s.id, s]));
  const direction = view.direction === 'vertical' ? 'DOWN' : 'RIGHT';
  const elk = { id: 'root', children: [], edges: [], layoutOptions: { ...layoutOptions(direction), 'elk.layered.spacing.nodeNodeBetweenLayers': '40' } };
  const info = new Map(), cards = new Map();
  for (const s of x.states) {
    const rows = wrap(s.label ?? s.id, 13, LINE).map((t) => ({ t, size: 13, weight: 700, color: C.ink }));
    for (const t of s.note ? wrap(s.note, 11, 200) : []) rows.push({ t, size: 11, color: C.sub });
    const kind = STATE_KIND[s.kind];
    cards.set(s.id, { rows, kind, type: s.kind });
    elk.children.push({ id: `n:${s.id}`, width: Math.max(96, ...rows.map((y) => width(y.t, y.size, y.weight === 700)), kind ? width(kind, 10.5) + 14 : 0) + 30, height: 18 + rows.reduce((a, y) => a + y.size + 5, 0) + (kind ? 24 : 0) });
    if (s.kind !== 'start') continue;
    elk.children.push({ id: `dot:${s.id}`, width: 14, height: 14 });
    elk.edges.push({ id: `start:${s.id}`, sources: [`dot:${s.id}`], targets: [`n:${s.id}`] });
    info.set(`start:${s.id}`, { rows: [], cat: 'edge' });
  }
  (x.transitions ?? []).forEach((t, i) => {
    const rows = wrap((t.label ?? '조건 미정') + guess(t, 'label'), 11, 200).map((v) => ({ t: v, color: t.label && !guess(t, 'label') ? C.ink : C.gap }));
    if (guess(t, 'from') || guess(t, 'to')) rows.push({ t: '전이 추정', color: C.gap });
    if (t.guard) for (const v of wrap(`[${t.guard}]`, 11, 200)) rows.push({ t: v, color: C.sub });
    if (t.by && t.by !== x.by) rows.push({ t: `by ${m.service(t.by).label}${guess(t, 'by')}`, color: guess(t, 'by') ? C.gap : C.sub });
    const main = onMain(x, t), cat = main ? 'cross' : states.get(t.to).kind === 'fail' ? 'fail' : 'edge';
    info.set(`t:${i}`, { rows, cat });
    elk.edges.push({ id: `t:${i}`, sources: [`n:${t.from}`], targets: [`n:${t.to}`], labels: labelOf(i, rows), layoutOptions: main ? { 'elk.layered.priority.direction': '10', 'elk.layered.priority.straightness': '10', 'elk.layered.priority.shortness': '10' } : {} });
  });
  const g = await new ELK().layout(elk);
  const lines = [], over = [], tags = [];
  for (const n of g.children) {
    if (n.id.startsWith('dot:')) { over.push(`<circle cx="${r(n.x + 7)}" cy="${r(n.y + 7)}" r="6" fill="${C.ink}"/>`); continue; }
    const c = cards.get(n.id.slice(2)), stroke = c.type === 'fail' ? C.fail : C.box;
    over.push(rect(n.x, n.y, n.width, n.height, { fill: C.paper, stroke, rx: 18, dash: c.type === 'wait' ? '5 4' : '', sw: 1.4 }));
    if (ENDS.includes(c.type)) over.push(rect(n.x + 3.5, n.y + 3.5, n.width - 7, n.height - 7, { stroke, rx: 15 }));
    let y = n.y + 8;
    for (const row of c.rows) { y += row.size + 5; over.push(text(n.x + n.width / 2, y - 2, row.t, { ...row, anchor: 'middle' })); }
    if (c.kind) over.push(pill(n.x + (n.width - width(c.kind, 10.5) - 14) / 2, y + 5, c.kind));
  }
  const rank = (e) => ['edge', 'fail', 'cross'].indexOf(info.get(e.id).cat);
  for (const e of allEdges(g).sort((a, b) => rank(a) - rank(b))) {
    const t = info.get(e.id);
    for (const pts of pointsOf(e)) lines.push(path(drawn(pts), { stroke: C[t.cat], sw: t.cat === 'cross' ? 2 : 1.3, head: `h-${t.cat}` }));
    for (const q of e.labels ?? []) t.rows.forEach((row, i) => tags.push(text(q.x + q.width / 2, q.y + 12 + i * 14, row.t, { size: 11, color: row.color, anchor: 'middle', halo: true })));
  }
  const used = new Set((x.transitions ?? []).map((_, i) => info.get(`t:${i}`).cat));
  const legend = [used.has('cross') && { color: C.cross, sw: 2, head: 'h-cross', label: '정상 경로' }, used.has('edge') && { color: C.edge, head: 'h-edge', label: '그 밖의 전이' }, used.has('fail') && { color: C.fail, head: 'h-fail', label: '실패로 가는 전이' }].filter(Boolean);
  const fact = m.fact(x, 'service'), owner = x.service ? m.ownerOf(x.service) : { v: null, state: 'missing' };
  const lost = (x.transitions ?? []).filter((t) => !byOf(x, t)).length;
  const scope = [
    { label: fact.v ? `소속 ${m.service(fact.v).label}${guess(x, 'service')}` : '소속 서비스 미정', state: fact.state }, { label: m.ownerLabel(owner), state: owner.state },
    x.field && { label: `저장 ${x.field}${guess(x, 'field')}`, state: m.fact(x, 'field').state },
    x.by && { label: `전이 주체 ${m.service(x.by).label}${guess(x, 'by')}`, state: m.fact(x, 'by').state }, lost && { label: `주체 미정인 전이 ${lost}개`, state: 'missing' },
  ].filter(Boolean);
  return frame({ meta: m.meta, view, scope, body: lines.join('') + over.join('') + tags.join(''), w: g.width, h: g.height, legend, notes });
}
