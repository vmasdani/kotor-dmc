# KOTOR combat voice barks (streamsounds: attack / battle cry / hit / death / low-health lines)
# for the characters in the game -> game\assets\audio\kvo\*.wav + kvo.json (read by audio.js).
# A streamsounds .wav is a plain WAV behind a fake 470-byte MP3 header, which browsers can't decode
# (the voices stayed silent): the header is cut off. Other MP3 data is copied as it is.
# Usage: kotor_barks.ps1 <KOTOR dir> <outDir>
#        kotor_barks.ps1 <KOTOR 2 dir> <outDir> k2/    its own sets, added to kvo.json under that prefix
param([Parameter(Mandatory)][string]$Game, [Parameter(Mandatory)][string]$Out, [string]$Prefix = '')
$manFile = Join-Path $Out 'kvo.json'
$man = [ordered]@{}
if ($Prefix) {
  if (Test-Path $manFile) { (Get-Content $manFile -Raw | ConvertFrom-Json).PSObject.Properties | ? { $_.Name -notlike "$Prefix*" } | % { $man[$_.Name] = $_.Value } }
  $Out = Join-Path $Out $Prefix.TrimEnd('/')
}
$src = Join-Path $Game 'streamsounds'
New-Item -ItemType Directory -Force $Out | Out-Null
Get-ChildItem $Out -Filter *.mp3 -File | Remove-Item -Force # an older build's
$sets = 'N_DRTH_MAL', 'N_COMMM', 'P_JUHANI', 'N_SWOOPGANG', 'N_MNDLORIAN', 'N_SITHSOLDR', 'N_DARKJEDIM', 'N_DARKJEDIF',
  'N_CALONORD', 'N_WOOKIEEM', 'N_ADMSAULK', 'N_RAKATA', 'c_rancor', 'n_twilekm', 'N_TWILEKF', 'n_walrsman', 'N_RODIAN',
  'N_CZERKAOFF', 'p_trask', 'P_BASTILA', 'P_CARTH', 'P_CAND', 'P_ZAALBAR', 'P_MISSION', 'P_JOLEE',
  'N_SITHCOMM', 'N_SITHCOMF', 'N_STHAPPRNM', 'c_drdwar', 'c_drdasasin', 'N_DUROS', 'n_trand', 'n_selkath', 'c_drdmk4', 'n_tusken', 'c_katarn', 'c_kinrath'
$n = 0
$files = Get-ChildItem $src -File
# KOTOR 2: every voice set it has (creatures c_, aliens a_, people n_, party p_)
if ($Prefix) { $sets = $files | % { if ($_.BaseName -match '^([acnp]_\w+?)_(ATK|BAT|HIT|DAM|DEAD|DIE|LOW)\d*$') { $Matches[1].ToLower() } } | Sort-Object -Unique }
$kinds = @{ dam = 'hit'; die = 'dead' } # KOTOR 2's names for the same two
foreach ($s in $sets) {
  $cats = [ordered]@{}
  foreach ($f in $files) {
    if ($f.BaseName -notmatch ('^' + [regex]::Escape($s) + '_(ATK|BAT|HIT|DAM|DEAD|DIE|LOW)\d*$')) { continue }
    $c = $Matches[1].ToLower(); if ($kinds[$c]) { $c = $kinds[$c] }
    $b = [IO.File]::ReadAllBytes($f.FullName)
    if ($b.Length -lt 480) { continue }
    $riff = { param($o) [Text.Encoding]::ASCII.GetString($b, $o, 4) -eq 'RIFF' }
    if (& $riff 470) { $name = $f.BaseName.ToLower() + '.wav'; $from = 470 }
    elseif (& $riff 0) { $name = $f.BaseName.ToLower() + '.wav'; $from = 0 }
    elseif ($b[0] -eq 0xFF) { $name = $f.BaseName.ToLower() + '.mp3'; $from = 0 }
    else { continue }
    $o = New-Object byte[] ($b.Length - $from)
    [Array]::Copy($b, $from, $o, 0, $o.Length)
    [IO.File]::WriteAllBytes((Join-Path $Out $name), $o)
    if (-not $cats.Contains($c)) { $cats[$c] = @() }
    $cats[$c] += $Prefix + $name
    $n++
  }
  $man[$Prefix + $s.ToLower()] = $cats
}
($man | ConvertTo-Json -Depth 4 -Compress) | Set-Content $manFile -Encoding ascii
"$n voice lines -> $Out"
