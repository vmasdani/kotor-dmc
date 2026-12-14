"""Filtered copies of the V (pl0200) motlist dumps for the retarget build (Niman form): drops
taunts, story / cutscene clips, long recovery loops and death sequences, keeps the special clips
the game uses. Clip order inside each set is kept (moves.js V_BINDINGS index the filtered sets).
Usage: python dmc5_v_filter.py <jsonDir with pl0200_<set>.json> <outDir>
"""
import json, os, sys

DROP = {
    'battle': {'DT_Recovery_UpperBody_loop', 'DT_Recovery_loop', 'DT_Recovery_UpperBody', 'DT_Recovery_UpperBody_End',
               'Nightmare_Ride_Cling_loop'},
    'basic': {'Idle_Leave'},
    'damage': {'DM_Kneel_Down_Start', 'DM_Kneel_Down_Loop', 'DM_Kneel_Down_Continue', 'DM_Kneel_Down_GameOver',
               'Damage_Away_Death_toKneel_Down', 'DM_Earthquake_Start', 'DM_Earthquake_loop', 'DM_Earthquake_End',
               'Damage_Vergil_Throw_Stand_Up', 'Damage_collapse', 'Damage_Wall'},
}
KEEP = {'special': {'DT_Start', 'DT_Jump_Fly', 'Vmode_Start', 'Vmode_Start_Air', 'Vmode_End', 'Provoke_1'}}
SETS = ('battle', 'basic', 'move', 'damage', 'special')


def main():
    src, out = sys.argv[1], sys.argv[2]
    os.makedirs(out, exist_ok=True)
    for b in SETS:
        d = json.load(open(os.path.join(src, 'pl0200_%s.json' % b)))

        def ok(c):
            s = c['name'][7:]
            if b in KEEP:
                return s in KEEP[b]
            return s not in DROP.get(b, ())
        d['clips'] = [c for c in d['clips'] if ok(c)]
        d.pop('bones', None)
        json.dump(d, open(os.path.join(out, 'pl0200_%s.json' % b), 'w'), separators=(',', ':'))
        print(b, len(d['clips']))


if __name__ == '__main__':
    main()
