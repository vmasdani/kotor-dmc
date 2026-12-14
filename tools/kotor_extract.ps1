# KOTOR (Odyssey engine) resource extractor: chitin.key + BIF, and ERF/MOD/RIM archives.
# Usage:
#   kotor_extract.ps1 list    <gameDir|archive> [outList.txt]
#   kotor_extract.ps1 extract <gameDir|archive> <outDir> <regex on "resref.ext"> ...
# Personal use only: extracted files stay on this machine.
param([string]$Mode, [string]$Source, [string]$Out, [string[]]$Patterns)

Add-Type -TypeDefinition @"
using System;
using System.IO;
using System.Text;
using System.Collections.Generic;

public class KRes {
    public string Name; public int Type; public string Container; public long Offset; public int Size;
}

public static class Kotor {
    static readonly Dictionary<int, string> Ext = new Dictionary<int, string> {
        {1,"bmp"},{3,"tga"},{4,"wav"},{7,"plt"},{8,"ini"},{10,"txt"},{2002,"mdl"},{2009,"nss"},{2010,"ncs"},
        {2012,"are"},{2013,"set"},{2014,"ifo"},{2015,"bic"},{2016,"wok"},{2017,"2da"},{2018,"tlk"},
        {2022,"txi"},{2023,"git"},{2025,"uti"},{2027,"utc"},{2029,"dlg"},{2030,"itp"},{2032,"utt"},
        {2033,"dds"},{2035,"uts"},{2036,"ltr"},{2037,"gff"},{2038,"fac"},{2040,"ute"},{2042,"utd"},
        {2044,"utp"},{2045,"dft"},{2046,"gic"},{2047,"gui"},{2051,"utm"},{2052,"dwk"},{2053,"pwk"},
        {2056,"jrl"},{2058,"utw"},{2060,"ssf"},{2064,"ndb"},{2065,"ptm"},{2066,"ptt"},
        {3000,"lyt"},{3001,"vis"},{3002,"rim"},{3003,"pth"},{3004,"lip"},{3005,"bwm"},{3006,"txb"},
        {3007,"tpc"},{3008,"mdx"},{3009,"rsv"},{3010,"sig"},{3011,"xbx"},{9997,"erf"},{9998,"bif"},{9999,"key"}
    };
    public static string ExtOf(int t) { string e; return Ext.TryGetValue(t, out e) ? e : ("t" + t); }

    static string Str(byte[] b, int o, int n) {
        int e = 0; while (e < n && b[o + e] != 0) e++;
        return Encoding.ASCII.GetString(b, o, e).ToLowerInvariant();
    }

    public static List<KRes> ReadKey(string gameDir) {
        var list = new List<KRes>();
        byte[] k = File.ReadAllBytes(Path.Combine(gameDir, "chitin.key"));
        int bifCount = BitConverter.ToInt32(k, 8), keyCount = BitConverter.ToInt32(k, 12);
        int offFiles = BitConverter.ToInt32(k, 16), offKeys = BitConverter.ToInt32(k, 20);
        var bifs = new string[bifCount];
        for (int i = 0; i < bifCount; i++) {
            int o = offFiles + i * 12;
            int no = BitConverter.ToInt32(k, o + 4); int nl = BitConverter.ToUInt16(k, o + 8);
            bifs[i] = Path.Combine(gameDir, Str(k, no, nl).Replace('\\', Path.DirectorySeparatorChar));
        }
        // read every BIF's variable resource table once
        var tables = new Dictionary<int, long[]>();
        for (int i = 0; i < keyCount; i++) {
            int o = offKeys + i * 22;
            var r = new KRes();
            r.Name = Str(k, o, 16); r.Type = BitConverter.ToUInt16(k, o + 16);
            uint id = BitConverter.ToUInt32(k, o + 18);
            int bi = (int)(id >> 20), ri = (int)(id & 0xFFFFF);
            if (bi >= bifCount || !File.Exists(bifs[bi])) continue;
            long[] t;
            if (!tables.TryGetValue(bi, out t)) {
                using (var fs = File.OpenRead(bifs[bi])) {
                    var h = new byte[20]; fs.Read(h, 0, 20);
                    int vc = BitConverter.ToInt32(h, 8), vo = BitConverter.ToInt32(h, 16);
                    var tb = new byte[vc * 16]; fs.Seek(vo, SeekOrigin.Begin); fs.Read(tb, 0, tb.Length);
                    t = new long[vc * 2];
                    for (int j = 0; j < vc; j++) { t[j * 2] = BitConverter.ToUInt32(tb, j * 16 + 4); t[j * 2 + 1] = BitConverter.ToUInt32(tb, j * 16 + 8); }
                }
                tables[bi] = t;
            }
            if (ri * 2 + 1 >= t.Length) continue;
            r.Container = bifs[bi]; r.Offset = t[ri * 2]; r.Size = (int)t[ri * 2 + 1];
            list.Add(r);
        }
        return list;
    }

    public static List<KRes> ReadArchive(string path) {
        var list = new List<KRes>();
        using (var fs = File.OpenRead(path)) {
            var h = new byte[160]; fs.Read(h, 0, 160);
            string sig = Encoding.ASCII.GetString(h, 0, 4);
            if (sig == "RIM ") {
                int n = BitConverter.ToInt32(h, 12), ok = BitConverter.ToInt32(h, 16);
                var b = new byte[n * 32]; fs.Seek(ok, SeekOrigin.Begin); fs.Read(b, 0, b.Length);
                for (int i = 0; i < n; i++) {
                    int o = i * 32;
                    list.Add(new KRes { Name = Str(b, o, 16), Type = BitConverter.ToInt32(b, o + 16), Container = path,
                        Offset = BitConverter.ToUInt32(b, o + 24), Size = BitConverter.ToInt32(b, o + 28) });
                }
            } else { // ERF / MOD / SAV
                int n = BitConverter.ToInt32(h, 16), okl = BitConverter.ToInt32(h, 24), orl = BitConverter.ToInt32(h, 28);
                var kb = new byte[n * 24]; fs.Seek(okl, SeekOrigin.Begin); fs.Read(kb, 0, kb.Length);
                var rb = new byte[n * 8]; fs.Seek(orl, SeekOrigin.Begin); fs.Read(rb, 0, rb.Length);
                for (int i = 0; i < n; i++) {
                    list.Add(new KRes { Name = Str(kb, i * 24, 16), Type = BitConverter.ToUInt16(kb, i * 24 + 20), Container = path,
                        Offset = BitConverter.ToUInt32(rb, i * 8), Size = BitConverter.ToInt32(rb, i * 8 + 4) });
                }
            }
        }
        return list;
    }

    public static void Save(KRes r, string outDir) {
        using (var fs = File.OpenRead(r.Container)) {
            var b = new byte[r.Size]; fs.Seek(r.Offset, SeekOrigin.Begin); fs.Read(b, 0, r.Size);
            File.WriteAllBytes(Path.Combine(outDir, r.Name + "." + ExtOf(r.Type)), b);
        }
    }
}
"@

if (Test-Path $Source -PathType Container) { $res = [Kotor]::ReadKey($Source) } else { $res = [Kotor]::ReadArchive($Source) }

switch ($Mode) {
  'list' {
    $lines = $res | ForEach-Object { "{0}.{1}`t{2}`t{3}" -f $_.Name, [Kotor]::ExtOf($_.Type), $_.Size, (Split-Path $_.Container -Leaf) }
    if ($Out) { [IO.File]::WriteAllLines($Out, [string[]]$lines); "$($lines.Count) resources -> $Out" } else { $lines }
  }
  'extract' {
    New-Item -ItemType Directory -Force $Out | Out-Null
    $n = 0
    foreach ($r in $res) {
      $full = $r.Name + '.' + [Kotor]::ExtOf($r.Type)
      foreach ($p in $Patterns) { if ($full -match $p) { [Kotor]::Save($r, $Out); $n++; break } }
    }
    "$n files -> $Out"
  }
  default { 'mode: list | extract' }
}
