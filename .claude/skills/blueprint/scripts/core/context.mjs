// 프로젝트 루트에서 문서 정보의 후보와, 빈칸을 채울 때 읽을 파일을 찾는다. 값을 정하지는 않는다.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const SKIP = new Set(['node_modules', 'dist', 'build', 'out', 'target', 'vendor', 'venv', '__pycache__']);
const KINDS = [
  ['담당', /(^|\/)(CODEOWNERS|OWNERS|MAINTAINERS(\.md)?)$/],
  ['배포 단위와 포트', /(^|\/)((docker-)?compose[^/]*\.ya?ml|Dockerfile[^/]*|Chart\.yaml|values[^/]*\.ya?ml|Procfile)$|(^|\/)(k8s|kubernetes|helm|deploy|deployment|manifests|charts)\/.*\.ya?ml$/i],
  ['실행 위치', /\.tf$|(^|\/)(ansible|terraform|infra|inventory)\/.*\.(ya?ml|ini|json)$|\.(cfn|cloudformation)\.(ya?ml|json)$/i],
  ['들어오는 길', /(^|\/)([^/]*nginx[^/]*|proxy\.conf|Caddyfile|[^/]*ingress[^/]*\.ya?ml)$/i],
  ['기술스택', /(^|\/)(package\.json|pyproject\.toml|requirements[^/]*\.txt|go\.mod|Cargo\.toml|pom\.xml|build\.gradle(\.kts)?)$/],
  ['연결 설정의 이름', /(^|\/)(\.env\.(example|sample|template)|settings\.py|config\.(py|ts|js|ya?ml))$/],
  ['설명 문서', /(^|\/)(README|CLAUDE|ARCHITECTURE)[^/]*\.md$|(^|\/)docs\/[^/]*\.md$/i],
];

export function context(root) {
  const git = (...a) => { try { return execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return ''; } };
  const read = (f) => { try { return fs.readFileSync(path.join(root, f), 'utf8'); } catch { return ''; } };
  const project = [], add = (value, from) => { if (value) project.push({ value, from }); };
  add(git('config', '--get', 'remote.origin.url').replace(/\/$/, '').replace(/\.git$/, '').split(/[/:]/).pop(), 'git 원격 저장소 이름');
  try { add(JSON.parse(read('package.json')).name, 'package.json'); } catch { /* 없거나 읽을 수 없으면 후보가 아니다 */ }
  add(read('pyproject.toml').match(/^\[(?:project|tool\.poetry)\][^[]*?^name\s*=\s*["']([^"']+)/m)?.[1], 'pyproject.toml');
  add(read('README.md').match(/^#\s+(.+)$/m)?.[1].trim(), 'README.md 제목');

  const files = Object.fromEntries(KINDS.map(([k]) => [k, []]));
  let seen = 0;
  const walk = (dir, depth) => {
    let list;
    try { list = fs.readdirSync(path.join(root, dir), { withFileTypes: true }); } catch { return; }
    for (const e of list.sort((a, b) => (a.name < b.name ? -1 : 1))) {
      if (++seen > 20000) return;
      const rel = dir ? `${dir}/${e.name}` : e.name;
      if (e.isDirectory()) { if (depth < 6 && !SKIP.has(e.name) && (!e.name.startsWith('.') || e.name === '.github')) walk(rel, depth + 1); continue; }
      for (const [k, re] of KINDS) if (re.test(rel)) { if (files[k].length < 20) files[k].push(rel); break; }
    }
  };
  walk('', 0);
  const now = new Date(), two = (n) => String(n).padStart(2, '0');
  return { project, author: git('config', '--get', 'user.name') ? [{ value: git('config', '--get', 'user.name'), from: 'git user.name' }] : [], updated: `${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}`, files: Object.fromEntries(Object.entries(files).filter(([, v]) => v.length)), stopped_early: seen > 20000 };
}
