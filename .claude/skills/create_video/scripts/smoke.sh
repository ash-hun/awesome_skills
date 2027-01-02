#!/bin/bash
# The smoke example in the environment of real sessions: model image, plain user, no container privileges, proxy network. No login, no token.
# usage: smoke.sh [NAME]     about 13 minutes, result: work/NAME
set -eu
C=$(cd "$(dirname "$0")" && pwd -P); N=${1:-smoke-$(date +%m%d-%H%M%S)}; R=$C/work/$N
[ ! -e "$R" ] || { echo "$R exists: give another name"; exit 1; }
mkdir -p "$R" "$C/bridge"
. "$C/docker/net.sh"
python3 "$C/harness-metal/tools/metal_bridge.py" "$C" 1 > "$R/bridge.log" 2>&1 & B=$!
trap 'kill $B 2>/dev/null || true; docker rm -f "c2v-$N" >/dev/null 2>&1 || true; net_down "$N"' EXIT
net_up "$N"
docker run --name "c2v-$N" --init --platform linux/amd64 --network "c2v-net-$N" "${NET_ENV[@]}" --cpus 10 --memory 14g --shm-size 1g \
  --cap-drop ALL --security-opt no-new-privileges --security-opt seccomp=unconfined --security-opt apparmor=unconfined --security-opt systempaths=unconfined \
  -e C2V_METAL_BRIDGE="$C/bridge" -v "$C/harness-metal:/src/c2v:ro" -v "$C/docker/mksite-model.py:/harness-tools/mksite.py:ro" \
  -v "$C/docker/smoke-node.sh:/harness-tools/run.sh:ro" -v "$R:$R" -v "$C/bridge:$C/bridge" \
  "$IMAGE" bash /harness-tools/run.sh "$R" 60 > "$R/smoke.log" 2>&1 && RC=0 || RC=$?
tail -n 40 "$R/smoke.log"; echo "== bridge"; cat "$R/bridge.log"; exit $RC
