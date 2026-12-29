// structure, flow 뷰를 그린다. 배치는 ELK 에 맡긴다.
import { createRequire } from 'node:module';
import { project, bundle, groupKey, tagsOf, crossesGroup, axisName } from './view.mjs';
import { S, title, C, TINTS, UNKNOWN, LINE, width, wrap, text, rect, path, pill, frame, r } from './svg.mjs';

const ELK = createRequire(import.meta.url)('../vendor/elk.bundled.cjs');
const ZONE_KIND = { host: '호스트', cluster: '클러스터', network: '네트워크', platform: '플랫폼', external: '외부' };
const portText = (ports) => ports.map((p) => p.port).join(', ');

export async function renderMap(m, view, notes = []) {
  const { nodes, links, hidden } = project(m, view);
  const by = view.group_by ?? 'zone';
  const flow = view.type === 'flow', detailed = flow || view.detail === 'detail';
  const shown = new Set(nodes);
  const parentOf = (id) => m.lineage(id).slice(1).find((s) => shown.has(s.id))?.id;
  const hasKids = new Set(nodes.map(parentOf).filter(Boolean));

  const boxes = new Map();           // ELK id -> { kind, ...그릴 내용 }
  const elk = { id: 'root', children: [], edges: [] };
  const made = new Map([['root', elk]]);

  const container = (key, parentKey, box) => {
    if (made.has(key)) return made.get(key);
    box.pills ??= [];
    const titleW = Math.max(width(box.title, 12.5, true), box.pills.reduce((a, p) => a + width(p.label, 10.5) + 20, 0)) + 34;
    // ELK 는 세로 방향일 때 안에 요소가 있는 상자의 최소 너비와 높이를 바꿔 읽는다.
    const node = { id: key, children: [], layoutOptions: { 'elk.padding': `[top=${box.pills.length ? 60 : 40},left=20,bottom=20,right=20]`, 'elk.nodeSize.constraints': 'MINIMUM_SIZE', 'elk.nodeSize.minimum': view.direction === 'vertical' ? `(60,${titleW})` : `(${titleW},60)` } };
    made.set(key, node); boxes.set(key, { kind: 'group', ...box });
    made.get(parentKey).children.push(node);
    return node;
  };
  let tint = 0;
  const tints = new Map();
  const tintOf = (k) => { if (!tints.has(k)) tints.set(k, TINTS[tint++ % TINTS.length]); return tints.get(k); };

  const groupFor = (id) => {
    const s = m.service(id);
    if (by === 'none' || (s.kind === 'actor' && !groupKey(m, view, id))) return 'root';
    if (by === 'zone') {
      const z = m.zoneOf(id);
      if (!z.v) { container('g:?', 'root', { title: '위치 미정', tint: UNKNOWN, dash: '5 4' }); return 'g:?'; }
      let parent = 'root';
      const chain = m.zones_of(z.v).reverse();
      for (const zone of chain) {
        const own = m.fact(zone, 'owner');
        container(`g:${zone.id}`, parent, {
          title: `${zone.label}`, tag: ZONE_KIND[zone.kind], pills: own.v ? [{ label: `운영 ${m.ownerLabel(own)}`, state: own.state }] : [],
          tint: tintOf(chain[0].id), dash: zone.kind === 'external' ? '5 4' : '', depth: chain.indexOf(zone),
        });
        parent = `g:${zone.id}`;
      }
      return parent;
    }
    const k = groupKey(m, view, id);
    const title = by === 'owner' ? m.ownerLabel({ v: k || null, state: 'ok' }) : k || `${by} 미정`;
    container(`g:${k || '?'}`, 'root', { title, tint: k ? tintOf(k) : UNKNOWN, dash: k ? '' : '5 4', depth: 0 });
    return `g:${k || '?'}`;
  };

  const sorted = [...nodes].sort((a, b) => m.lineage(a).length - m.lineage(b).length);
  for (const id of sorted) {
    const s = m.service(id);
    const parent = parentOf(id) ? `s:${parentOf(id)}` : groupFor(id);
    if (hasKids.has(id)) {
      const o = tagsOf(m, view, id);
      container(`s:${id}`, parent, { title: s.label, pills: o, service: true });
      continue;
    }
    const rows = wrap(s.label, 13, LINE).map((t) => ({ t, size: 13, weight: 700, color: C.ink }));
    const add = (f, prefix = '', style = {}) => { for (const t of wrap(prefix + [].concat(f.v).join(', ') + (f.state === 'assumed' ? ' (추정)' : ''), 11, LINE)) rows.push({ t, size: 11, color: C.sub, ...style }); };
    const missing = [];
    const tech = m.fact(s, 'tech');
    if (tech.v) add(tech); else if (!flow && !['actor', 'external'].includes(s.kind)) missing.push('기술스택');
    if (detailed && s.kind !== 'actor') {
      const unit = m.inherited(id, 'unit'), called = links.some((l) => l.to === id);
      // 상위 서비스의 포트는 호출을 받는 모듈에만 물려준다. 아무도 부르지 않는 워커가 포트를 연 것처럼 보이면 안 된다.
      const ports = called ? m.inherited(id, 'ports') : m.fact(s, 'ports');
      if (unit.v) add(unit); else missing.push('배포 단위');
      if (ports.v) add({ v: portText(ports.v), state: ports.state }, 'IN ', { color: C.in, weight: 700 }); else if (called) missing.push('포트');
    }
    if (missing.length) wrap(`미정: ${missing.join(', ')}`, 11, LINE).forEach((t) => rows.push({ t, size: 11, color: C.gap, weight: 600 }));
    const pills = tagsOf(m, view, id);
    const w = Math.max(120, ...rows.map((x) => width(x.t, x.size, x.weight === 700)), ...pills.map((p) => width(p.label, 10.5) + 14)) + 28;
    const h = 18 + rows.reduce((a, x) => a + x.size + 5, 0) + pills.length * 22 + (pills.length ? 4 : 0);
    boxes.set(`s:${id}`, { kind: 'node', rows, pills, type: s.kind });
    const node = { id: `s:${id}`, width: w, height: h };
    made.set(node.id, node);
    made.get(parent).children.push(node);
  }

  const inside = (id) => m.zones_of(m.zoneOf(id).v).some((z) => z.id === view.focus);
  // 한 요소에서 나가는 같은 색의 단방향 선은 한 자리에서 출발해 줄기처럼 갈라진다.
  // 양방향 선과 들어오는 선은 줄기를 나눠 쓰지 않는다. 나눠 쓰면 없는 호출이 있는 것처럼 읽힌다.
  const stem = (id, cat) => {
    const node = made.get(`s:${id}`), port = `p:${id}:${cat}`;
    node.ports ??= [];
    if (!node.ports.some((p) => p.id === port)) node.ports.push({ id: port, width: 0, height: 0 });
    return port;
  };
  const edges = bundle(m, view, nodes, links).map((e, i) => {
    const a = inside(e.from), b = inside(e.to);
    const cat = flow ? (!a && b ? 'in' : a && !b ? 'out' : 'edge') : crossesGroup(m, view, e.from, e.to) ? 'cross' : 'edge';
    const rows = [];
    for (const { link: l, no, back } of e.all) {
      const n = no ? `${no}. ` : '';
      const proto = m.fact(l, 'protocol'), port = m.fact(l, 'port');
      const real = (f) => f.v && f.v !== '-';
      const contract = [real(proto) ? proto.v : '', real(port) ? port.v : ''].filter(Boolean).join(' ');
      const lost = m.crosses(l.from, l.to) ? [!proto.v && '프로토콜', !port.v && '포트'].filter(Boolean).join(', ') : '';
      const guess = contract && (proto.state === 'assumed' || port.state === 'assumed') ? ' (추정)' : '';
      const push = (row) => { if (!rows.some((x) => x.t === row.t && x.turn === row.turn)) rows.push(row); };
      // 양방향 선에서는 어느 쪽으로 가는 말인지 배치가 끝난 뒤 글자 앞에 화살표로 붙인다.
      if (!flow) wrap(n + l.label, 11, LINE).forEach((t, j) => push({ t, color: C.ink, turn: e.both && !j ? (back ? 'back' : 'go') : undefined }));
      // 러프의 선에는 용도만 적는다. 프로토콜은 그림 아래 표에 있다.
      if (detailed) { const t = (flow ? n : '') + ([contract + guess, lost && `${lost} 미정`].filter(Boolean).join(', ') || (flow ? l.label : '')); if (t) push({ t, color: lost || guess ? C.gap : C.sub, weight: lost ? 600 : 400 }); }
    }
    boxes.set(`e:${i}`, { rows, cat, both: e.both, async: e.all.every((x) => x.link.mode === 'async') });
    return { id: `e:${i}`, sources: [e.both ? `s:${e.from}` : stem(e.from, cat)], targets: [`s:${e.to}`], labels: rows.length ? [{ id: `l:${i}`, text: ' ', width: Math.max(...rows.map((x) => width(x.t, 11) + (x.turn ? 16 : 0))) + 8, height: rows.length * 14 + 4 }] : [] };
  });
  elk.edges = edges;
  elk.layoutOptions = {
    'elk.algorithm': 'layered', 'elk.direction': view.direction === 'vertical' ? 'DOWN' : 'RIGHT', 'elk.hierarchyHandling': 'INCLUDE_CHILDREN', 'elk.edgeRouting': 'ORTHOGONAL',
    'elk.json.edgeCoords': 'ROOT', 'elk.json.shapeCoords': 'ROOT', 'elk.spacing.nodeNode': '28', 'elk.layered.spacing.nodeNodeBetweenLayers': '46',
    'elk.spacing.edgeNode': '18', 'elk.spacing.edgeEdge': '12', 'elk.layered.spacing.edgeEdgeBetweenLayers': '12', 'elk.layered.spacing.edgeNodeBetweenLayers': '18',
    'elk.spacing.edgeLabel': '4', 'elk.layered.considerModelOrder.strategy': 'NODES_AND_EDGES', 'elk.padding': '[top=4,left=4,bottom=4,right=4]', 'elk.randomSeed': '1',
    'elk.layered.nodePlacement.strategy': 'NETWORK_SIMPLEX',

  };
  const g = await new ELK().layout(elk);

  const groups = [], cards = [], lines = [], tags = [];
  const visit = (n) => {
    const b = boxes.get(n.id);
    if (b?.kind === 'group') {
      const t = b.tint ?? { bg: C.paper, line: C.box, ink: C.ink };
      groups.push(rect(n.x, n.y, n.width, n.height, { fill: b.service ? C.service : b.depth ? C.inner : t.bg, stroke: b.depth && C.innerLine ? C.innerLine : b.dash ? t.dash ?? t.line : t.line, rx: S.zone, dash: b.dash, sw: b.depth ? 1 : 1.4 }));
      cards.push(b.service ? text(n.x + 14, n.y + 23, b.title, { size: 12.5, weight: 700, color: C.ink }) : title(n.x + 14, n.y + 23, b.title, t));
      if (b.tag && width(b.title, 12.5, true) + width(b.tag, 10.5) + 40 < n.width) cards.push(text(n.x + n.width - 12, n.y + 22, b.tag, { size: 10.5, color: C.tag ?? t.ink, anchor: 'end' }));
      let px = n.x + 14;
      for (const p of b.pills) { cards.push(pill(px, n.y + 32, p.label, p.state)); px += width(p.label, 10.5) + 20; }
    } else if (b?.kind === 'node') {
      const store = b.type === 'store', actor = b.type === 'actor';
      cards.push(rect(n.x, n.y, n.width, n.height, { fill: C.paper, stroke: C.box, rx: actor ? n.height / 2 : S.node, dash: b.type === 'external' ? '4 3' : '' }));
      if (store) cards.push(path(`M${r(n.x + 5)} ${r(n.y + 5)}H${r(n.x + n.width - 5)}`, { stroke: C.box, sw: 1 }));
      let y = n.y + 8;
      for (const row of b.rows) { y += row.size + 5; cards.push(text(n.x + n.width / 2, y - 2, row.t, { ...row, anchor: 'middle' })); }
      for (const p of b.pills) { cards.push(pill(n.x + (n.width - width(p.label, 10.5) - 14) / 2, y + 6, p.label, p.state)); y += 22; }
    }
    n.children?.forEach(visit);
  };
  g.children.forEach(visit);
  const allEdges = (n) => [...(n.edges ?? []), ...(n.children ?? []).flatMap(allEdges)];
  const strong = (e) => (boxes.get(e.id).cat === 'edge' ? 0 : 1);
  for (const e of allEdges(g).sort((a, b) => strong(a) - strong(b))) {
    const b = boxes.get(e.id);
    for (const s of e.sections ?? []) {
      const pts = [s.startPoint, ...(s.bendPoints ?? []), s.endPoint].map((p) => ({ ...p }));
      // 영역 경계에서 생기는 1px 안팎의 어긋남을 편다.
      for (let i = 1; i < pts.length; i++) for (const k of ['x', 'y']) if (Math.abs(pts[i][k] - pts[i - 1][k]) < 2.5) pts[i][k] = pts[i - 1][k];
      lines.push(path(pts.map((p, i) => `${i ? 'L' : 'M'}${r(p.x)} ${r(p.y)}`).join(''), { stroke: C[b.cat], sw: b.cat === 'edge' ? 1.3 : 1.8, dash: b.async ? '6 4' : '', head: `h-${b.cat}`, tail: b.both ? `h-${b.cat}` : '' }));
    }
    const s0 = e.sections?.[0]?.startPoint, s1 = e.sections?.at(-1)?.endPoint;
    const flat = s0 && Math.abs(s1.x - s0.x) >= Math.abs(s1.y - s0.y), fwd = s0 && (flat ? s1.x > s0.x : s1.y > s0.y);
    const glyph = (turn) => (turn ? ((turn === 'go') === fwd ? (flat ? '→ ' : '↓ ') : (flat ? '← ' : '↑ ')) : '');
    for (const l of e.labels ?? []) b.rows.forEach((row, i) => tags.push(text(l.x + l.width / 2, l.y + 12 + i * 14, glyph(row.turn) + row.t, { size: 11, color: row.color, weight: row.weight, anchor: 'middle', halo: true })));
  }
  const used = new Set([...boxes.values()].map((b) => b.cat).filter(Boolean));
  const name = m.zone(view.focus)?.label;
  const legend = [
    used.has('in') && { color: C.in, head: 'h-in', label: `IN: ${name} 으로 들어옴` }, used.has('out') && { color: C.out, head: 'h-out', label: `OUT: ${name} 에서 나감` },
    used.has('cross') && { color: C.cross, head: 'h-cross', sw: 1.8, label: `다른 ${axisName(view)}로 가는 연결` }, used.has('edge') && { color: C.edge, head: 'h-edge', label: flow ? '영역 내부 또는 외부끼리' : `같은 ${axisName(view)} 안의 연결` },
    [...boxes.values()].some((b) => b.both) && { color: C.edge, head: 'h-edge', tail: 'h-edge', label: '서로 부름' },
    [...boxes.values()].some((b) => b.async) && { color: C.edge, dash: '6 4', head: 'h-edge', label: '비동기' },
  ].filter(Boolean);
  return frame({ meta: m.meta, view, body: groups.join('') + lines.join('') + cards.join('') + tags.join(''), w: g.width, h: g.height, legend, notes: [hidden ? `이 그림에서 뺀 서비스 ${hidden}개` : '', ...notes] });
}
