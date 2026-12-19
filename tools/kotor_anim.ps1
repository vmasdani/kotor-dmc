# KOTOR 1 binary MDL animations -> JSON.
# Usage: kotor_anim.ps1 list <model.mdl>
#        kotor_anim.ps1 export <model.mdl> <out.json> <regex on animation name>
# Output: { super, anims: [{ name, length, trans, root, nodes: { name: { p: [[t,x,y,z]..], q: [[t,x,y,z,w]..], s: [[t,scale]..], a: [[t,alpha]..] } } }] }
# Values are in KOTOR node-local space (Z-up), same convention as kotor_mdl.ps1 output.
param([string]$Mode, [string]$In, [string]$Out, [string]$Pattern = '.')

Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Text;
using System.Globalization;
using System.Collections.Generic;
using System.Text.RegularExpressions;

public static class KAnim {
    static byte[] m;
    const int B = 12;
    static int I(int o) { return BitConverter.ToInt32(m, B + o); }
    static uint U(int o) { return BitConverter.ToUInt32(m, B + o); }
    static int S(int o) { return BitConverter.ToUInt16(m, B + o); }
    static float F(int o) { return BitConverter.ToSingle(m, B + o); }
    static string Str(int o, int n) { int e = 0; while (e < n && m[B + o + e] != 0) e++; return Encoding.ASCII.GetString(m, B + o, e); }
    static string N(float v) { if (float.IsNaN(v) || float.IsInfinity(v)) v = 0; return Math.Round(v, 5).ToString("R", CultureInfo.InvariantCulture); }
    static List<string> names;

    static void Load(string path) {
        m = File.ReadAllBytes(path);
        names = new List<string>();
        int nOff = I(184), nCnt = I(188);
        for (int i = 0; i < nCnt; i++) names.Add(Str(I(nOff + i * 4), 64).ToLowerInvariant());
    }

    public static string List(string path) {
        Load(path);
        var sb = new StringBuilder();
        sb.Append("super=").Append(Str(80 + 56, 32)).Append('\n');
        int aOff = I(88), aCnt = I(92);
        for (int i = 0; i < aCnt; i++) {
            int a = I(aOff + i * 4);
            sb.Append(Str(a + 8, 32)).Append('\t').Append(N(F(a + 80))).Append("s\troot=").Append(Str(a + 88, 32)).Append('\n');
        }
        return sb.ToString();
    }

    static StringBuilder sb;
    static bool firstNode;

    public static string Export(string path, string pattern) {
        Load(path);
        var re = new Regex(pattern, RegexOptions.IgnoreCase);
        sb = new StringBuilder();
        sb.Append("{\"super\":\"").Append(Str(80 + 56, 32).ToLowerInvariant()).Append("\",\"anims\":[");
        int aOff = I(88), aCnt = I(92); bool first = true;
        for (int i = 0; i < aCnt; i++) {
            int a = I(aOff + i * 4);
            string name = Str(a + 8, 32).ToLowerInvariant();
            if (!re.IsMatch(name)) continue;
            if (!first) sb.Append(','); first = false;
            sb.Append("{\"name\":\"").Append(name).Append("\",\"length\":").Append(N(F(a + 80)))
              .Append(",\"trans\":").Append(N(F(a + 84))).Append(",\"root\":\"").Append(Str(a + 88, 32).ToLowerInvariant()).Append("\",\"nodes\":{");
            firstNode = true;
            Node(I(a + 40));
            sb.Append("}}");
        }
        sb.Append("]}");
        return sb.ToString();
    }

    static void Node(int o) {
        int ni = S(o + 4);
        int cOff = I(o + 56), cCnt = I(o + 60), dOff = I(o + 68);
        var p = new StringBuilder(); var q = new StringBuilder(); var sc = new StringBuilder(); var al = new StringBuilder();
        for (int i = 0; i < cCnt; i++) {
            int c = cOff + i * 16;
            int type = I(c), rows = S(c + 6), ti = S(c + 8), di = S(c + 10), cols = m[B + c + 12];
            bool bez = (cols & 16) != 0; int nc = cols & 15;
            if (type == 8 && nc == 3) {
                int stride = bez ? 9 : 3;
                for (int r = 0; r < rows; r++) {
                    int d = dOff + (di + r * stride) * 4;
                    if (p.Length > 0) p.Append(',');
                    p.Append('[').Append(N(F(dOff + (ti + r) * 4))).Append(',').Append(N(F(d))).Append(',').Append(N(F(d + 4))).Append(',').Append(N(F(d + 8))).Append(']');
                }
            } else if ((type == 36 || type == 132) && nc == 1) {
                // scale (36) and mesh alpha (132): the placeables' holograms grow, shrink and fade (the Star Map)
                var sa = type == 36 ? sc : al;
                for (int r = 0; r < rows; r++) {
                    if (sa.Length > 0) sa.Append(',');
                    sa.Append('[').Append(N(F(dOff + (ti + r) * 4))).Append(',').Append(N(F(dOff + (di + r * (bez ? 3 : 1)) * 4))).Append(']');
                }
            } else if (type == 20) {
                for (int r = 0; r < rows; r++) {
                    float x, y, z, w;
                    if (nc == 2) { // compressed: 11/11/10 bits
                        uint v = U(dOff + (di + r) * 4);
                        x = (v & 0x7FF) / 1023f - 1f; y = ((v >> 11) & 0x7FF) / 1023f - 1f; z = (v >> 22) / 511f - 1f;
                        float s = 1 - x * x - y * y - z * z; w = s > 0 ? (float)Math.Sqrt(s) : 0;
                    } else {
                        int d = dOff + (di + r * 4) * 4;
                        x = F(d); y = F(d + 4); z = F(d + 8); w = F(d + 12);
                    }
                    if (q.Length > 0) q.Append(',');
                    q.Append('[').Append(N(F(dOff + (ti + r) * 4))).Append(',').Append(N(x)).Append(',').Append(N(y)).Append(',').Append(N(z)).Append(',').Append(N(w)).Append(']');
                }
            }
        }
        if (p.Length > 0 || q.Length > 0 || sc.Length > 0 || al.Length > 0) {
            if (!firstNode) sb.Append(','); firstNode = false;
            sb.Append('"').Append(ni < names.Count ? names[ni] : ("n" + ni)).Append("\":{");
            var parts = new List<string>();
            if (p.Length > 0) parts.Add("\"p\":[" + p + "]");
            if (q.Length > 0) parts.Add("\"q\":[" + q + "]");
            if (sc.Length > 0) parts.Add("\"s\":[" + sc + "]");
            if (al.Length > 0) parts.Add("\"a\":[" + al + "]");
            sb.Append(string.Join(",", parts)).Append('}');
        }
        int chOff = I(o + 44), chCnt = I(o + 48);
        for (int i = 0; i < chCnt; i++) Node(I(chOff + i * 4));
    }
}
"@

$path = (Resolve-Path $In).Path
switch ($Mode) {
  'list' { [KAnim]::List($path) }
  'export' {
    $json = [KAnim]::Export($path, $Pattern)
    [IO.File]::WriteAllText($Out, $json, (New-Object Text.UTF8Encoding($false)))
    "{0} -> {1} ({2:N0} bytes)" -f (Split-Path $In -Leaf), $Out, $json.Length
  }
}
