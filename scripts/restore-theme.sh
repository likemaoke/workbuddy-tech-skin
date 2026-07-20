#!/bin/bash
set -euo pipefail

# Restore the official WorkBuddy appearance (remove any injected skin).

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
# shellcheck source=_lib.sh
source "${SCRIPT_DIR}/_lib.sh"

PORT="${WBD_PORT:-9222}"

wbs_set_loopback_no_proxy
NODE_BIN="$(wbs_resolve_node)" || { echo "[workbuddy-tech-skin] Node.js >=20 not found (bundled or on PATH)." >&2; exit 1; }
WS_PATH="$(wbs_ws_node_path)"

wbs_run_injector "$NODE_BIN" "$WS_PATH" \
  "${ROOT_DIR}/scripts/injector.mjs" \
  --port "${PORT}" \
  --remove
