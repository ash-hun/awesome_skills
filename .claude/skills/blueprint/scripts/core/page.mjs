// 그림과 표를 한 장의 HTML 로 묶는다. 외부 주소를 부르지 않는다.
import { project } from './view.mjs';
import { entitiesOf, referencesOf, classLinks, crossesEntity, byOf } from './entity.mjs';
import { esc, FONT, THEME, infoOf } from './svg.mjs';

const mark = (f, label) => (f.state === 'missing' ? '<b class="gap">미정</b>' : esc(label ?? f.v) + (f.state === 'assumed' ? ' <span class="gap">(추정)</span>' : ''));

function contracts(m, view) {
  const rows = project(m, view).links.map((x) => x.link).filter((l) => m.crosses(l.from, l.to));
  if (!rows.length) return '';
  const side = (id) => { const s = m.service(id); if (s.kind === 'actor') return esc(s.label); const o = m.ownerOf(id); return `${esc(s.label)}<small>${mark(o, m.owner(o.v)?.label)}</small>`; };
  return `<h3>경계를 넘는 약속</h3><div class="scroll"><table><thead><tr><th>보내는 쪽</th><th>받는 쪽</th><th>용도</th><th>전달 내용</th><th>프로토콜</th><th>포트</th><th>인증</th></tr></thead><tbody>${rows.map((l) => `<tr><td>${side(l.from)}</td><td>${side(l.to)}</td><td>${esc(l.label)}</td><td>${l.data ? mark(m.fact(l, 'data')) : ''}</td><td>${mark(m.fact(l, 'protocol'))}</td><td>${l.port || view.type === 'flow' || (view.type === 'structure' && view.detail === 'detail') ? mark(m.fact(l, 'port')) : ''}</td><td>${l.auth ? mark(m.fact(l, 'auth')) : ''}</td></tr>`).join('')}</tbody></table></div>`;
}

const table = (title, heads, rows) => (rows.length ? `<h3>${title}</h3><div class="scroll"><table><thead><tr>${heads.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>` : '');

// 데이터와 코드의 경계는 포트가 아니라 참조와 상태 변경이다.
function entityTable(m, view) {
  const owned = (id) => { const o = m.ownerOf(id); return `${esc(m.service(id).label)}<small>${mark(o, m.owner(o.v)?.label)}</small>`; };
  if (view.type === 'state') {
    const x = m.index.machines.get(view.machine), name = (id) => esc(x.states.find((s) => s.id === id).label ?? id);
    return table('전이', ['이전', '다음', '계기', '조건', '바꾸는 쪽'], (x.transitions ?? []).map((t) => [name(t.from), name(t.to), mark(m.fact(t, 'label')), esc(t.guard ?? ''), byOf(x, t) ? owned(byOf(x, t)) + ((t.by ? t : x).assumed?.includes('by') ? ' <span class="gap">(추정)</span>' : '') : mark({ state: 'missing' })]));
  }
  if (!['erd', 'class'].includes(view.type)) return '';
  const { items } = entitiesOf(m, view), get = new Map(items.map((x) => [x.id, x]));
  const side = (x) => `${esc(x.label)}<small>${x.service ? owned(x.service) : mark({ state: 'missing' })}</small>`;
  const rows = (view.type === 'erd' ? referencesOf(m, items) : classLinks(items)).filter((l) => crossesEntity(m, view, get.get(l.from), get.get(l.to)));
  return table('경계를 넘는 참조', ['참조하는 쪽', '참조되는 쪽', '내용'], rows.map((l) => [side(get.get(l.from)), side(get.get(l.to)), view.type === 'erd' ? `${esc(l.columns.map((c, i) => `${c.name} → ${l.targets[i]}`).join(', '))}${l.fk ? ' (FK)' : ' (논리 참조)'}` : esc([l.kind, l.label].filter(Boolean).join(': '))]));
}

function gapTable(gaps) {
  if (!gaps.length) return '';
  const rows = new Map();
  for (const g of gaps) { if (!rows.has(g.target)) rows.set(g.target, { missing: [], assumed: [] }); rows.get(g.target)[g.state].push(g); }
  const cell = (list) => list.map((g) => `<span title="${esc(g.why)}">${esc(g.field)}</span>`).join(', ');
  return `<h3>확인이 필요한 항목 ${gaps.length}개</h3><div class="scroll"><table><thead><tr><th>대상</th><th>미정</th><th>추정</th></tr></thead><tbody>${[...rows].map(([t, g]) => `<tr><td>${esc(t)}</td><td class="gap">${cell(g.missing)}</td><td class="gap">${cell(g.assumed)}</td></tr>`).join('')}</tbody></table></div>`;
}

export function page(m, rendered) {
  return `<!DOCTYPE html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(m.meta.title)}</title>
<style>
${THEME.face}
:root{${Object.entries(THEME.page).map(([k, v]) => `--${k}:${v}`).join(';')}}
body{margin:0;font:15px/1.6 ${FONT};color:var(--ink);background:var(--bg)}
header,main{max-width:1500px;margin:auto;padding:0 28px}
header{padding-top:28px}h1{font-size:24px;margin:0}header p{margin:4px 0 0;color:var(--sub)}
nav{position:sticky;top:0;background:var(--bg);border-bottom:1px solid var(--line);z-index:1}
nav div{max-width:1500px;margin:auto;padding:10px 28px;display:flex;gap:18px;overflow-x:auto;white-space:nowrap}
a{color:var(--link)}section{margin:28px 0 48px;scroll-margin-top:52px}
.bar{display:flex;gap:8px;justify-content:flex-end;margin-bottom:8px}
button{font:inherit;font-size:13px;padding:4px 12px;border:1px solid var(--line);border-radius:var(--control);background:var(--panel);color:var(--ink);cursor:pointer}button:focus-visible{outline:2px solid #1d6fd1}
.pic,.scroll{background:var(--panel);border:1px solid var(--line);border-radius:var(--radius);overflow:auto}.pic svg{display:block;margin:auto;max-width:100%;height:auto}.pic.full svg{max-width:none}
h3{font-size:15px;margin:22px 0 8px}table{border-collapse:collapse;width:100%;font-size:13.5px}th,td{text-align:left;vertical-align:top;padding:8px 12px;border-bottom:1px solid var(--row)}th{color:var(--sub);font-weight:600;white-space:nowrap}tr:last-child td{border:0}small{display:block;color:var(--sub)}.gap{color:var(--gap)}
@media print{nav,.bar{display:none}body{background:#fff}section{break-before:page}}
</style></head><body>
<header><h1>${esc(m.meta.title)}</h1><p>${infoOf(m.meta).map((i) => `${i.name} ${mark({ v: i.value, state: i.state })}`).join(', ')}${m.meta.basis ? `, 근거 ${esc([].concat(m.meta.basis).join(', '))}` : ''}</p></header>
<nav><div>${rendered.map(({ view }) => `<a href="#${esc(view.id)}">${esc(view.title)}</a>`).join('')}</div></nav>
<main>${rendered.map(({ view, svg, gaps }) => `<section id="${esc(view.id)}"><div class="bar"><button data-a="full">실제 크기</button><button data-a="svg">SVG 저장</button><button data-a="png">PNG 저장</button></div><div class="pic">${svg}</div>${contracts(m, view)}${entityTable(m, view)}${gapTable(gaps)}</section>`).join('')}</main>
<script>
document.addEventListener('click',function(e){var a=e.target.dataset&&e.target.dataset.a;if(!a)return;var s=e.target.closest('section'),p=s.querySelector('.pic'),v=p.querySelector('svg');
if(a==='full'){e.target.textContent=p.classList.toggle('full')?'화면에 맞춤':'실제 크기';return}
var face=${JSON.stringify(THEME.face).replace(/</g, '\\u003c')},src=new XMLSerializer().serializeToString(v).replace('<defs>',function(d){return face?'<style>'+face+'</style>'+d:d}),save=function(b,x){var l=document.createElement('a');l.href=URL.createObjectURL(b);l.download=s.id+'.'+x;l.click();setTimeout(function(){URL.revokeObjectURL(l.href)},1000)};
if(a==='svg'){save(new Blob([src],{type:'image/svg+xml'}),'svg');return}
var i=new Image();i.onload=function(){var c=document.createElement('canvas'),k=2;c.width=v.viewBox.baseVal.width*k;c.height=v.viewBox.baseVal.height*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);c.toBlob(function(b){save(b,'png')})};i.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(src)});
</script></body></html>
`;
}
