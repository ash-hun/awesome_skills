import FIGTREE from '../vendor/figtree.mjs';

// 그림의 색, 모서리, 글꼴은 모두 여기서 정한다. 새 테마는 같은 이름의 값을 채워 더하면 된다.
export const DEFAULT_THEME = 'astryx';
const KO = "'Apple SD Gothic Neo', 'Malgun Gothic', 'Noto Sans KR', 'Noto Sans CJK KR', sans-serif";
export const THEMES = {
  default: {
    font: `Pretendard, ${KO}`, face: '',
    color: { ink: '#1c2430', sub: '#566173', line: '#8a94a6', box: '#8a94a6', edge: '#5b6577', paper: '#ffffff', halo: '#ffffff', onEdge: '#ffffff', cross: '#c2410c', in: '#1d6fd1', out: '#15803d', fail: '#b42318',
      gap: '#9a5b00', gapBg: '#fff1d0', gapLine: '#e0a030', gapEdge: '#e0a030', guessBg: '#fff1d0', pillBg: '#eef1f5', pillLine: '#d3d9e2', service: '#ffffff', inner: 'rgba(255,255,255,.45)',
      frag: '#7a6bb0', fragInk: '#4f4287', fragFill: 'rgba(122,107,176,.05)', fragTag: '#ebe7f7', fragTagLine: '#7a6bb0', noteBg: '#fffbe6', noteLine: '#d8c98a', act: '#aab3c2', lane: '#aab3c2' },
    shape: { zone: 8, node: 6, frag: 4, tag: 3, titleBadge: false },
    unknown: { bg: '#fffaf0', line: '#e0a030', ink: '#9a5b00' },
    tints: [['#eef4fc', '#7ba6dc', '#1f4f86'], ['#eef8f1', '#79b98d', '#1f6338'], ['#f6f0fb', '#b092d4', '#5e3a8c'], ['#fdf3ec', '#dfa377', '#87451a'], ['#edf8f8', '#70b5b8', '#1d6063'], ['#fbeff3', '#d68fa8', '#86304e']].map(([bg, line, ink]) => ({ bg, line, ink })),
    page: { bg: '#f4f6f9', panel: '#ffffff', line: '#d3d9e2', row: '#e6eaf0', ink: '#1c2430', sub: '#566173', gap: '#9a5b00', link: '#1f4f86', radius: '8px', control: '6px' },
  },
  // @astryxdesign/theme-neutral 0.7.36 의 라이트 값. 괄호는 토큰 이름이다.
  astryx: {
    font: `Figtree, ${KO}`, face: FIGTREE,
    color: { ink: '#000000' /* text-primary */, sub: '#474747' /* text-secondary */, line: '#919191', box: '#d4d4d4' /* border-emphasized */, edge: '#848484' /* data-neutral */, paper: '#ffffff' /* background-card */, halo: '#ffffff', onEdge: '#ffffff' /* on-accent */,
      cross: '#1b1b1b' /* accent */, in: '#0067ce' /* text-info */, out: '#2f7d33' /* text-success */, fail: '#b42318' /* 테마 토큰이 아닌 값 */,
      gap: '#4b3900' /* on-warning-muted */, gapBg: '#fae19e' /* warning-muted */, gapLine: '#836700' /* border-warning */, gapEdge: 'none', guessBg: '#ffffff', pillBg: '#e2e2e2' /* background-gray */, pillLine: 'none', service: '#ffffff', inner: '#ffffff', innerLine: '#d4d4d4', tag: '#474747',
      frag: '#919191', fragInk: '#5c0e6c' /* text-purple */, fragFill: 'none', fragTag: '#f7d5ff' /* background-purple */, fragTagLine: 'none', noteBg: '#fae19e', noteLine: 'none', act: '#d4d4d4', lane: '#c6c6c6' /* track */ },
    shape: { zone: 12 /* radius-container */, node: 10 /* radius-element */, frag: 10, tag: 6 /* radius-inner */, titleBadge: true },
    unknown: { bg: '#f1f1f1', line: 'none', dash: '#836700', badge: '#fae19e', ink: '#4b3900' },
    tints: [['#b9d7ff', '#003978'], ['#bce0bb', '#00490b'], ['#f7d5ff', '#5c0e6c'], ['#ffc7a1', '#622700'], ['#a9e2d6', '#00463d'], ['#ffc0d7', '#70003f']].map(([badge, ink]) => ({ bg: '#f1f1f1' /* background-muted */, line: 'none', dash: '#919191', badge, ink })),
    page: { bg: '#f1f1f1', panel: '#ffffff', line: '#d4d4d4', row: '#e2e2e2', ink: '#000000', sub: '#474747', gap: '#836700', link: '#1b1b1b', radius: '12px', control: '10px' },
  },
};
