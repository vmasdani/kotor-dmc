# KOTOR GFF (utc/uti/git/are/...) reader -> Python dicts / JSON.
# Usage: python kotor_gff.py <file> [field.path ...]   (no paths: dump everything as JSON)
# Personal use only: reads locally extracted game files.
import json, struct, sys


def read_gff(path):
    d = open(path, 'rb').read()
    (so, sc, fo, fc, lo, lc, fdo, fdc, fio, fic, lio, lic) = struct.unpack_from('<12I', d, 8)
    labels = [d[lo + 16 * i:lo + 16 * i + 16].split(b'\0')[0].decode('latin1') for i in range(lc)]

    def field(i):
        t, li, v = struct.unpack_from('<3I', d, fo + 12 * i)
        raw = d[fo + 12 * i + 8:fo + 12 * i + 12]
        if t in (0, 1, 2, 3, 4, 5):
            val = struct.unpack('<' + 'BbHhIi'[t], raw[:struct.calcsize('BbHhIi'[t])])[0]
        elif t == 8:
            val = struct.unpack('<f', raw)[0]
        elif t in (6, 7):
            val = struct.unpack_from('<Q' if t == 6 else '<q', d, fdo + v)[0]
        elif t == 9:
            val = struct.unpack_from('<d', d, fdo + v)[0]
        elif t == 10:
            n = struct.unpack_from('<I', d, fdo + v)[0]
            val = d[fdo + v + 4:fdo + v + 4 + n].decode('latin1')
        elif t == 11:
            n = d[fdo + v]
            val = d[fdo + v + 1:fdo + v + 1 + n].decode('latin1')
        elif t == 12:
            _, ref, cnt = struct.unpack_from('<IiI', d, fdo + v)
            p, subs = fdo + v + 12, {}
            for _ in range(cnt):
                sid, n = struct.unpack_from('<iI', d, p)
                subs[sid] = d[p + 8:p + 8 + n].decode('latin1'); p += 8 + n
            val = {'strref': ref, 'str': subs}
        elif t == 13:
            n = struct.unpack_from('<I', d, fdo + v)[0]
            val = d[fdo + v + 4:fdo + v + 4 + n].hex()
        elif t == 14:
            val = struct_(v)
        elif t == 15:
            n = struct.unpack_from('<I', d, lio + v)[0]
            val = [struct_(j) for j in struct.unpack_from('<%dI' % n, d, lio + v + 4)]
        elif t == 16:  # orientation (4 floats) / 17 vector (3 floats)
            val = list(struct.unpack_from('<4f', d, fdo + v))
        elif t == 17:
            val = list(struct.unpack_from('<3f', d, fdo + v))
        else:
            val = None
        return labels[li], val

    def struct_(i):
        t, v, n = struct.unpack_from('<3I', d, so + 12 * i)
        idx = [v] if n == 1 else list(struct.unpack_from('<%dI' % n, d, fio + v)) if n else []
        out = {'__type': t}
        for k, val in map(field, idx):
            out[k] = val
        return out

    return struct_(0)


def get(o, path):
    for p in path.split('.'):
        o = o[int(p)] if isinstance(o, list) else o.get(p)
        if o is None:
            return None
    return o


if __name__ == '__main__':
    g = read_gff(sys.argv[1])
    if len(sys.argv) > 2:
        for p in sys.argv[2:]:
            print(p, '=', json.dumps(get(g, p)))
    else:
        print(json.dumps(g, indent=1))
