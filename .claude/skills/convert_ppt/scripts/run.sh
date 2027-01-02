#!/bin/sh
# Run a Python script with the packages this skill needs, without touching the system Python.
command -v uv >/dev/null 2>&1 || { echo "uv 가 없습니다. https://docs.astral.sh/uv/ 의 방법으로 설치한 뒤 다시 실행하세요." >&2; exit 127; }
case "$1" in scripts/*) script="$(cd "$(dirname "$0")/.." && pwd)/$1"; shift; set -- "$script" "$@";; esac
exec uv run --quiet --no-project --with python-pptx --with pillow --with lxml --with defusedxml python "$@"
