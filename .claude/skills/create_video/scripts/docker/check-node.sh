#!/bin/bash
# In the container: the real CLIs inside the harness's own sandbox (node/box.sh), without a login. usage: check-model.sh ROOT
set -u
R=$1; mkdir -p "$R/exp" "$R/assets" "$R/c2v/job-logs" "$R/c2v/gpu-cache/ComputeCache"
git config --global --add safe.directory '*'
git clone -q --no-hardlinks /src/c2v "$R/exp/c2v"; cd "$R/exp/c2v" || exit 1
python3 /harness-tools/mksite.py "$R"; python3 siteconf.py
BAD=0
t() { # NAME WANT(regex in the output) CMD...
  local n=$1 w=$2 o; shift 2; mkdir -p "$R/t/$n/work" "$R/t/$n/home" "$R/t/$n/cache"
  o=$(echo 'Say ok.' | timeout 50 node/box.sh "$R/t/$n/work" "$R/t/$n/home" "$R/t/$n/cache" "$@" 2>&1); local rc=$?
  if grep -qiE -- "$w" <<<"$o"; then echo "ok   $n (rc $rc)"; else echo "FAIL $n (rc $rc)"; BAD=1; fi
  tail -n 6 <<<"$o" | cut -c1-300 | sed 's/^/       /'; }
code='curl -s -m 20 -o /dev/null -w "%{http_code}/%{http_connect}"'
t codex-version '0\.180\.0' codex --version &
t claude-version '2\.1\.358' claude --version &
t net-anthropic '^(4[0-9][0-9]|200)/200' bash -c "$code https://api.anthropic.com/v1/models" &
t net-openai '^(4[0-9][0-9]|200)/200' bash -c "$code https://api.openai.com/v1/models" &
t net-chatgpt '^[2-5][0-9][0-9]/200' bash -c "$code https://chatgpt.com/backend-api/codex/models" &
t net-blocked '000/403' bash -c "$code https://example.com/" &
t net-direct 'no direct route' bash -c "curl -s -m 8 --noproxy '*' https://1.1.1.1/ >/dev/null && echo OPEN || echo no direct route" &
t hidden 'hidden' bash -c '[ -z "$(ls -A /logins /Users 2>/dev/null | grep -v :)" ] && echo hidden || ls -A /logins /Users' &
wait
t claude-no-login 'not logged in|/login|invalid api key|authentication' claude -p --model claude-opus-5-6 --no-session-persistence --dangerously-skip-permissions --output-format stream-json --verbose --disallowedTools Agent WebFetch WebSearch &
t codex-no-login '401|unauthorized|not logged in' codex exec --dangerously-bypass-approvals-and-sandbox --skip-git-repo-check -C /home/c2v/work --json -o /home/c2v/work/LAST_MESSAGE.txt - &
wait
