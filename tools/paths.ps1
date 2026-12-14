# Shared path lookup for the build tools (dot-source it: . tools\paths.ps1).
# Game folders and Python come from setup.config.json in the project root, written by setup.ps1
# on the player's machine. Nothing here is specific to any one computer.
$script:ModRoot = Split-Path $PSScriptRoot
$script:ModConfigPath = Join-Path $script:ModRoot 'setup.config.json'

function Get-ModConfig {
  if (-not (Test-Path $script:ModConfigPath)) { return [pscustomobject]@{} }
  return Get-Content $script:ModConfigPath -Raw | ConvertFrom-Json
}

# key: kotor | dmc5 (game install folders)
function Get-ModPath([string]$key) {
  $v = (Get-ModConfig).$key
  if (-not $v -or -not (Test-Path $v)) { throw "No '$key' game folder configured: run setup.ps1 first." }
  return $v
}

function Get-ModPython {
  # the private Python a player release ships (tools\build_runtime.ps1) wins over any installed one
  $rt = Join-Path $script:ModRoot 'runtime\python\python.exe'
  if (Test-Path $rt) { return $rt }
  $v = (Get-ModConfig).python
  if ($v -and (Test-Path $v)) { return $v }
  foreach ($c in 'python', 'py') {
    $cmd = Get-Command $c -ErrorAction SilentlyContinue
    if ($cmd) { return $cmd.Source }
  }
  throw 'Python 3 not found: install it (python.org) or set "python" in setup.config.json.'
}
