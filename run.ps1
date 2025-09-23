#!/usr/bin/env pwsh
<#
Simple run.ps1: PowerShell 5.1-compatible launcher for React Native dev workflow on Windows.
- Reuses Metro if already running; otherwise starts Metro in background and waits for /status.
- Detects attached adb devices; if none, tries to launch the first AVD via emulator -list-avds.
- Calls `npx react-native run-android --no-packager` so Metro isn't started twice.
- Cleans up Metro process on exit if started by this script.
#>

Set-StrictMode -Off
$ErrorActionPreference = 'Continue'

function Has-Cmd($name) { return $null -ne (Get-Command $name -ErrorAction SilentlyContinue) }

$RepoRoot = Split-Path -Parent $MyInvocation.MyCommand.Definition
Set-Location $RepoRoot

# Load .env if present (non-fatal)
if (Test-Path .env) {
  Get-Content .env | ForEach-Object {
    if ($_ -match '^[A-Za-z_][A-Za-z0-9_]*=') {
      $parts = $_ -split('=',2)
      if ($parts.Count -ge 2) {
        $k = $parts[0].Trim()
        $v = $parts[1].Trim(' "')
        Set-Item -Path env:$k -Value $v -Force
      }
    }
  }
  Write-Host "[run] Loaded .env"
}

Write-Host "[run] Detecting project type..."
$stack = 'unknown'
if (Test-Path package.json) {
  $pkg = Get-Content package.json -Raw -ErrorAction SilentlyContinue
  if ($pkg -and $pkg -match 'react-native') { $stack = 'react-native' } else { $stack = 'node' }
} elseif (Test-Path pubspec.yaml) {
  $stack = 'flutter'
} elseif (Test-Path android/gradlew -or Test-Path gradlew) {
  $stack = 'gradle-android'
}
Write-Host "[run] Detected stack: $stack"

function Wait-For-Metro([int]$max=30) {
  for ($i=0; $i -lt $max; $i++) {
    try {
      $r = Invoke-RestMethod -Uri 'http://127.0.0.1:8081/status' -Method Get -TimeoutSec 2 -ErrorAction Stop
      return $true
    } catch {
      Start-Sleep -Seconds 1
    }
  }
  return $false
}

function Start-MetroBackground {
  Write-Host "[run] Starting Metro (reset cache) in background..."
  # Use cmd.exe /c npx ... to ensure Windows launches the npm shim (npx.cmd)
  $args = @('/c', 'npx react-native start --reset-cache')
  $proc = Start-Process -FilePath 'cmd.exe' -ArgumentList $args -WorkingDirectory $RepoRoot -WindowStyle Hidden -PassThru
  Write-Host "[run] Metro PID=$($proc.Id)"
  return $proc
}

function AttachedDeviceCount {
  if (-not (Has-Cmd 'adb')) { return 0 }
  try {
    $out = & adb devices 2>$null
  } catch { return 0 }
  if (-not $out) { return 0 }
  $lines = $out -split "`n" | Where-Object { $_ -match '\S' }
  $count = ($lines | Select-Object -Skip 1 | Where-Object { $_ -match '\tdevice$' }).Count
  return $count
}

function LaunchAVDIfNone {
  if (-not (Has-Cmd 'emulator')) { Write-Host "[run] emulator not found; skipping AVD auto-launch."; return $false }
  try {
    $avds = & emulator -list-avds 2>$null
  } catch { $avds = $null }
  if (-not $avds) { Write-Host "[run] No AVDs found."; return $false }
  $avd = $avds -split "`n" | Select-Object -First 1
  if (-not $avd) { Write-Host "[run] No AVD found."; return $false }
  Write-Host "[run] Launching AVD: $avd"
  Start-Process -FilePath 'emulator' -ArgumentList @('-avd', $avd, '-netdelay','none','-netspeed','full') -NoNewWindow | Out-Null
  Write-Host "[run] Waiting for emulator to boot..."
  try { & adb wait-for-device } catch {}
  for ($i=0; $i -lt 30; $i++) {
    try { $boot = & adb shell getprop sys.boot_completed 2>$null } catch { $boot = $null }
    if ($boot -match '1') { Write-Host "[run] Emulator booted"; return $true }
    Start-Sleep -Seconds 1
  }
  Write-Host "[run] Emulator did not report boot; continuing." -ForegroundColor Yellow
  return $true
}

# Only handle React Native stack here
if ($stack -eq 'react-native') {
  if (-not (Has-Cmd 'npx')) { Write-Error "npx not found on PATH; install Node.js/npm."; exit 1 }

  $metroHealthy = $false
  try { $metroHealthy = (Invoke-RestMethod -Uri 'http://127.0.0.1:8081/status' -Method Get -TimeoutSec 2 -ErrorAction Stop) -ne $null } catch { $metroHealthy = $false }

  $metroStarted = $false
  $metroProc = $null
  if (-not $metroHealthy) {
    $metroProc = Start-MetroBackground
    $metroStarted = $true
    if (-not (Wait-For-Metro -max 30)) { Write-Host "[run] Metro did not become healthy in time." -ForegroundColor Yellow }
  } else {
    Write-Host "[run] Metro already running; reusing."
  }

  $devCount = AttachedDeviceCount
  if ($devCount -gt 0) {
    Write-Host "[run] Found $devCount android device(s) attached. Installing on device."
  $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', 'npx react-native run-android --no-packager') -WorkingDirectory $RepoRoot -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0) { Write-Host "[run] run-android returned non-zero exit code: $($p.ExitCode); continuing." }
    if ($metroStarted -and $metroProc) { Write-Host "[run] Metro running; press Ctrl+C to stop."; Wait-Process -Id $metroProc.Id }
    exit 0
  }

  # Try emulator
  if (LaunchAVDIfNone) {
    Write-Host "[run] Running app on emulator"
  $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', 'npx react-native run-android --no-packager') -WorkingDirectory $RepoRoot -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0) { Write-Host "[run] run-android returned non-zero exit code: $($p.ExitCode); continuing." }
    if ($metroStarted -and $metroProc) { Write-Host "[run] Metro running; press Ctrl+C to stop."; Wait-Process -Id $metroProc.Id }
    exit 0
  }

  # macOS iOS path (unlikely on Windows hosts)
  if (Has-Cmd 'xcodebuild' -and Has-Cmd 'pod') {
    Write-Host "[run] Attempting to run on iOS"
  $p = Start-Process -FilePath 'cmd.exe' -ArgumentList @('/c', 'npx react-native run-ios') -WorkingDirectory $RepoRoot -NoNewWindow -Wait -PassThru
  if ($p.ExitCode -ne 0) { Write-Host "[run] run-ios returned non-zero exit code: $($p.ExitCode); continuing." }
    if ($metroStarted -and $metroProc) { Wait-Process -Id $metroProc.Id }
    exit 0
  }

  if ($metroStarted -and $metroProc) {
    Write-Host "[run] Metro started but no platform runner executed; Metro PID=$($metroProc.Id)"
    Wait-Process -Id $metroProc.Id
    exit 0
  }
}

# Fallback: serve ui-samples via Python
if (Has-Cmd 'python3') { $python = 'python3' } elseif (Has-Cmd 'py') { $python = 'py' } elseif (Has-Cmd 'python') { $python = 'python' } else { $python = $null }

$DOCS_ROOT = 'ui-samples'
if (-not (Test-Path $DOCS_ROOT)) { $DOCS_ROOT = '.' }

if (-not $python) {
  $abs = (Resolve-Path $DOCS_ROOT).Path
  Write-Host "[run] No Python found; Open file://$abs/"
  exit 0
}

$port = $env:PORT; if (-not $port) { $port = 8080 }
Set-Location $DOCS_ROOT
Write-Host "[run] Serving $PWD at http://localhost:$port (Ctrl+C to stop)"
& $python -m http.server $port

exit 0#!/usr/bin/env pwsh
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'

# SecureVault run script (PowerShell)
# Mirrors run.sh: start/reuse Metro, wait for health, run platform runner with --no-packager,
# attempt AVD auto-launch, and fall back to a simple Python static server for UI samples.

# Resolve script directory
$ScriptPath = Split-Path -Path $MyInvocation.MyCommand.Definition -Parent
Set-Location $ScriptPath

function Has-Cmd($name) {
    return (Get-Command $name -ErrorAction SilentlyContinue) -ne $null
}

# Load .env into environment (non-fatal)
if (Test-Path -Path .env) {
    Get-Content .env | ForEach-Object {
        if ($_ -match '^[A-Za-z_][A-Za-z0-9_]*=(.*)') {
            $parts = $_ -split('=',2)
            if ($parts.Count -ge 2) {
                $k = $parts[0].Trim()
                $v = $parts[1].Trim(' "')
                Set-Item -Path env:$k -Value $v -Force
            }
        }
    }
    Write-Host "[run] Loaded .env"
}

# Detect stack
$STACK = 'unknown'
if (Test-Path package.json) {
    $pkg = Get-Content package.json -Raw
    if ($pkg -match 'react-native') { $STACK = 'react-native' } else { $STACK = 'node' }
} elseif (Test-Path pubspec.yaml) {
    $STACK = 'flutter'
} elseif (Test-Path android/gradlew -or Test-Path gradlew) {
    $STACK = 'gradle-android'
}

Write-Host "[run] Detected stack: $STACK"

function Wait-For-Metro {
    param(
        [int]$MaxAttempts = 30
    )
    for ($i = 0; $i -lt $MaxAttempts; $i++) {
        try {
            $resp = Invoke-RestMethod -Uri 'http://127.0.0.1:8081/status' -Method Get -TimeoutSec 2
            return $true
        } catch {
            Start-Sleep -Seconds 1
        }
    }
    return $false
}

function Start-Metro-Background {
    Write-Host "[run] Starting Metro (reset cache) in background..."
    $metroProc = Start-Process -FilePath 'npx' -ArgumentList 'react-native start --reset-cache' -PassThru -WindowStyle Hidden
    Write-Host "[run] Metro PID=$($metroProc.Id)"
    return $metroProc
}

function Attached-Device-Count {
    if (-not (Has-Cmd 'adb')) { return 0 }
    try {
        $lines = & adb devices 2>$null | ForEach-Object { $_ }
    } catch {
        return 0
    }
    if ($lines -eq $null) { return 0 }
    # Skip header line 'List of devices attached'
    $count = 0
    foreach ($ln in $lines | Select-Object -Skip 1) {
        if ($ln -match '\S+\s+device$') { $count++ }
    }
    return $count
}

function Launch-AVD-If-None {
    if (-not (Has-Cmd 'emulator')) { Write-Host "[run] emulator command not found on PATH; skipping AVD auto-launch."; return $false }
    $avd = & emulator -list-avds 2>$null | Select-Object -First 1
    if ([string]::IsNullOrWhiteSpace($avd)) { Write-Host "[run] No AVDs found (emulator -list-avds returned empty)."; return $false }
    Write-Host "[run] Launching AVD: $avd"
    Start-Process -FilePath 'emulator' -ArgumentList @('-avd', $avd, '-netdelay', 'none', '-netspeed', 'full') -WindowStyle Hidden | Out-Null
    Write-Host "[run] Waiting for emulator to boot..."
    try { & adb wait-for-device } catch {}
    for ($i = 0; $i -lt 30; $i++) {
        try {
            $boot = & adb shell getprop sys.boot_completed 2>$null
            if ($boot -match '1') { Write-Host "[run] Emulator booted"; return $true }
        } catch {}
        Start-Sleep -Seconds 1
    }
    Write-Host "[run] Emulator did not report boot completion in time; continuing anyway." -ForegroundColor Yellow
    return $true
}

# Main logic
$metroProc = $null
$metroStartedByScript = $false

try {
    if ($STACK -eq 'react-native') {
        if (-not (Has-Cmd 'npx')) { Write-Error "[run] npx not found on PATH; please install Node.js and npm."; exit 1 }

        # If Metro already running, reuse it. Otherwise start here and wait.
        $metroHealthy = $false
        try { $metroHealthy = (Invoke-RestMethod -Uri 'http://127.0.0.1:8081/status' -Method Get -TimeoutSec 2) -ne $null } catch { $metroHealthy = $false }

        if ($metroHealthy) {
            Write-Host "[run] Metro already running (reusing)."
            $metroStartedByScript = $false
        } else {
            $metroProc = Start-Metro-Background
            $metroStartedByScript = $true
            if (-not (Wait-For-Metro -MaxAttempts 30)) {
                Write-Error "[run] Metro did not become healthy in time. Check logs or run 'npx react-native start' manually."; # continue but warn
            }
        }

        $devCount = Attached-Device-Count
        if ($devCount -gt 0) {
            Write-Host "[run] Found $devCount Android device(s) attached. Installing on device."
            & npx react-native run-android --no-packager
            if ($LASTEXITCODE -ne 0) { Write-Host "[run] run-android returned non-zero exit code; continuing." }
            if ($metroStartedByScript -and $metroProc) { Write-Host "[run] Metro is running; press Ctrl+C to stop when finished."; Wait-Process -Id $metroProc.Id }
            exit 0
        }

        # No attached device — try emulator
        if (Launch-AVD-If-None) {
            Write-Host "[run] Running app on emulator"
            & npx react-native run-android --no-packager
            if ($LASTEXITCODE -ne 0) { Write-Host "[run] run-android returned non-zero exit code; continuing." }
            if ($metroStartedByScript -and $metroProc) { Write-Host "[run] Metro is running; press Ctrl+C to stop when finished."; Wait-Process -Id $metroProc.Id }
            exit 0
        }

        # macOS/iOS fallback (only on systems with Xcode/pod)
        if (Has-Cmd 'xcodebuild' -and Has-Cmd 'pod') {
            Write-Host "[run] Attempting to run on iOS"
            & npx react-native run-ios
            if ($LASTEXITCODE -ne 0) { Write-Host "[run] run-ios returned non-zero exit code; continuing." }
            if ($metroStartedByScript -and $metroProc) { Wait-Process -Id $metroProc.Id }
            exit 0
        }

        # Nothing to run but Metro was started — keep it running
        if ($metroStartedByScript -and $metroProc) {
            Write-Host "[run] Metro started but no platform runner executed; Metro PID=$($metroProc.Id)"
            Wait-Process -Id $metroProc.Id
            exit 0
        }
    }

    # Fallback: serve UI samples via Python if available
    $python = $null
    if (Has-Cmd 'python3') { $python = 'python3' } elseif (Has-Cmd 'python') { $python = 'python' }

    $DOCS_ROOT = 'ui-samples'
    if (-not (Test-Path $DOCS_ROOT)) { $DOCS_ROOT = '.' }

    if (-not $python) {
        $abs = (Resolve-Path $DOCS_ROOT).Path
        Write-Host "[run] No Python found; providing direct file URL instead."
        Write-Host "[run] Open: file://$abs/"
        exit 0
    }

    $PORT = $env:PORT; if (-not $PORT) { $PORT = 8080 }
    Set-Location $DOCS_ROOT
    Write-Host "[run] Serving $PWD at http://localhost:$PORT (Ctrl+C to stop)"
    Write-Host "[run] URL: http://localhost:$PORT"
    & $python -m http.server $PORT

} finally {
    if ($metroStartedByScript -and $metroProc) {
        try {
            if (-not $metroProc.HasExited) {
                Write-Host "[run] Stopping Metro (PID=$($metroProc.Id))"
                Stop-Process -Id $metroProc.Id -Force -ErrorAction SilentlyContinue
            }
        } catch {}
    }
}

exit 0
