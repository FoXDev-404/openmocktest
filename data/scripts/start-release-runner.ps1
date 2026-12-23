$ErrorActionPreference = 'Stop'

$projectPath = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
$runnerPath = Join-Path $PSScriptRoot 'release-watch.ts'
$escapedProjectPath = [regex]::Escape($projectPath)
$activeRunner = Get-CimInstance Win32_Process -Filter "Name = 'node.exe'" |
  Where-Object {
    $_.CommandLine -and
    $_.CommandLine -match $escapedProjectPath -and
    $_.CommandLine -match 'release-watch\.ts|faq-runner\.ts'
  }

if ($activeRunner) {
  exit 0
}

$nodePath = (Get-Command node.exe).Source
Start-Process -FilePath $nodePath -ArgumentList @('--import', 'tsx', $runnerPath) `
  -WorkingDirectory $projectPath -WindowStyle Hidden | Out-Null
