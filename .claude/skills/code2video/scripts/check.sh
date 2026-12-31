#!/bin/bash
# Checks the container for real model sessions: CLIs, sandbox, network. No login is mounted and no token is spent.
# usage: check.sh [NAME]     files: work/NAME
set -eu
C=$(cd "$(dirname "$0")" && pwd -P); N=${1:-check-$(date +%m%d-%H%M%S)}; R=$C/work/$N
[ ! -e "$R" ] || { echo "$R exists: give another name"; exit 1; }
mkdir -p "$R"
. "$C/docker/net.sh"; net_up "$N"; trap 'docker rm -f "c2v-$N" >/dev/null 2>&1 || true; net_down "$N"' EXIT
docker run --name "c2v-$N" --init --platform linux/amd64 --network "c2v-net-$N" --cpus 8 --memory 8g --shm-size 1g \
  --cap-drop ALL --security-opt no-new-privileges --security-opt seccomp=unconfined --security-opt apparmor=unconfined --security-opt systempaths=unconfined \
  "${NET_ENV[@]}" -v "$C/harness-metal:/src/c2v:ro" -v "$C/docker/mksite-model.py:/harness-tools/mksite.py:ro" \
  -v "$C/docker/check-node.sh:/harness-tools/run.sh:ro" -v "$R:$R" "$IMAGE" bash /harness-tools/run.sh "$R" 2>&1 | tee "$R/check.log"
echo "== proxy"; docker logs "c2v-proxy-$N" 2>&1 | sort | uniq -c
! grep -q '^FAIL' "$R/check.log" && [ "$(grep -c '^ok ' "$R/check.log")" = 10 ] && echo "CHECK PASS" || { echo "CHECK FAIL"; exit 1; }
