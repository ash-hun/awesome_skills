#!/bin/bash
# Installs what the create_video skill runs on into ~/c2v-mac (C2V_HOME: another folder). Reads no login, spends no token.
# A step that is done already is skipped, so it can be run again: after a failure, or to update the scripts.
set -euo pipefail
S=$(cd "$(dirname "$0")" && pwd -P); C=${C2V_HOME:-$HOME/c2v-mac}
COMMIT=7971439b6313599fa9c301d46d97ddc61fea6276                       # NVlabs/nanolize, the harness this patch was made for
DMG=blender-4.5.17-macos-arm64.dmg; DMG_SHA=42e93c32d8c7a2eff057139de332fbab029ba21d08163b14269e7c342163e406
die() { echo "code2video: $*" >&2; exit 1; }
[ "$(uname -s)/$(uname -m)" = Darwin/arm64 ] || die "needs a Mac with Apple silicon"
for t in git python3 docker curl; do command -v $t >/dev/null || die "$t is missing"; done
docker info >/dev/null 2>&1 || die "Docker does not answer: start Docker Desktop"
[ "$(docker info -f '{{.MemTotal}}')" -ge 18000000000 ] || echo "note: Docker has less than 18 GB of memory. Give it more in Docker Desktop, or start scenes with C2V_MEMORY=12g (not tested)"
mkdir -p "$C"; C=$(cd "$C" && pwd -P)
[ "$(df -g "$C" | awk 'NR==2{print $4}')" -ge 15 ] || die "needs 15 GB of free space in $C"
[ ! -e "$C/bridge/.scene" ] || die "a scene is running: stop it first"
T=$(mktemp -d); trap 'hdiutil detach -quiet "$T/mnt" 2>/dev/null || true; rm -rf "$T"' EXIT

echo "1/4 scripts"
mkdir -p "$C/docker" "$C/bridge" "$C/work" "$C/briefs"
cp "$S"/*.sh "$S"/copy-logins.py "$C/"; cp "$S"/docker/* "$C/docker/"; rm "$C/install.sh"
[ -e "$C/logins.json" ] || python3 -I -c 'import json, os, sys; json.dump(dict(claude=os.environ.get("CLAUDE_CONFIG_DIR") or None, codex=os.environ.get("CODEX_HOME") or None), open(sys.argv[1], "w"))' "$C/logins.json"

echo "2/4 harness"
if [ ! -e "$C/harness-metal" ]; then
  git clone -q --filter=blob:none --no-checkout https://github.com/NVlabs/nanolize.git "$T/up"
  git -C "$T/up" archive "$COMMIT" nano-code2video/harness | tar xf - -C "$T"
  H=$T/nano-code2video/harness; g() { git -C "$H" -c user.name=code2video -c user.email=code2video@localhost -c commit.gpgsign=false -c core.autocrlf=false -c core.excludesFile=/dev/null "$@"; }
  g init -q -b main; g add -Af; g commit -q --no-verify -m "NVlabs/nanolize $COMMIT nano-code2video/harness"
  g apply --index "$S/harness.patch"; g commit -q --no-verify -m "macOS: final frames on Metal, check renders on the CPU"
  mv "$H" "$C/harness-metal"                                          # a pool is made from a clean commit, so it is a repository
fi

echo "3/4 Blender for the Mac"
if [ ! -e "$C/Blender.app" ]; then
  curl -fL --progress-bar -o "$T/$DMG" "https://download.blender.org/release/Blender4.5/$DMG"
  echo "$DMG_SHA  $T/$DMG" | shasum -a 256 -c - >/dev/null || die "the download of Blender is damaged"
  hdiutil attach -quiet -nobrowse -readonly -mountpoint "$T/mnt" "$T/$DMG"
  cp -R "$T/mnt/Blender.app" "$C/.Blender.part"; mv "$C/.Blender.part" "$C/Blender.app"
fi
"$C/Blender.app/Contents/MacOS/Blender" --version | head -n 1

echo "4/4 Docker image (about 5 GB, the first time takes several minutes)"
docker build -q --platform linux/amd64 --build-arg HOST_UID="$(id -u)" -t "$(cat "$C/docker/image")" "$C/docker" >/dev/null
echo "installed in $C. Accounts: $(cat "$C/logins.json") (null: the default login)"
echo "check it without a token: $C/check.sh"
