#!/bin/bash
# One scene on this Mac without Slurm: the node in Docker, the film's frames in the Mac's Blender (Metal).
#
#   run-scene.sh new NAME BRIEF.md [--seconds 2-8] [--size 960x540|1920x1080]     writes briefs/NAME/config.json, starts nothing
#   run-scene.sh start NAME [CONFIG] --no-login   everything but the models: sessions end at the missing login, no token is spent
#   run-scene.sh start NAME [CONFIG] --go         real sessions of both accounts: THIS SPENDS QUOTA, and nothing here caps it
#   run-scene.sh start NAME [CONFIG] --prepare    as --go, up to the first session: checks the logins, makes the scene, spends nothing
#   run-scene.sh start NAME (--no-login|--go)     a scene that was stopped goes on where it was
#   run-scene.sh status NAME
#   run-scene.sh wait NAME                        returns when the scene has ended, however it ended
#   run-scene.sh deliver NAME                     copies a finished film again (a scene that finishes does it by itself)
#   run-scene.sh stop NAME                        tasks go back to the queue, everything that was started ends
#
# CONFIG  a file of the harness (default: briefs/NAME/config.json if `new` made it, else examples/minimal/minimal.json)
# Results: ~/c2v-mac/work/NAME. The finished film is copied to ~/Movies/code2video/NAME.mp4 (C2V_OUT: another folder), never over a file.
# --go uses copies of the logins named in logins.json, in ~/c2v-logins (copy-logins.py). While a scene runs the Claude login is copied again every
#              five minutes, because the container cannot renew it. The Mac's own Claude Code renews it when it is used.
#              C2V_CODEX_MODEL (gpt-6.3-astra), C2V_CLAUDE_MODEL (claude-opus-5-6): read when the scene is made; the scene keeps them
# Optional:    C2V_MINUTES (one node's time, default 1440), C2V_CPUS (12), C2V_MEMORY (18g)
set -eu
C=$(cd "$(dirname "$0")" && pwd -P)
usage() { sed -n '4,22p' "$C/run-scene.sh"; exit 2; }
[ $# -ge 2 ] || usage
CMD=$1; N=$2; shift 2
[[ $N =~ ^[a-z0-9][a-z0-9-]{0,30}$ ]] || { echo "NAME: small letters, digits and -"; exit 2; }
R=$C/work/$N; LOCK=$C/bridge/.scene; L=${C2V_LOGINS:-$HOME/c2v-logins}; export C2V_LOGINS=$L
export C2V_CODEX_MODEL=${C2V_CODEX_MODEL:-gpt-6.3-astra} C2V_CLAUDE_MODEL=${C2V_CLAUDE_MODEL:-claude-opus-5-6} C2V_PREPARE_ONLY=${C2V_PREPARE_ONLY:-}
OUT=${C2V_OUT:-$HOME/Movies/code2video}
deliver() {                                        # the film goes out under a name that is free; the same film goes out once
  local s=$R/exp/c2vruns/pool/scene f t k=1
  f=$s/film/film_1080.mp4
  [ -e "$s/stop.flag" ] && [ -s "$f" ] || { echo "$N has no finished film"; return 1; }
  mkdir -p "$OUT"; t=$OUT/$N.mp4
  while [ -e "$t" ]; do
    ! cmp -s "$f" "$t" || { echo "$t" > "$R/delivered"; echo "film: $t"; return 0; }
    k=$((k + 1)); t=$OUT/$N-$k.mp4
  done
  cp "$f" "$t.part" && mv -n "$t.part" "$t" && echo "$t" > "$R/delivered" && echo "film: $t"
}
up() { [ "$(docker inspect -f '{{.State.Running}}' "c2v-$N" 2>/dev/null)" = true ]; }

case "$CMD" in
  new)
    [ $# -ge 1 ] && [ -s "$1" ] || { echo "BRIEF.md is missing or empty"; exit 2; }
    [ ! -e "$R" ] && [ ! -e "$C/briefs/$N" ] || { echo "$N exists: use another NAME"; exit 1; }
    python3 -I "$C/docker/new-brief.py" "$C" "$N" "$@"
    ;;
  start)
    MODE=; CONFIG=
    for a in "$@"; do case "$a" in --no-login) MODE=no-login ;; --go) MODE=go; C2V_PREPARE_ONLY= ;; --prepare) MODE=go; C2V_PREPARE_ONLY=1 ;; -*) usage ;; *) CONFIG=$a ;; esac; done
    [ -n "$MODE" ] || { echo "say --no-login, --prepare or --go"; exit 2; }
    if [ -e "$R/scene.mode" ]; then
      [ "$(cat "$R/scene.mode")" = "$MODE" ] || { echo "$N was made with --$(cat "$R/scene.mode"): use another NAME"; exit 1; }
      [ -z "$CONFIG" ] || { echo "$N exists and keeps its config: leave CONFIG out, or use another NAME"; exit 1; }
    else
      [ ! -e "$R" ] || { echo "$R exists and was not made by this script: use another NAME"; exit 1; }
    fi
    if [ "$MODE" = go ]; then
      python3 -I "$C/copy-logins.py" --need-claude 60 --need-codex 8 || { echo "a login is too short. Claude: use Claude Code on this Mac until it renews its login. Codex: the same with codex."; exit 1; }
    fi
    docker info >/dev/null 2>&1 || { echo "Docker does not answer: start Docker Desktop"; exit 1; }
    mkdir -p "$C/bridge"
    if ! mkdir "$LOCK" 2>/dev/null; then
      P=$(cat "$LOCK/pid" 2>/dev/null || true)
      if [ -n "$P" ] && kill -0 "$P" 2>/dev/null; then echo "scene $(cat "$LOCK/name") is running (one at a time)"; exit 1; fi
      rm -f "$LOCK/pid" "$LOCK/name"             # left by a run that was killed
    fi
    [ -n "$CONFIG" ] || [ ! -e "$C/briefs/$N/config.json" ] || CONFIG=$C/briefs/$N/config.json
    mkdir -p "$R" "$C/briefs"; echo "$MODE" > "$R/scene.mode"; echo "$N" > "$LOCK/name"; rm -f "$R/state"
    nohup /usr/bin/caffeinate -i /bin/bash "$C/run-scene.sh" _serve "$N" "${CONFIG:-examples/minimal/minimal.json}" >> "$R/serve.log" 2>&1 < /dev/null &
    P=$!; echo $P 2>/dev/null > "$LOCK/pid" || true
    for _ in $(seq 1 240); do
      grep -qs '^[^p]' "$R/state" && break; kill -0 $P 2>/dev/null || break; sleep 1
    done
    echo "$N: $(cat "$R/state" 2>/dev/null || echo 'did not start')"; echo "log: $R/scene.log"
    grep -q '^\(running\|ready\|finished\)' "$R/state" 2>/dev/null || { tail -n 15 "$R/scene.log" "$R/serve.log" 2>/dev/null; exit 1; }
    ;;
  _serve)                                          # started by `start`, in the background: owns the bridge, the network and the container
    MODE=$(cat "$R/scene.mode"); LOGIN=(); B=; K=
    . "$C/docker/net.sh"
    clean() { trap - EXIT; [ -z "$B" ] || kill "$B" 2>/dev/null || true; [ -z "$K" ] || kill "$K" 2>/dev/null || true; docker rm -f "c2v-$N" >/dev/null 2>&1 || true; net_down "$N"
      rm -f "$LOCK/pid" "$LOCK/name"; rmdir "$LOCK" 2>/dev/null || true; }
    trap clean EXIT; trap 'exit 143' TERM INT HUP
    if [ "$MODE" = go ]; then
      LOGIN=(-v "$L:/logins:ro")
      ( while :; do sleep "${C2V_LOGIN_EVERY:-300}" & wait $!; echo "$(date '+%F %T') $(python3 -I "$C/copy-logins.py" claude 2>&1 | tail -n 1)"; done ) >> "$R/logins.log" 2>&1 & K=$!
    fi
    docker rm -f "c2v-$N" >/dev/null 2>&1 || true; net_down "$N"     # left by a run that was killed
    if [ -z "$C2V_PREPARE_ONLY" ]; then            # (a preparation renders nothing)
      python3 "$C/harness-metal/tools/metal_bridge.py" "$C" 1 >> "$R/bridge.log" 2>&1 & B=$!
    fi
    net_up "$N"
    docker run --name "c2v-$N" --init --stop-timeout 90 --platform linux/amd64 --network "c2v-net-$N" "${NET_ENV[@]}" \
      --cpus "${C2V_CPUS:-12}" --memory "${C2V_MEMORY:-18g}" --shm-size 1g \
      --cap-drop ALL --security-opt no-new-privileges --security-opt seccomp=unconfined --security-opt apparmor=unconfined --security-opt systempaths=unconfined \
      -e C2V_METAL_BRIDGE="$C/bridge" -e C2V_CODEX_MODEL -e C2V_CLAUDE_MODEL -e C2V_PREPARE_ONLY ${LOGIN[@]+"${LOGIN[@]}"} \
      -v "$C/harness-metal:/src/c2v:ro" -v "$C/docker/mksite-model.py:/harness-tools/mksite.py:ro" -v "$C/docker/scene-node.sh:/harness-tools/run.sh:ro" \
      -v "$C/briefs:$C/briefs:ro" -v "$R:$R" -v "$C/bridge:$C/bridge" \
      "$IMAGE" bash /harness-tools/run.sh "$R" "$MODE" "$1" "${C2V_MINUTES:-1440}" >> "$R/scene.log" 2>&1 || true
    ! grep -q '^\(running\|preparing\)' "$R/state" 2>/dev/null || echo "ended without a word (killed?): start it again to go on" > "$R/state"
    echo "$(date '+%F %T') $(cat "$R/state" 2>/dev/null || echo 'did not start')"
    ! grep -q '^finished' "$R/state" 2>/dev/null || deliver || echo "the film was not copied: run-scene.sh deliver $N"
    ;;
  status)
    [ -e "$R/state" ] || { echo "no scene $N"; exit 1; }
    echo "$N ($(cat "$R/scene.mode")): $(cat "$R/state")"
    if up; then docker exec "c2v-$N" bash -c 'cd "$1/exp/c2v" && export SUPPLY_DRY=1 && tools/launch.sh "$1/exp/c2vruns/pool" status' _ "$R" 2>&1 | cut -c1-220; fi
    S=$R/exp/c2vruns/pool/scene; ls "$S/stage" 2>/dev/null | tr '\n' ' '; echo; tail -n 3 "$S/sched.log" 2>/dev/null | cut -c1-220 || true
    ;;
  wait)
    [ -e "$R/state" ] || { echo "no scene $N"; exit 1; }
    while [ "$(cat "$LOCK/name" 2>/dev/null)" = "$N" ] && kill -0 "$(cat "$LOCK/pid" 2>/dev/null || echo x)" 2>/dev/null; do sleep 10; done
    echo "$N: $(cat "$R/state")"; [ ! -e "$R/delivered" ] || echo "film: $(cat "$R/delivered")"
    ;;
  deliver) deliver ;;
  stop)
    up || { echo "$N is not running"; exit 0; }
    docker stop -t 90 "c2v-$N" >/dev/null
    for _ in $(seq 1 30); do [ -e "$LOCK" ] || break; sleep 1; done
    echo "$N: $(cat "$R/state")"
    ;;
  *) usage ;;
esac
