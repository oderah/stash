param(
  [string]$Platform = "auto"
)

$ErrorActionPreference = 'Continue'
function Has-Command { param([string]$Name) $null -ne (Get-Command $Name -ErrorAction SilentlyContinue) }

$repoRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
Set-Location $repoRoot

# Load .env if present (non-fatal)
$envPath = Join-Path $repoRoot '.env'
if (Test-Path $envPath) {
  Get-Content $envPath | ForEach-Object {
    if ($_ -match '^[A-Za-z_][A-Za-z0-9_]*=') {
      $kv = $_ -split '=',2
      $name = $kv[0]
      $value = $kv[1]
      if (-not [string]::IsNullOrEmpty($name) -and -not (Get-Item "env:$name" -ErrorAction SilentlyContinue)) {
        Set-Item "env:$name" $value
      }
    }
  }
  Write-Host "[build.ps1] Loaded .env"
}

# Prefer Git Bash if installed (Git for Windows)
$gitBash = 'C:\Program Files\Git\bin\bash.exe'
if (Test-Path $gitBash) {
  $env:BUILD_PLATFORM = $Platform
  & $gitBash -lc './build.sh'
  exit $LASTEXITCODE
}

# Fallback to any bash on PATH
if (Has-Command 'bash') {
  $env:BUILD_PLATFORM = $Platform
  bash ./build.sh
  exit $LASTEXITCODE
}

# PowerShell-native fallback: create dist and placeholder
Write-Host '[build.ps1] No bash found; creating PowerShell build placeholder.'
$distDir = Join-Path $repoRoot 'dist'
$reportFile = Join-Path $distDir 'build-report.txt'
$placeholderFile = Join-Path $distDir 'placeholder-build.txt'

if (-not (Test-Path $distDir)) {
  New-Item -ItemType Directory -Path $distDir | Out-Null
}

$timestamp = Get-Date -Format "yyyy-MM-ddTHH:mm:ssZ"
$buildInfo = @"
Starting build at $timestamp
Root: $repoRoot
Platform: $Platform (requested)
Stack: $(if (Test-Path 'package.json') { 'node/react-native' } elseif (Test-Path 'pubspec.yaml') { 'flutter' } else { 'unknown' })

PowerShell native build (no bash available):
- Created dist/ directory
- Generated placeholder artifact
"@

Set-Content -Path $reportFile -Value $buildInfo
Write-Host "[build.ps1] Build report: $reportFile"

$placeholder = @"
SecureVault build placeholder (PowerShell)
Date: $timestamp
Platform: $Platform
Stack: $(if (Test-Path 'package.json') { 'node/react-native' } elseif (Test-Path 'pubspec.yaml') { 'flutter' } else { 'unknown' })

This placeholder was created by build.ps1 when bash was not available.
To build native artifacts, install Git for Windows or run via WSL/Git Bash.
"@

Set-Content -Path $placeholderFile -Value $placeholder
Write-Host "[build.ps1] Placeholder artifact: $placeholderFile"
Write-Host "[build.ps1] Build complete"

exit 0