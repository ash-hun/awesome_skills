#!/bin/bash
# In the container, started by run-scene.sh: makes the pool once, then keeps one node on it until the scene has ended.
# usage: scene-node.sh ROOT no-login|go CONFIG MINUTES
set -u
R=$1; MODE=$2; CONFIG=$3; MIN=$4; T=$R/exp/c2v; POOL=$R/exp/c2vruns/pool; RUN=$POOL/scene; NODE=; STOP=
state() { echo "$*" > "$R/state.tmp"; mv "$R/state.tmp" "$R/state"; echo "$(date '+%F %T') $*"; }
halt() { STOP=1; [ ! -d "$POOL" ] || echo "stopped by hand $(date '+%F %T')" > "$POOL/stop.flag"; [ -z "$NODE" ] || kill -TERM "$NODE" 2>/dev/null; }
trap halt TERM INT
quit() { state "$1"; exit "$2"; }
state "preparing"
git config --global --add safe.directory '*'
export SUPPLY_DRY=1                                 # no Slurm here: whatever asks the scheduler gets the harness's stand-in
if [ ! -e "$R/made" ]; then
  [ ! -e "$R/exp" ] || quit "failed: an earlier preparation was cut short; use another NAME" 1
  mkdir -p "$R/exp" "$R/assets" "$R/c2v/job-logs" "$R/c2v/gpu-cache/ComputeCache" "$R/bin"
  git clone -q --no-hardlinks /src/c2v "$T" && cd "$T" && python3 /harness-tools/mksite.py "$R" && python3 siteconf.py || quit "failed: the site file" 1
fi
cd "$T" || quit "failed: no tree" 1
. examples/site.sh "$T" || quit "failed: no site values" 1
ln -sf "$SITE_PY" "$R/bin/python3"; export PATH=$R/bin:$PATH
I=$POOL/install; AUTH=()
if [ ! -e "$R/made" ]; then
  tools/launch.sh "$POOL" init || quit "failed: launch.sh init" 1
  if [ "$MODE" = no-login ]; then AUTH=(--no-auth); "$I/tools/launch.sh" "$POOL" check || true
  else "$I/tools/launch.sh" "$POOL" check || quit "failed: launch.sh check (see scene.log)" 1; fi
  "$I/tools/launch.sh" "$POOL" scene scene "$CONFIG" --hi 30 --med 80 ${AUTH[@]+"${AUTH[@]}"} || quit "failed: the config was refused" 1
  touch "$R/made"
fi
[ -z "$STOP" ] || quit "stopped" 0
[ -z "${C2V_PREPARE_ONLY:-}" ] || quit "ready: nothing was started; go on with --go" 0
rm -f "$POOL/stop.flag"
export PILOT_HOME; PILOT_HOME=$(readlink -f "$I")
export PILOT_MAXPG=${PILOT_MAXPG:-2} PILOT_MAXCPU=${PILOT_MAXCPU:-6} PILOT_MAXCLAUDE=${PILOT_MAXCLAUDE:-4}   # 4 places x 2 sessions: this is one Mac
ended() {
  [ ! -e "$RUN/failed.flag" ] || quit "failed: $(head -c 300 "$RUN/failed.flag")" 1
  [ ! -e "$RUN/stop.flag" ] || quit "finished: $RUN/film" 0
  [ ! -e "$RUN/blocked.json" ] || quit "waits for a person: see $RUN/blocked.json" 3
}
SHORT=0; K=0
while :; do
  ended
  K=$((K + 1)); export PILOT_NODE_NAME=mac-$(date +%s)-$K; T0=$(date +%s); PROBE=$T0
  bash "$PILOT_HOME/node/head.sh" "$POOL" "$MIN" > "$POOL/log/node-$PILOT_NODE_NAME.log" 2>&1 & NODE=$!
  [ -z "$STOP" ] || kill -TERM "$NODE"
  for _ in $(seq 1 60); do [ -e "$POOL/nodes/$PILOT_NODE_NAME.json" ] || ! kill -0 "$NODE" 2>/dev/null && break; sleep 1; done
  [ -e "$POOL/nodes/$PILOT_NODE_NAME.json" ] && state "running: node $PILOT_NODE_NAME"
  while kill -0 "$NODE" 2>/dev/null; do
    sleep 5 & wait $!                                # a signal ends the wait, not the node
    # The supply would ask an account again while it refuses work; here it is done every 15 minutes (one short call).
    if [ "$MODE" = go ] && [ -z "$STOP" ] && [ $(( $(date +%s) - PROBE )) -ge 900 ]; then
      PROBE=$(date +%s)
      python3 "$PILOT_HOME/node/hold.py" "$POOL" status | awk '/ OPEN /{print $1}' | sort -u | while read -r kind; do
        python3 "$PILOT_HOME/node/hold.py" "$POOL" probe "$kind"; done
    fi
  done
  wait "$NODE" 2>/dev/null; RC=$?; NODE=
  echo "$(date '+%F %T') node $PILOT_NODE_NAME left, rc $RC"
  [ -z "$STOP" ] || quit "stopped: start it again to go on" 0
  if [ $(( $(date +%s) - T0 )) -lt 120 ]; then SHORT=$((SHORT + 1)); else SHORT=0; fi
  ended
  [ "$SHORT" -lt 3 ] || { tail -n 8 "$POOL/log/node-$PILOT_NODE_NAME.log" | cut -c1-300; quit "failed: three nodes in a row left within two minutes" 1; }
done
