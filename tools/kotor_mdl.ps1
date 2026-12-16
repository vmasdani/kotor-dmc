# KOTOR 1 / KOTOR 2 binary MDL/MDX -> JSON (node tree, trimeshes, skin weights) for the web game.
# Usage: kotor_mdl.ps1 <in.mdl> <out.json> [texture name prefix, e.g. k2/]   (in.mdx must sit next to in.mdl)
# KOTOR 2 files are told apart by their header; their mesh header is 8 bytes longer.
# Layout per xoreos / kotorblender docs; MDL offsets are relative to byte 12.
param([string]$In, [string]$Out, [string]$Prefix = '')

Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Text;
using System.Globalization;
using System.Collections.Generic;

public static class KMdl {
    static byte[] m, x;
    const int B = 12;
    public static string Pre = "";  // put before texture / lightmap names (KOTOR 2: "k2/")
    static int X;                   // extra mesh header bytes: 0 in KOTOR 1, 8 in KOTOR 2
    static int I(int o) { return BitConverter.ToInt32(m, B + o); }
    static uint U(int o) { return BitConverter.ToUInt32(m, B + o); }
    static int S(int o) { return BitConverter.ToUInt16(m, B + o); }
    static float F(int o) { return BitConverter.ToSingle(m, B + o); }
    static float XF(int o) { return BitConverter.ToSingle(x, o); }
    static string Str(int o, int n) {
        int e = 0; while (e < n && m[B + o + e] != 0) e++;
        return Encoding.ASCII.GetString(m, B + o, e);
    }
    static string N(float v) {
        if (float.IsNaN(v) || float.IsInfinity(v)) v = 0;
        return Math.Round(v, 5).ToString("R", CultureInfo.InvariantCulture);
    }

    static StringBuilder sb;
    static List<string> names;
    static string Esc(string s) { return s.Replace("\\", "\\\\").Replace("\"", "\\\""); }

    public static string Convert(string mdlPath) {
        m = File.ReadAllBytes(mdlPath);
        string mdx = Path.ChangeExtension(mdlPath, ".mdx");
        x = File.Exists(mdx) ? File.ReadAllBytes(mdx) : new byte[0];
        X = U(0) == 4285200u ? 8 : 0;   // geometry function pointer of KOTOR 2's PC build
        names = new List<string>();
        int nOff = I(184), nCnt = I(188);
        for (int i = 0; i < nCnt; i++) names.Add(Str(I(nOff + i * 4), 64));
        sb = new StringBuilder();
        sb.Append("{\"name\":\"").Append(Esc(Str(8, 32))).Append("\",\"super\":\"").Append(Esc(Str(80 + 56, 32))).Append("\",\"nodes\":[");
        first = true;
        Node(I(40), -1);
        sb.Append("]}");
        return sb.ToString();
    }

    static bool first;
    static int counter;

    static int Node(int o, int parent) {
        int type = S(o), num = S(o + 2), ni = S(o + 4);
        int me = counter++;
        float px = F(o + 16), py = F(o + 20), pz = F(o + 24);
        float qw = F(o + 28), qx = F(o + 32), qy = F(o + 36), qz = F(o + 40);
        // controllers override header values (position 8, orientation 20)
        int cOff = I(o + 56), cCnt = I(o + 60), dOff = I(o + 68);
        for (int i = 0; i < cCnt; i++) {
            int c = cOff + i * 16;
            int ct = I(c), di = S(c + 10), cols = m[B + c + 12];
            int d = dOff + di * 4;
            if (ct == 8 && (cols & 15) >= 3) { px = F(d); py = F(d + 4); pz = F(d + 8); }
            if (ct == 20 && cols == 4) { qx = F(d); qy = F(d + 4); qz = F(d + 8); qw = F(d + 12); }
        }
        if (!first) sb.Append(','); first = false;
        string name = ni < names.Count ? names[ni] : ("node" + num);
        sb.Append("{\"name\":\"").Append(Esc(name.ToLowerInvariant())).Append("\",\"num\":").Append(num).Append(",\"ni\":").Append(ni)
          .Append(",\"parent\":").Append(parent).Append(",\"type\":").Append(type)
          .Append(",\"pos\":[").Append(N(px)).Append(',').Append(N(py)).Append(',').Append(N(pz))
          .Append("],\"rot\":[").Append(N(qx)).Append(',').Append(N(qy)).Append(',').Append(N(qz)).Append(',').Append(N(qw)).Append(']');
        // lightsaber blade nodes (flag 0x800) keep their geometry in the MDL in a different layout:
        // flagged only, the game draws the blade itself
        if ((type & 0x800) != 0) sb.Append(",\"saber\":true");
        else if ((type & 32) != 0) Mesh(o + 80, (type & 64) != 0 ? o + 80 + 332 + X : -1);
        sb.Append('}');
        int chOff = I(o + 44), chCnt = I(o + 48);
        for (int i = 0; i < chCnt; i++) Node(I(chOff + i * 4), me);
        return me;
    }

    static void Mesh(int t, int skin) {
        int fOff = I(t + 8), fCnt = I(t + 12);
        int stride = I(t + 252), flags = I(t + 256);
        int oV = I(t + 260), oN = I(t + 264), oT = I(t + 272);
        int nv = S(t + 304);
        int render = m[B + t + 313];
        int mdxBase = I(t + 324 + X);
        string tex = Str(t + 88, 32).ToLowerInvariant();
        string lm = Str(t + 120, 32).ToLowerInvariant();   // texture 1 = lightmap on area models
        int oT1 = I(t + 276);
        if (tex.Length > 0 && tex != "null") tex = Pre + tex;
        if (lm.Length > 0 && lm != "null") lm = Pre + lm;
        sb.Append(",\"mesh\":{\"tex\":\"").Append(Esc(tex)).Append("\",\"render\":").Append(render);
        if (lm.Length > 0 && lm != "null") sb.Append(",\"lm\":\"").Append(Esc(lm)).Append('"');
        sb.Append("")
          .Append(",\"diffuse\":[").Append(N(F(t + 60))).Append(',').Append(N(F(t + 64))).Append(',').Append(N(F(t + 68))).Append(']')
          .Append(",\"alpha\":").Append(I(t + 84));
        sb.Append(",\"pos\":[");
        for (int i = 0; i < nv; i++) {
            int v = mdxBase + i * stride + oV;
            if (i > 0) sb.Append(',');
            sb.Append(N(XF(v))).Append(',').Append(N(XF(v + 4))).Append(',').Append(N(XF(v + 8)));
        }
        sb.Append(']');
        if (oN >= 0 && (flags & 0x20) != 0) {
            sb.Append(",\"nrm\":[");
            for (int i = 0; i < nv; i++) {
                int v = mdxBase + i * stride + oN;
                if (i > 0) sb.Append(',');
                sb.Append(N(XF(v))).Append(',').Append(N(XF(v + 4))).Append(',').Append(N(XF(v + 8)));
            }
            sb.Append(']');
        }
        if (oT >= 0 && (flags & 0x2) != 0) {
            sb.Append(",\"uv\":[");
            for (int i = 0; i < nv; i++) {
                int v = mdxBase + i * stride + oT;
                if (i > 0) sb.Append(',');
                sb.Append(N(XF(v))).Append(',').Append(N(XF(v + 4)));
            }
            sb.Append(']');
        }
        if (oT1 >= 0 && (flags & 0x4) != 0) {
            sb.Append(",\"uv1\":[");
            for (int i = 0; i < nv; i++) {
                int v = mdxBase + i * stride + oT1;
                if (i > 0) sb.Append(',');
                sb.Append(N(XF(v))).Append(',').Append(N(XF(v + 4)));
            }
            sb.Append(']');
        }
        sb.Append(",\"idx\":[");
        for (int i = 0; i < fCnt; i++) {
            int f = fOff + i * 32 + 26;
            if (i > 0) sb.Append(',');
            sb.Append(S(f)).Append(',').Append(S(f + 2)).Append(',').Append(S(f + 4));
        }
        sb.Append(']');
        if (skin >= 0) {
            int oW = I(skin + 12), oI = I(skin + 16), mapOff = I(skin + 20), mapCnt = I(skin + 24);
            // bonemap[nameIndex] = local bone index; invert it (indices are name-table order,
            // not the node-number field)
            var local = new Dictionary<int, int>();
            for (int n = 0; n < mapCnt; n++) {
                int li = (int)F(mapOff + n * 4);
                if (li >= 0 && !local.ContainsKey(li)) local[li] = n;
            }
            sb.Append(",\"skin\":{\"bones\":[");
            for (int i = 0; i < nv; i++) {
                int v = mdxBase + i * stride + oI;
                for (int k = 0; k < 4; k++) {
                    int li = (int)XF(v + k * 4), node;
                    if (li < 0 || !local.TryGetValue(li, out node)) node = -1;
                    if (i > 0 || k > 0) sb.Append(',');
                    sb.Append(node);
                }
            }
            sb.Append("],\"w\":[");
            for (int i = 0; i < nv; i++) {
                int v = mdxBase + i * stride + oW;
                for (int k = 0; k < 4; k++) {
                    if (i > 0 || k > 0) sb.Append(',');
                    sb.Append(N(XF(v + k * 4)));
                }
            }
            sb.Append("]}");
        }
        sb.Append('}');
    }
}
"@

[KMdl]::Pre = $Prefix
$json = [KMdl]::Convert((Resolve-Path $In).Path)
[IO.File]::WriteAllText($Out, $json, (New-Object Text.UTF8Encoding($false)))
"{0} -> {1} ({2:N0} bytes)" -f (Split-Path $In -Leaf), $Out, $json.Length
