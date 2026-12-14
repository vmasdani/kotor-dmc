"""DMC5 .fbxskel.3 reader (bind pose skeleton).

Usage: python dmc5_skel.py <pl0000.fbxskel.3> <out.json>

Header: version u32 (3), 'skln', pad 8, bonesOffs u64, hashTableOffs u64, count u32 (+pad).
Bone entry (64 bytes): nameOffs u64 (UTF-16), hash u32, parent i16, symmetry i16,
position vec4 (meters), rotation quat xyzw, scale vec4. Local transforms.
Output: {"bones": [{name, parent, sym, pos (cm), rot}]}
"""
import json, struct, sys


def wstr(d, p):
    e = p
    while d[e:e + 2] != b'\0\0':
        e += 2
    return d[p:e].decode('utf-16-le')


def main():
    d = open(sys.argv[1], 'rb').read()
    ver, magic = struct.unpack_from('<I4s', d, 0)
    assert magic == b'skln', magic
    boff, _, count = struct.unpack_from('<QQI', d, 16)
    bones = []
    for i in range(count):
        p = boff + 64 * i
        noff, _, parent, sym = struct.unpack_from('<QIhh', d, p)
        pos = struct.unpack_from('<3f', d, p + 16)
        rot = struct.unpack_from('<4f', d, p + 32)
        bones.append({'name': wstr(d, noff), 'parent': parent, 'sym': sym,
                      'pos': [round(v * 100, 4) for v in pos], 'rot': [round(v, 7) for v in rot]})
    json.dump({'bones': bones}, open(sys.argv[2], 'w'), indent=0)
    print(count, 'bones:', ' '.join(f"{i}:{b['name']}({b['parent']})" for i, b in enumerate(bones)))


if __name__ == '__main__':
    main()
