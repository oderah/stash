param(
  [switch]$Install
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
  Write-Host "[run.ps1] Loaded .env"
}

# Prefer Git Bash if installed (Git for Windows)
$gitBash = 'C:\Program Files\Git\bin\bash.exe'
if (Test-Path $gitBash) {
  $env:RUN_INSTALL = if ($Install) { '1' } else { $env:RUN_INSTALL }
  & $gitBash -lc './run.sh'
  exit 0
}

# Fallback to any bash on PATH
if (Has-Command 'bash') {
  $env:RUN_INSTALL = if ($Install) { '1' } else { $env:RUN_INSTALL }
  bash ./run.sh
  exit 0
}

# Last fallback: serve ui-samples via Python if available; else print guidance.
$port = if ($env:PORT) { [int]$env:PORT } else { 8080 }
$uiDir = Join-Path $repoRoot 'ui-samples'
if (Test-Path $uiDir) {
  if (Has-Command 'py') {
    Write-Host "[run.ps1] Serving $uiDir at http://localhost:$port (Ctrl+C to stop)"
    Write-Host "[run.ps1] URL: http://localhost:$port"
    py -m http.server $port --directory $uiDir
    $LASTEXITCODE = 0
    exit 0
  }
  elseif (Has-Command 'python') {
    Write-Host "[run.ps1] Serving $uiDir at http://localhost:$port (Ctrl+C to stop)"
    Write-Host "[run.ps1] URL: http://localhost:$port"
    python -m http.server $port --directory $uiDir
    $LASTEXITCODE = 0
    exit 0
  }
}

Write-Host '[run.ps1] No bash or python found. Opening local folder URL.'
Write-Host ("[run.ps1] URL: " + ("file://" + $uiDir))
exit 0
