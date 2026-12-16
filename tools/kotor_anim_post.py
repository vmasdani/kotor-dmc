"""Post-steps for KOTOR animation exports (kotor_anim.ps1 export).
Usage:
  python kotor_anim_post.py merge  <exportDir> <assetsKotorDir>
      anim_male.json   = s_male02 + s_male01 clips
      anim_female.json = s_female03 + s_female02 + s_female01 + s_male02 + s_male01 clips (male fills what the
                         female supermodels lack: combo swings, Force casts)
      (first model in the chain wins for a clip name)
  python kotor_anim_post.py rancor <rancor_raw.json> <out anim_rancor.json>
      renames the rancor's c-prefixed clips to the names the Fighter AI plays (boss.js)
"""
import json, os, sys

CHAINS = (('anim_male', ['s_male02', 's_male01']), ('anim_female', ['s_female03', 's_female02', 's_female01', 's_male02', 's_male01']))
RANCOR = {'cwalk': 'walk', 'crun': 'run', 'cpause1': 'pause1', 'cpause2': 'pause2', 'cdamages': 'c2d2',
          'cspasm': 'g1y1', 'cdodgeg': 'g1z1', 'cdie': 'die', 'cdead': 'dead'}


def merge(src, out):
    for name, chain in CHAINS:
        got = {}
        for m in chain:
            for a in json.load(open(os.path.join(src, m + '.json')))['anims']:
                got.setdefault(a['name'], a)
        json.dump({'super': None, 'anims': list(got.values())}, open(os.path.join(out, name + '.json'), 'w'), separators=(',', ':'))
        print(name, len(got))


def rancor(src, out):
    d = json.load(open(src))
    for a in d['anims']:
        a['name'] = RANCOR.get(a['name'], a['name'])
    # gun turrets have no idle clip of their own: their ready pose
    if not any(a['name'] == 'pause1' for a in d['anims']):
        d['anims'] += [{**a, 'name': 'pause1'} for a in d['anims'] if a['name'] == 'creadyr']
    json.dump(d, open(out, 'w'), separators=(',', ':'))
    print('anim_rancor', len(d['anims']))


if __name__ == '__main__':
    # creature: any c-prefixed creature rig (war droid, ...): same renames as the rancor
    {'merge': merge, 'rancor': rancor, 'creature': rancor}[sys.argv[1]](sys.argv[2], sys.argv[3])
