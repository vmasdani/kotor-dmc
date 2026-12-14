# Extracts an MT Framework (DMC4SE, ARC v7) archive.
# Usage: powershell -File arc_extract.ps1 <archive.arc> <outDir>
# Extension is chosen by sniffing the 4-byte magic of each decompressed file;
# unknown files keep their type hash as the extension.
param([Parameter(Mandatory)][string]$Arc, [Parameter(Mandatory)][string]$Out)

Add-Type -TypeDefinition @'
using System;
using System.IO;
using System.IO.Compression;
using System.Text;
using System.Collections.Generic;

public static class MtArc {
    static string Sniff(byte[] d, uint hash) {
        if (d.Length >= 4) {
            string m = Encoding.ASCII.GetString(d, 0, 4).TrimEnd('\0');
            switch (m) {
                case "MOD": return "mod";
                case "LMT": return "lmt";
                case "TEX": return "tex";
                case "MRL": return "mrl";
                case "XFS": return "xfs";
                case "EFL": return "efl";
                case "SBKR": return "sbkr";
                case "SRQR": return "srqr";
            }
        }
        return "h" + hash.ToString("X8");
    }

    public static List<string> Extract(string arc, string outDir) {
        var log = new List<string>();
        using (var fs = File.OpenRead(arc))
        using (var br = new BinaryReader(fs)) {
            if (Encoding.ASCII.GetString(br.ReadBytes(4)) != "ARC\0") throw new Exception("not ARC");
            ushort ver = br.ReadUInt16();
            ushort count = br.ReadUInt16();
            log.Add("version " + ver + ", files " + count);
            var entries = new List<Tuple<string, uint, uint, uint, uint>>();
            for (int i = 0; i < count; i++) {
                string name = Encoding.ASCII.GetString(br.ReadBytes(64)).Split('\0')[0];
                uint hash = br.ReadUInt32();
                uint csize = br.ReadUInt32();
                uint dsize = br.ReadUInt32() & 0x1FFFFFFF; // top bits are flags
                uint off = br.ReadUInt32();
                entries.Add(Tuple.Create(name, hash, csize, dsize, off));
            }
            foreach (var e in entries) {
                fs.Position = e.Item5;
                byte[] comp = br.ReadBytes((int)e.Item3);
                byte[] data;
                if (e.Item3 == e.Item4 && !(comp.Length > 1 && comp[0] == 0x78)) {
                    data = comp;
                } else {
                    // zlib: skip 2-byte header, raw deflate follows
                    using (var ms = new MemoryStream(comp, 2, comp.Length - 2))
                    using (var ds = new DeflateStream(ms, CompressionMode.Decompress))
                    using (var o = new MemoryStream()) { ds.CopyTo(o); data = o.ToArray(); }
                }
                string ext = Sniff(data, e.Item2);
                string path = Path.Combine(outDir, e.Item1 + "." + ext);
                Directory.CreateDirectory(Path.GetDirectoryName(path));
                File.WriteAllBytes(path, data);
                log.Add(e.Item1 + "." + ext + "\t" + data.Length);
            }
        }
        return log;
    }
}
'@

New-Item -ItemType Directory -Force $Out | Out-Null
[MtArc]::Extract((Resolve-Path $Arc).Path, (Resolve-Path $Out).Path)
