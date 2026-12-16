"""KOTOR audio -> browser-playable files.

Usage: python kotor_audio.py <kotorDir> <extractedSfxDir> <outDir>
       python kotor_audio.py tracks <kotorDir> <outDir> <track,track,...>   (only these music tracks, no manifest)

- Sound effects (extracted from the BIFs by kotor_extract.ps1): PCM WAVs are copied; IMA ADPCM
  WAVs (fmt tag 0x11, which browsers cannot decode) are decoded to 16-bit PCM here.
- Music (streammusic/mus_*.wav): a 58-byte fake WAV header in front of an MP3 stream. The header
  is dropped and the MP3 written as-is. A bgm.json manifest lists the tracks.
"""
import json, os, struct, sys

IMA_STEP = [7, 8, 9, 10, 11, 12, 13, 14, 16, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 55, 60, 66,
            73, 80, 88, 97, 107, 118, 130, 143, 157, 173, 190, 209, 230, 253, 279, 307, 337, 371, 408,
            449, 494, 544, 598, 658, 724, 796, 876, 963, 1060, 1166, 1282, 1411, 1552, 1707, 1878, 2066,
            2272, 2499, 2749, 3024, 3327, 3660, 4026, 4428, 4871, 5358, 5894, 6484, 7132, 7845, 8630,
            9493, 10442, 11487, 12635, 13899, 15289, 16818, 18500, 20350, 22385, 24623, 27086, 29794, 32767]
IMA_IDX = [-1, -1, -1, -1, 2, 4, 6, 8]


def chunks(d):
    p, out = 12, {}
    while p + 8 <= len(d):
        cid, size = d[p:p + 4], struct.unpack_from('<I', d, p + 4)[0]
        out[cid] = d[p + 8:p + 8 + size]
        p += 8 + size + (size & 1)
    return out


def ima_decode(fmt, data):
    ch = struct.unpack_from('<H', fmt, 2)[0]
    block = struct.unpack_from('<H', fmt, 12)[0]
    out = [bytearray() for _ in range(ch)]
    for b in range(0, len(data) - 4 * ch + 1, block):
        blk = data[b:b + block]
        pred, idx = [], []
        for c in range(ch):
            s, i = struct.unpack_from('<hB', blk, 4 * c)
            pred.append(s); idx.append(min(88, i)); out[c] += struct.pack('<h', s)
        p = 4 * ch
        while p + 4 * ch <= len(blk):
            for c in range(ch):
                word = blk[p + 4 * c:p + 4 * c + 4]
                for byte in word:
                    for nib in (byte & 15, byte >> 4):
                        step = IMA_STEP[idx[c]]
                        diff = step >> 3
                        if nib & 1: diff += step >> 2
                        if nib & 2: diff += step >> 1
                        if nib & 4: diff += step
                        pred[c] = max(-32768, min(32767, pred[c] - diff if nib & 8 else pred[c] + diff))
                        idx[c] = max(0, min(88, idx[c] + IMA_IDX[nib & 7]))
                        out[c] += struct.pack('<h', pred[c])
            p += 4 * ch
    n = min(len(o) for o in out) // 2
    pcm = bytearray()
    for i in range(n):
        for c in range(ch):
            pcm += out[c][2 * i:2 * i + 2]
    return ch, struct.unpack_from('<I', fmt, 4)[0], bytes(pcm)


def wav(ch, rate, pcm):
    fmt = struct.pack('<HHIIHH', 1, ch, rate, rate * ch * 2, ch * 2, 16)
    return b'RIFF' + struct.pack('<I', 36 + len(pcm)) + b'WAVEfmt ' + struct.pack('<I', 16) + fmt + b'data' + struct.pack('<I', len(pcm)) + pcm


def mp3(d):
    """a music file without its fake WAV header"""
    return d[58:] if d[58:61] == b'ID3' or d[58] == 0xFF else d


def stingers(kotor, out):
    """KOTOR 1's battle stingers (ambientmusic.2da stinger1: the piece that ends a battle track).
    PCM WAVs in streamsounds behind a 470-byte fake MP3 header; not in bgm.json, the game derives the name"""
    d = os.path.join(kotor, 'streamsounds')
    n = 0
    for f in sorted(os.listdir(d)):
        if f.lower().startswith('mus_sbat_'):
            b = open(os.path.join(d, f), 'rb').read()
            # the Leviathan / Ebon Hawk one is misspelled on disk (sleyhey); its battle track is slehey
            open(os.path.join(out, f.lower().replace('sleyhey', 'slehey')), 'wb').write(b[470:] if b[470:474] == b'RIFF' else b)
            n += 1
    print(n, 'battle stingers ->', out)


def tracks_only(kotor, out, names):
    os.makedirs(out, exist_ok=True)
    names = names.split(',')
    # KOTOR 2 keeps the stinger that ends a battle track next to it
    names += [s for s in (n.replace('mus_bat_', 'mus_sbat_') for n in names if n.startswith('mus_bat_'))
              if os.path.exists(os.path.join(kotor, 'streammusic', s + '.wav'))]
    for n in names:
        d = open(os.path.join(kotor, 'streammusic', n + '.wav'), 'rb').read()
        open(os.path.join(out, n + '.mp3'), 'wb').write(mp3(d))
    print(','.join(names), '->', out)


def main():
    kotor, sfx_in, out = sys.argv[1:4]
    os.makedirs(os.path.join(out, 'sfx'), exist_ok=True)
    os.makedirs(os.path.join(out, 'bgm'), exist_ok=True)
    for n in sorted(os.listdir(sfx_in)):
        d = open(os.path.join(sfx_in, n), 'rb').read()
        c = chunks(d)
        tag = struct.unpack_from('<H', c[b'fmt '], 0)[0]
        if tag == 0x11:
            d = wav(*ima_decode(c[b'fmt '], c[b'data']))
        elif tag != 1:
            print('skip', n, 'fmt', tag); continue
        open(os.path.join(out, 'sfx', n.lower()), 'wb').write(d)
    tracks = []
    mdir = os.path.join(kotor, 'streammusic')
    for n in sorted(os.listdir(mdir)):
        if not n.lower().startswith(('mus_bat_', 'mus_theme_', 'mus_area_')):
            continue
        d = open(os.path.join(mdir, n), 'rb').read()
        body = mp3(d)
        name = n.lower().replace('.wav', '.mp3')
        open(os.path.join(out, 'bgm', name), 'wb').write(body)
        tracks.append(name)
    stingers(kotor, os.path.join(out, 'bgm'))
    json.dump(tracks, open(os.path.join(out, 'bgm.json'), 'w'), indent=0)
    print(len(os.listdir(os.path.join(out, 'sfx'))), 'sfx,', len(tracks), 'music tracks ->', out)


if __name__ == '__main__':
    if sys.argv[1] == 'tracks':
        tracks_only(*sys.argv[2:5])
    elif sys.argv[1] == 'stingers':
        stingers(*sys.argv[2:4])
    else:
        main()
