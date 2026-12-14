"""DMC5 (RE Engine) motlist (.motlist.85, mot v65) reader.

Usage:
  python dmc5_mot.py info <file.motlist.85>              bone list + clip list
  python dmc5_mot.py dump <file.motlist.85> <out.json>   all clips, tracks by bone name

Layout (after alphaZomega's fmt_RE_MESH.py Noesis plugin, used as reference):
 motlist: version u32, 'mlst', pad u64, pointersOffs u64, motionIDsOffs u64, nameOffs u64,
          pad u64, count u32; pointers = count u64 absolute offsets of 'mot ' blocks.
 mot (offsets relative to the mot start): version u32 (65), 'mot ', ukn u32, size u32,
          offsToBoneHdrOffs u64, boneClipHdrOffs u64, pad 8, jmapOffs u64, clipFileOffs u64,
          pad 16, exDataOffs u64, nameOffs u64, frameCount f32, blending f32, f32, f32,
          boneCount u16, boneClipCount u16, clipCount u8, ukn u8, frameRate u16, ...
 bone header (80 bytes): nameOffs u64, parentOffs u64, child/sibling 16, pos vec4, rot quat
          (xyzw), index u32, hash u32. Hash = murmur3(seed 0xFFFFFFFF) of UTF-16LE name.
 bone clip header (24 bytes): boneIndex u16, trackFlags u16 (1 pos, 2 rot, 4 scale),
          boneHash u32, pad 8, trackHeaderOffs u64.
 track (40 bytes): flags u32 (key time size = flags >> 20: 2 u8, 5 u32, else u16;
          value compression = flags & 0xFF000), keyCount u32, frameRate u32, maxFrame f32,
          frameIndOffs u64, frameDataOffs u64, unpackDataOffs u64 (max vec4, min vec4).
Translations are in meters; output converts to cm. Quaternions are xyzw, local.
"""
import json, math, struct, sys
import mmh3


def bits3(v, n):
    lim = (1 << n) - 1
    return ((v & lim) / lim, ((v >> n) & lim) / lim, ((v >> 2 * n) & lim) / lim)


def quat3(x, y, z):
    w = 1.0 - (x * x + y * y + z * z)
    return (x, y, z, math.sqrt(w) if w > 0 else 0.0)


class Reader:
    def __init__(self, data, base=0):
        self.d, self.b = data, base

    def u(self, fmt, off):
        return struct.unpack_from('<' + fmt, self.d, self.b + off)

    def wstr(self, off):
        p = self.b + off
        e = p
        while self.d[e:e + 2] != b'\0\0':
            e += 2
        return self.d[p:e].decode('utf-16-le')


def read_vec(r, p, comp, mx, mn):
    """Translation / scale key: returns (vec3, bytes consumed)."""
    if comp == 0x00000: return r.u('3f', p), 12
    if comp == 0x20000:
        x, y, z = bits3(r.u('H', p)[0], 5)
        return (mx[0] * x + mn[0], mx[1] * y + mn[2], mx[1] * z + mn[2]), 2  # v65 quirk kept from reference
    if comp == 0x24000:
        v = mx[0] * r.u('H', p)[0] / 65535 + mn[0]; return (v, v, v), 2
    if comp == 0x44000:
        v = mx[0] * r.u('f', p)[0] + mn[0]; return (v, v, v), 4
    if comp in (0x40000, 0x30000):
        x, y, z = bits3(r.u('I', p)[0], 10)
        return (mx[0] * x + mn[0], mx[1] * y + mn[1], mx[2] * z + mn[2]), 4
    if comp == 0x70000:
        x, y, z = bits3(r.u('Q', p)[0], 21)
        return (mx[0] * x + mn[0], mx[1] * y + mn[1], mx[2] * z + mn[2]), 8
    if comp == 0x31000: return (r.u('f', p)[0], mx[1], mx[2]), 4
    if comp == 0x32000: return (mx[0], r.u('f', p)[0], mx[2]), 4
    if comp == 0x33000: return (mx[0], mx[1], r.u('f', p)[0]), 4
    if comp == 0x21000: return (mx[0] * r.u('H', p)[0] / 65535 + mx[1], mx[2], mx[3]), 2
    if comp == 0x22000: return (mx[1], mx[0] * r.u('H', p)[0] / 65535 + mx[2], mx[3]), 2
    if comp == 0x23000: return (mx[1], mx[2], mx[0] * r.u('H', p)[0] / 65535 + mx[3]), 2
    raise ValueError('vec compression %x' % comp)


def read_rot(r, p, comp, mx, mn):
    if comp == 0x00000: return r.u('4f', p), 16
    if comp in (0xB0000, 0xC0000): return quat3(*r.u('3f', p)), 12
    if comp == 0x20000:
        x, y, z = bits3(r.u('H', p)[0], 5)
        return quat3(mx[0] * x + mn[0], mx[1] * y + mn[1], mx[2] * z + mn[2]), 2
    if comp == 0x21000: return quat3(mx[0] * r.u('H', p)[0] / 65535 + mx[1], 0, 0), 2
    if comp == 0x22000: return quat3(0, mx[0] * r.u('H', p)[0] / 65535 + mx[1], 0), 2
    if comp == 0x23000: return quat3(0, 0, mx[0] * r.u('H', p)[0] / 65535 + mx[1]), 2
    if comp in (0x30000, 0x40000):
        x, y, z = bits3(r.u('I', p)[0], 10)
        return quat3(mx[0] * x + mn[0], mx[1] * y + mn[1], mx[2] * z + mn[2]), 4
    if comp in (0x31000, 0x41000): return quat3(r.u('f', p)[0], 0, 0), 4
    if comp in (0x32000, 0x42000): return quat3(0, r.u('f', p)[0], 0), 4
    if comp in (0x33000, 0x43000): return quat3(0, 0, r.u('f', p)[0]), 4
    if comp == 0x50000:
        a, b, c = r.u('3H', p)
        return quat3(mx[0] * a / 65535 + mn[0], mx[1] * b / 65535 + mn[1], mx[2] * c / 65535 + mn[2]), 6
    if comp == 0x70000:
        x, y, z = bits3(r.u('Q', p)[0], 21)
        return quat3(mx[0] * x + mn[0], mx[1] * y + mn[1], mx[2] * z + mn[2]), 8
    raise ValueError('rot compression %x' % comp)


class Mot:
    def __init__(self, data, base):
        r = self.r = Reader(data, base)
        self.version = r.u('I', 0)[0]
        self.offs_bone_hdr, self.clip_hdr = r.u('QQ', 16)
        self.name = r.wstr(r.u('Q', 80)[0])
        self.frames, self.blending = r.u('2f', 88)
        self.bone_count, self.clip_count = r.u('2H', 104)
        self.fps = r.u('H', 110)[0]

    def bone_headers(self):
        if not self.offs_bone_hdr:
            return None
        off, count = self.r.u('QQ', self.offs_bone_hdr)
        if not off or count != self.bone_count:
            return None
        out = []
        for i in range(count):
            p = off + 80 * i
            name_off, parent_off = self.r.u('QQ', p)
            pos = self.r.u('3f', p + 32)
            rot = self.r.u('4f', p + 48)
            out.append({'name': self.r.wstr(name_off), 'parent': (parent_off - off) // 80 if parent_off else -1,
                        'pos': [v * 100 for v in pos], 'rot': list(rot)})
        return out

    def tracks(self):
        """{boneHash: {'pos': [[t,x,y,z]], 'rot': [[t,x,y,z,w]], 'scl': ...}}"""
        r = self.r
        out = {}
        for i in range(self.clip_count):
            p = self.clip_hdr + 24 * i
            _, tflags, bhash = r.u('HHI', p)
            th = r.u('Q', p + 16)[0]
            entry = {}
            for t, kind in enumerate(('pos', 'rot', 'scl')):
                if not tflags & (1 << t):
                    continue
                flags, nkeys, _, _ = r.u('IIIf', th)
                ind_off, data_off, unpack_off = r.u('3Q', th + 16)
                th += 40
                ksz = flags >> 20
                kfmt, kbytes = ('B', 1) if ksz == 2 else ('I', 4) if ksz == 5 else ('H', 2)
                times = [r.u(kfmt, ind_off + k * kbytes)[0] if ind_off else 0 for k in range(nkeys)]
                mx = mn = (0, 0, 0, 0)
                if unpack_off:
                    mx, mn = r.u('4f', unpack_off), r.u('4f', unpack_off + 16)
                comp = flags & 0xFF000
                keys, q = [], data_off
                for k in range(nkeys):
                    if kind == 'rot':
                        v, n = read_rot(r, q, comp, mx, mn)
                    else:
                        v, n = read_vec(r, q, comp, mx, mn)
                        if kind == 'pos':
                            v = [c * 100 for c in v]
                    q += n
                    keys.append([times[k]] + [round(c, 6) for c in v])
                entry[kind] = keys
            out[bhash] = entry
        return out


def bone_hash(name):
    return mmh3.hash(name.encode('utf-16-le'), 0xFFFFFFFF, signed=False)


def load(path):
    data = open(path, 'rb').read()
    r = Reader(data)
    ptrs_off = r.u('Q', 16)[0]
    name = r.wstr(r.u('Q', 32)[0])
    count = r.u('I', 48)[0]
    mots, seen = [], set()
    for i in range(count):
        a = r.u('Q', ptrs_off + 8 * i)[0]
        if a and a not in seen and data[a + 4:a + 8] == b'mot ':
            seen.add(a)
            mots.append(Mot(data, a))
    return name, mots


def main():
    cmd, path = sys.argv[1], sys.argv[2]
    name, mots = load(path)
    bones = next((b for b in (m.bone_headers() for m in mots) if b), [])
    if cmd == 'info':
        print(name, len(mots), 'mots, versions', sorted({m.version for m in mots}), ',', len(bones), 'bones')
        print(' '.join(f"{i}:{b['name']}({b['parent']})" for i, b in enumerate(bones)))
        for i, m in enumerate(mots):
            print(f'  {i:3} {m.name:40} {m.frames:7.1f}f @{m.fps}  clips {m.clip_count}')
        return
    if cmd == 'dump':
        by_hash = {bone_hash(b['name']): b['name'] for b in bones}
        clips, unknown = [], set()
        for m in mots:
            tr = {}
            for h, e in m.tracks().items():
                n = by_hash.get(h)
                if n is None:
                    unknown.add(h)
                    continue
                tr[n] = e
            clips.append({'name': m.name, 'frames': m.frames, 'fps': m.fps, 'tracks': tr})
        json.dump({'name': name, 'bones': bones, 'clips': clips}, open(sys.argv[3], 'w'), separators=(',', ':'))
        print(f'{len(clips)} clips -> {sys.argv[3]}; tracks on unknown bone hashes: {len(unknown)}')
        return
    raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
