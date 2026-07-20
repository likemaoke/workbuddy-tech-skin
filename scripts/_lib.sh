#!/bin/bash
# Shared helpers for workbuddy-tech-skin scripts. Sourced, never executed.
# Centralizes Node/app resolution, proxy handling, and the CDP launch so the
# individual scripts stay tiny and free of hard-coded absolute paths.

# Resolve a Node (>=20) binary. Prefer WorkBuddy's bundled node (any installed
# version dir, highest first), then a `node` on PATH. Prints the path; returns 1
# if none is found.
wbs_resolve_node() {
  local cand
  for cand in $(ls -d ${HOME}/.workbuddy/binaries/node/versions/*/bin/node 2>/dev/null | sort -Vr); do
    if [[ -x "$cand" ]]; then printf '%s' "$cand"; return 0; fi
  done
  if command -v node >/dev/null 2>&1; then printf '%s' "$(command -v node)"; return 0; fi
  return 1
}

# Companion NODE_PATH for the `ws` module. Prefer WorkBuddy's workspace copy if
# present; otherwise print nothing (the project's own node_modules/ws resolves
# relative to injector.mjs, so this is only a fallback).
wbs_ws_node_path() {
  local p=${HOME}/.workbuddy/binaries/node/workspace/node_modules
  if [[ -d "$p" ]]; then printf '%s' "$p"; fi
}

# Run injector.mjs with the resolved node + optional NODE_PATH.
# Usage: wbs_run_injector <node_bin> <ws_node_path_or_empty> <injector args...>
wbs_run_injector() {
  local node_bin="$1" ws_path="$2"
  shift 2
  if [[ -n "$ws_path" ]]; then
    NODE_PATH="$ws_path" "$node_bin" "$@"
  else
    "$node_bin" "$@"
  fi
}

# Resolve the WorkBuddy Electron binary, honoring $WORKBUDDY_APP. Prints the
# path; returns 1 (with a hint on stderr) if missing.
wbs_resolve_app() {
  local app="${WORKBUDDY_APP:-/Applications/WorkBuddy.app/Contents/MacOS/Electron}"
  if [[ -x "$app" ]]; then printf '%s' "$app"; return 0; fi
  echo "[workbuddy-tech-skin] WorkBuddy not found at ${app}. Set WORKBUDDY_APP or install WorkBuddy to /Applications." >&2
  return 1
}

# Keep loopback CDP traffic off any HTTP proxy (system proxies break localhost).
wbs_set_loopback_no_proxy() {
  export NO_PROXY="127.0.0.1,localhost,${NO_PROXY:-}"
  export no_proxy="$NO_PROXY"
}

# Launch WorkBuddy with CDP in the background; print its PID on stdout.
# Usage: wbs_launch_cdp <port>
wbs_launch_cdp() {
  local port="$1" app log
  if ! app="$(wbs_resolve_app)"; then return 1; fi
  log="${HOME}/Library/Logs/WorkBuddy/workbuddy-tech-skin-launch.log"
  mkdir -p "$(dirname "$log")"
  WORKBUDDY_REMOTE_DEBUGGING_PORT="$port" nohup "$app" >"$log" 2>&1 &
  local pid=$!
  disown "$pid" 2>/dev/null || true
  printf '%s' "$pid"
}
