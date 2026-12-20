# The games' own loading screens as the level pictures of the start menu (game/js/main.js): one PNG
# per built area, named by the area (game\assets\kotor\load\m26aa.png, ...\k2\load\301nar.png).
# Usage: load_screens.ps1 [-Game <game dir>] [-K2]
# Built from your own install; everything stays under extracted\ and game\assets\kotor on this machine.
param([string]$Game = '', [switch]$K2)

$ErrorActionPreference = 'Continue'
$root = Split-Path (Split-Path $MyInvocation.MyCommand.Path)
. (Join-Path $root 'tools\paths.ps1')
$game = if ($Game) { $Game } else { Get-ModPath $(if ($K2) { 'kotor2' } else { 'kotor' }) }
$tools = Join-Path $root 'tools'
$ext = Join-Path $root $(if ($K2) { 'extracted\kotor2' } else { 'extracted\kotor' })
$assets = Join-Path $root $(if ($K2) { 'game\assets\kotor\k2' } else { 'game\assets\kotor' })
$mapDir = Join-Path $root $(if ($K2) { 'game\assets\kotor\map\k2' } else { 'game\assets\kotor\map' })
$raw = Join-Path $ext 'load'; $named = Join-Path $ext 'load_named'; $out = Join-Path $assets 'load'
New-Item -ItemType Directory -Force $raw, $named, $out | Out-Null
function Run-Tool($script, [string[]]$a) { & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $tools $script) @a }

Run-Tool 'kotor_extract.ps1' @('extract', (Join-Path $game 'TexturePacks\swpc_tex_gui.erf'), $raw, '^load_.*\.tpc$') | Select-Object -Last 1
# the Ebon Hawk's own screens (load_ebo_*) share area numbers with the Leviathan and Lehon: they come last
$all = @(Get-ChildItem (Join-Path $raw 'load_*.tpc') | Sort-Object { $_.BaseName -match '^load_ebo' }, Name)
$re = if ($K2) { '^\d{3}[a-z]{3}$' } else { '^m\d{2}[a-z]{2}$' }
$maps = @(Get-ChildItem (Join-Path $mapDir '*.json') | ForEach-Object BaseName | Where-Object { $_ -match $re }) + 'default'
Get-ChildItem $named -Filter *.tpc | Remove-Item -Confirm:$false
foreach ($m in $maps) {
  $f = $null
  if ($K2 -or $m -eq 'default') { $f = $all | Where-Object { $_.BaseName -eq "load_$m" } | Select-Object -First 1 }
  else {
    # KOTOR 1 names them by planet: load_tar_m02ac, load_manm26aa, load_maa42aa, load_danm13
    $num = $m.Substring(1, 2); $suf = $m.Substring(3)
    $f = $all | Where-Object { $_.BaseName -match "[a-z_]m?$num$suf$" } | Select-Object -First 1
    if (-not $f) { $f = $all | Where-Object { $_.BaseName -match "[a-z_]m$num$" } | Select-Object -First 1 }
  }
  if ($f) { Copy-Item $f.FullName (Join-Path $named "$m.tpc") -Force }
}
$files = @(Get-ChildItem $named -Filter *.tpc | ForEach-Object FullName)
if ($files.Count) { Run-Tool 'kotor_tpc.ps1' (@($out) + $files) | Out-Null }
# the logo the game's loading screen draws over the picture's empty top panel (loadscreen.gui LBL_LOGO; main.js loadPic)
$logo = if ($K2) { 'kotor2logo' } else { 'logo_sw_02' }
$logoDir = Join-Path $ext 'load_logo'
New-Item -ItemType Directory -Force $logoDir | Out-Null
Run-Tool 'kotor_extract.ps1' @('extract', (Join-Path $game 'TexturePacks\swpc_tex_gui.erf'), $logoDir, "^$logo\.tpc$") | Out-Null
$lt = Join-Path $logoDir "$logo.tpc"
if (Test-Path $lt) { Run-Tool 'kotor_tpc.ps1' @($out, $lt) | Out-Null }
"load screens: $(@(Get-ChildItem $out -Filter *.png | Where-Object BaseName -ne $logo).Count) of $($maps.Count) -> $out"
