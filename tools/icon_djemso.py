# Form V's picture for the Djem So style (game/js/loadout.js). KOTOR 2's own Form V icon (ifrm_saber05) shows
# Shien: a lightsaber turning blaster bolts aside. Djem So is the same form against blades, all strength, so
# the bolts are taken out and the arc of a heavy swing is drawn in their place, in the icon's own colours.
# Usage: python icon_djemso.py <ui dir>     (reads ifrm_saber05.png there, writes ifrm_djemso.png)
# Built from your own install; the files stay on this machine.
import math, os, struct, sys, zlib


def read_png(path):
    d = open(path, 'rb').read()
    i, idat = 8, b''
    while i < len(d):
        n, t = struct.unpack('>I4s', d[i:i + 8])
        c = d[i + 8:i + 8 + n]
        if t == b'IHDR': w, h, _, ct = struct.unpack('>IIBB', c[:10])
        if t == b'IDAT': idat += c
        i += 12 + n
    raw, bpp = zlib.decompress(idat), {2: 3, 6: 4}[ct]
    st, rows, prev, p = w * bpp, [], bytearray(w * bpp), 0
    for _ in range(h):
        f, row = raw[p], bytearray(raw[p + 1:p + 1 + st])
        p += 1 + st
        for x in range(st):
            a = row[x - bpp] if x >= bpp else 0
            b, c = prev[x], prev[x - bpp] if x >= bpp else 0
            if f == 1: row[x] = (row[x] + a) & 255
            elif f == 2: row[x] = (row[x] + b) & 255
            elif f == 3: row[x] = (row[x] + (a + b) // 2) & 255
            elif f == 4:
                pa, pb, pc = abs(b - c), abs(a - c), abs(a + b - 2 * c)
                row[x] = (row[x] + (a if pa <= pb and pa <= pc else b if pb <= pc else c)) & 255
        prev = row
        rows.append([tuple(row[x * bpp:x * bpp + bpp]) + ((255,) if bpp == 3 else ()) for x in range(w)])
    return rows


def write_png(path, rows):
    h, w = len(rows), len(rows[0])
    raw = b''.join(b'\0' + bytes(v for px in r for v in px) for r in rows)
    chunk = lambda t, c: struct.pack('>I', len(c)) + t + c + struct.pack('>I', zlib.crc32(t + c))
    open(path, 'wb').write(b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 6, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(raw, 9)) + chunk(b'IEND', b''))


def main(ui):
    rows = read_png(os.path.join(ui, 'ifrm_saber05.png'))[::-1]  # stored bottom row first: worked on upright
    if len(rows) != 32 or len(rows[0]) != 32: sys.exit('ifrm_saber05.png: not the 32 x 32 icon')
    # the icon's own gold, brightest to darkest
    lit = sorted((p for r in rows for p in r if p[3] > 200), key=lambda p: -sum(p[:3]))
    hi, mid, lo = lit[len(lit) // 20], lit[len(lit) * 3 // 10], lit[len(lit) * 11 // 20]
    # keep the lightsaber (it runs from the top left to the hilt at the bottom right), drop the bolts left of it
    for y in range(32):
        edge = 10 + (y - 2) * 0.72 - (5 if y >= 20 else 3)
        for x in range(32):
            if x < edge: rows[y][x] = (0, 0, 0, 0)
    # the blow: the arc of a heavy swing behind the blade, thick in the middle and thinning to both ends,
    # with two short speed lines under it; dark-edged like the blade
    cov = [[0] * 32 for _ in range(32)]
    heat = [[0.0] * 32 for _ in range(32)]
    for y in range(32):
        for x in range(32):
            for sy in range(3):                                       # 3 x 3 samples: soft edges
                for sx in range(3):
                    px, py = x + (sx + 0.5) / 3, y + (sy + 0.5) / 3
                    arc = math.hypot(px - 21.0, py - 11.0) <= 16.5 and math.hypot(px - 23.6, py - 9.4) > 16.9
                    lines = any(abs((py - y0) - (px - x0) * 0.72) < 0.75 and x0 <= px <= x0 + n for x0, y0, n in ((3.0, 24.0, 5.0), (7.5, 27.0, 4.0)))
                    cov[y][x] += arc or lines
            heat[y][x] = max(0.0, 1 - math.hypot(x + 0.5 - 7.0, y + 0.5 - 17.0) / 11.0)
    edge_c = (lo[0] // 4, lo[1] // 5, lo[2] // 5)
    for y in range(32):
        blade = 10 + (y - 2) * 0.72 - (5 if y >= 20 else 3)
        for x in range(32):
            if rows[y][x][3] or x >= blade - 1: continue
            if cov[y][x] >= 4:
                c = hi if heat[y][x] > 0.5 else mid if heat[y][x] > 0.15 else lo
                rows[y][x] = (c[0], c[1], c[2], 255)
            elif any(cov[j][i] >= 4 for j in range(max(0, y - 1), min(32, y + 2)) for i in range(max(0, x - 1), min(32, x + 2))):
                rows[y][x] = edge_c + (230,)
    write_png(os.path.join(ui, 'ifrm_djemso.png'), rows[::-1])
    print('ifrm_djemso.png ->', ui)


if __name__ == '__main__':
    main(sys.argv[1])
