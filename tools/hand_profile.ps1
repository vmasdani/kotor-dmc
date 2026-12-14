# Forward-kinematics analysis of converted clips: per clip, finds Red Queen tip speed peaks
# (weapon joint 55 + 120 cm along its +Z, skeleton space, root motion excluded) and marks
# peaks moving mostly UP / DN. Used to identify slashes, launchers and overheads.
# Usage: powershell -File hand_profile.ps1 <anim.json> [bank ...]
param([Parameter(Mandatory)][string]$Json, [string[]]$Banks = @('pl000_04', 'pl000_01', 'pl000_02', 'pl000_06'))

Add-Type -ReferencedAssemblies System.Web.Extensions -TypeDefinition @'
using System;
using System.Collections;
using System.Collections.Generic;
using System.Text;

public static class HandProfile {
    static double[] Sample(ArrayList keys, double f, int n) {
        int cnt = keys.Count;
        Func<int, int, double> K = (i, j) => Convert.ToDouble(((ArrayList)keys[i])[j]);
        if (cnt == 1 || f <= K(0, 0)) { var r = new double[n]; for (int j = 0; j < n; j++) r[j] = K(0, j + 1); return r; }
        if (f >= K(cnt - 1, 0)) { var r = new double[n]; for (int j = 0; j < n; j++) r[j] = K(cnt - 1, j + 1); return r; }
        int lo = 0, hi = cnt - 1;
        while (hi - lo > 1) { int m = (lo + hi) / 2; if (K(m, 0) <= f) lo = m; else hi = m; }
        double t = (f - K(lo, 0)) / (K(hi, 0) - K(lo, 0));
        var o = new double[n];
        double sign = 1;
        if (n == 4) { double d = 0; for (int j = 0; j < 4; j++) d += K(lo, j + 1) * K(hi, j + 1); if (d < 0) sign = -1; }
        for (int j = 0; j < n; j++) o[j] = K(lo, j + 1) + (sign * K(hi, j + 1) - K(lo, j + 1)) * t;
        if (n == 4) { double l = Math.Sqrt(o[0]*o[0]+o[1]*o[1]+o[2]*o[2]+o[3]*o[3]); for (int j = 0; j < 4; j++) o[j] /= l; }
        return o;
    }

    static double[] Rot(double[] q, double[] v) {
        double x = q[0], y = q[1], z = q[2], w = q[3];
        double tx = 2 * (y * v[2] - z * v[1]), ty = 2 * (z * v[0] - x * v[2]), tz = 2 * (x * v[1] - y * v[0]);
        return new double[] { v[0] + w * tx + (y * tz - z * ty), v[1] + w * ty + (z * tx - x * tz), v[2] + w * tz + (x * ty - y * tx) };
    }
    static double[] Mul(double[] a, double[] b) {
        return new double[] {
            a[3]*b[0] + a[0]*b[3] + a[1]*b[2] - a[2]*b[1],
            a[3]*b[1] - a[0]*b[2] + a[1]*b[3] + a[2]*b[0],
            a[3]*b[2] + a[0]*b[1] - a[1]*b[0] + a[2]*b[3],
            a[3]*b[3] - a[0]*b[0] - a[1]*b[1] - a[2]*b[2] };
    }

    public static string Run(string json, string[] banks) {
        var ser = new System.Web.Script.Serialization.JavaScriptSerializer { MaxJsonLength = int.MaxValue };
        var d = (Dictionary<string, object>)ser.DeserializeObject(json);
        var bones = (object[])d["bones"];
        int nb = bones.Length;
        var parent = new int[nb]; var bpos = new double[nb][];
        for (int i = 0; i < nb; i++) {
            var b = (Dictionary<string, object>)bones[i];
            parent[i] = Convert.ToInt32(b["parent"]);
            var p = (object[])b["pos"];
            bpos[i] = new double[] { Convert.ToDouble(p[0]), Convert.ToDouble(p[1]), Convert.ToDouble(p[2]) };
        }
        var sb = new StringBuilder();
        var allBanks = (Dictionary<string, object>)d["banks"];
        foreach (var bank in banks) {
            if (!allBanks.ContainsKey(bank)) continue;
            var motions = (object[])allBanks[bank];
            for (int mi = 0; mi < motions.Length; mi++) {
                var m = motions[mi] as Dictionary<string, object>;
                if (m == null) continue;
                int frames = Convert.ToInt32(m["frames"]);
                var rot = new ArrayList[nb]; var pos = new ArrayList[nb];
                foreach (Dictionary<string, object> t in (object[])m["tracks"]) {
                    int bi = Convert.ToInt32(t["b"]), u = Convert.ToInt32(t["u"]);
                    var k = new ArrayList((object[])t["k"]);
                    for (int i = 0; i < k.Count; i++) k[i] = new ArrayList((object[])k[i]);
                    if (bi < 0) continue;
                    if (u == 0) rot[bi] = k; else if (u == 1) pos[bi] = k;
                }
                if (rot[8] == null && rot[7] == null && rot[35] == null) { sb.AppendLine(String.Format("{0,-9} {1,3} f{2,4}  (no arm tracks)", bank, mi, frames)); continue; }
                var rh = new List<double[]>(); var lh = new List<double[]>();
                for (int f = 0; f < frames; f++) {
                    var wq = new double[nb][]; var wp = new double[nb][];
                    for (int i = 0; i < nb; i++) {
                        var lp = pos[i] != null ? Sample(pos[i], f, 3) : bpos[i];
                        var lq = rot[i] != null ? Sample(rot[i], f, 4) : new double[] { 0, 0, 0, 1 };
                        if (parent[i] < 0) { wq[i] = lq; wp[i] = lp; }
                        else {
                            var pr = parent[i];
                            var r = Rot(wq[pr], lp);
                            wp[i] = new double[] { wp[pr][0] + r[0], wp[pr][1] + r[1], wp[pr][2] + r[2] };
                            wq[i] = Mul(wq[pr], lq);
                        }
                    }
                    var tip = Rot(wq[55], new double[] { 0, 0, 120 }); rh.Add(new double[] { wp[55][0] + tip[0], wp[55][1] + tip[1], wp[55][2] + tip[2] }); lh.Add(wp[0]);
                }
                Func<List<double[]>, string> peaks = (h) => {
                    var sp = new double[frames];
                    for (int f = 1; f < frames; f++) sp[f] = Math.Sqrt(Math.Pow(h[f][0]-h[f-1][0],2)+Math.Pow(h[f][1]-h[f-1][1],2)+Math.Pow(h[f][2]-h[f-1][2],2));
                    var outp = new List<string>(); double mx = 0;
                    for (int f = 2; f < frames - 1; f++) {
                        mx = Math.Max(mx, sp[f]);
                        bool local = true;
                        for (int k = Math.Max(1, f - 4); k <= Math.Min(frames - 1, f + 4); k++) if (sp[k] > sp[f]) local = false;
                        if (local && sp[f] > 15) outp.Add(String.Format("{0}:{1:F0}{2}", f, sp[f], (h[f][1]-h[f-1][1]) > 0.5*sp[f] ? "UP" : (h[f][1]-h[f-1][1]) < -0.5*sp[f] ? "DN" : ""));
                    }
                    return String.Format("max{0,3:F0} [{1}]", mx, String.Join(" ", outp.ToArray()));
                };
                double hy0 = lh[0][1], hymax = hy0, hymin = hy0; foreach (var q in lh) { hymax = Math.Max(hymax, q[1]); hymin = Math.Min(hymin, q[1]); } sb.AppendLine(String.Format("{0,-9} {1,3} f{2,4} hip {3,4:F0}..{4,-4:F0} TIP {5}", bank, mi, frames, hymin, hymax, peaks(rh)));
            }
        }
        return sb.ToString();
    }
}
'@

[HandProfile]::Run([IO.File]::ReadAllText($Json), $Banks)
