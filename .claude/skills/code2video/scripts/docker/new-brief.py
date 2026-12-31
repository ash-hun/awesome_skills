"""new-brief.py C2V_MAC NAME BRIEF.md [--seconds S] [--size WxH]: a brief and its config, from the config of the minimal example (one shot, 24 fps)."""
import argparse, json
from pathlib import Path
a = argparse.ArgumentParser(); a.add_argument('base', type=Path); a.add_argument('name'); a.add_argument('brief', type=Path)
a.add_argument('--seconds', type=float, default=4); a.add_argument('--size', choices=('960x540', '1920x1080'), default='960x540'); a = a.parse_args()
n = round(a.seconds * 24)
if not 48 <= n <= 192:
    raise SystemExit('a film here is one shot of 2 to 8 seconds')
text = a.brief.read_text().strip()
w, h = map(int, a.size.split('x'))
d = a.base / 'briefs' / a.name
c = json.loads((a.base / 'harness-metal/examples/minimal/minimal.json').read_text())
c.update(scene=str(d / 'brief.md'), res=[w, h], frames_max=n, frames_total=n)
d.mkdir(parents=True)
(d / 'brief.md').write_text('%s\n\n**Format.** %d x %d, 24 frames a second, %d frames, one shot.\n' % (text, w, h, n))
(d / 'config.json').write_text(json.dumps(c, indent=1) + '\n')
print('%s\n%d frames, %g seconds, %d x %d' % (d / 'config.json', n, n / 24, w, h))
# Measured once: 96 frames at 960x540 took 91 min, 12.5 of them the final render, and about $64 at API prices. The harness itself plans 80-105 min, $78-110.
k = n / 96 * (w * h) / (960 * 540); more = 12.5 * (k - 1)
known = n == 96 and w == 960
print('ESTIMATE time: %d-%d min   cost: about $64-110 at API prices, taken from the subscriptions of Codex and Claude   basis: %s' % (
    round(80 + more, -1), round(105 + more + 4, -1),
    'one measured film of this length and size' if known else 'NOT MEASURED for this length and size: only the final render is scaled, sessions may take longer and cost more'))
