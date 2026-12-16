# Shared path lookup for the build tools (dot-source it: . tools\paths.ps1).
# Game folders and Python come from setup.config.json in the project root, written by setup.ps1
# on the player's machine. Nothing here is specific to any one computer.
$script:ModRoot = Split-Path $PSScriptRoot
$script:ModConfigPath = Join-Path $script:ModRoot 'setup.config.json'

function Get-ModConfig {
  if (-not (Test-Path $script:ModConfigPath)) { return [pscustomobject]@{} }
  return Get-Content $script:ModConfigPath -Raw | ConvertFrom-Json
}

# key: kotor | kotor2 | dmc5 (game install folders)
function Get-ModPath([string]$key) {
  $v = (Get-ModConfig).$key
  if (-not $v -or -not (Test-Path $v)) { throw "No '$key' game folder configured: run setup.ps1 first." }
  return $v
}

# Build progress for the launcher (KotorDMC.exe parses it into its progress bar): "[ 37.4%] label"
# on stderr, so the "| Select-Object -Last N" pipes around tool calls never hold it back. A child
# script reports its own 0..1 fraction; it is mapped into the slice of the whole build its caller
# set with Set-ModProgressSlice (KDMC_P0 / KDMC_P1, inherited by child processes).
$script:Inv = [Globalization.CultureInfo]::InvariantCulture
function Set-ModProgressSlice([double]$p0, [double]$p1) {
  $env:KDMC_P0 = $p0.ToString($script:Inv); $env:KDMC_P1 = $p1.ToString($script:Inv)
}
function Write-ModProgress([double]$frac, [string]$label) {
  $p0 = 0.0; $p1 = 100.0
  if ($env:KDMC_P0 -and $env:KDMC_P1) { $p0 = [double]::Parse($env:KDMC_P0, $script:Inv); $p1 = [double]::Parse($env:KDMC_P1, $script:Inv) }
  $pct = $p0 + ($p1 - $p0) * [Math]::Max(0.0, [Math]::Min(1.0, $frac))
  [Console]::Error.WriteLine(('[{0,5}%] {1}' -f $pct.ToString('0.0', $script:Inv), $label))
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
