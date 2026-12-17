# Builds the private Python the release ships with, so players install nothing: the official
# python.org "embeddable" Python plus the wheels setup needs (numpy, mmh3, zstandard), unpacked into
# <Out> (default <mod>\runtime\python). Downloads are cached in dist\cache. Needs a Python with pip
# on the BUILD machine only (to fetch the wheels); players never run pip.
# Also unpacks the official vgmstream build next to it (<Out>\..\vgmstream), so the players' build
# works without an internet connection.
# Usage: powershell -ExecutionPolicy Bypass -File tools\build_runtime.ps1 [-Out <dir>]
param([string]$Out = (Join-Path (Split-Path $PSScriptRoot) 'runtime\python'))
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
. (Join-Path $PSScriptRoot 'paths.ps1')
Add-Type -AssemblyName System.IO.Compression.FileSystem

$PyVer = '3.12.10'                      # embeddable build; cp312 wheels below must match it
$Pkgs = 'numpy', 'mmh3', 'zstandard'
$cache = Join-Path $root 'dist\cache'
$wheels = Join-Path $cache "wheels-cp312"
New-Item -ItemType Directory -Force $cache, $wheels | Out-Null

# 1. official embeddable zip from python.org
$zip = Join-Path $cache "python-$PyVer-embed-amd64.zip"
if (-not (Test-Path $zip)) {
  Write-Host "downloading Python $PyVer embeddable (python.org)"
  Invoke-WebRequest -UseBasicParsing "https://www.python.org/ftp/python/$PyVer/python-$PyVer-embed-amd64.zip" -OutFile $zip
}
if (Test-Path $Out) { Remove-Item -Recurse -Force $Out }
New-Item -ItemType Directory -Force $Out | Out-Null
[IO.Compression.ZipFile]::ExtractToDirectory($zip, $Out)

# 2. search path: stdlib, site-packages, and the mod's tools folder (the tools import each other;
#    an embeddable Python does not add the script's folder to sys.path). Paths are relative to Out.
$pth = Get-ChildItem $Out -Filter 'python*._pth' | Select-Object -First 1
$stdlib = (Get-ChildItem $Out -Filter 'python3*.zip' | Select-Object -First 1).Name
$site = Join-Path $Out 'Lib\site-packages'
New-Item -ItemType Directory -Force $site | Out-Null
$toolsRel = '..\..\tools'
Set-Content -Encoding ascii $pth.FullName "$stdlib`r`n.`r`nLib\site-packages`r`n$toolsRel`r`nimport site"

# 3. binary wheels for Windows x64 / CPython 3.12, unpacked straight into site-packages
$py = Get-ModPython
& $py -m pip download @Pkgs --only-binary=:all: --platform win_amd64 --python-version 3.12 --implementation cp --abi cp312 -d $wheels -q
if ($LASTEXITCODE) { throw 'pip download failed' }
foreach ($w in Get-ChildItem $wheels -Filter '*.whl') {
  $za = [IO.Compression.ZipFile]::OpenRead($w.FullName)
  try {
    foreach ($e in $za.Entries) {
      if (-not $e.Name) { continue }
      $dst = Join-Path $site ($e.FullName -replace '/', '\')
      New-Item -ItemType Directory -Force (Split-Path $dst) | Out-Null
      [IO.Compression.ZipFileExtensions]::ExtractToFile($e, $dst, $true)
    }
  } finally { $za.Dispose() }
  Write-Host "  $($w.Name)"
}

# 4. vgmstream: the official Windows build, unmodified (pinned, checked), with the licence texts of the
#    libraries that come in it
$VgVer = 'r2168'
$VgSha = '692d45070852a35c1fa42726aa3c9de528e44eec925d37d99b1074256b99a229'
$vgZip = Join-Path $cache "vgmstream-win64-$VgVer.zip"
if (-not (Test-Path $vgZip)) {
  Write-Host "downloading vgmstream $VgVer (official GitHub build)"
  Invoke-WebRequest -UseBasicParsing "https://github.com/vgmstream/vgmstream/releases/download/$VgVer/vgmstream-win64.zip" -OutFile $vgZip
}
if ((Get-FileHash $vgZip -Algorithm SHA256).Hash -ne $VgSha) { throw "$vgZip is not the expected vgmstream $VgVer build" }
$vgOut = Join-Path (Split-Path $Out) 'vgmstream'
if (Test-Path $vgOut) { Remove-Item -Recurse -Force $vgOut }
New-Item -ItemType Directory -Force (Join-Path $vgOut 'licenses') | Out-Null
[IO.Compression.ZipFile]::ExtractToDirectory($vgZip, $vgOut)
$lic = @{
  'LGPL-2.1.txt' = 'https://www.gnu.org/licenses/old-licenses/lgpl-2.1.txt'            # FFmpeg, mpg123
  'libvorbis-COPYING.txt' = 'https://raw.githubusercontent.com/xiph/vorbis/master/COPYING'
  'speex-COPYING.txt' = 'https://raw.githubusercontent.com/xiph/speex/master/COPYING'
  'celt-COPYING.txt' = 'https://raw.githubusercontent.com/xiph/opus/master/COPYING'    # CELT's code and authors went into Opus
}
foreach ($n in $lic.Keys) {
  $c = Join-Path $cache $n
  if (-not (Test-Path $c)) { Invoke-WebRequest -UseBasicParsing $lic[$n] -OutFile $c }
  Copy-Item $c (Join-Path $vgOut "licenses\$n")
}
if (-not (Test-Path (Join-Path $vgOut 'vgmstream-cli.exe'))) { throw 'vgmstream-cli.exe missing from the zip' }
Write-Host "  vgmstream $VgVer"

# 5. smoke test (tools import only works when Out sits at <mod>\runtime\python)
& (Join-Path $Out 'python.exe') -c "import numpy, mmh3, zstandard, sys; print('runtime OK', sys.version.split()[0], 'numpy', numpy.__version__)"
if ($LASTEXITCODE) { throw 'runtime smoke test failed' }
