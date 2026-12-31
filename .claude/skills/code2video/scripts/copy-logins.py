"""Copies the logins of Codex and Claude Code to ~/c2v-logins for the container, refresh tokens blanked. Prints lifetimes only.
logins.json beside this file names the folders of the two accounts (install.sh writes it; null: the CLI's own default).

    copy-logins.py [codex|claude] [--need-claude MIN] [--need-codex HOURS]      exit 3: a login ends sooner than needed"""
import argparse, base64, hashlib, json, os, subprocess, sys, time
from pathlib import Path
a = argparse.ArgumentParser(); a.add_argument('which', nargs='?', choices=('codex', 'claude'))
a.add_argument('--need-claude', type=float, default=0); a.add_argument('--need-codex', type=float, default=0); a = a.parse_args()
W = json.loads((Path(__file__).resolve().parent / 'logins.json').read_text())
L = Path(os.environ.get('C2V_LOGINS') or Path.home() / 'c2v-logins'); short = False


def put(p, o):
    p.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    t = p.with_name('.new')
    fd = os.open(t, os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
    os.write(fd, json.dumps(o).encode()); os.close(fd)
    os.replace(t, p)                                 # whole or not at all: a session may be reading it


L.mkdir(mode=0o700, exist_ok=True); os.chmod(L, 0o700)
if a.which != 'claude':
    try:
        c = json.loads((Path(W['codex'] or Path.home() / '.codex') / 'auth.json').read_text())
        c['tokens']['access_token'].split('.')[1]
    except (OSError, ValueError, KeyError, TypeError, IndexError):
        sys.exit('codex: no ChatGPT login in auth.json (log in with `codex login`; an API key or a keyring login is not supported)')
    b = c['tokens']['access_token'].split('.')[1]; b += '=' * (-len(b) % 4)
    left = (json.loads(base64.urlsafe_b64decode(b))['exp'] - time.time()) / 3600
    c['tokens']['refresh_token'] = ''; put(L / 'codex/auth.json', c)
    print('codex: valid for %.1f h' % left); short |= left < a.need_codex
if a.which != 'codex':
    s = 'Claude Code-credentials' + ('-' + hashlib.sha256(W['claude'].encode()).hexdigest()[:8] if W['claude'] else '')
    try:
        p = subprocess.run(['/usr/bin/security', 'find-generic-password', '-s', s, '-w'], capture_output=True, text=True, timeout=30)
        o = json.loads(p.stdout)['claudeAiOauth'] if p.returncode == 0 else None
    except (subprocess.TimeoutExpired, ValueError, KeyError):
        o = None
    if o is None:
        sys.exit('claude: the keychain did not give the login; the copy stays as it was')
    left = (o['expiresAt'] / 1000 - time.time()) / 60
    o['refreshToken'] = ''; o.pop('refreshTokenExpiresAt', None); put(L / 'claude/.credentials.json', dict(claudeAiOauth=o))
    print('claude: valid for %.0f min' % left); short |= left < a.need_claude
sys.exit(3 if short else 0)
