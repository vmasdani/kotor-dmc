# Compiles launcher\Launcher.cs into KotorDMC.exe (project root) with the C# compiler that ships with
# Windows' .NET Framework 4.x: no SDK or download needed. The exe holds no game content.
# Usage: powershell -ExecutionPolicy Bypass -File tools\build_launcher.ps1 [-Out <path.exe>]
param([string]$Out = (Join-Path (Split-Path $PSScriptRoot) 'KotorDMC.exe'))
$ErrorActionPreference = 'Stop'
$csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
if (-not (Test-Path $csc)) { $csc = Join-Path $env:WINDIR 'Microsoft.NET\Framework\v4.0.30319\csc.exe' }
if (-not (Test-Path $csc)) { throw '.NET Framework 4.x C# compiler (csc.exe) not found' }
$src = Join-Path (Split-Path $PSScriptRoot) 'launcher\Launcher.cs'
& $csc /nologo /target:winexe /optimize+ /platform:anycpu "/out:$Out" /r:System.Windows.Forms.dll /r:System.Drawing.dll /r:System.Core.dll $src
if ($LASTEXITCODE) { throw 'launcher build failed' }
Write-Host "built $Out"
