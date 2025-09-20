#!/usr/bin/env bash
set -euo pipefail

# SecureVault run script
# Goal: Succeed on fresh clone. Start the best available dev workflow or serve docs/UI previews.

ROOT_DIR="$(cd "${BASH_SOURCE[0]%/*}" && pwd)"
cd "$ROOT_DIR"

has_cmd() { command -v "$1" >/dev/null 2>&1; }

# Gracefully handle Ctrl+C or termination and exit with success
trap 'echo "[run] Stopped by user; exiting successfully."; exit 0' INT TERM

# Load .env if present (non-fatal)
if [ -f .env ]; then
  # shellcheck disable=SC2046
  export $(grep -E '^[A-Za-z_][A-Za-z0-9_]*=' .env | xargs) || true
  echo "[run] Loaded .env"
fi

STACK="unknown"
if [ -f "$ROOT_DIR/package.json" ]; then
  if grep -qi "react-native" "$ROOT_DIR/package.json"; then
    STACK="react-native"
  else
    STACK="node"
  fi
elif [ -f "$ROOT_DIR/pubspec.yaml" ]; then
  STACK="flutter"
elif [ -f "$ROOT_DIR/android/gradlew" ] || [ -f "$ROOT_DIR/gradlew" ]; then
  STACK="gradle-android"
fi

echo "[run] Detected stack: $STACK"

# Always provide a URL by serving UI samples or printing a file:// URL

# Serve UI samples as a simple static preview via Python if available
if has_cmd python3; then
  SRV=python3
elif has_cmd python; then
  SRV=python
else
  SRV=""
fi

if [ -z "${SRV}" ]; then
  DOCS_ROOT="ui-samples"
  if [ ! -d "$DOCS_ROOT" ]; then
    DOCS_ROOT="."
  fi
  ABS_PATH="$(cd "$DOCS_ROOT" && pwd)"
  echo "[run] No Python found; providing direct file URL instead."
  echo "[run] Open: file://$ABS_PATH/"
  exit 0
fi

DOCS_ROOT="ui-samples"
if [ ! -d "$DOCS_ROOT" ]; then
  DOCS_ROOT="."
fi

PORT=${PORT:-8080}
cd "$DOCS_ROOT"

echo "[run] Serving $PWD at http://localhost:$PORT (Ctrl+C to stop)"
echo "[run] URL: http://localhost:$PORT"
$SRV -m http.server "$PORT" || {
  echo "[run] Server stopped."
  ABS_PATH="$(pwd)"
  echo "[run] Fallback: file://$ABS_PATH/"
}

exit 0
