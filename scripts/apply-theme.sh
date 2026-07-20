#!/bin/bash
set -euo pipefail

# Apply a theme preset to a running WorkBuddy (CDP on $WBD_PORT, default 9222).
# Usage: apply-theme.sh [preset]   e.g. tech-robot | pink-rose-character

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
# shellcheck source=_lib.sh
source "${SCRIPT_DIR}/_lib.sh"

PRESET="${1:-tech-robot}"
PORT="${WBD_PORT:-9222}"

THEME_DIR="${ROOT_DIR}/presets/${PRESET}"
if [[ ! -d "${THEME_DIR}" ]]; then
  echo "[workbuddy-tech-skin] Preset not found: ${PRESET} (looked in ${ROOT_DIR}/presets/)" >&2
  exit 1
fi

wbs_set_loopback_no_proxy
NODE_BIN="$(wbs_resolve_node)" || { echo "[workbuddy-tech-skin] Node.js >=20 not found (bundled or on PATH)." >&2; exit 1; }
WS_PATH="$(wbs_ws_node_path)"

wbs_run_injector "$NODE_BIN" "$WS_PATH" \
  "${ROOT_DIR}/scripts/injector.mjs" \
  --port "${PORT}" \
  --theme-dir "${THEME_DIR}"
