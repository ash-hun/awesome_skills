"""Site file for real sessions: mksite-model.py ROOT. Logins are read from /logins, which is empty unless the owner mounts copies there."""
import json, os, sys
R = sys.argv[1]
p = R + '/exp/c2v/site/site.example.json'
d = json.load(open(p)); d.pop('_doc', None)
V = '/opt/codex-npm/vendor/x86_64-unknown-linux-musl'
s = d['slurm']; s.update(account='local', cpu_partitions='local', clock=R + '/c2v/.last_slurm_request', job_logs=R + '/c2v/job-logs')
s['kinds'] = {k: {'request': '-p local -c 8', 'minutes': v['minutes']} for k, v in s['kinds'].items() if not k.startswith('_')}
d['blender'] = {'dir': '/opt/blender-4.5', 'gpu_cache': R + '/c2v/gpu-cache'}
d['tools'] = {'ffmpeg': '/opt/ffmpeg/bin/ffmpeg', 'codex_package': V, 'bwrap': '/usr/bin/bwrap', 'claude': '/opt/claude-npm/claude', 'notes': ''}
d['logins'] = {'codex': '/logins/codex/auth.json', 'claude': '/logins/claude/.credentials.json'}
d['home'] = '/home/runner'; d['box'] = {'hide': ['/Users', '/logins'], 'aliases': []}
d['models'] = {'codex': os.environ.get('C2V_CODEX_MODEL', 'unset'), 'claude': os.environ.get('C2V_CLAUDE_MODEL', 'unset')}
json.dump(d, open(R + '/exp/c2v/site.json', 'w'), indent=1)
