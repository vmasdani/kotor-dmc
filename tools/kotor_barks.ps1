# KOTOR combat voice barks (streamsounds: attack / battle cry / hit / death / low-health lines)
# for the characters in the game -> game\assets\audio\kvo\*.mp3 + kvo.json (read by audio.js).
# The streamsounds .wav files are raw MP3 data; files that aren't are skipped.
# Usage: kotor_barks.ps1 <KOTOR dir> <outDir>
param([Parameter(Mandatory)][string]$Game, [Parameter(Mandatory)][string]$Out)
$src = Join-Path $Game 'streamsounds'
New-Item -ItemType Directory -Force $Out | Out-Null
$sets = 'N_DRTH_MAL', 'N_COMMM', 'P_JUHANI', 'N_SWOOPGANG', 'N_MNDLORIAN', 'N_SITHSOLDR', 'N_DARKJEDIM', 'N_DARKJEDIF',
  'N_CALONORD', 'N_WOOKIEEM', 'N_ADMSAULK', 'N_RAKATA', 'c_rancor', 'n_twilekm', 'N_TWILEKF', 'n_walrsman', 'N_RODIAN',
  'N_CZERKAOFF', 'p_trask', 'P_BASTILA', 'P_CARTH', 'P_CAND', 'P_ZAALBAR', 'P_MISSION', 'P_JOLEE',
  'N_SITHCOMM', 'N_SITHCOMF', 'N_STHAPPRNM', 'c_drdwar', 'c_drdasasin', 'N_DUROS', 'n_trand', 'n_selkath', 'c_drdmk4', 'n_tusken', 'c_katarn', 'c_kinrath'
$man = [ordered]@{}
$n = 0
$files = Get-ChildItem $src -File
foreach ($s in $sets) {
  $cats = [ordered]@{}
  foreach ($f in $files) {
    if ($f.BaseName -notmatch ('^' + [regex]::Escape($s) + '_(ATK|BAT|HIT|DEAD|LOW)\d*$')) { continue }
    $c = $Matches[1].ToLower()
    $fs = [IO.File]::OpenRead($f.FullName); $b0 = $fs.ReadByte(); $fs.Close()
    if ($b0 -ne 0xFF) { continue } # not raw MP3
    $name = $f.BaseName.ToLower() + '.mp3'
    Copy-Item $f.FullName (Join-Path $Out $name) -Force
    if (-not $cats.Contains($c)) { $cats[$c] = @() }
    $cats[$c] += $name
    $n++
  }
  $man[$s.ToLower()] = $cats
}
($man | ConvertTo-Json -Depth 4 -Compress) | Set-Content (Join-Path $Out 'kvo.json') -Encoding ascii
"$n voice lines -> $Out"
