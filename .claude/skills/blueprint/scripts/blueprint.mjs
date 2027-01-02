#!/usr/bin/env node
// 사용법
//   node blueprint.mjs context <프로젝트 루트>          문서 정보의 후보와 읽을 파일
//   node blueprint.mjs questions <모델.json|폴더>       아직 모르는 사실을 물을 순서대로
//   node blueprint.mjs check <모델.json|폴더> [--strict]
//   node blueprint.mjs build <모델.json|폴더> --out <폴더> [--view <id>] [--theme astryx|default] [--direction horizontal|vertical] [--strict]
// 종료 코드: 0 통과, 1 모순이 있어 그릴 수 없음, 2 --strict 인데 미정이나 추정이 남음
import fs from 'node:fs';
import path from 'node:path';
import { load } from './core/model.mjs';
import { context } from './core/context.mjs';
import { checkModel, gapsOf, questionsOf, longLabels } from './core/check.mjs';
import { renderMap } from './core/map.mjs';
import { renderSequence } from './core/sequence.mjs';
import { renderEntities, renderState } from './core/entity-svg.mjs';
import { page } from './core/page.mjs';
import { useTheme, standalone } from './core/svg.mjs';
import { THEMES } from './core/themes.mjs';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i < 0 ? null : args[i + 1]; };
const [cmd, input] = args;
const usage = (msg) => { console.error(`${msg}\n사용법: blueprint.mjs context|questions|check|build <경로> [--out <폴더>] [--view <id>] [--theme ${Object.keys(THEMES).join('|')}] [--direction horizontal|vertical] [--strict]`); process.exit(1); };
if (!['context', 'questions', 'check', 'build'].includes(cmd) || !input) usage('명령이나 경로가 없다');
if (!fs.existsSync(input)) usage(`${input} 이 없다`);
const out = opt('--out');
if (cmd === 'build' && !out) usage('build 에는 --out 이 필요하다');

const RENDER = { sequence: renderSequence, erd: renderEntities, class: renderEntities, state: renderState };

const theme = args.includes('--theme') ? opt('--theme') ?? '' : undefined;
if (theme !== undefined && !Object.hasOwn(THEMES, theme)) usage(`테마 "${theme}" 가 없다. 있는 테마: ${Object.keys(THEMES).join(', ')}`);
const direction = args.includes('--direction') ? opt('--direction') ?? '' : undefined;
if (direction !== undefined && !['horizontal', 'vertical'].includes(direction)) usage(`--direction 은 horizontal 이나 vertical 이다. 받은 값: "${direction}"`);
useTheme(theme);

if (cmd === 'context') { console.log(JSON.stringify(context(input), null, 2)); process.exit(0); }

const { model, errors } = load(input);
if (!errors.length) errors.push(...checkModel(model));
if (errors.length) { console.error(`그릴 수 없다. 모순 ${errors.length}개\n` + errors.map((e) => `  - ${e}`).join('\n')); process.exit(1); }

const only = opt('--view');
const views = model.views.filter((v) => !only || v.id === only);
if (!views.length) usage(`뷰 "${only}" 가 없다. 있는 뷰: ${model.views.map((v) => v.id).join(', ')}`);
if (cmd === 'questions') { console.log(JSON.stringify(questionsOf(model, views), null, 2)); process.exit(0); }
// 명령의 방향은 모델에 적힌 방향보다 앞선다. 시퀀스와 ERD 는 방향이 없다.
const turned = (v) => (direction && !['sequence', 'erd'].includes(v.type) ? { ...v, direction } : v);
const results = views.map(turned).map((view) => ({ view, gaps: gapsOf(model, view) }));
const strict = args.includes('--strict');
const total = results.reduce((a, x) => a + x.gaps.length, 0);

if (cmd === 'build' && !(strict && total)) {
  for (const x of results) {
    const notes = x.gaps.length ? [`확인이 필요한 항목 ${x.gaps.length}개`] : [];
    x.svg = await (RENDER[x.view.type] ?? renderMap)(model, x.view, notes);
  }
  fs.mkdirSync(out, { recursive: true });
  for (const x of results) fs.writeFileSync(path.join(out, `${x.view.id}.svg`), standalone(x.svg));
  // 뷰 하나만 그릴 때는 다른 뷰가 담긴 index.html 을 덮어쓰지 않는다.
  const main = path.join(out, only ? `${only}.svg` : 'index.html');
  if (!only) fs.writeFileSync(main, page(model, results));
  console.log(`그림 ${results.length}장을 만들었다: ${main}`);
}
for (const { view, gaps } of results) {
  console.log(`\n[${view.id}] ${view.title}: ${gaps.length ? `확인 필요 ${gaps.length}개` : '빠진 항목 없음'}`);
  for (const t of longLabels(model, view)) console.log(`  - 줄바꿈 | ${t} | 한 줄에 들어가게 줄인다`);
  for (const g of gaps) console.log(`  - ${g.state === 'missing' ? '미정' : '추정'} | ${g.target} | ${g.field}`);
}
if (strict && total) { console.error(`\n--strict: 미정이나 추정이 ${total}개 남아 통과하지 못했다`); process.exit(2); }
