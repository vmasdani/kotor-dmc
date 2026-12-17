"""Shii-Cho's staff clips: the battle stance and the pole (Bo staff) moves of Dante's King Cerberus,
put into one bank. The ice nunchaku and three-section-staff clips are left out.

Usage: python dmc5_staff_filter.py <folder of dumped json> <out folder>   -> pl0100_staff.json
The order here is the clip number in game/js/moves.js (STAFF_BINDINGS): only append.
"""
import json, os, sys

PICK = [('cerberus', 'Cbs_Idle_Battle')] + [('cerberus_skill', n) for n in (
    'Cbs_Skill_PoleComboA_1', 'Cbs_Skill_PoleComboA_2', 'Cbs_Skill_PoleComboA_3',
    'Cbs_Skill_PoleComboB_1', 'Cbs_Skill_PoleComboB_2', 'Cbs_Skill_PoleComboB_3', 'Cbs_Skill_PoleComboB_fin',
    'Cbs_Flame_Whirlwind_Club_Start', 'Cbs_Flame_Whirlwind_Club_loop', 'Cbs_Flame_Whirlwind_Club_Finish',
    'Cbs_Rush_Kick', 'Cbs_Skill_PoleDance_Fly', 'Cbs_Skill_PoleDance_loop_Fly', 'Cbs_Skill_PoleDance_Finish',
    'Cbs_Skill_Swing_Fly', 'Cbs_Skill_Revolver_Start', 'Cbs_Skill_Revolver_Fly_loop', 'Cbs_Skill_Revolver_Finish')]

src, dst = sys.argv[1:3]
os.makedirs(dst, exist_ok=True)
sets = {s: json.load(open(os.path.join(src, f'pl0100_{s}.json'))) for s in ('cerberus', 'cerberus_skill')}
out = dict(sets['cerberus_skill'])
out['name'] = 'pl0100_staff'
out['clips'] = []
for s, name in PICK:
    hit = [c for c in sets[s]['clips'] if c['name'].lower() == f'pl0100_{name}'.lower()]
    if len(hit) != 1:
        sys.exit(f'{s}: clip {name} found {len(hit)} times')
    out['clips'].append(hit[0])
json.dump(out, open(os.path.join(dst, 'pl0100_staff.json'), 'w'))
print(len(out['clips']), 'staff clips ->', dst)
