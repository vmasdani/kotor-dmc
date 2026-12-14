# Converts an MT Framework (DMC4SE) MOD skeleton + LMT (v67) motion banks to JSON.
# Usage: powershell -File mt_convert.ps1 <model.mod> <out.json> <bank1.lmt> [bank2.lmt ...]
# Prints a per-buffer-type validation table: first decoded key vs. the track's
# reference value (which the game stores as the pose at frame 0).
param(
    [Parameter(Mandatory)][string]$Mod,
    [Parameter(Mandatory)][string]$Out,
    [Parameter(Mandatory, ValueFromRemainingArguments)][string[]]$Lmt
)

Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.Text;
using System.Globalization;
using System.Collections.Generic;

public static class MtConvert {
    static CultureInfo IC = CultureInfo.InvariantCulture;
    static string F(double v) { return Math.Round(v, 5).ToString("0.#####", IC); }

    // ---------- skeleton ----------
    public class Bone { public int id, parent, mirror; public float[] pos = new float[3]; public float[] rot = new float[4]; }
    public static List<Bone> bones = new List<Bone>();
    public static byte[] remap = new byte[256];

    static float[] MatToQuat(float[] m) {
        // m is row-major 4x4 with row-vector convention (translation in row 3),
        // so the rotation part's transpose is the column-vector matrix.
        double m00 = m[0], m01 = m[4], m02 = m[8];
        double m10 = m[1], m11 = m[5], m12 = m[9];
        double m20 = m[2], m21 = m[6], m22 = m[10];
        double tr = m00 + m11 + m22, x, y, z, w;
        if (tr > 0) { double s = Math.Sqrt(tr + 1.0) * 2; w = 0.25 * s; x = (m21 - m12) / s; y = (m02 - m20) / s; z = (m10 - m01) / s; }
        else if (m00 > m11 && m00 > m22) { double s = Math.Sqrt(1.0 + m00 - m11 - m22) * 2; w = (m21 - m12) / s; x = 0.25 * s; y = (m01 + m10) / s; z = (m02 + m20) / s; }
        else if (m11 > m22) { double s = Math.Sqrt(1.0 + m11 - m00 - m22) * 2; w = (m02 - m20) / s; x = (m01 + m10) / s; y = 0.25 * s; z = (m12 + m21) / s; }
        else { double s = Math.Sqrt(1.0 + m22 - m00 - m11) * 2; w = (m10 - m01) / s; x = (m02 + m20) / s; y = (m12 + m21) / s; z = 0.25 * s; }
        return new float[] { (float)x, (float)y, (float)z, (float)w };
    }

    public static void ReadMod(string path) {
        byte[] b = File.ReadAllBytes(path);
        if (Encoding.ASCII.GetString(b, 0, 3) != "MOD") throw new Exception("not MOD");
        int count = BitConverter.ToUInt16(b, 6);
        int off = (int)BitConverter.ToUInt32(b, 0x24);
        for (int i = 0; i < count; i++) {
            int o = off + i * 24;
            var bn = new Bone { id = b[o], parent = b[o + 1] == 255 ? -1 : b[o + 1], mirror = b[o + 2] == 255 ? -1 : b[o + 2] };
            for (int k = 0; k < 3; k++) bn.pos[k] = BitConverter.ToSingle(b, o + 12 + k * 4);
            int mo = off + count * 24 + i * 64;
            float[] m = new float[16];
            for (int k = 0; k < 16; k++) m[k] = BitConverter.ToSingle(b, mo + k * 4);
            bn.rot = MatToQuat(m);
            bones.Add(bn);
        }
        Array.Copy(b, off + count * 24 + count * 128, remap, 0, 256);
    }

    // ---------- LMT ----------
    class Stat { public int tracks, checkedN, keysN; public double err, maxErr, lenErr; }
    static SortedSet<int> type14Bones = new SortedSet<int>();
    static SortedDictionary<int, Stat> stats = new SortedDictionary<int, Stat>();

    static int S14(ulong v) { int x = (int)(v & 0x3FFF); return (x & 0x2000) != 0 ? x - 0x4000 : x; }

    // returns list of keys: [frameDuration, v0, v1, v2, (v3)]
    static List<double[]> Decode(byte[] b, int type, int size, int off, float[] rng, float[] mn) {
        var keys = new List<double[]>();
        int p = off, end = off + size;
        Func<ulong, int, double> U = (raw, bits) => raw / (double)((1UL << bits) - 1);
        switch (type) {
            case 3: // LinearVector3: float3 + u32 frames
                for (; p + 16 <= end; p += 16)
                    keys.Add(new double[] { BitConverter.ToUInt32(b, p + 12), BitConverter.ToSingle(b, p), BitConverter.ToSingle(b, p + 4), BitConverter.ToSingle(b, p + 8) });
                break;
            case 4: // BiLinearVector3_16bit
                for (; p + 8 <= end; p += 8)
                    keys.Add(new double[] { BitConverter.ToUInt16(b, p + 6),
                        mn[0] + rng[0] * BitConverter.ToUInt16(b, p) / 65535.0,
                        mn[1] + rng[1] * BitConverter.ToUInt16(b, p + 2) / 65535.0,
                        mn[2] + rng[2] * BitConverter.ToUInt16(b, p + 4) / 65535.0 });
                break;
            case 5: // BiLinearVector3_8bit
                for (; p + 4 <= end; p += 4)
                    keys.Add(new double[] { b[p + 3], mn[0] + rng[0] * b[p] / 255.0, mn[1] + rng[1] * b[p + 1] / 255.0, mn[2] + rng[2] * b[p + 2] / 255.0 });
                break;
            case 6: // LinearRotationQuat4_14bit: W,Z,Y,X low->high, 8-bit frames
                for (; p + 8 <= end; p += 8) {
                    ulong u = BitConverter.ToUInt64(b, p);
                    keys.Add(new double[] { u >> 56, S14(u >> 42) / 4096.0, S14(u >> 28) / 4096.0, S14(u >> 14) / 4096.0, S14(u) / 4096.0 });
                }
                break;
            case 7: // BiLinearRotationQuat4_7bit
                for (; p + 4 <= end; p += 4) {
                    ulong u = BitConverter.ToUInt32(b, p);
                    keys.Add(new double[] { u >> 28,
                        mn[0] + rng[0] * U((u >> 21) & 0x7F, 7), mn[1] + rng[1] * U((u >> 14) & 0x7F, 7),
                        mn[2] + rng[2] * U((u >> 7) & 0x7F, 7), mn[3] + rng[3] * U(u & 0x7F, 7) });
                }
                break;
            case 11: case 12: case 13: { // BiLinearRotationQuat{X,Y,Z}W_14bit
                int axis = type - 11;
                for (; p + 4 <= end; p += 4) {
                    ulong u = BitConverter.ToUInt32(b, p);
                    // axis in low 14 bits, W in next 14, 4-bit frames on top (verified: |q| error ~0)
                    double[] q = { mn[0], mn[1], mn[2], mn[3] + rng[3] * U((u >> 14) & 0x3FFF, 14) };
                    q[axis] = mn[axis] + rng[axis] * U(u & 0x3FFF, 14);
                    keys.Add(new double[] { u >> 28, q[0], q[1], q[2], q[3] });
                }
                break;
            }
            case 14: // BiLinearRotationQuat4_11bit (48 bits)
                // EMPIRICAL: 11-bit windows at bit offsets x0, y5, z21, w33 (4-bit frames on top).
                // Found by search; gives unit-length + smoothness error ~0.002, same as the
                // verified types. True bit layout unknown (windows overlap), low bits may be off.
                for (; p + 6 <= end; p += 6) {
                    ulong u = 0; for (int k = 0; k < 6; k++) u |= (ulong)b[p + k] << (8 * k);
                    keys.Add(new double[] { u >> 44,
                        mn[0] + rng[0] * U(u & 0x7FF, 11), mn[1] + rng[1] * U((u >> 5) & 0x7FF, 11),
                        mn[2] + rng[2] * U((u >> 21) & 0x7FF, 11), mn[3] + rng[3] * U((u >> 33) & 0x7FF, 11) });
                }
                break;
            case 15: // BiLinearRotationQuat4_9bit (40 bits)
                // bytes 0-3 hold the high 8 bits of x,y,z,w; byte 4 low nibble holds one
                // low bit per component (bit c -> component c), high nibble = frames.
                for (; p + 5 <= end; p += 5) {
                    byte lo = b[p + 4];
                    double[] k9 = new double[5];
                    k9[0] = lo >> 4;
                    for (int c = 0; c < 4; c++) k9[c + 1] = mn[c] + rng[c] * U((ulong)((b[p + c] << 1) | ((lo >> c) & 1)), 9);
                    keys.Add(k9);
                }
                break;
            default:
                return null;
        }
        // normalize quaternions
        foreach (var k in keys) if (k.Length == 5) {
            double l = Math.Sqrt(k[1] * k[1] + k[2] * k[2] + k[3] * k[3] + k[4] * k[4]);
            if (l > 1e-8) for (int i = 1; i < 5; i++) k[i] /= l;
            Stat st; if (!stats.TryGetValue(type, out st)) { st = new Stat(); stats[type] = st; }
            st.keysN++; st.lenErr += Math.Abs(l - 1);
        }
        return keys;
    }

    static void Validate(int type, List<double[]> keys, float[] refd) {
        Stat s; if (!stats.TryGetValue(type, out s)) { s = new Stat(); stats[type] = s; }
        s.tracks++;
        if (keys == null || keys.Count == 0) return;
        bool refZero = refd[0] == 0 && refd[1] == 0 && refd[2] == 0 && refd[3] == 0;
        if (refZero) return;
        var k = keys[0]; int n = k.Length - 1; double e = 0;
        double sign = 1;
        if (n == 4) { double dot = 0; for (int i = 0; i < 4; i++) dot += k[i + 1] * refd[i]; if (dot < 0) sign = -1; }
        for (int i = 0; i < n; i++) e = Math.Max(e, Math.Abs(sign * k[i + 1] - refd[i]));
        s.checkedN++; s.err += e; s.maxErr = Math.Max(s.maxErr, e);
    }

    public static void Convert(string modPath, string outPath, string[] lmts) {
        ReadMod(modPath);
        var sb = new StringBuilder();
        sb.Append("{\"bones\":[");
        for (int i = 0; i < bones.Count; i++) {
            var bn = bones[i];
            if (i > 0) sb.Append(',');
            sb.AppendFormat("{{\"id\":{0},\"parent\":{1},\"mirror\":{2},\"pos\":[{3},{4},{5}],\"rot\":[{6},{7},{8},{9}]}}",
                bn.id, bn.parent, bn.mirror, F(bn.pos[0]), F(bn.pos[1]), F(bn.pos[2]), F(bn.rot[0]), F(bn.rot[1]), F(bn.rot[2]), F(bn.rot[3]));
        }
        sb.Append("],\"banks\":{");
        bool firstBank = true;
        var unknown = new SortedDictionary<int, int>();
        foreach (var lp in lmts) {
            byte[] b = File.ReadAllBytes(lp);
            if (Encoding.ASCII.GetString(b, 0, 3) != "LMT") throw new Exception("not LMT: " + lp);
            int ver = BitConverter.ToUInt16(b, 4);
            if (ver != 67) throw new Exception("unsupported LMT version " + ver + ": " + lp);
            int mcount = BitConverter.ToUInt16(b, 6);
            if (!firstBank) sb.Append(',');
            firstBank = false;
            sb.Append('"').Append(Path.GetFileNameWithoutExtension(lp)).Append("\":[");
            for (int mi = 0; mi < mcount; mi++) {
                if (mi > 0) sb.Append(',');
                int mo = (int)BitConverter.ToUInt32(b, 8 + mi * 4);
                if (mo == 0) { sb.Append("null"); continue; }
                if (mo + 16 > b.Length) throw new Exception(Path.GetFileName(lp) + " motion " + mi + " header offset 0x" + mo.ToString("X") + " beyond file");
                int toff = (int)BitConverter.ToUInt32(b, mo);
                if (toff + (int)BitConverter.ToUInt32(b, mo + 4) * 36 > b.Length) throw new Exception(Path.GetFileName(lp) + " motion " + mi + " tracks 0x" + toff.ToString("X") + " beyond file");
                int tcount = (int)BitConverter.ToUInt32(b, mo + 4);
                int frames = (int)BitConverter.ToUInt32(b, mo + 8);
                int loop = BitConverter.ToInt32(b, mo + 12);
                sb.AppendFormat("{{\"frames\":{0},\"loop\":{1},\"tracks\":[", frames, loop);
                bool firstTrack = true;
                for (int ti = 0; ti < tcount; ti++) {
                    int t = toff + ti * 36;
                    int type = b[t], usage = b[t + 1], boneId = b[t + 3];
                    int size = (int)BitConverter.ToUInt32(b, t + 8);
                    int boff = (int)BitConverter.ToUInt32(b, t + 12);
                    float[] refd = new float[4];
                    for (int k = 0; k < 4; k++) refd[k] = BitConverter.ToSingle(b, t + 16 + k * 4);
                    int bnd = (int)BitConverter.ToUInt32(b, t + 32);
                    float[] rng = new float[4], mn = new float[4];
                    bool bilinear = type == 4 || type == 5 || type == 7 || type >= 11;
                    if (bilinear && (bnd == 0 || bnd + 32 > b.Length))
                        throw new Exception(String.Format("{0} motion {1} track {2} type {3}: bad bounds offset 0x{4:X}", Path.GetFileName(lp), mi, ti, type, bnd));
                    if (bilinear) for (int k = 0; k < 4; k++) { rng[k] = BitConverter.ToSingle(b, bnd + k * 4); mn[k] = BitConverter.ToSingle(b, bnd + 16 + k * 4); }

                    List<double[]> keys;
                    try {
                    if (type == 1) keys = new List<double[]> { new double[] { 0, refd[0], refd[1], refd[2] } };
                    else if (type == 2) keys = new List<double[]> { new double[] { 0, refd[0], refd[1], refd[2], refd[3] } };
                    else keys = Decode(b, type, size, boff, rng, mn);
                    } catch (Exception ex) {
                        throw new Exception(String.Format("{0} motion {1} track {2} type {3} size {4} off 0x{5:X} bounds 0x{6:X} fileLen {7}: {8}",
                            Path.GetFileName(lp), mi, ti, type, size, boff, bnd, b.Length, ex.Message));
                    }
                    if (keys == null) { int c; unknown.TryGetValue(type, out c); unknown[type] = c + 1; continue; }
                    if (type != 1 && type != 2) Validate(type, keys, refd);

                    int boneIdx = boneId == 255 ? -1 : (remap[boneId] == 255 ? -2 : remap[boneId]);
                    if (boneIdx == -2) continue; // joint not in this skeleton
                    if (type == 14) type14Bones.Add(boneIdx);
                    if (!firstTrack) sb.Append(',');
                    firstTrack = false;
                    // keys are emitted as absolute start frames
                    sb.AppendFormat("{{\"b\":{0},\"u\":{1},\"k\":[", boneIdx, usage);
                    double fr = 0;
                    for (int ki = 0; ki < keys.Count; ki++) {
                        if (ki > 0) sb.Append(',');
                        var k = keys[ki];
                        sb.Append('[').Append(F(fr));
                        for (int c = 1; c < k.Length; c++) sb.Append(',').Append(F(k[c]));
                        sb.Append(']');
                        fr += k[0];
                    }
                    sb.Append("]}");
                }
                sb.Append("]}");
            }
            sb.Append(']');
        }
        sb.Append("}}");
        File.WriteAllText(outPath, sb.ToString());

        Console.WriteLine("type  tracks  refMeanErr  refMaxErr  quatLenErr");
        foreach (var kv in stats)
            Console.WriteLine(String.Format(IC, "{0,4} {1,7} {2,11:F4} {3,10:F4} {4,11}", kv.Key, kv.Value.tracks,
                kv.Value.checkedN > 0 ? kv.Value.err / kv.Value.checkedN : 0, kv.Value.maxErr, kv.Value.keysN > 0 ? (kv.Value.lenErr / kv.Value.keysN).ToString("F4", IC) : "-"));
        Console.WriteLine("type 14 (empirical layout) used on bone indices: " + String.Join(",", type14Bones));
        foreach (var kv in unknown) Console.WriteLine("UNSUPPORTED type " + kv.Key + ": " + kv.Value + " tracks skipped");
    }
}
'@

try {
    [MtConvert]::Convert((Resolve-Path $Mod).Path, [IO.Path]::GetFullPath($Out), @($Lmt | ForEach-Object { (Resolve-Path $_).Path }))
} catch {
    if ($_.Exception.InnerException) { Write-Error $_.Exception.InnerException.ToString() } else { Write-Error $_ }
    exit 1
}
