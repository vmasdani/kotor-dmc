"""The game's base skeleton, built from DMC5 Nero's bind pose (no DMC4 data needed).

Usage: python dmc5_base_skel.py <pl0000_skel.json (dmc5_skel.py)> <out nero_base.json>

The game (anim.js, stick.js, kotor.js NERO_TO_KOTOR, player.js overlays) addresses bones by a
fixed 75-index layout: 0 hips, 1-4 spine/neck/head, 5-31 right arm (hand 8, fingers 9-25, weapon
mount 28), 32-56 left arm (the mirror of 5-28 at +27, mount 55), 57 back weapon slot, 58 leg root,
59-66 right leg, 67-74 left leg. This tool fills that layout with DMC5's own bones: every index
takes the bind transform of a DMC5 bone (helpers without a DMC5 twin sit on a related bone).
Because the rest pose IS DMC5's, dmc5_retarget.py copies DMC5 rotations exactly.

The whole skeleton is scaled so the hips stand at HIP_CM (the game's tuning: root motion, jump
heights and hit ranges were balanced at that size).

Output: {"bones": [{id, parent, mirror, pos (cm), rot (xyzw)}], "banks": {}} (local transforms,
character faces +Z, +X = left), the format nero_anim.json used to have.
"""
import json, os, sys
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from dmc5_retarget import Source, qmul, qinv, qrot

HIP_CM = 122.0


def layout():
    """[(parent, dmc5 bone)] for the 75 indices"""
    L = [None] * 75
    L[0] = (-1, 'Hip'); L[1] = (0, 'Stomach'); L[2] = (1, 'Chest'); L[3] = (2, 'Neck'); L[4] = (3, 'Head')
    for b, s in ((5, 'R_'), (32, 'L_')):
        L[b] = (2, s + 'Shoulder'); L[b + 1] = (b, s + 'UpperArm'); L[b + 2] = (b + 1, s + 'Forearm'); L[b + 3] = (b + 2, s + 'Hand')
        h = b + 3
        L[b + 4] = (h, s + 'Thumb1'); L[b + 5] = (b + 4, s + 'Thumb2'); L[b + 6] = (b + 5, s + 'Thumb3')
        L[b + 7] = (h, s + 'IndexF1'); L[b + 8] = (b + 7, s + 'IndexF2'); L[b + 9] = (b + 8, s + 'IndexF3')
        L[b + 10] = (h, s + 'MiddleF1'); L[b + 11] = (b + 10, s + 'MiddleF2'); L[b + 12] = (b + 11, s + 'MiddleF3')
        L[b + 13] = (h, s + 'Palm')
        L[b + 14] = (b + 13, s + 'RingF1'); L[b + 15] = (b + 14, s + 'RingF2'); L[b + 16] = (b + 15, s + 'RingF3')
        L[b + 17] = (b + 13, s + 'PinkyF1'); L[b + 18] = (b + 17, s + 'PinkyF2'); L[b + 19] = (b + 18, s + 'PinkyF3')
        L[b + 20] = (h, s + 'Palm')               # hand helper
        L[b + 21] = (b + 2, s + 'Forearm')        # forearm twist helper
        L[b + 22] = (b + 2, s + 'Hand')           # weapon mount's parent
        L[b + 23] = (b + 22, s + 'WeaponHand')    # weapon mount (28 / 55)
    L[29] = (7, 'R_Forearm'); L[30] = (7, 'R_Hand'); L[31] = (6, 'R_UpperArm')   # right-arm helpers
    L[56] = (33, 'L_UpperArm')
    L[57] = (2, 'WeaponConst')                    # sword on the back
    L[58] = (0, 'Hip')                            # leg root
    for b, s in ((59, 'R_'), (67, 'L_')):
        L[b] = (58, s + 'Thigh'); L[b + 1] = (b, s + 'Shin'); L[b + 2] = (b + 1, s + 'Foot'); L[b + 3] = (b + 2, s + 'Toe')
        L[b + 4] = (b + 1, s + 'Foot'); L[b + 5] = (b + 1, s + 'Shin'); L[b + 6] = (b, s + 'Thigh'); L[b + 7] = (b, s + 'Thigh')
    return L


def bone_id(i):
    """the original joint ids (stick.js: 100-149 = fingers, >= 150 = helper joints, not drawn)"""
    if i <= 8: return i
    if 9 <= i <= 24: return 91 + i            # right fingers 100-115
    if 32 <= i <= 35: return i - 23           # left arm 9-12
    if 36 <= i <= 51: return 80 + i           # left fingers 116-131
    if 58 <= i <= 62: return i - 45           # leg root 13, right leg 14-17
    if 67 <= i <= 70: return i - 49           # left leg 18-21
    return {25: 150, 26: 201, 27: 202, 28: 203, 29: 153, 30: 154, 31: 200, 52: 151, 53: 205, 54: 206,
            55: 207, 56: 204, 57: 152, 63: 210, 64: 211, 65: 208, 66: 209, 71: 214, 72: 215, 73: 212, 74: 213}[i]


def mirror_of(i):
    if i in (65, 66, 73, 74): return {65: 74, 66: 73, 73: 66, 74: 65}[i]   # thigh helpers pair crosswise
    if 5 <= i <= 28: return i + 27
    if 32 <= i <= 55: return i - 27
    if i == 31: return 56
    if i == 56: return 31
    if 59 <= i <= 66: return i + 8
    if 67 <= i <= 74: return i - 8
    if i in (29, 30, 57): return -1
    return i


def main():
    src = Source(sys.argv[1])
    out = sys.argv[2]
    scale = HIP_CM / float(src.rest_wp[src.idx['Hip']][1])
    L = layout()
    wq = np.array([src.rest_wq[src.idx[n]] for _, n in L])
    wp = np.array([src.rest_wp[src.idx[n]] for _, n in L]) * scale
    bones = []
    for i, (p, n) in enumerate(L):
        if p < 0:
            lq, lp = wq[i], wp[i]
        else:
            ip = qinv(wq[p])
            lq = qmul(ip, wq[i])
            lp = qrot(ip, wp[i] - wp[p])
        bones.append({'id': bone_id(i), 'parent': p, 'mirror': mirror_of(i),
                      'pos': [round(float(v), 4) for v in lp], 'rot': [round(float(v), 6) for v in lq / np.linalg.norm(lq)]})
    # "bones" before "banks": dmc5_retarget.load_dmc4 slices the text in that order
    with open(out, 'w') as f:
        f.write('{"bones":' + json.dumps(bones, separators=(',', ':')) + ',"banks":{}}')
    print(f'{len(bones)} bones, scale {scale:.3f} (hips {HIP_CM} cm) -> {out}')


if __name__ == '__main__':
    main()
