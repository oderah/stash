#!/usr/bin/env bash
set -euo pipefail

# SecureVault run script (rewritten)
# Goals:
# - Follow the repo's working guide: robust, cross-platform friendly, safe on fresh clones.
# - Start Metro (reuse if already running), wait until it's healthy, then run the platform runner.
# - Avoid double-starting Metro: call run-android with --no-packager when Metro is started here.
# - Attempt to auto-start an emulator if no device is attached, but give clear guidance when none exist.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$ROOT_DIR"

has_cmd() { command -v "$1" >/dev/null 2>&1; }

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

wait_for_metro() {
  local attempts=0
  local max_attempts=30
  while [ $attempts -lt $max_attempts ]; do
    if curl --silent --fail http://127.0.0.1:8081/status >/dev/null 2>&1; then
      echo "[run] Metro is healthy."
      return 0
    fi
    attempts=$((attempts + 1))
    sleep 1
  done
  return 1
}

start_metro_background() {
  echo "[run] Starting Metro (reset cache) in background..."
  # Start Metro in background and capture PID
  npx react-native start --reset-cache >/dev/null 2>&1 &
  METRO_PID=$!
  echo "[run] Metro PID=$METRO_PID"

  # Ensure Metro is killed on exit
  cleanup() {
    if ps -p "$METRO_PID" >/dev/null 2>&1; then
      echo "[run] Stopping Metro (PID=$METRO_PID)"
      kill "$METRO_PID" 2>/dev/null || true
    fi
  }
  trap 'cleanup; exit 0' INT TERM EXIT

  # Wait for Metro to be ready
  if ! wait_for_metro; then
    echo "[run] Metro did not become healthy in time. Check logs or run 'npx react-native start' manually." >&2
    return 1
  fi
  return 0
}

attached_device_count() {
  if ! has_cmd adb; then
    echo 0
    return
  fi
  adb devices | awk 'NR>1 && $2=="device" {count++} END{print (count+0)}'
}

launch_avd_if_none() {
  if ! has_cmd emulator; then
    echo "[run] emulator command not found on PATH; skipping AVD auto-launch."
    return 1
  fi
  # try to get first avd
  AVD=$(emulator -list-avds 2>/dev/null | head -n1 || true)
  if [ -z "$AVD" ]; then
    echo "[run] No AVDs found (emulator -list-avds returned empty)."
    return 1
  fi
  echo "[run] Launching AVD: $AVD"
  emulator -avd "$AVD" -netdelay none -netspeed full >/dev/null 2>&1 &
  echo "[run] Waiting for emulator to boot..."
  adb wait-for-device
  # quick check for boot completion
  for i in {1..30}; do
    if adb shell getprop sys.boot_completed 2>/dev/null | grep -m1 "1" >/dev/null 2>&1; then
      echo "[run] Emulator booted"
      return 0
    fi
    sleep 1
  done
  echo "[run] Emulator did not report boot completion in time; continuing anyway." >&2
  return 0
}

if [ "$STACK" = "react-native" ]; then
  if ! has_cmd npx; then
    echo "[run] npx not found on PATH; please install Node.js and npm." >&2
    exit 1
  fi

  # If Metro is already running, reuse it. Otherwise start Metro here and wait.
  if curl --silent --fail http://127.0.0.1:8081/status >/dev/null 2>&1; then
    echo "[run] Metro already running (reusing)."
    METRO_PID=""
    METRO_STARTED_BY_SCRIPT=0
  else
    start_metro_background || true
    METRO_STARTED_BY_SCRIPT=1
  fi

  DEVCOUNT=$(attached_device_count)
  if [ "$DEVCOUNT" -gt 0 ]; then
    echo "[run] Found $DEVCOUNT Android device(s) attached. Installing on device."
    # Use --no-packager to avoid run-android starting Metro when we already started it
    npx react-native run-android --no-packager || echo "[run] run-android returned non-zero exit code; continuing."
    # If we started Metro here, keep it running until interrupted
    if [ "$METRO_STARTED_BY_SCRIPT" -eq 1 ]; then
      echo "[run] Metro is running; press Ctrl+C to stop when finished."
      wait "$METRO_PID"
    fi
    exit 0
  fi

  # No attached device — try to launch an emulator
  if launch_avd_if_none; then
    echo "[run] Running app on emulator"
    npx react-native run-android --no-packager || echo "[run] run-android returned non-zero exit code; continuing."
    if [ "$METRO_STARTED_BY_SCRIPT" -eq 1 ]; then
      echo "[run] Metro is running; press Ctrl+C to stop when finished."
      wait "$METRO_PID"
    fi
    exit 0
  fi

  # macOS/iOS fallback
  if has_cmd xcodebuild && has_cmd pod; then
    echo "[run] Attempting to run on iOS"
    npx react-native run-ios || true
    if [ "$METRO_STARTED_BY_SCRIPT" -eq 1 ]; then
      wait "$METRO_PID"
    fi
    exit 0
  fi

  # Nothing to run but Metro was started — keep it running
  if [ "$METRO_STARTED_BY_SCRIPT" -eq 1 ]; then
    echo "[run] Metro started but no platform runner executed; Metro PID=$METRO_PID"
    wait "$METRO_PID"
    exit 0
  fi

fi

# Fallback: serve UI samples via Python if available
if has_cmd python3; then
  SRV=python3
elif has_cmd python; then
  SRV=python
else
  SRV=""
fi

DOCS_ROOT="ui-samples"
if [ ! -d "$DOCS_ROOT" ]; then
  DOCS_ROOT="."
fi

if [ -z "$SRV" ]; then
  ABS_PATH="$(cd "$DOCS_ROOT" && pwd)"
  echo "[run] No Python found; providing direct file URL instead."
  echo "[run] Open: file://$ABS_PATH/"
  exit 0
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
#!/usr/bin/env bash
set -euo pipefail

# SecureVault run script
# Goal: Succeed on fresh clone. Start the best available dev workflow or serve docs/UI previews.

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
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

# If this is a React Native project, prefer launching Metro + the platform runner
if [ "$STACK" = "react-native" ]; then
  # prefer npx react-native if available
  if has_cmd npx; then
    echo "[run] Detected React Native project and npx available. Starting Metro and launching app."

    # Start Metro in background (reset cache) and capture its PID so we can stop it on exit
    npx react-native start --reset-cache &
    METRO_PID=$!

    # Ensure Metro is killed if this script exits
    cleanup() {
      if ps -p "$METRO_PID" >/dev/null 2>&1; then
        echo "[run] Stopping Metro (PID=$METRO_PID)"
        kill "$METRO_PID" 2>/dev/null || true
      fi
    }
    trap 'cleanup; exit 0' INT TERM EXIT

    # Give Metro a moment to start
    sleep 2

    # Helper: returns number of online devices (excluding the header)
    attached_devices() {
      if ! has_cmd adb; then
        echo 0
        return
      fi
      adb devices | awk 'NR>1 && $2=="device" {count++} END{print (count+0)}'
    }

    DEVCOUNT=$(attached_devices)
    if [ "${DEVCOUNT}" -gt 0 ]; then
      echo "[run] Found ${DEVCOUNT} Android device(s) attached. Running on the first available device."
      # Run Android; don't let the script fail the whole run if install fails
      npx react-native run-android || true
      # keep Metro running until interrupted
      wait $METRO_PID
      exit 0
    fi

    # No attached adb device. If emulator binary is available try to list/start an AVD
    if has_cmd emulator; then
      echo "[run] No adb-attached device found; emulator binary is available. Listing AVDs..."
      AVD=$(emulator -list-avds | head -n1 || true)
      if [ -n "$AVD" ]; then
        echo "[run] Launching AVD: $AVD"
        # Start emulator in background
        emulator -avd "$AVD" -netdelay none -netspeed full >/dev/null 2>&1 &
        # Wait for device to appear
        echo "[run] Waiting for emulator to boot..."
        adb wait-for-device
        adb shell getprop sys.boot_completed | grep -m1 "1" >/dev/null 2>&1 || {
          echo "[run] Emulator still booting; sleeping 10s"
          sleep 10
        }
        echo "[run] Running app on emulator"
        npx react-native run-android || true
        wait $METRO_PID
        exit 0
      else
        echo "[run] No AVDs found (emulator -list-avds returned empty)."
      fi
    else
      echo "[run] emulator command not found on PATH; skipping AVD auto-launch."
    fi

    # Try iOS on macOS if available
    if has_cmd xcodebuild && has_cmd pod; then
      echo "[run] Attempting to run on iOS"
      npx react-native run-ios || true
      wait $METRO_PID
      exit 0
    fi

    # If we reach here, Metro was started but no platform runner executed; keep Metro running
    echo "[run] Metro started but no platform runner executed; Metro PID=$METRO_PID"
    wait $METRO_PID
    exit 0
  fi
fi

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
