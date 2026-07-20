#!/bin/bash
set -euo pipefail

# Install the engine and launch WorkBuddy with CDP, but do NOT apply a theme.
# Afterwards, switch themes on the running app with apply-theme.sh, or restore
# the official look with restore-theme.sh.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=_lib.sh
source "${SCRIPT_DIR}/_lib.sh"

PORT="${WBD_PORT:-9222}"

wbs_set_loopback_no_proxy
"${SCRIPT_DIR}/install-workbuddy-skin.sh"

echo "[workbuddy-tech-skin] Launching WorkBuddy with CDP on port ${PORT} (default theme)..."
WORKBUDDY_PID="$(wbs_launch_cdp "${PORT}")"
echo "[workbuddy-tech-skin] WorkBuddy PID: ${WORKBUDDY_PID}"
echo "[workbuddy-tech-skin] To apply a theme, run:"
echo "  ${HOME}/.workbuddy/workbuddy-tech-skin/scripts/apply-theme.sh tech-robot"
echo "  ${HOME}/.workbuddy/workbuddy-tech-skin/scripts/apply-theme.sh pink-rose-character"
echo "[workbuddy-tech-skin] To restore the default theme, run:"
echo "  ${HOME}/.workbuddy/workbuddy-tech-skin/scripts/restore-theme.sh"
echo "[workbuddy-tech-skin] Logs: ${HOME}/Library/Logs/WorkBuddy/workbuddy-tech-skin-launch.log"
