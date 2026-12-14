"""Retarget DMC5 motions (dmc5_mot.py dumps) onto the game's base skeleton (dmc5_base_skel.py).

Usage:
  python dmc5_retarget.py analyze <skel.json> <motlist.json> <clipIndex>
  python dmc5_retarget.py build <skel.json> <nero_base.json> <out.json> [--mirror] <motlist.json>...

Output (merged into the game's banks): {"banks": {"dmc5_<set>": [clip...]}}
with clip = {name, frames, loop: -1, tracks: [{b, u, k}]} in the game's DMC4 format
(u 0 local rotation xyzw, u 1 local translation cm, u 4 root translation cm; key [frame, ...]).

Per mapped bone (DMC4 t <- DMC5 s), world rotations, as the game's KOTOR Retarget does:
  Tw = Sw * inv(SwRest) * (swing * TwRest)
swing aligns the target's rest bone direction (t -> child) with the source's (s -> child).
Unmapped DMC4 bones keep their bind local transform. Hips translation is scaled by the hip
height ratio; DMC5's root bone translation becomes the root-motion track.
--mirror reflects the source across X and swaps L_/R_ first (so DMC5's sword arm lands on the
DMC4 arm that carries Red Queen's mount).
"""
import json, re, sys
import numpy as np

STEP = 2  # output a key every STEP source frames (60 fps source)


# ---------- quaternion helpers (arrays [..., 4] xyzw) ----------
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(a, -1, 0)
    bx, by, bz, bw = np.moveaxis(b, -1, 0)
    return np.stack([aw*bx + ax*bw + ay*bz - az*by, aw*by - ax*bz + ay*bw + az*bx,
                     aw*bz + ax*by - ay*bx + az*bw, aw*bw - ax*bx - ay*by - az*bz], -1)


def qinv(q):
    return q * np.array([-1, -1, -1, 1.0])


def qrot(q, v):
    p = np.concatenate([v, np.zeros(v.shape[:-1] + (1,))], -1)
    return qmul(qmul(q, p), qinv(q))[..., :3]


def qnorm(q):
    return q / np.linalg.norm(q, axis=-1, keepdims=True)


def from_to(a, b):
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    c = np.cross(a, b); d = float(np.dot(a, b))
    if d < -0.999999:
        axis = np.cross(a, [1, 0, 0])
        if np.linalg.norm(axis) < 1e-6: axis = np.cross(a, [0, 1, 0])
        axis /= np.linalg.norm(axis)
        return np.array([*axis, 0.0])
    return qnorm(np.array([c[0], c[1], c[2], 1 + d]))


# ---------- skeletons ----------
def fk(parents, lq, lp):
    """lq [..., n, 4], lp [..., n, 3] -> world (same shapes)"""
    wq = np.empty_like(lq); wp = np.empty_like(lp)
    for i, p in enumerate(parents):
        if p < 0:
            wq[..., i, :] = lq[..., i, :]; wp[..., i, :] = lp[..., i, :]
        else:
            wq[..., i, :] = qmul(wq[..., p, :], lq[..., i, :])
            wp[..., i, :] = wp[..., p, :] + qrot(wq[..., p, :], lp[..., i, :])
    return wq, wp


def load_dmc4(path):
    t = open(path).read()
    i, j = t.index('"bones":'), t.index('"banks"')
    bones = json.loads('{' + t[i:j].rstrip(', ') + '}')['bones']
    par = [b['parent'] for b in bones]
    lq = np.array([b['rot'] for b in bones], float); lp = np.array([b['pos'] for b in bones], float)
    return par, lq, lp


# DMC4 index -> (DMC5 bone, DMC4 direction child, DMC5 direction child). DMC4 raw data: +X is the
# left side (32-35 left arm with mount 55, 67-70 left leg); DMC5 L_ is +X too.
def side_map(s, arm, leg, finger, mount):
    return {
        arm:     (s + 'Shoulder', arm + 1, s + 'UpperArm'),
        arm + 1: (s + 'UpperArm', arm + 2, s + 'Forearm'),
        arm + 2: (s + 'Forearm', arm + 3, s + 'Hand'),
        arm + 3: (s + 'Hand', finger, s + 'MiddleF1'),
        mount:   (s + 'WeaponHand', None, None),
        leg:     (s + 'Thigh', leg + 1, s + 'Shin'),
        leg + 1: (s + 'Shin', leg + 2, s + 'Foot'),
        leg + 2: (s + 'Foot', leg + 3, s + 'Toe'),
        leg + 3: (s + 'Toe', None, None),
    }


MAP = {0: ('Hip', None, None), 1: ('Stomach', 2, 'Chest'), 2: ('Chest', 3, 'Neck'),
       3: ('Neck', 4, 'Head'), 4: ('Head', None, None)}
MAP.update(side_map('L_', 32, 67, 42, 55))
MAP.update(side_map('R_', 5, 59, 15, 28))


class Source:
    def __init__(self, skel_path):
        bones = json.load(open(skel_path))['bones']
        self.names = [b['name'] for b in bones]
        self.idx = {n: i for i, n in enumerate(self.names)}
        self.par = [b['parent'] for b in bones]
        self.lq = np.array([b['rot'] for b in bones], float)
        self.lp = np.array([b['pos'] for b in bones], float)
        self.rest_wq, self.rest_wp = fk(self.par, self.lq, self.lp)

    def sample(self, clip):
        """world rot/pos for every frame step: [F, n, 4], [F, n, 3]"""
        last = max(1, int(round(clip['frames'])))
        times = np.arange(0, last + 1, STEP, dtype=float)
        if times[-1] != last: times = np.append(times, last)
        F, n = len(times), len(self.names)
        lq = np.repeat(self.lq[None], F, 0); lp = np.repeat(self.lp[None], F, 0)
        for name, tr in clip['tracks'].items():
            i = self.idx.get(name)
            if i is None: continue
            if 'rot' in tr: lq[:, i] = interp(tr['rot'], times, True)
            if 'pos' in tr: lp[:, i] = interp(tr['pos'], times, False)
        return times, fk(self.par, lq, lp)


def interp(keys, times, is_rot):
    k = np.array(keys, float)
    t, v = k[:, 0], k[:, 1:]
    if len(t) == 1: return np.repeat(v, len(times), 0)
    j = np.clip(np.searchsorted(t, times, 'right') - 1, 0, len(t) - 2)
    a = np.clip((times - t[j]) / np.maximum(t[j + 1] - t[j], 1e-9), 0, 1)[:, None]
    va, vb = v[j], v[j + 1]
    if is_rot:
        vb = np.where((np.sum(va * vb, -1) < 0)[:, None], -vb, vb)
        return qnorm(va * (1 - a) + vb * a)
    return va * (1 - a) + vb * a


def mirror_world(src, wq, wp):
    """reflect across X and swap L_/R_ bones"""
    sw = [src.idx.get(re.sub(r'^(L|R)_', lambda m: 'R_' if m.group(1) == 'L' else 'L_', n), i) for i, n in enumerate(src.names)]
    q = wq[..., sw, :] * np.array([1, -1, -1, 1.0])
    p = wp[..., sw, :] * np.array([-1, 1, 1.0])
    return q, p


def retarget(src, dst, times, wq, wp, rest_q, rest_p, scale):
    par, blq, blp = dst
    rwq, rwp = fk(par, blq, blp)
    F, n = len(times), len(par)
    tw = {}
    for t, (s, tc, sc) in MAP.items():
        si = src.idx[s]
        if s.endswith('WeaponHand'):
            # weapon mounts take DMC5's weapon joint frame exactly: weapon meshes are modelled in
            # it, so grips can be solved from the meshes (tools/dmc5_grips.py)
            tw[t] = wq[:, si]
            continue
        if tc is not None:
            swing = from_to(rwp[tc] - rwp[t], rest_p[src.idx[sc]] - rest_p[si])
            base = qmul(swing, rwq[t])
        else:
            base = rwq[t]
        tw[t] = qnorm(qmul(qmul(wq[:, si], qinv(rest_q[si])[None]), base[None]))
    # target locals in parent order
    out_lq = np.repeat(blq[None], F, 0)
    wcur = np.empty((F, n, 4))
    for i, p in enumerate(par):
        pw = wcur[:, p] if p >= 0 else np.tile([0, 0, 0, 1.0], (F, 1))
        if i in tw:
            out_lq[:, i] = qmul(qinv(pw), tw[i])
        wcur[:, i] = qmul(pw, out_lq[:, i])
    root = src.idx['root']
    rootp = wp[:, root].copy()
    # hips relative to the full root motion: jump clips carry their arc (up to 3 m) in the root's
    # height, which the game's jump physics already provides; leaving it in lifted jumps twice
    hip = (wp[:, src.idx['Hip']] - rootp) * scale
    rootp[:, 1] = 0
    return out_lq, hip, rootp * scale


def build_clip(src, dst, clip, mirror, scale):
    times, (wq, wp) = src.sample(clip)
    rq, rp = src.rest_wq, src.rest_wp
    if mirror:
        wq, wp = mirror_world(src, wq, wp)
        rq, rp = mirror_world(src, rq[None], rp[None]); rq, rp = rq[0], rp[0]
    lq, hip, root = retarget(src, dst, times, wq, wp, rq, rp, scale)
    fr = [round(float(t), 2) for t in times]
    tracks = []
    for t in sorted(MAP):
        q = np.round(lq[:, t], 5)
        tracks.append({'b': t, 'u': 0, 'k': [[f, *map(float, v)] for f, v in zip(fr, q)]})
    tracks.append({'b': 0, 'u': 1, 'k': [[f, *map(float, v)] for f, v in zip(fr, np.round(hip, 2))]})
    tracks.append({'b': -1, 'u': 4, 'k': [[f, *map(float, v)] for f, v in zip(fr, np.round(root, 2))]})
    return {'name': clip['name'], 'frames': float(clip['frames']), 'loop': -1, 'tracks': tracks}


def main():
    cmd = sys.argv[1]
    src = Source(sys.argv[2])
    if cmd == 'analyze':
        clip = json.load(open(sys.argv[3]))['clips'][int(sys.argv[4])]
        times, (wq, wp) = src.sample(clip)
        print(clip['name'], clip['frames'])
        for s in ('L_WeaponHand', 'R_WeaponHand', 'L_Hand', 'R_Hand'):
            p = wp[:, src.idx[s]] - wp[:, src.idx['Hip']]
            sp = np.linalg.norm(np.diff(wp[:, src.idx[s]], axis=0), axis=1).max() / STEP
            print(f'  {s:14} max fwd(z) {p[:, 2].max():6.1f}  max height {p[:, 1].max():6.1f}  max speed {sp:5.2f} cm/f')
        return
    if cmd == 'build':
        dst = load_dmc4(sys.argv[3])
        out = sys.argv[4]
        rest = sys.argv[5:]
        mirror = '--mirror' in rest
        files = [r for r in rest if r != '--mirror']
        d4w = fk(dst[0], dst[1], dst[2])[1]
        scale = float(d4w[0][1] / src.rest_wp[src.idx['Hip']][1])
        banks = {}
        for f in files:
            d = json.load(open(f))
            # Nero (pl0000) banks -> dmc5_<set>; Dante (pl0100) -> dante_<set>; Vergil (pl0800) -> vergil_<set>; V (pl0200) -> v_<set>
            nm = d['name'].lower()
            pre = {'pl0100_': 'dante_', 'pl0800_': 'vergil_', 'pl0200_': 'v_'}.get(nm[:7])
            key = (pre + nm[7:]) if pre else 'dmc5_' + re.sub(r'^pl0000_', '', nm)
            banks[key] = [build_clip(src, dst, c, mirror, scale) for c in d['clips']]
            print(f'{key}: {len(banks[key])} clips')
        json.dump({'banks': banks}, open(out, 'w'), separators=(',', ':'))
        print('scale', round(scale, 3), '->', out)
        return
    raise SystemExit(__doc__)


if __name__ == '__main__':
    main()
