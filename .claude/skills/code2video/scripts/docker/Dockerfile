# The node of a scene: Blender, ffmpeg and the two model CLIs for Linux x64, every download checked. Holds no login.
FROM ubuntu:24.04
RUN apt-get update && DEBIAN_FRONTEND=noninteractive apt-get install -y --no-install-recommends ca-certificates curl xz-utils git python3 ffmpeg bubblewrap procps libxi6 libxxf86vm1 libxfixes3 libxrender1 libxkbcommon0 libsm6 libice6 libgl1 libegl1 libgomp1 && rm -rf /var/lib/apt/lists/*
RUN cd /tmp && F=blender-4.5.17-linux-x64.tar.xz && curl -fsSLO https://download.blender.org/release/Blender4.5/$F && curl -fsSL https://download.blender.org/release/Blender4.5/blender-4.5.17.sha256 | grep " $F" | sha256sum -c - && mkdir /opt/blender-4.5 && tar xf $F -C /opt/blender-4.5 --strip-components=1 && rm $F
# a dated build: "latest" changes its content every day. The last build of a month is kept longest.
RUN cd /tmp && curl -fsSL -o ff.tar.xz https://github.com/FFmpeg-Builds/FFmpeg-Builds/releases/download/autobuild-2026-11-30-12-45/ffmpeg-n9.1-7-gb19b76de55-linux64-gpl-9.1.tar.xz && echo "1baa4ab43583a6c9882e7c7e61ed3bf16f8f09254c9a4265d616c30fe1fdf173  ff.tar.xz" | sha256sum -c - && mkdir /opt/ffmpeg && tar xf ff.tar.xz -C /opt/ffmpeg --strip-components=1 && rm ff.tar.xz && ln -s /opt/ffmpeg/bin/ffmpeg /opt/ffmpeg/bin/ffprobe /usr/local/bin/
ARG CODEX=0.180.0
ARG CODEX_SHA512=27834356eb39a264c22bea2737e6bc28551c5e63f675d737141fc53e292b1907c8539789c8c67fe60bb96efa78f7ef696dbbf1d98c0ee950ccaa64fe6ab73242
ARG CLAUDE=2.1.358
ARG CLAUDE_SHA512=849ceaecafa85b02d901ee95969080be4d961376502b26f34af7811376bef550f920240792873e279c2ed5a89a6c9b9369f308987112f62f4241823a2df17528
RUN set -e; cd /tmp; \
  get() { curl -fsSL --retry 3 -o "$1" "$2"; printf '%s  %s\n' "$3" "$1" | sha512sum -c -; mkdir -p "$4"; tar xzf "$1" -C "$4" --strip-components=1 --no-same-owner; rm "$1"; }; \
  get codex.tgz  "https://registry.npmjs.org/@openai/codex/-/codex-$CODEX-linux-x64.tgz" "$CODEX_SHA512" /opt/codex-npm; \
  get claude.tgz "https://registry.npmjs.org/@anthropic-ai/claude-code-linux-x64/-/claude-code-linux-x64-$CLAUDE.tgz" "$CLAUDE_SHA512" /opt/claude-npm; \
  find /opt/codex-npm /opt/claude-npm -maxdepth 5 | head -60
# Claude Code refuses unattended work as root, so everything runs as a plain user (the uid of the Mac's owner).
ARG HOST_UID=501
RUN useradd -m -u $HOST_UID -s /bin/bash runner && mkdir -p /logins
USER runner
