#!/bin/bash
set -euo pipefail

# Install the skin engine to ~/.workbuddy/workbuddy-tech-skin and create
# desktop shortcuts. The rsync already copies the real apply/restore scripts,
# so we no longer re-generate them with heredocs (that was duplicated, drift-
# prone content). A self-copy guard avoids rsyncing the dir into itself.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT_DIR="$(cd "${SCRIPT_DIR}/.." && pwd)"
INSTALL_DIR="${HOME}/.workbuddy/workbuddy-tech-skin"

# Canonicalize the install dir (if it exists) to detect a self-copy.
INSTALL_CANON="$INSTALL_DIR"
if [[ -d "$INSTALL_DIR" ]]; then INSTALL_CANON="$(cd "$INSTALL_DIR" && pwd)"; fi

if [[ "$ROOT_DIR" == "$INSTALL_CANON" ]]; then
  echo "[workbuddy-tech-skin] Source and install dir are the same (${ROOT_DIR}); skipping rsync."
else
  mkdir -p "$INSTALL_DIR"
  rsync -a --delete "${ROOT_DIR}/" "${INSTALL_DIR}/"
fi

chmod +x "${INSTALL_DIR}/scripts/"*.sh 2>/dev/null || true

create_shortcut() {
  local dest="$1" body="$2"
  if printf '%s\n' "${body}" > "${dest}" 2>/dev/null && chmod +x "${dest}" 2>/dev/null; then
    echo "[workbuddy-tech-skin] Shortcut: ${dest}"
    return 0
  fi
  echo "[workbuddy-tech-skin] Could not create shortcut at ${dest} (permission denied). Skipping." >&2
  return 1
}

mkbody() { printf '#!/bin/bash\ncd "%s/scripts"\n./%s' "${INSTALL_DIR}" "$1"; }

APPLY_TECH="$(mkbody 'apply-theme.sh tech-robot')"
APPLY_PINK="$(mkbody 'apply-theme.sh pink-rose-character')"
RESTORE="$(mkbody 'restore-theme.sh')"

# Desktop first; fall back to the project directory on permission denial.
# Desktop first; on permission denial fall back to the INSTALL dir (the runtime
# home), never the source/dev tree, so generated shortcuts don't litter it.
if ! create_shortcut "${HOME}/Desktop/Apply WorkBuddy Tech Robot.command" "$APPLY_TECH"; then
  create_shortcut "${INSTALL_DIR}/Apply WorkBuddy Tech Robot.command" "$APPLY_TECH"
fi
if ! create_shortcut "${HOME}/Desktop/Apply WorkBuddy Pink Rose.command" "$APPLY_PINK"; then
  create_shortcut "${INSTALL_DIR}/Apply WorkBuddy Pink Rose.command" "$APPLY_PINK"
fi
if ! create_shortcut "${HOME}/Desktop/Restore WorkBuddy Theme.command" "$RESTORE"; then
  create_shortcut "${INSTALL_DIR}/Restore WorkBuddy Theme.command" "$RESTORE"
fi

echo ""
echo "Apply a theme (WorkBuddy must be running with CDP, see launch-with-cdp.sh):"
echo "  ${INSTALL_DIR}/scripts/apply-theme.sh tech-robot"
echo "  ${INSTALL_DIR}/scripts/apply-theme.sh pink-rose-character"
echo "Restore the official look:"
echo "  ${INSTALL_DIR}/scripts/restore-theme.sh"
