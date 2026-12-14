# Per clip of a bank: hip height range and how far forward (+Z, character space) each hand
# reaches, to tell grounded vs aerial clips and which arm aims (DMC4 raw, unmirrored data).
# Usage: arm_profile.ps1 <nero_anim.json> <bank>
param([string]$Json, [string]$Bank)
Add-Type -AssemblyName System.Web.Extensions
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer; $ser.MaxJsonLength = [int]::MaxValue
$d = $ser.DeserializeObject([IO.File]::ReadAllText($Json))
$bones = $d['bones']; $nb = $bones.Count

Add-Type -TypeDefinition @"
using System;
public static class FK {
    public static double[] QMul(double[] a, double[] b) {
        return new double[] { a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1], a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],
                              a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3], a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2] };
    }
    public static double[] Rot(double[] q, double[] v) {
        double[] p = { v[0], v[1], v[2], 0 }, qc = { -q[0], -q[1], -q[2], q[3] };
        double[] r = QMul(QMul(q, p), qc); return new double[] { r[0], r[1], r[2] };
    }
}
"@

function Get-Key($k, $f) {  # step sample at frame f (keys: [start, ...vals])
  $best = $k[0]; foreach ($x in $k) { if ($x[0] -le $f) { $best = $x } else { break } }; return $best
}
$clips = $d['banks'][$Bank]
for ($c = 0; $c -lt $clips.Count; $c++) {
  $clip = $clips[$c]; if (-not $clip) { continue }
  $rot = @{}; $pos = @{}
  foreach ($t in $clip['tracks']) { if ($t['b'] -lt 0) { continue }; if ($t['u'] -eq 0) { $rot[[int]$t['b']] = $t['k'] } elseif ($t['u'] -eq 1) { $pos[[int]$t['b']] = $t['k'] } }
  $hipMin = 1e9; $hipMax = -1e9; $fwd8 = -1e9; $fwd35 = -1e9
  $F = [int]$clip['frames']
  foreach ($f in @(0, [int]($F * 0.15), [int]($F * 0.3), [int]($F * 0.45), [int]($F * 0.6))) {
    $wq = @{}; $wp = @{}
    for ($i = 0; $i -lt $nb; $i++) {
      $b = $bones[$i]
      $lp = if ($pos.ContainsKey($i)) { $k = Get-Key $pos[$i] $f; @([double]$k[1], [double]$k[2], [double]$k[3]) } else { @([double]$b['pos'][0], [double]$b['pos'][1], [double]$b['pos'][2]) }
      $lq = if ($rot.ContainsKey($i)) { $k = Get-Key $rot[$i] $f; @([double]$k[1], [double]$k[2], [double]$k[3], [double]$k[4]) } else { @([double]$b['rot'][0], [double]$b['rot'][1], [double]$b['rot'][2], [double]$b['rot'][3]) }
      $p = [int]$b['parent']
      if ($p -lt 0) { $wq[$i] = $lq; $wp[$i] = $lp }
      else { $wq[$i] = [FK]::QMul($wq[$p], $lq); $r = [FK]::Rot($wq[$p], $lp); $wp[$i] = @(($wp[$p][0] + $r[0]), ($wp[$p][1] + $r[1]), ($wp[$p][2] + $r[2])) }
    }
    $hipMin = [Math]::Min($hipMin, $wp[0][1]); $hipMax = [Math]::Max($hipMax, $wp[0][1])
    $fwd8 = [Math]::Max($fwd8, $wp[8][2] - $wp[0][2]); $fwd35 = [Math]::Max($fwd35, $wp[35][2] - $wp[0][2])
  }
  "{0,-10} {1,3} f{2,4} hip {3,4:N0}..{4,4:N0}  fwd arm5-8 {5,4:N0}  arm32-35 {6,4:N0}" -f $Bank, $c, $F, $hipMin, $hipMax, $fwd8, $fwd35
}
