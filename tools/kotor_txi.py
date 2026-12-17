# KOTOR texture flags from their TXI text (embedded at the end of a .tpc, or a .txi file next to
# a .tga): which textures keep an environment / bump map mask in their alpha channel (drawn
# opaque), which are blended additively, and which are flipbooks (proceduretype cycle: a grid of
# frames, [columns, rows, frames per second]). Every other texture with an alpha channel uses it as
# transparency: scorch-mark decals, grates, foliage. The game reads the manifest (world.js).
#
# Usage: python kotor_txi.py <extracted dir> <out.json>
# Textures under <extracted dir>/kotor2 (the KOTOR 2 install) are listed as k2/<name>.
# Personal use only: reads locally extracted game files.
import json, os, re, sys

MASK = re.compile(rb'^\s*(envmaptexture|bumpyshinytexture|bumpmaptexture)\b', re.I | re.M)
CYCLE = re.compile(rb'^\s*proceduretype\s+cycle\b', re.I | re.M)
ADD = re.compile(rb'^\s*blending\s+additive\b', re.I | re.M)


def number(t, key, default):
    m = re.search(rb'^\s*' + key + rb'\s+([\d.]+)', t, re.I | re.M)
    return float(m.group(1)) if m else default


def txi_of(path):
    d = open(path, 'rb').read()
    if path.lower().endswith('.txi'):
        return d
    # .tpc: the TXI is plain text after the pixel data; the last few hundred bytes hold it
    tail = d[-2048:]
    m = re.findall(rb'[\x20-\x7e\r\n\t]{4,}', tail)
    return b'\n'.join(m)


def main(root, out):
    mask, add, cycle = set(), set(), {}
    for dp, _, fs in os.walk(root):
        pre = 'k2/' if os.path.relpath(dp, root).replace('\\', '/').split('/')[0] == 'kotor2' else ''
        for f in fs:
            n, ext = os.path.splitext(f)
            if ext.lower() not in ('.tpc', '.txi'):
                continue
            t = txi_of(os.path.join(dp, f))
            if MASK.search(t):
                mask.add(pre + n.lower())
            if ADD.search(t):
                add.add(pre + n.lower())
            if CYCLE.search(t):
                cycle[pre + n.lower()] = [int(number(t, b'numx', 1)), int(number(t, b'numy', 1)), number(t, b'fps', 8)]
    json.dump({'mask': sorted(mask), 'additive': sorted(add), 'cycle': cycle}, open(out, 'w'), separators=(',', ':'))
    print('%s: %d with an alpha mask, %d additive, %d flipbooks' % (os.path.basename(out), len(mask), len(add), len(cycle)))


if __name__ == '__main__':
    main(*sys.argv[1:3])
