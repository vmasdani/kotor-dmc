# Build KOTOR assets for game stages: creature/weapon models (+ their textures) and area maps.
# Usage: stage_assets.ps1 -Models a,b,c -Maps m17aa,m40ad [-Game <KOTOR dir>] [-Python <python.exe>]
# Game / Python default to setup.config.json (written by setup.ps1). Built from your own install;
# everything stays under extracted\ and game\assets\kotor on this machine.
#        ... -K2   (from the KOTOR 2 install: output names start with k2/, e.g. kotor\k2\<model>.json)
#        stage_assets.ps1 -Textures fx_flare01,spark   (loose textures, e.g. effect sprites)
param([string[]]$Models = @(), [string[]]$Maps = @(), [string[]]$Textures = @(), [string]$Game = '', [string]$Python = '', [switch]$K2)

$ErrorActionPreference = 'Continue'
# powershell -File passes "a,b,c" as one string
$Models = @($Models | % { $_ -split ',' } | ? { $_ }); $Maps = @($Maps | % { $_ -split ',' } | ? { $_ })
$Textures = @($Textures | % { $_ -split ',' } | ? { $_ })
$root = Split-Path (Split-Path $MyInvocation.MyCommand.Path)
. (Join-Path $root 'tools\paths.ps1')
$game = if ($Game) { $Game } else { Get-ModPath $(if ($K2) { 'kotor2' } else { 'kotor' }) }
$tools = Join-Path $root 'tools'
$ext = Join-Path $root $(if ($K2) { 'extracted\kotor2' } else { 'extracted\kotor' })
# KOTOR 2 reuses many KOTOR 1 file names with other contents: its output lives under k2/
$pre = if ($K2) { 'k2/' } else { '' }
$assets = Join-Path $root 'game\assets\kotor'
$texDir = Join-Path $assets "tex/$pre"
New-Item -ItemType Directory -Force (Join-Path $assets $pre), $texDir | Out-Null
$py = if ($Python) { $Python } else { Get-ModPython }
function Run-Tool($script, [string[]]$a) { & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $tools $script) @a }

# textures in lots of 40: a few hundred full paths on one command line are more than Windows allows
# (32767 characters; the longer the folder the mod is in, the sooner)
# A texture that fails is reported, not only the last line of each lot: textures failing unseen left a
# playtester's game black (rooms are drawn with their lightmaps) with grey characters
function Convert-Textures([string[]]$files) {
  for ($k = 0; $k -lt $files.Count; $k += 40) {
    $out = @(Run-Tool 'kotor_tpc.ps1' (@($texDir) + $files[$k..([Math]::Min($k + 39, $files.Count - 1))]))
    $bad = @($out | Where-Object { "$_" -like 'FAIL *' })
    if ($bad.Count) { Write-Host "  $($bad.Count) textures failed, e.g. $($bad[0])" -ForegroundColor Yellow }
    $out | Select-Object -Last 1
  }
}

if ($Models.Count) {
  $md = Join-Path $ext 'models'
  Run-Tool 'kotor_extract.ps1' @('extract', $game, $md, ('^(' + ($Models -join '|') + ')\.(mdl|mdx)$')) | Select-Object -Last 1
  $i = 0
  foreach ($m in $Models) {
    Write-ModProgress (0.6 * $i / $Models.Count) "model $m"; $i++
    Run-Tool 'kotor_mdl.ps1' @((Join-Path $md "$m.mdl"), (Join-Path $assets "$pre$m.json"), $pre) | Select-Object -Last 1
  }
  Write-ModProgress 0.6 'model textures'
  # textures the models use, if not converted yet
  $need = & $py -c @"
import json, os, sys
a = r'$assets'
s = set()
for m in sys.argv[1:]:
    p = os.path.join(a, '$pre' + m + '.json')
    if not os.path.exists(p): continue
    for n in json.load(open(p))['nodes']:
        t = (n.get('mesh') or {}).get('tex')
        if t and t != 'null': s.add(t.lower())
print('|'.join(sorted(t[len('$pre'):] for t in s if not os.path.exists(os.path.join(a, 'tex', t + '.png')))))
"@ @Models
  "textures needed: $need"
  if ($need) {
    $raw = Join-Path $ext 'tex_models'
    Run-Tool 'kotor_extract.ps1' @('extract', (Join-Path $game 'TexturePacks\swpc_tex_tpa.erf'), $raw, "^($need)\.(tpc|tga)$") | Select-Object -Last 1
    $files = @(Get-ChildItem $raw | ? { $_.BaseName -match "^($need)$" } | % FullName)
    if ($files.Count) { Convert-Textures $files }
  }
}

if ($Textures.Count) {
  $raw = Join-Path $ext 'tex_fx'
  $re = ($Textures -join '|')
  Run-Tool 'kotor_extract.ps1' @('extract', (Join-Path $game 'TexturePacks\swpc_tex_tpa.erf'), $raw, "^($re)\.(tpc|tga)$") | Select-Object -Last 1
  $files = @(Get-ChildItem $raw | ? { $_.BaseName -match "^($re)$" } | % FullName)
  if ($files.Count) { Convert-Textures $files }
}

$i = 0
foreach ($m in $Maps) {
  Write-ModProgress ($i / $Maps.Count) "area $m ($($i + 1) of $($Maps.Count))"; $i++
  "== map $m"
  $src = Join-Path $ext $m
  Run-Tool 'kotor_extract.ps1' @('extract', $game, $src, "^$m.*\.(lyt|mdl|mdx|wok|vis)$") | Select-Object -Last 1
  Run-Tool 'kotor_extract.ps1' @('extract', $game, $src, "^${m}.*_(lm|a)\w+\.(tga|tpc)$") | Select-Object -Last 1
  Run-Tool 'kotor_map.ps1' @($m, $src, $game, (Join-Path $assets 'map'), $pre) 2>&1 | Select-Object -Last 3
}
