"""Principal axes of a DMC5 mesh (.mesh.1808282334) in its own local space.

Usage: python dmc5_meshaxes.py <file.mesh.1808282334>...

Reads only vertex positions (after alphaZomega's fmt_RE_MESH.py, mesh version 1 / DMC5):
vertex buffer header offset at 80 -> [vertElemHdrOffs u64, vertBuffOffs u64, faceBuffOffs u64,
vertBuffSize u32, faceBuffSize u32, elemCountA u16, elemCountB u16, ...]; element headers are
[type u16, size u16, offset u32] (type 0 = position, float3, 12 bytes per vertex).
Weapons attach to the hand's weapon joint with their mesh origin, so these axes are the weapon's
axes in that joint's frame. Prints bounds (cm) and the extent along each axis.
"""
import struct, sys
import numpy as np


def positions(path):
    d = open(path, 'rb').read()
    vbh = struct.unpack_from('<Q', d, 80)[0]
    elem_off, vb_off = struct.unpack_from('<QQ', d, vbh)
    vb_size = struct.unpack_from('<I', d, vbh + 24)[0]
    count_b = struct.unpack_from('<H', d, vbh + 34)[0]
    elems = [struct.unpack_from('<HHI', d, elem_off + 8 * i) for i in range(count_b)]
    pos = next(e for e in elems if e[0] == 0)
    starts = sorted(e[2] for e in elems if e[2] > pos[2])
    end = starts[0] if starts else vb_size
    n = (end - pos[2]) // 12
    return np.frombuffer(d, '<f4', n * 3, vb_off + pos[2]).reshape(n, 3) * 100  # cm


def main():
  for p in sys.argv[1:]:
    v = positions(p)
    lo, hi = v.min(0), v.max(0)
    c = v - v.mean(0)
    w, vec = np.linalg.eigh(c.T @ c)
    main = vec[:, -1]
    # orient the main axis toward the far end (the blade tip / muzzle side)
    proj = v @ main
    if abs(proj.min()) > abs(proj.max()): main = -main
    print(p.split('\\')[-1], f'{len(v)} verts, bounds {np.round(lo, 1)} .. {np.round(hi, 1)}')
    print('   main axis', np.round(main, 3), ' 2nd', np.round(vec[:, -2], 3), ' 3rd', np.round(vec[:, 0], 3))


if __name__ == '__main__':
    main()
