// 모델을 읽고 합치고 조회한다. 그림에 대한 지식은 없다.
import fs from 'node:fs';
import path from 'node:path';

export const COLLECTIONS = ['owners', 'zones', 'services', 'links', 'features', 'tables', 'classes', 'machines', 'views'];

export function load(input) {
  const files = fs.statSync(input).isDirectory()
    ? fs.readdirSync(input, { recursive: true }).map(String).filter((f) => f.endsWith('.json')).sort().map((f) => path.join(input, f))
    : [input];
  if (!files.length) throw new Error(`${input} 안에 .json 파일이 없다`);
  const raw = { meta: {} };
  for (const c of COLLECTIONS) raw[c] = [];
  const errors = [];
  for (const file of files) {
    let doc;
    try { doc = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { errors.push(`${file}: JSON 을 읽지 못했다. ${e.message}`); continue; }
    if (!doc || typeof doc !== 'object' || Array.isArray(doc)) { errors.push(`${file}: 최상위는 객체여야 한다`); continue; }
    for (const [k, v] of Object.entries(doc)) {
      if (k === 'meta') { Object.assign(raw.meta, v); continue; }
      if (!COLLECTIONS.includes(k)) { errors.push(`${file}: 모르는 항목 "${k}". 가능한 값: meta, ${COLLECTIONS.join(', ')}`); continue; }
      if (!Array.isArray(v)) { errors.push(`${file}: "${k}" 는 배열이어야 한다`); continue; }
      for (const item of v) {
        if (!item || typeof item !== 'object') { errors.push(`${file}: ${k} 의 원소는 객체여야 한다`); continue; }
        Object.defineProperty(item, '$file', { value: path.basename(file) });
        raw[k].push(item);
      }
    }
  }
  return { model: new Model(raw), errors };
}

export class Model {
  constructor(raw) {
    Object.assign(this, raw);
    this.index = {};
    for (const c of COLLECTIONS) this.index[c] = new Map(raw[c].map((x) => [x.id, x]));
  }
  owner(id) { return this.index.owners.get(id); }
  zone(id) { return this.index.zones.get(id); }
  service(id) { return this.index.services.get(id); }
  link(id) { return this.index.links.get(id); }

  // 자신부터 최상위까지. 순환이 있어도 멈춘다.
  chain(kind, id, up) {
    const out = [];
    for (let x = this.index[kind].get(id); x && !out.includes(x); x = this.index[kind].get(x[up])) out.push(x);
    return out;
  }
  lineage(id) { return this.chain('services', id, 'part_of'); }
  root(id) { return this.lineage(id).at(-1)?.id ?? id; }
  zones_of(zoneId) { return this.chain('zones', zoneId, 'parent'); }

  // 사실 하나의 값과 상태. ok, assumed(추정), missing(미정)
  fact(item, field) {
    const v = item?.[field];
    if (v === undefined || v === null || v === '' || (Array.isArray(v) && !v.length)) return { v: null, state: 'missing' };
    return { v, state: item.assumed?.includes(field) ? 'assumed' : 'ok' };
  }
  inherited(id, field) {
    for (const s of this.lineage(id)) { const f = this.fact(s, field); if (f.v) return f; }
    return { v: null, state: 'missing' };
  }
  zoneOf(id) { return this.inherited(id, 'zone'); }
  // 담당: 자신, 상위 서비스, 배치된 영역의 운영 담당 순으로 물려받는다.
  ownerOf(id) {
    const own = this.inherited(id, 'owner');
    if (own.v) return own;
    const z = this.zoneOf(id);
    for (const zone of this.zones_of(z.v)) {
      const f = this.fact(zone, 'owner');
      if (f.v) return z.state === 'assumed' ? { v: f.v, state: 'assumed' } : f;
    }
    return own;
  }
  ownerLabel(f) { return f.v ? (this.owner(f.v)?.label ?? f.v) + (f.state === 'assumed' ? ' (추정)' : '') : '담당 미정'; }
  zoneLabel(f) { return f.v ? (this.zone(f.v)?.label ?? f.v) + (f.state === 'assumed' ? ' (추정)' : '') : '위치 미정'; }
  // 실행 위치나 담당이 다르면 경계다. 말로 맞출 수 없는 사이라서 약속을 적어야 한다.
  crosses(a, b) { return this.zoneOf(a).v !== this.zoneOf(b).v || !this.zoneOf(a).v || this.ownerOf(a).v !== this.ownerOf(b).v; }

  // from -> to 를 설명하는 연결. 하위 모듈의 호출은 상위 서비스의 연결로도 설명된다.
  linkBetween(from, to) {
    for (const a of this.lineage(from)) for (const b of this.lineage(to)) {
      const hit = this.links.find((l) => l.from === a.id && l.to === b.id);
      if (hit) return hit;
    }
    return null;
  }
}

export function walkSteps(steps, fn, depth = 0) {
  for (const s of steps ?? []) {
    fn(s, depth);
    if (s.steps) walkSteps(s.steps, fn, depth + 1);
    for (const b of s.branches ?? []) walkSteps(b.steps, fn, depth + 1);
  }
}
