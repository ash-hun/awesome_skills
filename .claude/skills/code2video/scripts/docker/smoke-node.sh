#!/bin/bash
# usage: run-metal.sh ROOT MINUTES     ROOT is mounted from the Mac under the same absolute path
set -e
R=$1; mkdir -p "$R/exp" "$R/assets" "$R/c2v/job-logs" "$R/c2v/gpu-cache/ComputeCache"
git config --global --add safe.directory '*'
git clone -q --no-hardlinks /src/c2v "$R/exp/c2v"
cd "$R/exp/c2v"; python3 /harness-tools/mksite.py "$R"; python3 siteconf.py
bash examples/smoke/job.sh "$R/exp/c2v" "$R/exp/smoke" "" "$2"
