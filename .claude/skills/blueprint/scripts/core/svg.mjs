// 글자 폭 계산과 SVG 조각. 모델도 배치도 모른다.
import { THEMES, DEFAULT_THEME } from './themes.mjs';

// 렌더러는 역할 이름만 안다. 값은 테마가 정한다.
export const C = {}, S = {}, TINTS = [], UNKNOWN = {};
export let FONT = '', THEME = null;
export function useTheme(name = DEFAULT_THEME) {
  THEME = THEMES[name];
  if (!THEME) throw new Error(`테마 "${name}" 가 없다. 있는 테마: ${Object.keys(THEMES).join(', ')}`);
  Object.assign(C, THEME.color); Object.assign(S, THEME.shape); Object.assign(UNKNOWN, THEME.unknown);
  TINTS.splice(0, TINTS.length, ...THEME.tints);
  FONT = THEME.font;
}

export const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function width(text, size, bold = false) {
  let w = 0;
  for (const ch of String(text)) {
    const c = ch.codePointAt(0);
    w += c > 0x10ff ? (c >= 0x2000 && c < 0x2e80 ? 0.9 : 0.96) : /[A-Z@%MW]/.test(ch) ? 0.7 : /[ijl.,:;'| ()\[\]/]/.test(ch) ? 0.34 : 0.58;
  }
  return Math.ceil(w * size * (bold ? 1.05 : 1));
}

// 라벨 한 줄의 최대 폭. 이 안에 들면 배치를 넓혀서라도 한 줄로 그린다.
export const LINE = 330;

export function wrap(text, size, max) {
  const lines = [];
  let cur = '';
  const push = (word) => {
    const next = cur ? `${cur} ${word}` : word;
    if (width(next, size) <= max) { cur = next; return; }
    if (cur) lines.push(cur);
    cur = '';
    for (const ch of word) { if (cur && width(cur + ch, size) > max) { lines.push(cur); cur = ''; } cur += ch; }
  };
  String(text).split(/\s+/).filter(Boolean).forEach(push);
  if (cur) lines.push(cur);
  return lines.length ? lines : [''];
}

export const text = (x, y, s, { size = 12, color = C.ink, weight = 400, anchor = 'start', halo = false } = {}) =>
  `<text x="${r(x)}" y="${r(y)}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${anchor}"${halo ? ` stroke="${C.halo}" stroke-width="4" stroke-linejoin="round" paint-order="stroke"` : ''}>${esc(s)}</text>`;
export const rect = (x, y, w, h, { fill = 'none', stroke = 'none', rx = 6, dash = '', sw = 1 } = {}) =>
  `<rect x="${r(x)}" y="${r(y)}" width="${r(w)}" height="${r(h)}" rx="${rx}" fill="${fill}" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}/>`;
export const path = (d, { stroke = C.edge, sw = 1.4, dash = '', head = '', tail = '' } = {}) =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${sw}"${dash ? ` stroke-dasharray="${dash}"` : ''}${head ? ` marker-end="url(#${head})"` : ''}${tail ? ` marker-start="url(#${tail})"` : ''}/>`;
export const r = (n) => Math.round(n * 10) / 10;

// 이름표. 미정과 추정은 색으로도 글자로도 구분된다.
export function pill(x, y, label, state = 'ok') {
  const w = width(label, 10.5) + 14;
  const s = state === 'ok' ? { fill: C.pillBg, stroke: C.pillLine } : state === 'assumed' ? { fill: C.guessBg, stroke: C.gapLine, dash: '3 2' } : { fill: C.gapBg, stroke: C.gapEdge };
  return rect(x, y, w, 18, { ...s, rx: 9 }) + text(x + 7, y + 12.8, label, { size: 10.5, color: state === 'ok' ? C.sub : C.gap, weight: state === 'missing' ? 700 : 400 });
}

const head = (id, color, open) => `<marker id="${id}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto-start-reverse">${open ? `<path d="M1 1 9 5 1 9" fill="none" stroke="${color}" stroke-width="1.6"/>` : `<path d="M0 0 10 5 0 10z" fill="${color}"/>`}</marker>`;

// 누가 언제 쓴 무슨 프로젝트의 문서인지
export const infoOf = (meta) => [['프로젝트', 'project'], ['작성', 'author'], ['갱신', 'updated']].map(([name, f]) => ({ name, field: f, value: meta[f], state: !meta[f] ? 'missing' : meta.assumed?.includes(f) ? 'assumed' : 'ok' }));

// 그림만 떼어 가도 출처와 남은 확인 거리가 따라가도록 머리말과 범례를 SVG 안에 넣는다.
export function frame({ meta, view, scope, body, w, h, legend, notes = [] }) {
  const pad = 28;
  const lw = legend.reduce((a, l) => a + 46 + width(l.label, 11), 0);
  const inner = Math.max(w, 640, lw, Math.min(980, width(view.title, 20, true)));
  const top = 92 + (scope ? 24 : 0);
  const lines = notes.filter(Boolean).flatMap((n) => wrap(n, 11, inner));
  const W = inner + pad * 2, H = top + h + 48 + lines.length * 16;
  let y = pad + 16;
  const out = [text(pad, y, view.title, { size: 20, weight: 700 })];
  y += 23;
  let ix = pad;
  for (const i of infoOf(meta)) {
    const v = i.state === 'missing' ? '미정' : i.value + (i.state === 'assumed' ? ' (추정)' : '');
    out.push(text(ix, y, i.name, { size: 12, color: C.sub }), text(ix + width(i.name, 12) + 7, y, v, { size: 12, weight: 600, color: i.state === 'ok' ? C.ink : C.gap }));
    ix += width(i.name, 12) + width(v, 12, true) + 30;
  }
  y += 18;
  if (scope) { let x = pad; for (const p of scope) { out.push(pill(x, y - 6, p.label, p.state)); x += width(p.label, 10.5) + 22; } }
  out.push(`<g transform="translate(${r(pad + (inner - w) / 2)} ${top})">${body}</g>`);
  let x = pad;
  const ly = top + h + 26;
  for (const l of legend) {
    out.push(path(`M${x} ${ly - 4}H${x + 24}`, { stroke: l.color, sw: l.sw ?? 1.6, dash: l.dash, head: l.head, tail: l.tail }));
    out.push(text(x + 30, ly, l.label, { size: 11, color: C.sub }));
    x += 46 + width(l.label, 11);
  }
  lines.forEach((n, i) => out.push(text(pad, ly + 18 + i * 16, n, { size: 11, color: C.sub })));
  const defs = [head('h-edge', C.edge), head('h-cross', C.cross), head('h-in', C.in), head('h-out', C.out), head('o-edge', C.edge, 1), head('o-cross', C.cross, 1), head('o-in', C.in, 1), head('o-out', C.out, 1)].join('');
  // 상속의 삼각형, 집합과 합성의 마름모, 실패 전이는 쓰는 그림에만 넣는다.
  const shape = (id, d, fill, color, wide) => `<marker id="${id}" viewBox="0 0 ${wide} 12" refX="${wide - 1}" refY="6" markerWidth="${wide}" markerHeight="12" markerUnits="userSpaceOnUse" orient="auto-start-reverse"><path d="${d}" fill="${fill}" stroke="${color}" stroke-width="1.3"/></marker>`;
  const extra = [['edge', C.edge], ['cross', C.cross]].flatMap(([k, c]) => [[`t-${k}`, shape(`t-${k}`, 'M1 1 13 6 1 11z', C.paper, c, 14)], [`d-${k}`, shape(`d-${k}`, 'M1 6 9 1.5 17 6 9 10.5z', c, c, 18)], [`a-${k}`, shape(`a-${k}`, 'M1 6 9 1.5 17 6 9 10.5z', C.paper, c, 18)]])
    .concat([['h-fail', head('h-fail', C.fail)]]).filter(([id]) => out.some((s) => s.includes(`url(#${id})`))).map(([, s]) => s).join('');
  // 화살촉 id 는 그림마다 달라야 한 페이지에 여러 장을 넣어도 서로의 정의를 참조하지 않는다.
  const own = (s) => s.replace(/(id="|url\(#)(?=[hotda]-(?:edge|cross|in|out|fail)\b)/g, `$1${view.id}-`);
  return own(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(W)} ${r(H)}" width="${r(W)}" height="${r(H)}" font-family="${FONT}" role="img" aria-label="${esc(view.title)}"><desc>${esc(view.question)}</desc><defs>${defs}${extra}</defs>${rect(0, 0, W, H, { fill: C.paper, rx: 0 })}${out.join('')}</svg>`);
}

// 영역 제목. 테마에 따라 색 글자이거나 배지다.
export function title(x, y, label, t) {
  if (!S.titleBadge) return text(x, y, label, { size: 12.5, weight: 700, color: t.ink });
  const w = width(label, 12) + 16;
  return rect(x - 2, y - 15, w, 20, { fill: t.badge, rx: 10 }) + text(x + 6, y - 0.8, label, { size: 12, weight: 600, color: t.ink });
}

// 파일로 떼어 낸 SVG 에도 테마 글꼴이 따라가게 한다.
export const standalone = (svg) => (THEME.face ? svg.replace('<defs>', `<style>${THEME.face}</style><defs>`) : svg);
