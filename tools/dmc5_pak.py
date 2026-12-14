"""RE Engine (DMC5) PAK extractor.

Usage:
  python dmc5_pak.py <gameDir> <listFile> list <regex>             print matching listed paths that exist
  python dmc5_pak.py <gameDir> <listFile> extract <outDir> <regex>  extract matching files

KPKA v4 archives: header (magic, major, minor, features u16, count u32, unk u32), then count
48-byte entries: hash lower u32, hash upper u32, offset u64, compressed size u64, size u64,
attributes u64 (low nibble: 0 stored, 1 deflate, 2 zstd), checksum u64.
Entry hashes are murmur3_32 (seed 0xFFFFFFFF) of the UTF-16LE path lowercased / uppercased.
Patch paks (re_chunk_000.pak.patch_NNN.pak) override the base pak, later patches win.
"""
import os, re, struct, sys, zlib
import mmh3, zstandard


def path_key(p):
    lo = mmh3.hash(p.lower().encode('utf-16-le'), 0xFFFFFFFF, signed=False)
    up = mmh3.hash(p.upper().encode('utf-16-le'), 0xFFFFFFFF, signed=False)
    return lo, up


def read_index(pak):
    with open(pak, 'rb') as f:
        magic, major, minor, feat, count, _ = struct.unpack('<4sBBHII', f.read(16))
        if magic != b'KPKA' or major != 4 or feat != 0:
            raise ValueError(f'{pak}: unsupported pak {magic} v{major}.{minor} features {feat}')
        data = f.read(count * 48)
    idx = {}
    for i in range(count):
        lo, up, off, zs, size, attr, _ = struct.unpack_from('<IIQQQQQ', data, i * 48)
        idx[(lo, up)] = (pak, off, zs, size, attr & 0xF)
    return idx


def load_all(game_dir):
    paks = [os.path.join(game_dir, 're_chunk_000.pak')]
    patches = sorted(n for n in os.listdir(game_dir) if re.match(r're_chunk_000\.pak\.patch_\d+\.pak$', n))
    paks += [os.path.join(game_dir, n) for n in patches]
    idx = {}
    for p in paks:
        idx.update(read_index(p))  # later patches override
    return idx


def read_entry(e, zd):
    pak, off, zs, size, comp = e
    with open(pak, 'rb') as f:
        f.seek(off)
        raw = f.read(zs)
    if comp == 0:
        return raw
    if comp == 1:
        return zlib.decompress(raw, -15)
    if comp == 2:
        return zd.decompress(raw, max_output_size=size)
    raise ValueError(f'unknown compression {comp}')


def main():
    game_dir, list_file, cmd = sys.argv[1:4]
    idx = load_all(game_dir)
    with open(list_file, encoding='utf-8', errors='replace') as f:
        paths = [l.strip() for l in f if l.strip()]
    if cmd == 'list':
        rx = re.compile(sys.argv[4], re.I)
        for p in paths:
            if rx.search(p):
                e = idx.get(path_key(p))
                if e: print(f'{e[3]:>10} {p}')
        return
    if cmd == 'extract':
        out, rx = sys.argv[4], re.compile(sys.argv[5], re.I)
        zd = zstandard.ZstdDecompressor()
        n = 0
        for p in paths:
            if not rx.search(p):
                continue
            e = idx.get(path_key(p))
            if not e:
                continue
            dst = os.path.join(out, *p.split('/'))
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            with open(dst, 'wb') as f:
                f.write(read_entry(e, zd))
            n += 1
        print(f'extracted {n} files to {out}')
        return
    raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
