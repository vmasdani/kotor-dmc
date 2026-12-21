# Compiles launcher\Launcher.cs into KotorDMC.exe (project root) with the C# compiler that ships with
# Windows' .NET Framework 4.x: no SDK needed. The exe holds no game content.
# The game window is Microsoft's WebView2 (the Edge engine in Windows 10/11): its SDK DLLs come from the
# official NuGet package (pinned, checked, cached in dist\cache) and go, unmodified with their licence,
# to runtime\webview2 next to the exe.
# Usage: powershell -ExecutionPolicy Bypass -File tools\build_launcher.ps1 [-Out <path.exe>]
param([string]$Out = (Join-Path (Split-Path $PSScriptRoot) 'KotorDMC.exe'))
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
Add-Type -AssemblyName System.IO.Compression.FileSystem
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { throw '.NET Framework 4.x 64-bit C# compiler (csc.exe) not found' }

# WebView2 SDK (Microsoft.Web.WebView2 on nuget.org)
$WvVer = '1.0.4402.50'
$WvSha = 'CE932A5FC2E49A050839434EEC3D31F8FF0B7CB8E2FFCC79CB541B256F4B1F2B'
$cache = Join-Path $root 'dist\cache'
New-Item -ItemType Directory -Force $cache | Out-Null
$pkg = Join-Path $cache "microsoft.web.webview2.$WvVer.nupkg"
if (-not (Test-Path $pkg)) {
  Write-Host "downloading WebView2 SDK $WvVer (nuget.org)"
  Invoke-WebRequest -UseBasicParsing "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$WvVer/microsoft.web.webview2.$WvVer.nupkg" -OutFile $pkg
}
if ((Get-FileHash $pkg -Algorithm SHA256).Hash -ne $WvSha) { throw "$pkg is not the expected WebView2 SDK $WvVer package" }
$wv = Join-Path (Split-Path $Out) 'runtime\webview2'
if (Test-Path $wv) { Remove-Item -Recurse -Force $wv }
New-Item -ItemType Directory -Force $wv | Out-Null
$want = @{ 'lib/net462/Microsoft.Web.WebView2.Core.dll' = 1; 'lib/net462/Microsoft.Web.WebView2.WinForms.dll' = 1;
           'runtimes/win-x64/native/WebView2Loader.dll' = 1; 'LICENSE.txt' = 1; 'NOTICE.txt' = 1 }
$za = [IO.Compression.ZipFile]::OpenRead($pkg)
try {
  foreach ($e in $za.Entries) { if ($want[$e.FullName]) { [IO.Compression.ZipFileExtensions]::ExtractToFile($e, (Join-Path $wv $e.Name), $true) } }
} finally { $za.Dispose() }
if ((Get-ChildItem $wv -File).Count -ne $want.Count) { throw "WebView2 SDK package lacks some of: $($want.Keys -join ', ')" }

# x64 only: WebView2Loader.dll is native (the bundled Python is x64 too)
$src = Join-Path $root 'launcher\Launcher.cs'
& $csc /nologo /target:winexe /optimize+ /platform:x64 "/out:$Out" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Core.dll `
  "/r:$wv\Microsoft.Web.WebView2.Core.dll" "/r:$wv\Microsoft.Web.WebView2.WinForms.dll" $src
if ($LASTEXITCODE) { throw 'launcher build failed' }
Write-Host "built $Out (+ runtime\webview2, WebView2 SDK $WvVer)"
