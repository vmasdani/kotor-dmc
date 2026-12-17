# Build a KOTOR area for the web game: room models (via kotor_mdl.ps1), layout, walkmesh,
# lightmaps and textures.
# Usage: kotor_map.ps1 <module, e.g. m01aa> <extractedDir with lyt/mdl/mdx/wok/tga> <gameDir> <outDir>
# With a prefix (KOTOR 2: k2/) every output name starts with it (map/k2/101per.json, tex/k2/*.png).
# Output: <outDir>/<module>.json  { rooms: [{ name, pos }], walk: { v: [x,y,z..], t: [i..] } }  (KOTOR axes)
#         <outDir>/<room>.json per room; textures -> <outDir>/../tex/*.png
param([string]$Module, [string]$Src, [string]$Game, [string]$OutDir, [string]$Prefix = '')

$tools = Split-Path $MyInvocation.MyCommand.Path
New-Item -ItemType Directory -Force (Join-Path $OutDir $Prefix) | Out-Null
$texOut = Join-Path (Join-Path (Split-Path $OutDir) 'tex') $Prefix

Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Text;
using System.Globalization;

public static class KWok {
    public static float lastMinX, lastMaxX, lastMinY, lastMaxY, lastSpawnX, lastSpawnY;
    public static double lastArea;
    // walkable surface materials (surfacemat.2da): everything except undefined, obscuring,
    // non-walk, transparent, lava, bottomless pit, non-walk grass
    static bool Walkable(int m) { return !(m == 0 || m == 2 || m == 7 || m == 8 || m == 15 || m == 17 || m == 19); }
    static string N(float v) { return Math.Round(v, 4).ToString("R", CultureInfo.InvariantCulture); }

    // appends walkable triangles (vertices offset by roomPos unless the file already stores
    // world positions) to v/t; returns "verts faces walkable"
    public static string Append(string path, float rx, float ry, float rz, StringBuilder v, StringBuilder t, ref int baseIdx) {
        byte[] b = File.ReadAllBytes(path);
        int vc = BitConverter.ToInt32(b, 72), vo = BitConverter.ToInt32(b, 76);
        int fc = BitConverter.ToInt32(b, 80), fo = BitConverter.ToInt32(b, 84), mo = BitConverter.ToInt32(b, 88);
        float px = BitConverter.ToSingle(b, 60), py = BitConverter.ToSingle(b, 64), pz = BitConverter.ToSingle(b, 68);
        // area walkmeshes store world coordinates; if the header position is ~0 but the room is
        // placed elsewhere, offset by the layout position
        float minx = float.MaxValue, maxx = float.MinValue, miny = float.MaxValue, maxy = float.MinValue;
        for (int i = 0; i < vc; i++) {
            float x = BitConverter.ToSingle(b, vo + i * 12), y = BitConverter.ToSingle(b, vo + i * 12 + 4);
            minx = Math.Min(minx, x); maxx = Math.Max(maxx, x); miny = Math.Min(miny, y); maxy = Math.Max(maxy, y);
        }
        // area walkmeshes always store world coordinates (checked on m01aa and m14aa)
        bool local = false;
        float ox = 0, oy = 0, oz = 0;
        lastMinX = minx; lastMaxX = maxx; lastMinY = miny; lastMaxY = maxy;
        for (int i = 0; i < vc; i++) {
            if (v.Length > 0) v.Append(',');
            v.Append(N(BitConverter.ToSingle(b, vo + i * 12) + ox)).Append(',')
             .Append(N(BitConverter.ToSingle(b, vo + i * 12 + 4) + oy)).Append(',')
             .Append(N(BitConverter.ToSingle(b, vo + i * 12 + 8) + oz));
        }
        int w = 0;
        double area = 0, cx = 0, cy = 0;
        var cents = new System.Collections.Generic.List<float[]>();
        for (int f = 0; f < fc; f++) {
            if (!Walkable(BitConverter.ToInt32(b, mo + f * 4))) continue;
            w++;
            var P = new float[9];
            for (int k = 0; k < 3; k++) { int vi = BitConverter.ToInt32(b, fo + f * 12 + k * 4); for (int c = 0; c < 3; c++) P[k * 3 + c] = BitConverter.ToSingle(b, vo + vi * 12 + c * 4); }
            double a = Math.Abs((P[3] - P[0]) * (P[7] - P[1]) - (P[6] - P[0]) * (P[4] - P[1])) / 2;
            float mx = (P[0] + P[3] + P[6]) / 3, my = (P[1] + P[4] + P[7]) / 3;
            area += a; cx += a * mx; cy += a * my;
            cents.Add(new float[] { mx, my });
            for (int k = 0; k < 3; k++) {
                if (t.Length > 0) t.Append(',');
                t.Append(baseIdx + BitConverter.ToInt32(b, fo + f * 12 + k * 4));
            }
        }
        baseIdx += vc;
        lastArea = area;
        if (area > 0) {
            cx /= area; cy /= area;
            double bd = double.MaxValue;
            foreach (var c in cents) { double d = (c[0] - cx) * (c[0] - cx) + (c[1] - cy) * (c[1] - cy); if (d < bd) { bd = d; lastSpawnX = c[0]; lastSpawnY = c[1]; } }
        }
        return vc + " verts, " + fc + " faces, " + w + " walkable, header pos (" + N(px) + "," + N(py) + "," + N(pz) + "), " + (local ? "local" : "world") + " coords";
    }
}
"@

# layout
$lyt = Get-Content (Join-Path $Src "$Module.lyt")
$rooms = @(); $inRooms = $false
foreach ($line in $lyt) {
  $p = $line.Trim() -split '\s+'
  if ($p[0] -eq 'roomcount') { $inRooms = $true; $left = [int]$p[1]; continue }
  if ($inRooms -and $left -gt 0) { $rooms += [pscustomobject]@{ name = $p[0].ToLower(); x = [float]$p[1]; y = [float]$p[2]; z = [float]$p[3] }; $left--; if ($left -eq 0) { $inRooms = $false } }
}

$v = New-Object Text.StringBuilder; $t = New-Object Text.StringBuilder; $base = 0
$inv = [Globalization.CultureInfo]::InvariantCulture
$roomJson = @()
# a room named like its area (KOTOR 2: 904mal) must not overwrite the area's own file
function Get-RoomName($n) { if ($n -eq $Module) { "${n}_room" } else { $n } }
$bestArea = 0; $spawn = @(0, 0); $spawnRoom = ''
foreach ($r in $rooms) {
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $tools 'kotor_mdl.ps1') (Join-Path $Src "$($r.name).mdl") (Join-Path $OutDir "$Prefix$(Get-RoomName $r.name).json") $Prefix | Out-Null
  $wok = Join-Path $Src "$($r.name).wok"
  [KWok]::lastArea = 0
  $info = if (Test-Path $wok) { [KWok]::Append($wok, $r.x, $r.y, $r.z, $v, $t, [ref]$base) } else { 'no walkmesh' }
  "$($r.name) at ($($r.x), $($r.y), $($r.z)): $info, walkable {0:N0} m2" -f [KWok]::lastArea
  if ([KWok]::lastArea -gt $bestArea) { $bestArea = [KWok]::lastArea; $spawn = @([KWok]::lastSpawnX, [KWok]::lastSpawnY); $spawnRoom = $r.name }
  $roomJson += ('{{"name":"{0}","pos":[{1},{2},{3}]}}' -f ($Prefix + (Get-RoomName $r.name)), $r.x.ToString($inv), $r.y.ToString($inv), $r.z.ToString($inv))
}
"spawn: $spawnRoom ($($spawn[0]), $($spawn[1]))"
$json = '{"module":"' + $Prefix + $Module + '","spawn":[' + $spawn[0].ToString($inv) + ',' + $spawn[1].ToString($inv) + '],"rooms":[' + ($roomJson -join ',') + '],"walk":{"v":[' + $v.ToString() + '],"t":[' + $t.ToString() + ']}}'
[IO.File]::WriteAllText((Join-Path $OutDir "$Prefix$Module.json"), $json, (New-Object Text.UTF8Encoding($false)))

# textures + lightmaps referenced by the rooms
Add-Type -AssemblyName System.Web.Extensions
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer; $ser.MaxJsonLength = [int]::MaxValue
$tex = @{}; $lms = @{}
foreach ($r in $rooms) {
  $d = $ser.DeserializeObject([IO.File]::ReadAllText((Join-Path $OutDir "$Prefix$(Get-RoomName $r.name).json")))
  foreach ($n in $d['nodes']) { if ($n['mesh'] -and $n['mesh']['render']) { if ($n['mesh']['tex'] -and $n['mesh']['tex'] -ne 'null') { $tex[$n['mesh']['tex'].Substring($Prefix.Length)] = 1 }; if ($n['mesh']['lm']) { $lms[$n['mesh']['lm'].Substring($Prefix.Length)] = 1 } } }
}
"$($tex.Count) textures, $($lms.Count) lightmaps"
$raw = Join-Path $Src 'tex'
$pat = '^(' + (($tex.Keys | % { [regex]::Escape($_) }) -join '|') + ')\.(tpc|tga)$'
& powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $tools 'kotor_extract.ps1') extract (Join-Path $Game 'TexturePacks\swpc_tex_tpa.erf') $raw $pat
$have = (Get-ChildItem $raw -ErrorAction SilentlyContinue | % { $_.BaseName.ToLower() })
$missing = $tex.Keys | ? { $have -notcontains $_ }
if ($missing) { & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $tools 'kotor_extract.ps1') extract $Game $raw ('^(' + (($missing | % { [regex]::Escape($_) }) -join '|') + ')\.(tpc|tga)$') }
$files = @(Get-ChildItem $raw | % FullName) + @($lms.Keys | % { Join-Path $Src "$_.tga"; Join-Path $Src "$_.tpc" } | ? { Test-Path $_ })  # KOTOR 2 lightmaps are .tpc
$files = @($files)
for ($k = 0; $k -lt $files.Count; $k += 40) { # in lots: Windows allows 32767 characters on a command line
  $lot = $files[$k..([Math]::Min($k + 39, $files.Count - 1))]
  & powershell -NoProfile -ExecutionPolicy Bypass -File (Join-Path $tools 'kotor_tpc.ps1') $texOut @lot | Select-String -Pattern 'FAIL'
}
$still = $tex.Keys | ? { -not (Test-Path (Join-Path $texOut "$_.png")) }
"missing textures: $($still -join ', ')"
