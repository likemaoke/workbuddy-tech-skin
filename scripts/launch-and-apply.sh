#!/bin/bash
set -euo pipefail

# Install the engine, launch WorkBuddy with CDP, then apply a theme.
# Usage: launch-and-apply.sh [preset]   (default: tech-robot)
# If WorkBuddy is already running, quit it first so the new instance owns the
# single-instance lock and the CDP port.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=_lib.sh
source "${SCRIPT_DIR}/_lib.sh"

PORT="${WBD_PORT:-9222}"
PRESET="${1:-tech-robot}"

wbs_set_loopback_no_proxy
"${SCRIPT_DIR}/install-workbuddy-skin.sh"

echo "[workbuddy-tech-skin] Launching WorkBuddy with WORKBUDDY_REMOTE_DEBUGGING_PORT=${PORT}..."
WORKBUDDY_PID="$(wbs_launch_cdp "${PORT}")"
echo "[workbuddy-tech-skin] WorkBuddy PID: ${WORKBUDDY_PID}"
echo "[workbuddy-tech-skin] Waiting a moment for Electron to initialize, then applying ${PRESET}..."
sleep 2

"${SCRIPT_DIR}/apply-theme.sh" "${PRESET}"

LOG_FILE="${HOME}/Library/Logs/WorkBuddy/workbuddy-tech-skin-launch.log"
echo "[workbuddy-tech-skin] Done. WorkBuddy running at PID ${WORKBUDDY_PID}. Logs: ${LOG_FILE}"
