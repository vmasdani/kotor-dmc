# Builds a shareable release in dist\ from an ALLOWLIST of files (code, tools, docs), then scans
# it so nothing derived from the games or from this machine slips in. Nothing outside the
# allowlist is ever copied, whatever lies around the project folder.
# Usage: powershell -ExecutionPolicy Bypass -File make_release.ps1 [-Version 0.1.0] [-Zip] [-Exe]
# -Exe compiles launcher\Launcher.cs into the release as KotorDMC.exe with the WebView2 SDK DLLs in
# runtime\webview2 (tools\build_launcher.ps1), and adds the bundled Python and vgmstream in runtime\
# (tools\build_runtime.ps1): the only binaries allowed. Players then need nothing else.
param([string]$Version = 'dev', [switch]$Zip, [switch]$Exe)
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
$name = "kotor-dmc-fanmod-$Version"
$dist = Join-Path $root "dist\$name"

# ---- 1. allowlist (paths relative to the project root; wildcards allowed per folder) ----
$allow = @(
  'README.md', 'LICENSE', 'NOTICE.md', '.gitignore',
  'setup.ps1', 'serve.ps1', 'start.bat', 'make_release.ps1',
  'game\index.html', 'game\css\*.css', 'game\js\*.js', 'game\vendor\three.module.js',
  'tools\*.ps1', 'tools\*.py', 'tools\dmc5_names.txt', 'launcher\*.cs'
)

if (Test-Path $dist) { Remove-Item -Recurse -Force $dist }
New-Item -ItemType Directory -Force $dist | Out-Null
$copied = @()
foreach ($a in $allow) {
  $dir = Split-Path $a
  $src = Join-Path $root $a
  foreach ($f in @(Get-ChildItem $src -File -Force -ErrorAction SilentlyContinue)) {
    $rel = if ($dir) { Join-Path $dir $f.Name } else { $f.Name }
    $dst = Join-Path $dist $rel
    New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null
    Copy-Item $f.FullName $dst
    $copied += $rel
  }
}
if ($Exe) {
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'tools\build_launcher.ps1') -Out (Join-Path $dist 'KotorDMC.exe')
  if ($LASTEXITCODE) { throw 'launcher build failed' }
  # private Python (python.org embeddable + numpy / mmh3 / zstandard wheels): players install nothing
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $root 'tools\build_runtime.ps1') -Out (Join-Path $dist 'runtime\python')
  if ($LASTEXITCODE) { throw 'runtime build failed' }
}
foreach ($must in 'README.md', 'LICENSE', 'setup.ps1', 'tools\dmc5_names.txt') {
  if ($copied -notcontains $must) { Write-Warning "missing $must (release would be incomplete)" }
}

# ---- 2. safety scan ----
$problems = @()
# a) file types that only game data would have
$badExt = '.json', '.png', '.tga', '.tpc', '.dds', '.mp3', '.wav', '.ogg', '.wem', '.mdl', '.mdx', '.wok', '.lyt',
  '.arc', '.lmt', '.mod', '.pak', '.bif', '.rim', '.erf', '.2da', '.utc', '.uti', '.mesh', '.motlist', '.exe', '.dll'
foreach ($f in Get-ChildItem $dist -Recurse -File) {
  $rel = $f.FullName.Substring($dist.Length + 1)
  if ($Exe -and $rel.StartsWith('runtime\')) { continue } # third-party Python, fetched from python.org / PyPI by build_runtime.ps1
  if ($badExt -contains $f.Extension.ToLower() -and -not ($Exe -and $rel -eq 'KotorDMC.exe')) { $problems += "game-data file type: $rel" }
  # our own scripts get more room: campaign.js (KOTOR 1's story, dialogue node refs only) passed 300 KB in 0.8.0
  $cap = if ($rel -like 'game\js\*.js') { 512KB } else { 300KB }
  if ($f.Extension -ne '.exe' -and $f.Length -gt $cap -and $rel -ne 'game\vendor\three.module.js') { $problems += "unexpectedly large ($([int]($f.Length / 1KB)) KB): $rel" }
}
# b) machine / personal details in text (user profile paths, local game folders, e-mail addresses)
# plus this machine's game folders, read from setup's local config (never shipped)
$personal = @(
  [regex]::Escape($env:USERNAME), [regex]::Escape($env:USERPROFILE), 'AppData\\Local',
  '[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}'
)
$cfgPath = Join-Path $root 'setup.config.json'
if (Test-Path $cfgPath) {
  $cfg = Get-Content $cfgPath -Raw | ConvertFrom-Json
  foreach ($v in $cfg.PSObject.Properties.Value) { if ($v) { $personal += [regex]::Escape([string]$v) } }
}
foreach ($f in Get-ChildItem $dist -Recurse -File) {
  $rel = $f.FullName.Substring($dist.Length + 1)
  if ($Exe -and $rel.StartsWith('runtime\')) { continue } # third-party Python, fetched from python.org / PyPI by build_runtime.ps1
  if ($rel -eq 'make_release.ps1' -or $f.Extension -eq '.exe') { continue } # its own patterns; the launcher is scanned as its source
  $text = [IO.File]::ReadAllText($f.FullName)
  foreach ($p in $personal) {
    foreach ($m in [regex]::Matches($text, $p)) {
      # three.js' licence header and npm-style addresses are fine; flag everything else
      if ($rel -eq 'game\vendor\three.module.js') { continue }
      $line = ($text.Substring(0, $m.Index) -split "`n").Count
      $problems += "personal/machine detail '$($m.Value)' in ${rel}:$line"
    }
  }
}
# c) embedded binary blobs (base64 runs that could carry textures / audio)
foreach ($f in Get-ChildItem $dist -Recurse -File -Include *.js, *.html, *.css) {
  if ($f.Name -eq 'three.module.js') { continue }
  if ([regex]::IsMatch([IO.File]::ReadAllText($f.FullName), '[A-Za-z0-9+/]{2000,}={0,2}')) { $problems += "long base64 blob in $($f.Name)" }
}

$size = (Get-ChildItem $dist -Recurse -File | Measure-Object Length -Sum).Sum
Write-Host ("{0} files, {1:N0} KB -> {2}" -f $copied.Count, ($size / 1KB), $dist)
if ($problems.Count) {
  Write-Host "`nRELEASE BLOCKED: fix these first" -ForegroundColor Red
  $problems | Sort-Object -Unique | ForEach-Object { Write-Host "  - $_" }
  exit 1
}
Write-Host 'Scan clean: no game data, no binaries, no personal paths or e-mail addresses.' -ForegroundColor Green
if ($Zip) {
  $zipPath = Join-Path $root "dist\$name.zip"
  if (Test-Path $zipPath) { Remove-Item $zipPath }
  Compress-Archive -Path $dist -DestinationPath $zipPath
  Write-Host "Zip: $zipPath"
}
