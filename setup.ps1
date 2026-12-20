# KOTOR x DMC fan mod: builds every game asset on YOUR machine from YOUR installed games.
# Nothing is downloaded from the games or shipped with the mod; the output (game\assets,
# extracted\) is for your own use only: don't share it.
#
# Usage (from the mod folder):
#   powershell -ExecutionPolicy Bypass -File setup.ps1
#   ... -Kotor <dir> -Dmc5 <dir> -Python <python.exe>   (skip auto-detection)
#   ... -Kotor2 <dir>                                  (optional: KOTOR 2, adds its campaigns)
#   ... -Only kotor,dmc5,kotor2                        (rebuild only some parts)
#   ... -Auto [-NoVgmstream]                           (no prompts: used by KotorDMC.exe; installs the
#                                                       pip packages, downloads vgmstream unless -NoVgmstream;
#                                                       the release download has both and needs no internet)
#
# Order: DMC5 (skeleton + Nero / Dante / Vergil animations, Nero's voice)
#        -> KOTOR (models, maps, textures, animations, music, sounds, voices).
param(
  [string]$Kotor = '', [string]$Dmc5 = '', [string]$Kotor2 = '', [string]$Python = '',
  [string[]]$Only = @('dmc5', 'kotor', 'kotor2'),
  [switch]$Auto, [switch]$NoVgmstream
)
# Continue: in PowerShell 5.1, 'Stop' turns any stderr line from python / child tools into a
# terminating error. Each step's exit code is checked instead (PS1 / PY / Need).
$ErrorActionPreference = 'Continue'
$Only = @($Only | ForEach-Object { $_ -split ',' } | Where-Object { $_ })
$R = $PSScriptRoot
$Tools = Join-Path $R 'tools'
$E = Join-Path $R 'extracted'
$A = Join-Path $R 'game\assets'
$T = Join-Path $E 'tmp'
. (Join-Path $Tools 'paths.ps1')
New-Item -ItemType Directory -Force $E, $A, $T | Out-Null

function Say($m, $c = 'Cyan') { Write-Host $m -ForegroundColor $c }
function Fail($m) { Write-Host "`nSETUP STOPPED: $m" -ForegroundColor Red; exit 1 }
# Windows PowerShell reads [ and ] in a path as wildcards: the textures (and more) could not be built from such a folder
if ($R -match '[\[\]]') { Fail "the mod's folder has [ or ] in its path ($R). Move or rename it (for example C:\Games\kotor-dmc) and build again." }
# -Auto answers without prompting: $auto is the answer it gives
function Ask($q, [bool]$auto = $true) {
  if ($Auto) { Say "  $q -> $(if ($auto) { 'yes' } else { 'no' })" 'Gray'; return $auto }
  (Read-Host "$q [y/N]") -match '^(y|yes)$'
}

# ---------------------------------------------------------------- find the games
function Get-SteamLibraries {
  $libs = @()
  foreach ($k in 'HKCU:\Software\Valve\Steam', 'HKLM:\SOFTWARE\WOW6432Node\Valve\Steam', 'HKLM:\SOFTWARE\Valve\Steam') {
    $p = (Get-ItemProperty $k -ErrorAction SilentlyContinue)
    foreach ($v in $p.SteamPath, $p.InstallPath) { if ($v) { $libs += ($v -replace '/', '\') } }
  }
  foreach ($s in @($libs)) {
    $vdf = Join-Path $s 'steamapps\libraryfolders.vdf'
    if (Test-Path $vdf) {
      foreach ($m in [regex]::Matches((Get-Content $vdf -Raw), '"path"\s+"([^"]+)"')) { $libs += ($m.Groups[1].Value -replace '\\\\', '\') }
    }
  }
  $libs | Select-Object -Unique
}
function Find-Game($key, [string[]]$steamNames, [string]$check, [string[]]$extra = @()) {
  $cands = @()
  foreach ($lib in Get-SteamLibraries) { foreach ($n in $steamNames) { $cands += Join-Path $lib "steamapps\common\$n" } }
  $cands += $extra
  foreach ($c in $cands) { if ($c -and (Test-Path (Join-Path $c $check))) { return $c } }
  return $null
}
function Resolve-Game($key, $label, $given, [string[]]$steamNames, $check, [string[]]$extra = @()) {
  $cfg = Get-ModConfig
  foreach ($c in @($given, $cfg.$key)) { if ($c -and (Test-Path (Join-Path $c $check))) { return $c } }
  $found = Find-Game $key $steamNames $check $extra
  if ($found) { Say "  found $label at $found" 'Gray'; return $found }
  if ($Auto) { return $null }
  while ($true) {
    $p = Read-Host "  Folder of $label (contains $check), or Enter to skip"
    if (-not $p) { return $null }
    $p = $p.Trim('"')
    if (Test-Path (Join-Path $p $check)) { return $p }
    Say "  $check not found in that folder" 'Yellow'
  }
}

$gogKotor = @()
foreach ($k in 'HKLM:\SOFTWARE\WOW6432Node\GOG.com\Games\1207666283', 'HKLM:\SOFTWARE\GOG.com\Games\1207666283') {
  $p = (Get-ItemProperty $k -ErrorAction SilentlyContinue).path
  if ($p) { $gogKotor += $p }
}
$gogKotor2 = @()
foreach ($k in 'HKLM:\SOFTWARE\WOW6432Node\GOG.com\Games\1421404581', 'HKLM:\SOFTWARE\GOG.com\Games\1421404581') {
  $p = (Get-ItemProperty $k -ErrorAction SilentlyContinue).path
  if ($p) { $gogKotor2 += $p }
}

Say "`n== Looking for your games"
$need = @{ kotor = $Only -contains 'kotor'; dmc5 = $Only -contains 'dmc5'; kotor2 = $Only -contains 'kotor2' }
$KotorDir = if ($need.kotor) { Resolve-Game 'kotor' 'Star Wars: Knights of the Old Republic' $Kotor @('swkotor', 'Star Wars Knights of the Old Republic') 'chitin.key' $gogKotor }
$Dmc5Dir = if ($need.dmc5) { Resolve-Game 'dmc5' 'Devil May Cry 5' $Dmc5 @('Devil May Cry 5') 're_chunk_000.pak' }
# optional: without it the game simply has no KOTOR 2 campaigns
$Kotor2Dir = if ($need.kotor2) { Resolve-Game 'kotor2' 'Star Wars: KOTOR II - The Sith Lords (optional)' $Kotor2 @('Knights of the Old Republic II') 'swkotor2.exe' $gogKotor2 }
if ($need.kotor2 -and -not $Kotor2Dir) { Say '  KOTOR 2 not found: its campaigns are left out' 'Yellow' }
if ($need.kotor -and -not $KotorDir) { Fail 'KOTOR is required.' }
if ($need.dmc5 -and -not $Dmc5Dir) { Fail 'Devil May Cry 5 is required (Nero / Dante / Vergil animations).' }

# ---------------------------------------------------------------- Python + packages
Say "`n== Python"
try { $Py = if ($Python) { $Python } else { Get-ModPython } } catch { Fail $_.Exception.Message }
& $Py -c "import sys; assert sys.version_info >= (3, 10)" 2>$null
if ($LASTEXITCODE) { Fail "Python 3.10+ needed ($Py)" }
& $Py -c "import numpy, mmh3, zstandard" 2>$null
if ($LASTEXITCODE) {
  if (Ask '  Python packages numpy, mmh3, zstandard are missing. Install them with pip now?') {
    & $Py -m pip install --user numpy mmh3 zstandard
    & $Py -c "import numpy, mmh3, zstandard"; if ($LASTEXITCODE) { Fail 'package install failed' }
  } else { Fail 'run: python -m pip install numpy mmh3 zstandard' }
}
Say "  $Py" 'Gray'

# remember the folders (local file, never shipped)
$cfg = [ordered]@{ kotor = $KotorDir; kotor2 = $Kotor2Dir; dmc5 = $Dmc5Dir; python = $Py }
$old = Get-ModConfig
foreach ($k in @($cfg.Keys)) { if (-not $cfg[$k] -and $old.$k) { $cfg[$k] = $old.$k } }
($cfg | ConvertTo-Json) | Set-Content $script:ModConfigPath -Encoding utf8

function PS1($script, [string[]]$a) {
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Tools $script) @a
  if ($LASTEXITCODE) { Fail "$script failed" }
}
function PY($script, [string[]]$a) {
  & $Py (Join-Path $Tools $script) @a
  if ($LASTEXITCODE) { Fail "$script failed" }
}
function Need($path, $what) { if (-not (Test-Path $path)) { Fail "$what not produced ($path)" } }
# overall progress (tools\paths.ps1 Write-ModProgress); the percentages roughly follow build time
function Prog([double]$pct, $label) { Set-ModProgressSlice 0 100; Write-ModProgress ($pct / 100) $label }
# a child tool reports inside [a, b] of the whole build
function Slice([double]$a, [double]$b, $label) { Prog $a $label; Set-ModProgressSlice $a $b }

# ================================================================ DMC5
if ($Only -contains 'dmc5') {
  Say "`n== DMC5: Nero, Dante and Vergil animations"
  Prog 0 'DMC5: file list'
  $D5 = Join-Path $E 'dmc5'; $F = Join-Path $D5 'files'; $J = Join-Path $D5 'json'
  New-Item -ItemType Directory -Force $D5, $F, $J | Out-Null
  # DMC5's archive stores hashed names: the paths to look up are in tools\dmc5_names.txt (only the files
  # this setup reads, so nothing is downloaded). A new pattern in $pak needs its paths added there
  $L = Join-Path $Tools 'dmc5_names.txt'
  if (-not (Test-Path $L)) { Fail 'tools\dmc5_names.txt is missing: unzip the mod again' }
  $pak = @(
    'animation/player/pl0000/motlist/pl0000_(basic|br|buster|damage|devilarms|move|rq|rq_skill|strafe|special|gt_4|gt_reinf|gt_rocket_p|gt_shockw)\.motlist\.85$',
    'pl0000_body/pl0000\.fbxskel\.3$',
    'pl0100/motlist/pl0100_(rebellion|rebellion_skill|ebo_ivo|trickster|royalguard|basic|move|damage|maken_skill|balrog_common|balrog_punch|balrog_kick)\.motlist\.85$',
    'pl0100/motlist/pl0100_(cerberus|cerberus_skill)\.motlist\.85$', # Shii-Cho's staff
    'pl0100_body/pl0100\.fbxskel\.3$',
    'pl0800/motlist/pl0800_(basic|move|yamato|forceedge|damage|special|strafe)\.motlist\.85$',
    'pl0800_body/pl0800\.fbxskel\.3$',
    # V (Niman form, Vergil double-tap up): body clips only; his familiars become Force effects
    'pl0200/motlist/pl0200_(basic|battle|move|special|strafe|damage)\.motlist\.85$',
    'pl0200_body/pl0200\.fbxskel\.3$',
    'sound/wwise/pl0000_v\.bnk\.2\.x64\.en$',
    'sound/wwise/pl0000_sfx\.bnk\.2\.x64$'
  )
  $i = 0
  foreach ($re in $pak) {
    Prog (1 + 9 * $i / $pak.Count) "DMC5: extracting files ($($i + 1) of $($pak.Count))"; $i++
    PY 'dmc5_pak.py' @($Dmc5Dir, $L, 'extract', $F, $re) | Select-Object -Last 1
  }
  Prog 10 'DMC5: skeletons'
  foreach ($c in 'pl0000', 'pl0100', 'pl0800', 'pl0200') {
    $sk = Get-ChildItem $F -Recurse -Filter "$c.fbxskel.3" | Select-Object -First 1
    if (-not $sk) { Fail "$c skeleton missing" }
    PY 'dmc5_skel.py' @($sk.FullName, (Join-Path $J "${c}_skel.json")) | Select-Object -Last 1
  }
  $sets = @{
    pl0000 = 'basic', 'br', 'buster', 'damage', 'devilarms', 'move', 'rq', 'rq_skill', 'strafe', 'special', 'gt_4', 'gt_reinf', 'gt_rocket_p', 'gt_shockw'
    # maken_skill (Devil Sword Dante): the Drive wind-up / charge and Over Drive clips Rebellion lacks
    pl0100 = 'basic', 'damage', 'ebo_ivo', 'move', 'rebellion', 'rebellion_skill', 'royalguard', 'trickster', 'maken_skill', 'balrog_common', 'balrog_punch', 'balrog_kick'
    pl0800 = 'basic', 'move', 'yamato', 'forceedge', 'damage', 'special', 'strafe'
    pl0200 = 'basic', 'battle', 'move', 'special', 'strafe', 'damage'
  }
  $staff = 'cerberus', 'cerberus_skill' # read apart from $sets.pl0100: those are Dante's banks in order
  $nSets = ($sets.Values | ForEach-Object { $_.Count } | Measure-Object -Sum).Sum; $i = 0
  foreach ($c in $sets.Keys) {
    foreach ($n in $sets[$c]) {
      Prog (11 + 9 * $i / $nSets) "DMC5: reading animations ${c}_$n"; $i++
      $ml =Get-ChildItem $F -Recurse -Filter "${c}_$n.motlist.85" | Select-Object -First 1
      if (-not $ml) { Fail "${c}_$n motlist missing" }
      PY 'dmc5_mot.py' @('dump', $ml.FullName, (Join-Path $J "${c}_$n.json")) | Select-Object -Last 1
    }
  }
  foreach ($n in $staff) {
    $ml = Get-ChildItem $F -Recurse -Filter "pl0100_$n.motlist.85" | Select-Object -First 1
    if (-not $ml) { Fail "pl0100_$n motlist missing" }
    PY 'dmc5_mot.py' @('dump', $ml.FullName, (Join-Path $J "pl0100_$n.json")) | Select-Object -Last 1
  }
  # the game's skeleton: DMC5 Nero's bind pose in the game's bone layout
  $na = Join-Path $A 'nero_base.json'
  Prog 20 'DMC5: Nero animations'
  PY 'dmc5_base_skel.py' @((Join-Path $J 'pl0000_skel.json'), $na) | Select-Object -Last 1
  # argument order = bank order in the output: keep it
  $nero = 'rq', 'rq_skill', 'br', 'buster', 'move', 'strafe', 'basic', 'damage', 'special', 'devilarms' | ForEach-Object { Join-Path $J "pl0000_$_.json" }
  PY 'dmc5_retarget.py' (@('build', (Join-Path $J 'pl0000_skel.json'), $na, (Join-Path $A 'nero_dmc5.json')) + $nero) | Select-Object -Last 1
  PY 'dmc5_retarget.py' @('build', (Join-Path $J 'pl0000_skel.json'), $na, (Join-Path $A 'nero_dmc5_gt.json'), (Join-Path $J 'pl0000_gt_4.json'), (Join-Path $J 'pl0000_gt_reinf.json'), (Join-Path $J 'pl0000_gt_rocket_p.json'), (Join-Path $J 'pl0000_gt_shockw.json')) | Select-Object -Last 1  # gt_reinf = Tomboy (Djem So form); rocket_p = Punch Line, shockw = Gerbera (Nero's gadgets)
  Prog 23 'DMC5: Dante animations'
  $dante = $sets.pl0100 | ForEach-Object { Join-Path $J "pl0100_$_.json" }
  PY 'dmc5_retarget.py' (@('build', (Join-Path $J 'pl0100_skel.json'), $na, (Join-Path $A 'dante_dmc5.json'), '--mirror') + $dante) | Select-Object -Last 1
  $ss = Join-Path $T 'staff_src'
  PY 'dmc5_staff_filter.py' @($J, $ss) | Select-Object -Last 1
  PY 'dmc5_retarget.py' @('build', (Join-Path $J 'pl0100_skel.json'), $na, (Join-Path $A 'dante_staff_dmc5.json'), '--mirror', (Join-Path $ss 'pl0100_staff.json')) | Select-Object -Last 1
  Prog 25 'DMC5: Vergil animations'
  $vs = Join-Path $T 'vergil_src'
  PY 'dmc5_vergil_filter.py' @($J, $vs) | Select-Object -Last 1
  $verg = 'basic', 'move', 'yamato', 'forceedge', 'damage', 'special' | ForEach-Object { Join-Path $vs "pl0800_$_.json" }
  PY 'dmc5_retarget.py' (@('build', (Join-Path $J 'pl0800_skel.json'), $na, (Join-Path $A 'vergil_dmc5.json'), '--mirror') + $verg) | Select-Object -Last 1
  # V (Vergil's Niman form): cane in his right hand like Dante's sword -> --mirror; taunts / story clips dropped
  Prog 27 'DMC5: V animations'
  $vsrc = Join-Path $T 'v_src'
  PY 'dmc5_v_filter.py' @($J, $vsrc) | Select-Object -Last 1
  $vset = 'battle', 'basic', 'move', 'damage', 'special' | ForEach-Object { Join-Path $vsrc "pl0200_$_.json" }
  PY 'dmc5_retarget.py' (@('build', (Join-Path $J 'pl0200_skel.json'), $na, (Join-Path $A 'v_dmc5.json'), '--mirror') + $vset) | Select-Object -Last 1

  Prog 29 'DMC5: voice and sounds'
  # Nero's combat voice (optional: needs vgmstream to decode the Wwise bank)
  # the release carries it in runtime\vgmstream; a source checkout downloads it once
  $vg = Join-Path $R 'runtime\vgmstream\vgmstream-cli.exe'
  if (-not (Test-Path $vg)) { $vg = Join-Path $Tools 'vgmstream\vgmstream-cli.exe' }
  if (-not (Test-Path $vg)) {
    if (Ask '  vgmstream (decodes Nero''s voice lines) is missing. Download the official Windows build from GitHub into tools\vgmstream?' (-not $NoVgmstream)) {
      $zip = Join-Path $T 'vgmstream-win64.zip'
      Invoke-WebRequest -UseBasicParsing 'https://github.com/vgmstream/vgmstream/releases/latest/download/vgmstream-win64.zip' -OutFile $zip -ErrorAction Stop
      Expand-Archive $zip (Join-Path $Tools 'vgmstream') -Force
    }
  }
  $bnk = Get-ChildItem $F -Recurse -Filter 'pl0000_v.bnk.2.x64.en' | Select-Object -First 1
  if ((Test-Path $vg) -and $bnk) {
    $vd = Join-Path $D5 'voice'; $wav = Join-Path $vd 'wav'
    New-Item -ItemType Directory -Force $vd, $wav | Out-Null
    Copy-Item $bnk.FullName (Join-Path $vd 'pl0000_v_en.bnk') -Force
    & $vg -S 0 -o (Join-Path $wav 'v_?03s.wav') (Join-Path $vd 'pl0000_v_en.bnk') | Select-Object -Last 1
    PY 'voice_pick.py' @($wav, (Join-Path $A 'audio\voice')) | Select-Object -Last 1
  } else { Say '  skipped Nero''s voice lines (no vgmstream): the game runs without them' 'Yellow' }

  # Red Queen sounds from Nero's SFX bank (optional, vgmstream): subsong 1 = the one-third Exceed
  # fill, subsong 4 = the rev (every press), subsong 44 = the sword swing (the soldier's vibrosword).
  # audio.js reads assets\audio\dmc5\rev.json; without it the KOTOR sounds are used.
  $sb = Get-ChildItem $F -Recurse -Filter 'pl0000_sfx.bnk.2.x64' | Select-Object -First 1
  if ((Test-Path $vg) -and $sb) {
    $sd = Join-Path $D5 'nero_sfx'; $ad = Join-Path $A 'audio\dmc5'
    New-Item -ItemType Directory -Force $sd, $ad | Out-Null
    Copy-Item $sb.FullName (Join-Path $sd 'pl0000_sfx.bnk') -Force
    # file names carry the subsong number, so a re-pick never collides with a browser-cached file
    & $vg -s 1 -o (Join-Path $ad 'fill_s001.wav') (Join-Path $sd 'pl0000_sfx.bnk') | Out-Null
    & $vg -s 4 -o (Join-Path $ad 'rev_s004.wav') (Join-Path $sd 'pl0000_sfx.bnk') | Out-Null
    & $vg -s 44 -o (Join-Path $ad 'swing_s044.wav') (Join-Path $sd 'pl0000_sfx.bnk') | Out-Null
    Need (Join-Path $ad 'fill_s001.wav') 'Red Queen rev sound'
    '{ "third": "fill_s001.wav", "rev": "rev_s004.wav", "swing": "swing_s044.wav" }' | Set-Content -Encoding ascii (Join-Path $ad 'rev.json')
    Say '  Red Queen rev + swing sounds' 'Gray'
  } else { Say '  skipped the Red Queen sounds (no vgmstream): KOTOR sounds are used' 'Yellow' }
}

# ================================================================ KOTOR
if ($Only -contains 'kotor') {
  Say "`n== KOTOR: characters, weapons, areas, animations, music, sounds, voices"
  $K = Join-Path $E 'kotor'; $KA = Join-Path $A 'kotor'
  New-Item -ItemType Directory -Force $K, $KA | Out-Null
  $models = 'pmbam,pmbbm,pmbcm,pmbdm,pmbem,pmbfm,pmbgm,pmbhm,pmbim,pmbjm,pmhc01,pmhc04,n_sithsoldier,n_darthmalak,n_brejikh,n_commm,n_mandalorian,' +
    'n_swoopgang,p_juhanibb,p_juhanih,n_repsold,n_traskh,p_bastilabb,p_bastilah,n_darkjedim,n_darkjedif,n_calonord,n_walrusman,n_rodian,' +
    'n_wookiem,n_czerkaoff,comm_a_m,comm_w_m,n_admrlsaulkar,ad_saul,n_rakata,p_carthbb,p_carthh,p_zaalbar,p_missionbb,p_missionh,p_candbb,' +
    'p_candh,p_joleebb,p_joleeh,p_hk47,c_rancor,c_rancors,n_twilekm,twilek_m,n_twilekf,twilek_f02,w_vbroswrd_001,w_vbroshort_001,' +
    'w_blstrpstl_001,w_blstrrfl_001,w_lghtsbr_001,w_dblsbr_001,w_vbrdblswd_001,w_warblade_001,w_qtrstaff_001,w_hvyblstr_001,' +
    'w_hldoblst_001,w_blstrcrbn_001,w_ionblstr_001,w_ionrfl_001,w_sonicpstl_001,w_sonicrfl_001,w_dsrptpstl_001,w_dsrptrfl_001,w_hvrptbltr_001,' + # blasters per stage (game/js/loadout.js)
    'w_rptnblstr_001,w_bowcstr_001,w_shortswrd_001,w_lngswrd_001,n_sithcomm,n_sithoffmh,n_sithcomf,n_sithofffh,n_sithappren,sith_app,c_drdwar,c_drdassassin,n_duros,n_davikh,n_trandoshan,c_khounda,c_drdmkfour,n_selkath,n_darthband,darthband_h,n_tusken,w_gaffi_001,c_kataarn,c_kinrath,c_terantanak,n_utharh,n_uthurah,c_tukata,comm_b_m,' +
    'c_rakghoul,c_gammorean,c_drdprobe,n_smuggler,rep_soldier,n_jedicounf,pfhc01,n_darthrevanm,n_darthrevan,c_firixa,c_verkaal,n_xorh,n_jorakh,' +
    'p_t3m3,n_dodonna,n_dodonnah,n_yoda,n_twilekm,twilek_m' # people of the added story scenes
  $maps = 'm01aa,m01ab,m03aa,m09aa,m09ab,m10aa,m10ab,m14aa,m45ad,m03af,m14ad,m14ac,m17aa,m18ac,m23ad,m40ad,m42aa,m45aa,m05ab,m41ad,m10ac,m08aa,m27aa,m28aa,m20aa,m24aa,m25aa,m40aa,m40ab,m44aa,m44ac,m45ab,m35aa,m36aa,m39aa,m02af,m02aa,m02ac,m02ab,m04aa,m05aa,m13aa,m14ab,m14ae,m15aa,m16aa,m17ab,m17ac,m17ad,m17ae,m17af,m18aa,m18ab,m22aa,m22ab,m23aa,m26ad,m26ae,m28ab,m28ac,m28ad,m33aa,m33ab,m34aa,m37aa,m38aa,m38ab,m40ac,m45ac,m41aa,m41ab,m41ac,m43aa,m44ab,m03ae,m11aa,m12aa,m02ae,m50aa'
  Slice 30 40 'KOTOR: characters and weapons'
  PS1 'stage_assets.ps1' @('-Models', $models, '-Game', $KotorDir, '-Python', $Py) | Select-Object -Last 3
  Slice 40 80 'KOTOR: areas'
  PS1 'stage_assets.ps1' @('-Maps', $maps, '-Game', $KotorDir, '-Python', $Py) | Select-Object -Last 3
  Prog 80 'KOTOR: effect textures'
  # effect sprites (game/js/kfx.js: blaster bolts, muzzle flash, impacts, Force Charge bursts)
  $fxTex = 'fx_laser_01,fx_laser_02,fx_flare01,fx_flare02,fx_flare03,fx_flare08,fx_muzflash,spark,fx_spark,fx_ring,fx_lensring,fx_star,fx_slash,fx_lightning,fx_distortion'
  $fxTex += ',pmbi02,pmbi03,pmbi04,pmbj02' # story outfits (game/js/loadout.js): dark robe, red robe, blue robe, Star Forge robes
  PS1 'stage_assets.ps1' @('-Textures', $fxTex, '-Game', $KotorDir, '-Python', $Py) | Select-Object -Last 3
  # Nero's vambraces on the HUD (game/js/player.js GADGET_ICONS): KOTOR's Force Lightning, droid and beam pictures
  $ui1 = Join-Path $K 'ui'
  PS1 'kotor_extract.ps1' @('extract', (Join-Path $KotorDir 'TexturePacks\swpc_tex_gui.erf'), $ui1, '^(ip_lightning|i_droidac|i_beam)\.tpc$') | Select-Object -Last 1
  PS1 'kotor_tpc.ps1' (@(Join-Path $KA 'ui') + @(Get-ChildItem (Join-Path $ui1 '*.tpc') | ForEach-Object FullName)) | Select-Object -Last 1
  # the game's loading screens: the level pictures of the start menu
  PS1 'load_screens.ps1' @('-Game', $KotorDir) | Select-Object -Last 1

  # animations (supermodels hold the shared human clips)
  $md = Join-Path $K 'models'
  Prog 81 'KOTOR: animations'
  PS1 'kotor_extract.ps1' @('extract', $KotorDir, $md, '^(s_male0\d|s_female0\d|n_darthmalak|c_rancor|c_drdwar|c_drdassassin|c_khounda|c_drdmkfour|n_selkath|c_kataarn|c_kinrath|c_terantanak|c_tukata|c_rakghoul|c_gammorean|c_drdprobe|c_drdprot|c_ithorian|c_drdmktwo|c_tach|c_jawa|c_ronto|c_dewback|c_kraytdragon|c_bantha|c_drdmkone|c_gizka|c_drdspyder|c_firixa|c_verkaal|c_twohead|p_t3m3)\.(mdl|mdx)$') | Select-Object -Last 1
  PS1 'kotor_anim.ps1' @('export', (Join-Path $md 's_male02.mdl'), (Join-Path $KA 'anim_trooper.json'),
    '^(pause1|walk|run|g7r1|g7w1|g7g1|b7a1|b7a2|b7a3|g7d1|die|dead|die1|dead1|getupdead|spasm|prone|walkrf|runrf|hturnr|hturnl|turnleft|turnright|walkst|runst|paralyzed)$') | Select-Object -Last 1
  PS1 'kotor_anim.ps1' @('export', (Join-Path $md 'n_darthmalak.mdl'), (Join-Path $KA 'anim_malak.json'),
    '^(pause1|pause2|g2r1|g2w1|walk|walkss|c2d2|f2d1|kd|die|dead|taunt|g1z1|c2a[1-5]|f2a[1-4]|castout1|castoutlp1)$') | Select-Object -Last 1
  # HK-47 (Tatooine ally): his model has no supermodel, his own human-named clips
  PS1 'kotor_anim.ps1' @('export', (Join-Path $md 'p_hk47.mdl'), (Join-Path $KA 'anim_hk47.json'),
    '^(pause1|pause2|walk|run|b5a[1-4]|g5r1|g5d1|g1y1|g1z1|spasm|die|dead|hturnl|hturnr|victory)$') | Select-Object -Last 1
  # astromechs: KOTOR 1 keeps T3's clips in its display model
  PS1 'kotor_anim.ps1' @('export', (Join-Path $md 'p_t3m3.mdl'), (Join-Path $KA 'anim_drdastro.json'),
    '^(pause1|pause2|walk|run|hturnl|hturnr|tlknorm|victory|die|dead|b5a1|g5r1|spasm)$') | Select-Object -Last 1
  Prog 84 'KOTOR: player animations'
  $an = Join-Path $T 'anims'; New-Item -ItemType Directory -Force $an | Out-Null
  # paralyzed: the stance KOTOR holds a stunned body in (Force Stun / Stasis); Niman's stun and Y's hold (stalemate.js)
  $reF = '^(pause1|pause2|walk|run|c2a[1-5]|f2a[1-4]|g1y1|g1z1|kd|die|dead|c2d2|f2d1|g2r1|paralyzed)$'
  $reM = '^(pause1|pause2|walk|run|c2a[1-5]|f2a[1-4]|g1y1|g1z1|kd|die|dead|c2d2|f2d1|g2r1|b5a[1-4]|g5r1|paralyzed)$'
  foreach ($m in 's_female03', 's_female02', 's_female01') { PS1 'kotor_anim.ps1' @('export', (Join-Path $md "$m.mdl"), (Join-Path $an "$m.json"), $reF) | Select-Object -Last 1 }
  foreach ($m in 's_male02', 's_male01') { PS1 'kotor_anim.ps1' @('export', (Join-Path $md "$m.mdl"), (Join-Path $an "$m.json"), $reM) | Select-Object -Last 1 }
  PY 'kotor_anim_post.py' @('merge', $an, $KA)
  # the gestures conversations call for (campaign.js _stage)
  $reTalk = '(?i)^(taunt|greeting|listen|salute|bow|tlk(norm|plead|force|laugh|sad)|victory|kneel|pausetrd|pausepsn|flirt|usecomp(lp)?|horror|persuade|activate|choke|talkinj|listeninj|touchheart|rolleyes|nodyes|nodno|point(loop|down)?|scanning|shrug|standstill|spasm|uppoint|downpoint)$'
  PS1 'kotor_anim.ps1' @('export', (Join-Path $md 's_male02.mdl'), (Join-Path $KA 'anim_talk.json'), $reTalk) | Select-Object -Last 1
  # lip sync: the 16 mouth shapes, one per frame of 'talk' (game/js/kotor.js Lips)
  PS1 'kotor_anim.ps1' @('export', (Join-Path $md 's_male02.mdl'), (Join-Path $KA 'anim_lips.json'), '(?i)^talk$') | Select-Object -Last 1
  Prog 88 'KOTOR: creature animations'
  $rr = Join-Path $T 'rancor_raw.json'
  PS1 'kotor_anim.ps1' @('export', (Join-Path $md 'c_rancor.mdl'), $rr,
    '^(cwalk|crun|cpause1|cpause2|creadyr|cdamages|cspasm|cdodgeg|cdie|cdead|g0a1|g0a2|ctaunt)$') | Select-Object -Last 1
  PY 'kotor_anim_post.py' @('rancor', $rr, (Join-Path $KA 'anim_rancor.json'))
  # creatures with their own rigs (Sith base war droid, Vulkar base assassin droid, Dantooine kath
  # hound, Manaan Mark IV droid, the Selkath (no human supermodel), Kashyyyk kataarn / kinrath /
  # terentatek, tach): c-prefixed clips renamed the same way as the rancor's. model -> anim file
  foreach ($d in @(@('c_drdwar', 'drdwar'), @('c_drdassassin', 'drdassassin'), @('c_khounda', 'khound'), @('c_drdmkfour', 'drdmkfour'),
      @('n_selkath', 'selkath'), @('c_kataarn', 'kataarn'), @('c_kinrath', 'kinrath'), @('c_terantanak', 'terantanak'), @('c_tukata', 'tukata'),
      @('c_rakghoul', 'rakghoul'), @('c_gammorean', 'gammorean'), @('c_drdprobe', 'drdprobe'),
      @('c_drdprot', 'drdprot'), @('c_ithorian', 'ithorian'), @('c_drdmktwo', 'drdmktwo'), @('c_tach', 'tach'),
      @('c_jawa', 'jawa'), @('c_ronto', 'ronto'), @('c_dewback', 'dewback'), @('c_kraytdragon', 'kraytdragon'), @('c_bantha', 'bantha'),
      @('c_drdmkone', 'drdmkone'), @('c_gizka', 'gizka'), @('c_drdspyder', 'drdspyder'), @('c_twohead', 'twohead'),
      # Manaan firaxa sharks; Korriban shyracks (KOTOR draws them with the c_verkaal rig + c_shyrack01 / 02 skins)
      @('c_firixa', 'firixa'), @('c_verkaal', 'verkaal'))) {
    $dr = Join-Path $T "$($d[1])_raw.json"
    PS1 'kotor_anim.ps1' @('export', (Join-Path $md "$($d[0]).mdl"), $dr,
      '^(cwalk|crun|cpause1|cpause2|creadyr|cdamages|cspasm|cdodgeg|cdie|cdead|b0a1|b0a2|g0a1|g0a2|ctaunt)$') | Select-Object -Last 1
    PY 'kotor_anim_post.py' @('creature', $dr, (Join-Path $KA "anim_$($d[1]).json"))
  }

  # campaign life: each area's own people and props (module .git + templates -> game\assets\kotor\mod),
  # their models and skins, and the KOTOR conversation lines + voice-over the campaigns quote
  Prog 89 'KOTOR: area people, props and dialogue'
  $tbl = Join-Path $K '2da'; $tpl = Join-Path $K 'templates'
  PS1 'kotor_extract.ps1' @('extract', $KotorDir, $tbl, '^(appearance|heads|placeables|ambientmusic|genericdoors|dialoganimations)\.2da$') | Select-Object -Last 1
  # items too (uti): the armour people wear picks their body (kotor_module.py --dress)
  PS1 'kotor_extract.ps1' @('extract', $KotorDir, $tpl, '\.(utp|utc|utd|uti)$') | Select-Object -Last 1
  $modDir = Join-Path $KotorDir 'modules'; $md2 = Join-Path $KA 'mod'
  New-Item -ItemType Directory -Force $md2 | Out-Null
  foreach ($m in ($maps -split ',')) {
    $mo = Join-Path $K "${m}_mod"
    # module files are named for the area (tar_m02aa.rim), but some drop the 'aa' (danm13.rim holds m13aa)
    # (Yavin Station's m50aa lives in the download module's liv_m99aa rims)
    $alias = @{ m50aa = 'liv_m99aa' }[$m]
    foreach ($rim in @(Get-ChildItem $modDir -File | ? { $_.Name -match "^[a-z]+_?($m|$($m -replace 'aa$',''))(_s)?\.(rim|mod)$" -or ($alias -and $_.Name -match "^$alias(_s)?\.rim$") })) {
      & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Tools 'kotor_extract.ps1') extract $rim.FullName $mo '\.(git|are|utc|utp|utd|uti|dlg)$' | Out-Null
    }
    # and a few hold a sibling area (korr_m38aa.rim holds m38ab, korr_m38ab.rim m38aa): then look in
    # the rims of the same area group for the one whose .git it is (with its _s rim)
    if (-not (Test-Path (Join-Path $mo "$m.git"))) {
      $probe = Join-Path $K "${m}_probe"
      foreach ($rim in @(Get-ChildItem $modDir -File | ? { $_.Name -match "^[a-z]+_?$($m.Substring(0, 3))[a-z]{2}\.(rim|mod)$" })) {
        if (Test-Path $probe) { Remove-Item -Recurse -Force $probe }
        & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Tools 'kotor_extract.ps1') extract $rim.FullName $probe '\.git$' | Out-Null
        if (Test-Path (Join-Path $probe "$m.git")) {
          $base = $rim.FullName -replace '\.(rim|mod)$', ''
          if (Test-Path $mo) { Remove-Item -Recurse -Force $mo }
          foreach ($f in @($rim.FullName, "${base}_s.rim") | ? { Test-Path $_ }) {
            & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Tools 'kotor_extract.ps1') extract $f $mo '\.(git|are|utc|utp|utd|uti|dlg)$' | Out-Null
          }
          break
        }
      }
      if (Test-Path $probe) { Remove-Item -Recurse -Force $probe }
    }
    if (Test-Path (Join-Path $mo "$m.git")) { PY 'kotor_module.py' @($mo, $tpl, $tbl, (Join-Path $md2 "$m.json"), '--dress') | Out-Null }
  }
  # conversations of KOTOR's cutscene modules and of the Ebon Hawk before the Leviathan (campaign.js: 'st03a.' / 'ebo40.')
  foreach ($c in @(@('STUNT_03a', 'st03a'), @('STUNT_12', 'st12'), @('STUNT_14', 'st14'), @('STUNT_16', 'st16'), @('STUNT_18', 'st18'),
      @('STUNT_42', 'st42'), @('STUNT_57', 'st57'), @('ebo_m40aa', 'ebo40'))) {
    foreach ($s in '', '_s') {
      $rim = Join-Path $modDir "$($c[0])$s.rim"
      if (Test-Path $rim) { PS1 'kotor_extract.ps1' @('extract', $rim, (Join-Path $K "$($c[1])_mod"), '\.dlg$') | Out-Null }
    }
  }
  # models and skins the areas use (plus the campaign fighters' skin variants and the soldier chapters' armour skins, loadout.js ARMOR)
  $lifeList = & $Py -c @"
import json, os, sys
d = sys.argv[1]; a = sys.argv[2]; s = set(); t = set()
for f in os.listdir(d):
    j = json.load(open(os.path.join(d, f))); s |= set(j['models']); t |= set(j['textures'])
s |= set('pmbcl,pmbdl,pmbel,pmbfl,pmbgl,pmbhl,pfbcs,pfbds,pfbes,pfbfs,pfbgs,pfbhs,pfbcm,pfbdm,pfbem,pfbfm,pfbgm,pfbhm,v_revmask2_dur'.split(','))  # teammates' armour bodies (loadout.js teamArmor); Darth Revan's mask (kotor.js HOOKED)
s.discard('plc_invis')
print(','.join(sorted(m for m in s if not os.path.exists(os.path.join(a, m + '.json')))))
print(','.join(sorted(t | {'n_tusken05', 'n_sithsoldier02', 'n_sithcomm01', 'n_smuggler01', 'c_gammorean02', 'c_gammorean03', 'c_gammorean04', 'c_shyrack01', 'c_shyrack02',
    'pmbc04', 'pmbd01', 'pmbd02', 'pmbe05', 'pmbe07', 'pmbf03', 'pfbc01', 'pfbi02', 'p_trndoshan02', 'pfbd01', 'pfbe01', 'pfbf01', 'pfbg01', 'pfbh01', 'n_mandalorian03'})))  # n_mandalorian03: Bendak's armour
"@ $md2 $KA
  $lifeLines = @($lifeList)
  Slice 89 92 'KOTOR: area people and props'
  if ($lifeLines[0]) { PS1 'stage_assets.ps1' @('-Models', $lifeLines[0], '-Game', $KotorDir, '-Python', $Py) | Select-Object -Last 2 }
  if ($lifeLines.Count -gt 1 -and $lifeLines[1]) { PS1 'stage_assets.ps1' @('-Textures', $lifeLines[1], '-Game', $KotorDir, '-Python', $Py) | Select-Object -Last 1 }
  # the doors' own open / close clips (life.js: area doors slide open as people come near)
  $doorModels = & $Py -c "import json,os,sys; d=sys.argv[1]; print(' '.join(sorted({x['model'] for f in os.listdir(d) for x in json.load(open(os.path.join(d,f))).get('doors',[]) if x.get('model')})))" $md2
  foreach ($dm in ("$doorModels" -split ' ' | ? { $_ })) {
    $src = Join-Path $md "$dm.mdl"
    if (Test-Path $src) { & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Tools 'kotor_anim.ps1') export $src (Join-Path $KA "danim_$dm.json") '^(opening1|closing1)$' | Out-Null }
  }
  # the Star Map's own clips (life.js PROP_ANIM: closed until used, then it opens onto the map of the stars)
  $src = Join-Path $md 'plc_starmap.mdl'
  if (Test-Path $src) { & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Tools 'kotor_anim.ps1') export $src (Join-Path $KA 'panim_plc_starmap.json') '^(off|off2on|animloop01|animloop06)$' | Out-Null }
  # which textures keep an env / bump mask in alpha, which blend additively (world.js)
  PY 'kotor_txi.py' @($E, (Join-Path $KA 'tex\_txi.json'))
  Prog 92 'KOTOR: campaign dialogue and voices'
  PY 'kotor_dlg.py' @('build', $KotorDir, $K, (Join-Path $R 'game\js\campaign.js'), $A)

  # music + combat sound effects
  Prog 93 'KOTOR: music and sounds'
  $sfx = Join-Path $K 'sfx'
  PS1 'kotor_extract.ps1' @('extract', $KotorDir, $sfx, '^(pl_minebeep|cb_(sw_blade1|sw_bldlrg1|ht_bladeleth1|ht_bladearm1|ht_blademetal|sh_blast1|sh_pwrblast1|ht_blastarm1|ht_blastleth1|pa_blast1|pa_blade1|ls_clash1|bu_metalmed|gr_fragment|sw_unarmed1|ht_unarmleth1|ht_unarmarm1|ht_unarmmetal))\.wav$') | Select-Object -Last 1
  PS1 'kotor_extract.ps1' @('extract', $KotorDir, $sfx, '^cb_ls_(swinglong1|swinglong2|swingshrt1|swingshrt2|hithard1|hitsoft1|humgood|powerup|clash2)\.wav$') | Select-Object -Last 1
  PY 'kotor_audio.py' @($KotorDir, $sfx, (Join-Path $A 'audio')) | Select-Object -Last 2
  # party / enemy combat voice lines
  Prog 97 'KOTOR: voices'
  PS1 'kotor_barks.ps1' @($KotorDir, (Join-Path $A 'audio\kvo'))
}

# ================================================================ KOTOR 2 (optional)
# The Sith Lords campaigns (campaign_k2.js). Built on top of the KOTOR 1 files (player,
# weapons, human animations). Everything it writes is named k2/..., because KOTOR 2 reuses many of
# KOTOR 1's file names for different contents.
if ($need.kotor2 -and $Kotor2Dir) {
  Say "`n== KOTOR 2: The Sith Lords"
  $K2 = Join-Path $E 'kotor2'; $KA = Join-Path $A 'kotor'; $KA2 = Join-Path $KA 'k2'
  New-Item -ItemType Directory -Force $K2, $KA2 | Out-Null
  # areas, characters, skins and music: read from the campaign scripts and the Bloody Palace's (tools/kotor_needs.py); the
  # areas' own people and props come from their digests below
  $js2 = ('campaign_k2.js', 'campaign_k2b.js', 'campaign_k2c.js', 'loadout.js', 'palace.js' | ForEach-Object { Join-Path $R "game\js\$_" }) -join ';'
  $needs = @(& $Py (Join-Path $R 'tools\kotor_needs.py') $Kotor2Dir $js2)
  if ($needs.Count -lt 4) { throw 'kotor_needs.py failed' }
  $maps2, $models2, $tex2, $bgm2 = $needs
  # player bodies the armour lists reach besides, and the sensor ball of the droid shields (specials.js)
  $models2 += ',pmhc06,c_senball'; $tex2 += ',pmbc09,pmbd01'
  Prog 97.2 'KOTOR 2: area people, props and doors'
  $tbl2 = Join-Path $K2 '2da'; $tpl2 = Join-Path $K2 'templates'; $md2k = Join-Path $KA 'mod\k2'; $mdl2 = Join-Path $K2 'models'
  New-Item -ItemType Directory -Force $md2k | Out-Null
  PS1 'kotor_extract.ps1' @('extract', $Kotor2Dir, $tbl2, '^(appearance|heads|placeables|ambientmusic|genericdoors|baseitems|dialoganimations|alienvo)\.2da$') | Select-Object -Last 1
  PS1 'kotor_extract.ps1' @('extract', $Kotor2Dir, $tpl2, '\.(utp|utc|utd|uti)$') | Select-Object -Last 1
  # the pictures of the lightsaber forms and the Echani Strike fist: the styles on the D-pad; Bao-Dur's Shield Breaker: the mark of a shield-breaking move
  $ico = Join-Path $K2 'ui'
  PS1 'kotor_extract.ps1' @('extract', (Join-Path $Kotor2Dir 'TexturePacks\swpc_tex_gui.erf'), $ico, '^(ifrm_saber0[1-7]|ifrm_force04|if_echstrike01|if_shieldbreak)\.tpc$') | Select-Object -Last 1
  PS1 'kotor_tpc.ps1' (@(Join-Path $KA2 'ui') + @(Get-ChildItem (Join-Path $ico '*.tpc') | ForEach-Object FullName)) | Select-Object -Last 1
  PY 'icon_djemso.py' @(Join-Path $KA2 'ui') # Form V's picture redrawn for Djem So (the game's own shows Shien)
  $n = 0; $all2 = $maps2 -split ','
  foreach ($m in $all2) {
    Prog (97.2 + 0.4 * $n / $all2.Count) "KOTOR 2: area $m"; $n++
    $mo = Join-Path $K2 "${m}_mod"
    # <area>.rim (layout), <area>_s.rim (templates), <area>_dlg.erf (conversations)
    foreach ($f in "$m.rim", "${m}_s.rim", "${m}_dlg.erf") {
      $p = Join-Path $Kotor2Dir "modules\$f"
      if (Test-Path $p) { PS1 'kotor_extract.ps1' @('extract', $p, $mo, '\.(git|are|utc|utp|utd|uti|dlg)$') | Out-Null }
    }
    Need (Join-Path $mo "$m.git") "KOTOR 2 area $m"
    PY 'kotor_module.py' @($mo, $tpl2, $tbl2, (Join-Path $md2k "$m.json"), '--prefix', 'k2/')
  }
  # conversations kept outside the areas played: two other versions of the Ebon Hawk, and the shared archive
  foreach ($m in '004ebo', '006ebo') {
    PS1 'kotor_extract.ps1' @('extract', (Join-Path $Kotor2Dir "modules\${m}_dlg.erf"), (Join-Path $K2 "${m}_mod"), '\.dlg$') | Out-Null
  }
  # global conversations the story plays: Visas's, and the handmaiden's (Telos academy: "Lay down your weapons")
  PS1 'kotor_extract.ps1' @('extract', $Kotor2Dir, (Join-Path $K2 'gbl_mod'), '^(visasmarr|handmaiden)\.dlg$') | Select-Object -Last 1
  $lists = @(& $Py -c @"
import json, os, sys
m = set(); t = set(); d = set(); b = set()
for f in os.listdir(sys.argv[1]):
    j = json.load(open(os.path.join(sys.argv[1], f)))
    m |= set(j['models']); t |= set(j['textures']); d |= {x['model'] for x in j['doors'] if x.get('model')}; b |= {v for v in j['music'].values() if v}
for s in (m - {'k2/plc_invis'}, t, d, b): print(','.join(sorted(x[3:] for x in s)) or '-')
"@ $md2k)
  Slice 97.6 98.2 'KOTOR 2: characters and props'
  PS1 'stage_assets.ps1' @('-K2', '-Models', ((($models2 + ',' + $lists[0]) -split ',' | Sort-Object -Unique) -join ','), '-Game', $Kotor2Dir, '-Python', $Py) | Select-Object -Last 2
  PS1 'stage_assets.ps1' @('-K2', '-Textures', $tex2, '-Game', $Kotor2Dir, '-Python', $Py) | Select-Object -Last 1
  if ($lists[1] -ne '-') { PS1 'stage_assets.ps1' @('-K2', '-Textures', $lists[1], '-Game', $Kotor2Dir, '-Python', $Py) | Select-Object -Last 1 }
  Slice 98.2 99 'KOTOR 2: areas'
  PS1 'stage_assets.ps1' @('-K2', '-Maps', $maps2, '-Game', $Kotor2Dir, '-Python', $Py) | Select-Object -Last 2
  PS1 'load_screens.ps1' @('-K2', '-Game', $Kotor2Dir) | Select-Object -Last 1 # level pictures of the start menu
  Prog 99 'KOTOR 2: animations, dialogue and music'
  foreach ($dm in ($lists[2] -split ',')) {
    PS1 'kotor_anim.ps1' @('export', (Join-Path $mdl2 "$dm.mdl"), (Join-Path $KA2 "danim_$dm.json"), '^(opening1|closing1)$') | Out-Null
  }
  # the gestures conversations call for (campaign.js _stage), and Darth Sion's own clips
  $reTalk = '(?i)^(taunt|greeting|listen|salute|bow|tlk(norm|plead|force|laugh|sad)|victory|kneel|pausetrd|pausepsn|flirt|usecomp(lp)?|horror|persuade|activate|choke|talkinj|listeninj|touchheart|rolleyes|nodyes|nodno|point(loop|down)?|scanning|shrug|standstill|spasm|uppoint|downpoint)$'
  PS1 'kotor_extract.ps1' @('extract', $Kotor2Dir, $mdl2, '^s_male02\.(mdl|mdx)$') | Select-Object -Last 1
  PS1 'kotor_anim.ps1' @('export', (Join-Path $mdl2 's_male02.mdl'), (Join-Path $KA2 'anim_talk.json'), $reTalk) | Select-Object -Last 1
  PS1 'kotor_anim.ps1' @('export', (Join-Path $mdl2 's_male02.mdl'), (Join-Path $KA2 'anim_lips.json'), '(?i)^talk$') | Select-Object -Last 1
  PS1 'kotor_anim.ps1' @('export', (Join-Path $mdl2 'n_darthsion.mdl'), (Join-Path $KA2 'anim_sion.json'), '^cuthand$') | Select-Object -Last 1
  # the Harbinger's medical bay: the big kolto tank bursting (game/js/kolto.js)
  PS1 'kotor_anim.ps1' @('export', (Join-Path $E 'kotor2\152har\152har36.mdl'), (Join-Path $KA2 'ranim_152har36.json'), '(?i)^scriptloop0[13]$') | Out-Null
  # creatures with their own rigs: c_<name>.mdl -> anim_<name>.json (game/js/life.js CREATURE_ANIM)
  foreach ($d in ('mk1_drd,mk2_drd,drdmkone,drdsentry,turret01,turret02,turret03,cannok,tankdroid,gammorean,drdwar,ithorian,drdprot,drdprobe,' +
      'khounda,khoundb,hutt,toydarian,condrdm,maalrass,bomabeast,bomabeastv,zakkeg,drdassassin,kinrath,laigrek,tukata,verkaal,hssiss,drexl,malbeast,malbeastl') -split ',') {
    if (-not (Test-Path (Join-Path $mdl2 "c_$d.mdl"))) { continue } # no area uses it
    $dr = Join-Path $T "k2_${d}_raw.json"
    PS1 'kotor_anim.ps1' @('export', (Join-Path $mdl2 "c_$d.mdl"), $dr,
      '^(pause1|cwalk|crun|cpause1|cpause2|creadyr|cdamages|cspasm|cdodgeg|cdie|cdead|b0a1|b0a2|g0a1|g0a2|ctaunt)$') | Out-Null
    PY 'kotor_anim_post.py' @('creature', $dr, (Join-Path $KA2 "anim_$d.json"))
  }
  # the HK-50s and T3-M4: party droid rigs, with the human clips' names
  PS1 'kotor_anim.ps1' @('export', (Join-Path $mdl2 'p_hk47.mdl'), (Join-Path $KA2 'anim_hk50.json'),
    '^(pause1|pause2|walk|run|die|dead|b5a1|b5a2|b7a1|b7a2|g7d1|g8a1|g8a2|g1y1|g1z1|g7r1|g7g1|getupdead|tlknorm)$') | Out-Null
  PS1 'kotor_anim.ps1' @('export', (Join-Path $mdl2 'p_t3m4.mdl'), (Join-Path $KA2 'anim_t3m4.json'),
    '^(pause1|pause2|walk|run|die|dead|b5a1|b5a2|g5d1|g1y1|g1z1|tlknorm)$') | Out-Null
  # Goto's droid body (no creature clips: the human names)
  if (Test-Path (Join-Path $mdl2 'p_g0t0.mdl')) {
    PS1 'kotor_anim.ps1' @('export', (Join-Path $mdl2 'p_g0t0.mdl'), (Join-Path $KA2 'anim_g0t0.json'),
      '^(walk|run|pause1|pause2|die|dead|b6a1|b6a2|g6d1|g1y1|g1z1|g6r1|g6g1|taunt|talknorm)$') | Out-Null
  }
  PY 'kotor_txi.py' @($E, (Join-Path $KA 'tex\_txi.json'))
  PY 'kotor_dlg.py' @('build', $Kotor2Dir, $K2, $js2, $A, 'k2/')
  # its combat voices: every alien race, droid, beast and teammate
  PS1 'kotor_barks.ps1' @($Kotor2Dir, (Join-Path $A 'audio\kvo'), 'k2/')
  if ($lists[3] -ne '-') { PY 'kotor_audio.py' @('tracks', $Kotor2Dir, (Join-Path $A 'audio\bgm\k2'), $lists[3]) }
  PY 'kotor_audio.py' @('tracks', $Kotor2Dir, (Join-Path $A 'audio\bgm\k2'), $bgm2)
}

# ---------------------------------------------------------------- KOTOR's prerendered movies
# Only those the campaigns play (movies.js, and 'k1/..' or 'k2/..' after 'movie' in the campaign files).
# Optional: without them the story goes on without the movies.
$js = (Get-ChildItem (Join-Path $R 'game\js\*.js') | ForEach-Object { [IO.File]::ReadAllText($_.FullName) })
$mvNames = @()
$mvNames += [regex]::Matches(($js | Where-Object { $_ -match 'export const MOVIES' }), "'(k[12]/\w+)'") | ForEach-Object { $_.Groups[1].Value }
$mvNames += [regex]::Matches(($js -join "`n"), "movie'?[:,]\s*'(k[12]/\w+)'") | ForEach-Object { $_.Groups[1].Value }
$mvVg = Join-Path $R 'runtime\vgmstream\vgmstream-cli.exe'
if (-not (Test-Path $mvVg)) { $mvVg = Join-Path $Tools 'vgmstream\vgmstream-cli.exe' }
foreach ($mv in @(@('k1', 'kotor', $KotorDir, 99.2, 'KOTOR: movies'), @('k2', 'kotor2', $Kotor2Dir, 99.3, 'KOTOR 2: movies'))) {
  if (-not $need[$mv[1]] -or -not $mv[2]) { continue }
  Prog $mv[3] $mv[4]
  $names = @($mvNames | Where-Object { $_ -like "$($mv[0])/*" } | ForEach-Object { $_.Substring(3) } | Sort-Object -Unique) -join ','
  $mvOut = Join-Path $A "movies\$($mv[0])"
  New-Item -ItemType Directory -Force $mvOut | Out-Null
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $Tools 'kotor_movies.ps1') $mv[2] $mvOut $mvVg $names
  if ($LASTEXITCODE) { Say "  some of $($mv[4]) could not be converted: the story goes on without them" 'Yellow' }
}

# ---------------------------------------------------------------- check
Prog 99.5 'Checking'
Say "`n== Checking"
$must = 'nero_base.json', 'nero_dmc5.json', 'nero_dmc5_gt.json', 'dante_dmc5.json', 'dante_staff_dmc5.json', 'vergil_dmc5.json', 'v_dmc5.json',
  'kotor\pmbim.json', 'kotor\anim_male.json', 'kotor\anim_rancor.json', 'kotor\map\m14aa.json', 'audio\bgm.json', 'audio\kvo\kvo.json',
  'kotor\tex\pmbi01.png', 'kotor\tex\m01aa_01a_lm0.png' # a skin and a room's lightmap: without textures the game is black
$missing = @($must | Where-Object { -not (Test-Path (Join-Path $A $_)) })
if ($missing.Count) { Say ('  missing: ' + ($missing -join ', ')) 'Yellow' } else { Say '  all core files present' 'Green' }
$size = (Get-ChildItem $A -Recurse -File | Measure-Object Length -Sum).Sum
Say ("  game\assets: {0:N0} MB" -f ($size / 1MB)) 'Gray'
if ($missing.Count) { exit 2 }  # the launcher only offers Play once every core file exists
Prog 100 'Done'
Say "`nDone. Start the game with KotorDMC.exe or start.bat (http://localhost:8080/)." 'Green'
Say 'Reminder: the generated files come from your games. Keep them to yourself.' 'Gray'
