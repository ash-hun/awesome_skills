// 뷰 = 모델의 투영. 어떤 요소와 연결이 그려지는지만 정한다. 좌표는 모른다.
import { walkSteps } from './model.mjs';
import { ENTITY_VIEWS } from './entity.mjs';

// 시퀀스의 화살표를 줄인다. 지우지 않고 다른 자리로 옮긴다.
//   바로 돌아오는 응답은 요청 화살표의 둘째 줄이 된다.
//   rough 에서는 모듈을 서비스로 접고, 같은 영역 안의 호출은 부른 쪽 생명선 위의 작업 상자가 된다.
export function stepsOf(m, view) {
  const rough = view.detail === 'rough';
  const lift = (id) => (rough ? m.root(id) : id);
  const fold = (steps) => {
    const out = [];
    for (const s of steps ?? []) {
      const prev = out.at(-1);
      if (s.fragment) { out.push({ ...s, ...(s.steps ? { steps: fold(s.steps) } : { branches: s.branches.map((b) => ({ ...b, steps: fold(b.steps) })) }) }); continue; }
      if (s.note) { out.push({ ...s, over: [...new Set((s.over ?? []).map(lift))] }); continue; }
      const from = lift(s.from), to = lift(s.to);
      if (rough && (from === to || !crossesGroup(m, view, from, to))) {
        const at = s.return ? to : from, line = `${s.from === s.to ? '' : `${m.service(s.return ? s.from : s.to).label}: `}${s.label}`;
        if (prev?.act && prev.at === at) prev.act.push(line); else out.push({ at, act: [line] });
        continue;
      }
      if (s.return && prev?.from === to && prev.to === from && !prev.return && !prev.reply) { prev.reply = s.label; continue; }
      out.push({ ...s, from, to });
    }
    return out;
  };
  return fold(view.steps);
}

export function participantsOf(m, view) {
  const used = new Set();
  walkSteps(stepsOf(m, view), (s) => { for (const id of [s.from, s.to, s.at, ...(s.over ?? [])]) if (id) used.add(id); });
  const rough = view.detail === 'rough';
  const first = (view.participants ?? []).map((id) => (rough ? m.root(id) : id)).filter((id) => !rough || used.has(id));
  const ids = [...new Set([...first, ...used])];
  if (view.group_by === 'none') return ids;
  // 같은 영역끼리 붙인다. 떨어져 있으면 경계를 띠로 그릴 수 없다.
  const order = [];
  for (const id of ids) { const z = groupKey(m, view, id); if (!order.includes(z)) order.push(z); }
  return order.flatMap((z) => ids.filter((id) => groupKey(m, view, id) === z));
}

// 구조도의 선을 줄인다. 무엇이 합쳐졌는지는 all 에 남고, 표에는 원래 연결이 모두 나온다.
//   한 상대가 같은 서비스의 모듈 둘 이상과 이어지면 서비스 상자에 한 번만 잇는다.
//   같은 두 지점의 연결은 한 선이 되고, 양방향이면 화살촉을 양쪽에 단다.
//   flow 는 방향마다 여는 규칙이 다르므로 양방향을 합치지 않는다.
export function bundle(m, view, nodes, links) {
  const parent = (id) => m.lineage(id).slice(1).find((s) => nodes.includes(s.id))?.id;
  const inside = (id, box) => m.lineage(id).some((s) => s.id === box);
  const peers = new Map();
  const note = (id, other) => { const p = parent(id); if (!p || inside(other, p)) return; const k = `${p}|${other}`; if (!peers.has(k)) peers.set(k, new Set()); peers.get(k).add(id); };
  for (const l of links) { note(l.from, l.to); note(l.to, l.from); }
  const lift = (id, other) => { const p = parent(id); return p && peers.get(`${p}|${other}`)?.size > 1 ? p : id; };
  const out = new Map();
  for (const l of links) {
    const from = lift(l.from, l.to), to = lift(l.to, l.from);
    const back = view.type !== 'flow' && out.get(`${to}>${from}`);
    if (back) { back.both = true; back.all.push({ ...l, back: true }); continue; }
    const k = `${from}>${to}`;
    if (!out.has(k)) out.set(k, { from, to, all: [] });
    out.get(k).all.push(l);
  }
  return [...out.values()];
}

export function groupKey(m, view, id) {
  const by = view.group_by ?? 'zone';
  if (by === 'zone') return m.zoneOf(id).v ?? '';
  if (by === 'owner') return m.ownerOf(id).v ?? '';
  for (const s of m.lineage(id)) if (s.tags?.[by]) return s.tags[by];
  return '';
}

// 강조색은 그 뷰가 묶은 축의 경계를 따른다.
export function crossesGroup(m, view, a, b) {
  const x = { ...view, group_by: !view.group_by || view.group_by === 'none' ? 'zone' : view.group_by };
  return groupKey(m, x, a) !== groupKey(m, x, b) || !groupKey(m, x, a);
}
export const axisName = (view) => ({ owner: '담당', zone: '실행 위치', none: '실행 위치' })[view.group_by ?? 'zone'] ?? view.group_by;

// 요소에 붙는 이름표. 묶는 데 쓰지 않은 축은 값을 적고, 묶는 데 쓴 축은 추정일 때만 알린다.
// 그래야 어느 뷰에서도 위치와 담당이 함께 보이고, 추정이 확정처럼 보이지 않는다.
export function tagsOf(m, view, id) {
  const by = view.group_by ?? 'zone', s = m.service(id), out = [];
  if (s.kind === 'actor') return out;
  const zone = m.zoneOf(id), owner = m.ownerOf(id);
  if (by !== 'owner') out.push({ label: m.ownerLabel(owner), state: owner.state });
  else if (owner.state === 'assumed') out.push({ label: '담당 추정', state: 'assumed' });
  if (by !== 'zone') out.push({ label: m.zoneLabel(zone), state: zone.state });
  else if (zone.state === 'assumed') out.push({ label: '위치 추정', state: 'assumed' });
  if (view.detail === 'rough' && m.services.some((x) => x.id !== id && m.root(x.id) === id && x.assumed?.includes('part_of'))) out.push({ label: '일부 모듈 소속 추정', state: 'assumed' });
  if (s.assumed?.includes('part_of')) out.push({ label: '소속 추정', state: 'assumed' });
  return out;
}

export function project(m, view) {
  if (ENTITY_VIEWS.includes(view.type)) return { nodes: [], links: [], hidden: 0 };
  if (view.type === 'sequence') {
    const nodes = participantsOf(m, view);
    const links = [];
    walkSteps(view.steps, (s) => {
      if (!s.from || !s.to || s.from === s.to) return;
      const link = s.return ? m.linkBetween(s.to, s.from) : m.linkBetween(s.from, s.to);
      if (link && !links.some((l) => l.link === link)) links.push({ link, from: link.from, to: link.to });
    });
    return { nodes, links, hidden: 0 };
  }
  // 순서를 정한 뷰는 그 순서에 나오는 서비스만 답에 필요하다.
  const ordered = view.order?.length ? new Set(view.order.flatMap((id) => { const l = m.link(id); return l ? [l.from, l.to] : []; })) : null;
  const picked = (s) => {
    if (!view.include?.length) return !ordered || ordered.has(s.id);
    return m.lineage(s.id).some((x) => view.include.includes(x.id)) || m.zones_of(m.zoneOf(s.id).v).some((z) => view.include.includes(z.id));
  };
  const rough = view.detail === 'rough';
  const lift = (id) => (rough ? m.root(id) : id);
  const nodes = [...new Set(m.services.filter(picked).map((s) => lift(s.id)))];
  const pool = view.order?.length ? view.order.map((id) => m.link(id)).filter(Boolean) : m.links;
  const links = [];
  for (const link of pool) {
    const from = lift(link.from), to = lift(link.to);
    if (from === to || !nodes.includes(from) || !nodes.includes(to)) continue;
    links.push({ link, from, to, no: view.order?.length ? view.order.indexOf(link.id) + 1 : undefined });
  }
  return { nodes, links, hidden: new Set(m.services.map((s) => lift(s.id))).size - nodes.length };
}
