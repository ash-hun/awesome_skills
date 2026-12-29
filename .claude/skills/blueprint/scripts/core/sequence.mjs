// sequence 뷰를 그린다. 세로 띠가 영역이고, 띠를 넘는 화살표가 협업 접점이다.
import { participantsOf, stepsOf, groupKey, tagsOf, crossesGroup, axisName } from './view.mjs';
import { walkSteps } from './model.mjs';
import { S, title, C, TINTS, UNKNOWN, LINE, width, wrap, text, rect, path, pill, frame, r } from './svg.mjs';

const LABEL = 11.5, NUM = 20;

export function renderSequence(m, view, notes = []) {
  const by = view.group_by ?? 'zone';
  const ids = participantsOf(m, view), steps = stepsOf(m, view);
  const ACT = LINE + 110; // 앞에 붙는 상대 이름의 몫
  const actLines = (s) => s.act.flatMap((t) => wrap(t, 11, ACT - 20));
  const actW = (s) => Math.max(...actLines(s).map((t) => width(t, 11))) + 20;
  const at = new Map(ids.map((id, i) => [id, i]));
  const key = (id) => groupKey(m, view, id);

  // 참여자 머리: 이름, 어느 서비스의 일부인지, 묶지 않은 축의 이름표
  const heads = ids.map((id) => {
    const s = m.service(id), up = m.lineage(id)[1];
    const rows = wrap(s.label, 13, LINE).map((t) => ({ t, size: 13, weight: 700 }));
    if (up) wrap(`${up.label} 의 일부`, 10.5, LINE).forEach((t) => rows.push({ t, size: 10.5, color: C.sub }));
    else if (s.tech) wrap([].concat(s.tech).join(', '), 10.5, LINE).forEach((t) => rows.push({ t, size: 10.5, color: C.sub }));
    const pills = tagsOf(m, view, id);
    return { rows, pills, w: Math.max(96, ...rows.map((x) => width(x.t, x.size, x.weight === 700)), ...pills.map((p) => width(p.label, 10.5) + 14)) + 22, h: 16 + rows.reduce((a, x) => a + x.size + 5, 0) + pills.length * 22 };
  });
  // 작업 상자가 넓으면 참여자 상자가 아니라 그 열이 차지하는 폭만 넓힌다.
  for (const h of heads) h.lane = h.w;
  walkSteps(steps, (s) => { if (s.act) { const h = heads[at.get(s.at)]; h.lane = Math.max(h.lane, actW(s) + 44); } });
  const headH = Math.max(...heads.map((h) => h.h));

  // 영역 띠
  const bands = [];
  ids.forEach((id, i) => {
    const k = key(id), last = bands.at(-1);
    if (last && last.k === k && by !== 'none') { last.to = i; return; }
    const z = by === 'zone' ? m.zone(k) : null;
    const title = by === 'none' ? '' : by === 'zone' ? z?.label ?? '위치 미정' : by === 'owner' ? m.owner(k)?.label ?? '담당 미정' : k || `${by} 미정`;
    const own = z ? m.fact(z, 'owner') : { v: null };
    const actor = !k && m.service(id).kind === 'actor';
    bands.push({ k, from: i, to: i, title: actor ? '' : title, sub: own.v ? `운영 ${m.ownerLabel(own)}` : '', subState: own.state, tint: actor ? null : k ? TINTS[bands.length % TINTS.length] : UNKNOWN, dash: !k || z?.kind === 'external' ? '5 4' : '' });
  });

  // 열 간격: 라벨이 들어갈 만큼만 벌린다.
  const n = ids.length;
  const gap = Array.from({ length: Math.max(0, n - 1) }, (_, i) => Math.max(120, (heads[i].lane + heads[i + 1].lane) / 2 + (key(ids[i]) === key(ids[i + 1]) ? 18 : 46)));
  const msgs = [];
  walkSteps(steps, (s) => { if (s.from && s.to) msgs.push(s); });
  const span = (s) => [Math.min(at.get(s.from), at.get(s.to)), Math.max(at.get(s.from), at.get(s.to))];
  for (const s of [...msgs].sort((a, b) => (span(a)[1] - span(a)[0]) - (span(b)[1] - span(b)[0]))) {
    const [a, b] = span(s);
    const need = Math.min(Math.max(width(s.label, LABEL), width(s.reply ? `Response: ${s.reply}` : '', LABEL)), LINE) + NUM + 30;
    if (a === b) { if (a < n - 1) gap[a] = Math.max(gap[a], need + 34); continue; }
    const have = gap.slice(a, b).reduce((x, y) => x + y, 0);
    if (have < need) for (let i = a; i < b; i++) gap[i] += (need - have) / (b - a);
  }
  for (const b of bands) { // 띠 제목이 잘리지 않게
    const need = Math.max(width(b.title, 12.5, true), width(b.sub, 10.5) + 14) + 28;
    b.pad = Math.max(12, (need - (gap.slice(b.from, b.to).reduce((x, y) => x + y, 0) + (heads[b.from].lane + heads[b.to].lane) / 2)) / 2);
  }
  for (let i = 1; i < bands.length; i++) {
    const j = bands[i].from - 1, need = heads[j].lane / 2 + bands[i - 1].pad + heads[j + 1].lane / 2 + bands[i].pad + 12;
    gap[j] = Math.max(gap[j], need);
  }
  const x0 = heads[0].lane / 2 + bands[0].pad + 2;
  const X = [x0];
  gap.forEach((g, i) => X.push(X[i] + g));
  const lastSelf = msgs.filter((s) => s.from === s.to && at.get(s.from) === n - 1).map((s) => Math.min(width(s.label, LABEL), LINE) + NUM + 52);
  let right = X[n - 1] + Math.max(heads[n - 1].lane / 2 + bands.at(-1).pad + 2, ...lastSelf);

  const bandTop = 0, headTop = bands.some((b) => b.sub) ? 58 : 36;
  let y = headTop + headH + 26, no = 0;
  const back = [], front = [];

  const bounds = (list) => { const c = []; walkSteps(list, (s) => { for (const id of [s.from, s.to, s.at, ...(s.over ?? [])]) if (id) c.push(at.get(id)); }); return c.length ? [Math.min(...c), Math.max(...c)] : [0, n - 1]; };
  // 조각 상자는 안에 든 상자를 감싸고, 조건 문구가 한 줄에 들어갈 만큼 넓다.
  const branchesOf = (s) => (s.steps ? [{ when: s.when, steps: s.steps }] : s.branches);
  const insetOf = (depth) => 30 - Math.min(depth, 3) * 7;
  const tagOf = (s) => width(s.fragment, 11, true) + 18;
  const extent = (s, depth) => {
    const inset = insetOf(depth), list = branchesOf(s).flatMap((x) => x.steps ?? []);
    const [a, b] = bounds(list);
    let lo = X[a] - inset - 6, hi = X[b] + inset + 6;
    for (const x of list) {
      if (x.act) { const cx = X[at.get(x.at)], half = actW(x) / 2 + inset / 2; lo = Math.min(lo, cx - half); hi = Math.max(hi, cx + half); }
      if (x.fragment) { const [l, h] = extent(x, depth + 1); lo = Math.min(lo, l - 7); hi = Math.max(hi, h + 7); }
    }
    branchesOf(s).forEach((br, i) => { if (br.when) hi = Math.max(hi, lo + (i ? 0 : tagOf(s)) + Math.min(width(`[${br.when}]`, 11, true), LINE) + 26); });
    return [lo, hi];
  };
  for (const s of steps) if (s.fragment) right = Math.max(right, extent(s, 0)[1] + 4);
  const draw = (steps, depth) => {
    for (const s of steps) {
      if (s.fragment) {
        const all = branchesOf(s);
        const [left, hi] = extent(s, depth), w = hi - left;
        const start = y, slot = back.length;
        back.push('');
        const tagW = tagOf(s);
        const parts = [];
        all.forEach((br, i) => {
          if (i) { parts.push(path(`M${r(left)} ${r(y)}H${r(left + w)}`, { stroke: C.frag, sw: 1, dash: '4 3' })); }
          const cond = wrap(br.when ? `[${br.when}]` : '', 11, Math.max(120, w - (i ? 20 : tagW + 20)));
          cond.forEach((t, j) => front.push(text(left + (i ? 10 : tagW + 10), y + 15 + j * 14, t, { size: 11, weight: 700, color: C.fragInk, halo: true })));
          y += 14 + cond.length * 14;
          draw(br.steps ?? [], depth + 1);
          y += 4;
        });
        back[slot] = rect(left, start, w, y - start, { fill: C.fragFill, stroke: C.frag, dash: '4 3', rx: S.frag }) + parts.join('');
        front.push(rect(left, start, tagW, 19, { fill: C.fragTag, stroke: C.fragTagLine, rx: S.tag }) + text(left + 9, start + 13.5, s.fragment, { size: 11, weight: 700, color: C.fragInk }));
        y += 14;
        continue;
      }
      if (s.note) {
        const [a, b] = bounds([s]);
        const w = Math.max(X[b] - X[a] + 60, 160), cx = (X[a] + X[b]) / 2, ls = wrap(s.note, 11, w - 20);
        front.push(rect(cx - w / 2, y, w, ls.length * 15 + 10, { fill: C.noteBg, stroke: C.noteLine, rx: S.tag }) + ls.map((t, i) => text(cx, y + 17 + i * 15, t, { size: 11, anchor: 'middle' })).join(''));
        y += ls.length * 15 + 24;
        continue;
      }
      if (s.act) {
        const ls = actLines(s), w = actW(s), cx = X[at.get(s.at)], h = ls.length * 15 + 9;
        front.push(rect(cx - w / 2, y, w, h, { fill: C.paper, stroke: C.act, rx: S.frag }) + ls.map((t, i) => text(cx, y + 16 + i * 15, t, { size: 11, color: C.sub, anchor: 'middle' })).join(''));
        y += h + 14;
        continue;
      }
      no++;
      const a = X[at.get(s.from)], b = X[at.get(s.to)];
      const cross = s.from !== s.to && crossesGroup(m, view, s.from, s.to);
      const color = cross ? C.cross : C.edge;
      const room = s.from === s.to ? LINE : Math.max(120, Math.abs(b - a) - NUM - 24);
      const own = wrap(s.label, LABEL, room), ls = [...own, ...(s.reply ? wrap(`Response: ${s.reply}`, LABEL, room) : [])], tw = Math.max(...ls.map((t) => width(t, LABEL)));
      const h = ls.length * 15;
      const lx = s.from === s.to ? a + 36 + NUM : (a + b) / 2 - tw / 2 + NUM / 2;
      const circle = (cx, cy) => `<circle cx="${r(cx)}" cy="${r(cy)}" r="8" fill="${color}"/>` + text(cx, cy + 3.5, no, { size: 9.5, weight: 700, color: C.onEdge, anchor: 'middle' });
      if (s.from === s.to) {
        ls.forEach((t, i) => front.push(text(lx, y + 14 + i * 15, t, { size: LABEL, halo: true })));
        front.push(circle(a + 42, y + 10), path(`M${r(a)} ${r(y + 6)}h26v18h-24`, { stroke: color, head: 'h-edge' }));
        y += Math.max(30, h) + 14;
        continue;
      }
      ls.forEach((t, i) => front.push(text(lx, y + 12 + i * 15, t, { size: LABEL, halo: true, color: i < own.length ? C.ink : C.sub, weight: cross && i < own.length ? 600 : 400 })));
      front.push(circle(lx - 13, y + 8));
      const ly = y + h + 5;
      front.push(path(`M${r(a)} ${r(ly)}H${r(b)}`, { stroke: color, sw: cross ? 2 : 1.4, dash: s.return ? '5 4' : '', head: `${s.return || s.async ? 'o' : 'h'}-${cross ? 'cross' : 'edge'}` }));
      y = ly + 16;
    }
  };
  draw(steps, 0);
  const bottom = y + 6;

  const bg = bands.filter((b) => b.tint && by !== 'none').map((b) => {
    const left = X[b.from] - heads[b.from].lane / 2 - b.pad, w = X[b.to] + heads[b.to].lane / 2 + b.pad - left;
    return rect(left, bandTop, w, bottom, { fill: b.tint.bg, stroke: b.dash ? b.tint.dash ?? b.tint.line : b.tint.line, rx: S.zone, dash: b.dash, sw: 1.4 }) + title(left + 14, 23, b.title, b.tint) + (b.sub ? pill(left + 14, 32, b.sub, b.subState) : '');
  }).join('');
  const top = ids.map((id, i) => {
    const h = heads[i];
    let yy = headTop + 6, out = path(`M${r(X[i])} ${headTop + headH}V${r(bottom - 8)}`, { stroke: C.lane, sw: 1.2 }) + rect(X[i] - h.w / 2, headTop, h.w, headH, { fill: C.paper, stroke: C.box, rx: S.node });
    for (const row of h.rows) { yy += row.size + 5; out += text(X[i], yy - 2, row.t, { ...row, anchor: 'middle' }); }
    for (const p of h.pills) { out += pill(X[i] - width(p.label, 10.5) / 2 - 7, yy + 5, p.label, p.state); yy += 22; }
    return out;
  }).join('');

  const f = m.index.features.get(view.feature);
  const svc = m.fact(f, 'service'), own = m.fact(f, 'owner').v ? m.fact(f, 'owner') : svc.v ? m.ownerOf(svc.v) : { v: null, state: 'missing' };
  const scope = [{ label: `기능: ${f.label}`, state: 'ok' }, { label: svc.v ? `서비스: ${m.service(svc.v).label}${svc.state === 'assumed' ? ' (추정)' : ''}` : '서비스 미정', state: svc.state }, { label: m.ownerLabel(own), state: own.state }];
  const legend = [
    msgs.some((s) => s.from !== s.to && crossesGroup(m, view, s.from, s.to)) && { color: C.cross, head: 'h-cross', sw: 2, label: `다른 ${axisName(view)}로 가는 호출` },
    msgs.some((s) => s.from === s.to || !crossesGroup(m, view, s.from, s.to)) && { color: C.edge, head: 'h-edge', label: `같은 ${axisName(view)} 안의 호출` },
    msgs.some((s) => s.return) && { color: C.edge, dash: '5 4', head: 'o-edge', label: '응답' },
  ].filter(Boolean);
  return frame({ meta: m.meta, view, scope, body: bg + top + back.join('') + front.join(''), w: right, h: bottom, legend, notes });
}
