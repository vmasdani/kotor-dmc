"""Which KOTOR 2 files the campaigns use, read from the campaign scripts themselves.

  python kotor_needs.py <kotor2 dir> <campaign.js;more.js>

Prints four lines of comma separated names: areas, models, textures, battle music. Every quoted name in
the scripts ('k2/n_duros', 'n_duros04', ...) that the install has as a model or a texture counts, so
setup.ps1 needs no hand-kept lists. Weapons (w_...) come from KOTOR 1 and are left out.
"""
import os, re, struct, sys


def key_names(path, restype):
    """resource names of one type in chitin.key"""
    d = open(path, 'rb').read()
    _, n, _, off = struct.unpack_from('<4I', d, 8)
    out = set()
    for i in range(n):
        name, t = struct.unpack_from('<16sH', d, off + 22 * i)
        if t == restype:
            out.add(name.rstrip(b'\0').decode('latin1').lower())
    return out


def erf_names(path):
    """resource names in an ERF (texture pack)"""
    d = open(path, 'rb').read(160)
    n, _, keys = struct.unpack_from('<I', d, 16)[0], 0, struct.unpack_from('<I', d, 24)[0]
    with open(path, 'rb') as f:
        f.seek(keys)
        b = f.read(24 * n)
    return {b[24 * i:24 * i + 16].rstrip(b'\0').decode('latin1').lower() for i in range(n)}


def main():
    game, scripts = sys.argv[1:3]
    js = '\n'.join(open(p, encoding='utf-8').read() for p in scripts.split(';'))
    # an area named in a part (map: 'k2/101per'), or anywhere as a quoted area name (the Bloody Palace's tables).
    # Only names the game has a module for: conversations look the same ('k2/201bay'), and setup stopped on one
    mods = os.path.join(game, next(f for f in os.listdir(game) if f.lower() == 'modules'))
    have_mod = {os.path.splitext(f)[0].lower() for f in os.listdir(mods) if f.lower().endswith('.rim')}
    quoted = {m for m in re.findall(r"'k2/(\d{3}[a-z]{3})'", js) if m in have_mod}
    areas = sorted(set(re.findall(r"map: 'k2/(\w+)'", js)) | quoted)
    words = {w.lower() for w in re.findall(r"'(?:k2/)?([A-Za-z]\w{2,15})'", js) if not w.lower().startswith('w_')}
    models = words & key_names(os.path.join(game, 'chitin.key'), 2002)
    packs = os.path.join(game, 'TexturePacks')
    have = erf_names(os.path.join(packs, next(f for f in os.listdir(packs) if f.lower() == 'swpc_tex_tpa.erf')))
    # robe colours: loadout.js puts the names together (robe('12') -> pfbi12)
    tex = words & have | {n for n in have if re.match(r'pfb[in]\d\d$', n)}
    music = set(re.findall(r"k2/(mus_\w+)\.mp3", js)) | {'mus_sion'}  # mus_sion: the main menu
    for s in (areas, sorted(models - set(areas)), sorted(tex), sorted(music)):
        print(','.join(s) or '-')


if __name__ == '__main__':
    main()
