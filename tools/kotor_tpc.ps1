# KOTOR TPC (or uncompressed TGA) -> PNG. Rows are written in stored order (row 0 = first in
# the file), which matches how the engine uploads them; load in three.js with flipY = false.
# Usage: kotor_tpc.ps1 <outDir> <in.tpc|in.tga> ...
param([string]$OutDir, [Parameter(ValueFromRemainingArguments = $true)][string[]]$Files)

Add-Type -ReferencedAssemblies System.Drawing -TypeDefinition @"
using System;
using System.IO;
using System.Drawing;
using System.Drawing.Imaging;
using System.Runtime.InteropServices;

public static class KTex {
    static void C565(int c, byte[] o, int i) {
        o[i] = (byte)(((c >> 11) & 31) * 255 / 31); o[i + 1] = (byte)(((c >> 5) & 63) * 255 / 63); o[i + 2] = (byte)((c & 31) * 255 / 31); o[i + 3] = 255;
    }
    // decode one DXT colour block into a 4x4 RGBA (r,g,b,a) array
    static void ColorBlock(byte[] d, int p, byte[] px, bool dxt1) {
        int c0 = d[p] | (d[p + 1] << 8), c1 = d[p + 2] | (d[p + 3] << 8);
        var pal = new byte[16];
        C565(c0, pal, 0); C565(c1, pal, 4);
        for (int k = 0; k < 3; k++) {
            if (c0 > c1 || !dxt1) {
                pal[8 + k] = (byte)((2 * pal[k] + pal[4 + k]) / 3); pal[12 + k] = (byte)((pal[k] + 2 * pal[4 + k]) / 3);
            } else { pal[8 + k] = (byte)((pal[k] + pal[4 + k]) / 2); pal[12 + k] = 0; }
        }
        pal[11] = 255; pal[15] = (byte)((c0 > c1 || !dxt1) ? 255 : 0);
        uint bits = BitConverter.ToUInt32(d, p + 4);
        for (int i = 0; i < 16; i++) { int s = (int)((bits >> (2 * i)) & 3) * 4; px[i * 4] = pal[s]; px[i * 4 + 1] = pal[s + 1]; px[i * 4 + 2] = pal[s + 2]; px[i * 4 + 3] = pal[s + 3]; }
    }
    static void AlphaBlock(byte[] d, int p, byte[] px) {
        int a0 = d[p], a1 = d[p + 1];
        var a = new int[8]; a[0] = a0; a[1] = a1;
        if (a0 > a1) for (int i = 1; i < 7; i++) a[i + 1] = ((7 - i) * a0 + i * a1) / 7;
        else { for (int i = 1; i < 5; i++) a[i + 1] = ((5 - i) * a0 + i * a1) / 5; a[6] = 0; a[7] = 255; }
        ulong bits = 0; for (int i = 0; i < 6; i++) bits |= (ulong)d[p + 2 + i] << (8 * i);
        for (int i = 0; i < 16; i++) px[i * 4 + 3] = (byte)a[(int)((bits >> (3 * i)) & 7)];
    }

    // returns RGBA, width, height
    public static byte[] Tpc(byte[] f, out int w, out int h) {
        int size = BitConverter.ToInt32(f, 0);
        w = BitConverter.ToUInt16(f, 8); h = BitConverter.ToUInt16(f, 10);
        int enc = f[12];
        var o = new byte[w * h * 4];
        if (size != 0) {
            bool dxt1 = enc == 2;
            int bs = dxt1 ? 8 : 16, p = 128;
            var px = new byte[64];
            for (int by = 0; by < Math.Max(1, h / 4); by++)
                for (int bx = 0; bx < Math.Max(1, w / 4); bx++, p += bs) {
                    if (dxt1) ColorBlock(f, p, px, true);
                    else { ColorBlock(f, p + 8, px, false); AlphaBlock(f, p, px); }
                    for (int y = 0; y < 4; y++) for (int x = 0; x < 4; x++) {
                        int X = bx * 4 + x, Y = by * 4 + y; if (X >= w || Y >= h) continue;
                        Array.Copy(px, (y * 4 + x) * 4, o, (Y * w + X) * 4, 4);
                    }
                }
        } else {
            int bpp = enc == 1 ? 1 : enc == 2 ? 3 : 4;
            for (int i = 0; i < w * h; i++) {
                int s = 128 + i * bpp;
                if (bpp == 1) { o[i * 4] = o[i * 4 + 1] = o[i * 4 + 2] = f[s]; o[i * 4 + 3] = 255; }
                else { o[i * 4] = f[s]; o[i * 4 + 1] = f[s + 1]; o[i * 4 + 2] = f[s + 2]; o[i * 4 + 3] = bpp == 4 ? f[s + 3] : (byte)255; }
            }
        }
        return o;
    }

    // uncompressed 24/32-bit TGA; flipped so row 0 = bottom row, like a TPC
    public static byte[] Tga(byte[] f, out int w, out int h) {
        int idl = f[0], type = f[2]; w = BitConverter.ToUInt16(f, 12); h = BitConverter.ToUInt16(f, 14);
        int bpp = f[16] / 8; bool top = (f[17] & 0x20) != 0;
        if (type != 2 && type != 3) throw new Exception("unsupported TGA type " + type);
        var o = new byte[w * h * 4]; int p = 18 + idl;
        for (int y = 0; y < h; y++) {
            int row = top ? h - 1 - y : y;
            for (int x = 0; x < w; x++, p += bpp) {
                int i = (row * w + x) * 4;
                if (bpp == 1) { o[i] = o[i + 1] = o[i + 2] = f[p]; o[i + 3] = 255; }
                else { o[i] = f[p + 2]; o[i + 1] = f[p + 1]; o[i + 2] = f[p]; o[i + 3] = bpp == 4 ? f[p + 3] : (byte)255; }
            }
        }
        return o;
    }

    public static void SavePng(byte[] rgba, int w, int h, string path) {
        using (var bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb)) {
            var bd = bmp.LockBits(new Rectangle(0, 0, w, h), ImageLockMode.WriteOnly, PixelFormat.Format32bppArgb);
            var row = new byte[w * 4];
            for (int y = 0; y < h; y++) {
                for (int x = 0; x < w; x++) { int s = (y * w + x) * 4; row[x * 4] = rgba[s + 2]; row[x * 4 + 1] = rgba[s + 1]; row[x * 4 + 2] = rgba[s]; row[x * 4 + 3] = rgba[s + 3]; }
                Marshal.Copy(row, 0, bd.Scan0 + y * bd.Stride, w * 4);
            }
            bmp.UnlockBits(bd);
            bmp.Save(path, ImageFormat.Png);
        }
    }

    public static string Convert(string inPath, string outDir) {
        byte[] f = File.ReadAllBytes(inPath); int w, h;
        byte[] px = inPath.EndsWith(".tga", StringComparison.OrdinalIgnoreCase) ? Tga(f, out w, out h) : Tpc(f, out w, out h);
        if (h > w && h == w * 6) h = w; // cube map: keep the first face
        string o = Path.Combine(outDir, Path.GetFileNameWithoutExtension(inPath).ToLowerInvariant() + ".png");
        SavePng(px, w, h, o);
        return o + " " + w + "x" + h;
    }
}
"@

New-Item -ItemType Directory -Force $OutDir | Out-Null
# -LiteralPath: a [ or ] in the folder is part of the name, not a wildcard (a playtester's textures all failed)
foreach ($f in $Files) { try { [KTex]::Convert((Resolve-Path -LiteralPath $f).Path, $OutDir) } catch { "FAIL $f : $($_.Exception.Message)" } }
