"""Filtered copies of the Vergil (pl0800) motlist dumps for the retarget build: drops cutscene,
taunt and Beowulf clips, keeps only the special clips the game uses.
Usage: python dmc5_vergil_filter.py <jsonDir with pl0800_<set>.json> <outDir>
"""
import json, os, sys

DROP = {
    'basic': {'Idle_survey'},
    'damage': {'Damage_Kneel_Down_Start', 'Damage_Kneel_Down_Loop', 'Damage_Kneel_Down_Continue',
               'Damage_Kneel_Down_GameOver', 'Damage_Away_Death_toKneel_Down', 'Damage_Earthquake_Start',
               'Damage_Earthquake_Loop', 'Damage_Earthquake_End'},
}
KEEP = {'special': {'DT_Start', 'DT_End', 'DT_Jump_Fly', 'Doppelgenger', 'Doppelgenger_Air', 'Provoke_1'}}
SETS = ('basic', 'move', 'yamato', 'forceedge', 'damage', 'special')


def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for b in SETS:
        d = json.load(open(os.path.join(src, 'pl0800_%s.json' % b)))

        def ok(c):
            s = c['name'][7:]
            if b in KEEP:
                return s in KEEP[b]
            if s.startswith('BW_'):  # Beowulf: not in this mod
                return False
            return s not in DROP.get(b, ())
        d['clips'] = [c for c in d['clips'] if ok(c)]
        d.pop('bones', None)
        json.dump(d, open(os.path.join(out, 'pl0800_%s.json' % b), 'w'), separators=(',', ':'))
        print(b, len(d['clips']))


if __name__ == '__main__':
    main()
