#!/usr/bin/env bash
# npm run data:fetch | data:build. Creates a Python venv on first use.
set -euo pipefail
cd "$(dirname "$0")/.."
V="${PIPE_VENV:-/opt/pipe}"
[ -x "$V/bin/python" ] || { python3 -m venv "$V"; "$V/bin/pip" install -q -r pipeline/requirements.txt; }
PY="$V/bin/python"
case "${1:-}" in
  fetch)
    # Independent downloads, so run them side by side.
    pids=()
    for s in "osm boundary" overture lidar naip apron; do "$PY" pipeline/fetch.py $s & pids+=($!); done
    for p in "${pids[@]}"; do wait "$p"; done ;;
  build) "$PY" pipeline/build.py "${@:2}" ;;
  *) echo "usage: run.sh fetch|build" >&2; exit 2 ;;
esac
