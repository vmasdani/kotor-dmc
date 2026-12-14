# Prints one line per motion in a converted anim JSON: frames, loop frame, root
# displacement (usage-4 track, first->last key) and hip (bone 0, usage 1) height range.
# Usage: powershell -File clip_summary.ps1 <anim.json> > summary.txt
param([Parameter(Mandatory)][string]$Json)
Add-Type -AssemblyName System.Web.Extensions
$ser = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$ser.MaxJsonLength = [int]::MaxValue
$d = $ser.DeserializeObject([IO.File]::ReadAllText($Json))
foreach ($bank in $d['banks'].Keys) {
    $motions = $d['banks'][$bank]
    for ($i = 0; $i -lt $motions.Count; $i++) {
        $m = $motions[$i]
        if ($null -eq $m) { continue }
        $root = $m['tracks'] | Where-Object { $_['b'] -eq -1 -and $_['u'] -eq 4 } | Select-Object -First 1
        $hip = $m['tracks'] | Where-Object { $_['b'] -eq 0 -and $_['u'] -eq 1 } | Select-Object -First 1
        $disp = '-'
        if ($root) {
            $k = $root['k']; $a = $k[0]; $z = $k[$k.Count - 1]
            $disp = '{0,7:N1} {1,7:N1} {2,7:N1}' -f ($z[1] - $a[1]), ($z[2] - $a[2]), ($z[3] - $a[3])
        }
        $hy = '-'
        if ($hip) { $ys = $hip['k'] | ForEach-Object { $_[2] }; $hy = '{0,6:N0}..{1,-6:N0}' -f ($ys | Measure-Object -Minimum).Minimum, ($ys | Measure-Object -Maximum).Maximum }
        '{0,-14} {1,3} f{2,4} loop{3,4} root[{4}] hipY {5} tracks {6}' -f $bank, $i, $m['frames'], $m['loop'], $disp, $hy, $m['tracks'].Count
    }
}
