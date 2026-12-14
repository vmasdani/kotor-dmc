"""Weapon grips (Euler XYZ degrees, the game's grip editor convention) that put the KOTOR
vibroblade / blaster onto DMC5's Red Queen / Blue Rose axes.

Usage: python dmc5_grips.py <w_vbroswrd_001.json> <w_blstrpstl_001.json> <RedQueen.mesh> <BlueRose.mesh>

The game places a weapon as  mountWorld * grip * K2G * v  (K2G: KOTOR (x,y,z) -> (-x, z, y)), and
with DMC5 clips mountWorld is exactly DMC5's L/R_WeaponHand frame, the frame its weapon meshes
are modelled in. So grip must map the KOTOR model's axes (after K2G) onto the DMC5 mesh's axes.
Frames: blade/barrel direction (toward tip / muzzle) + a second axis (sword: blade width toward
the heavier side; gun: from the grip up to the barrel).
Mirrored banks see the mount reflected across X, so their target axes are reflected: printed
for both cases.
"""
import json, sys
import numpy as np
sys.path.insert(0, __file__.rsplit('\\', 1)[0])
from dmc5_meshaxes import positions

K2G = np.array([[-1, 0, 0], [0, 0, 1], [0, 1, 0]], float)


def qmat(q):
    x, y, z, w = q
    return np.array([[1 - 2*(y*y + z*z), 2*(x*y - z*w), 2*(x*z + y*w)],
                     [2*(x*y + z*w), 1 - 2*(x*x + z*z), 2*(y*z - x*w)],
                     [2*(x*z - y*w), 2*(y*z + x*w), 1 - 2*(x*x + y*y)]])


def kotor_verts(path):
    nodes = json.load(open(path))['nodes']
    world = []
    out = []
    for n in nodes:
        R, t = qmat(n['rot']), np.array(n['pos'], float)
        if n['parent'] >= 0:
            pR, pt = world[n['parent']]
            R, t = pR @ R, pt + pR @ t
        world.append((R, t))
        m = n.get('mesh')
        if m and m.get('render', 1):
            v = np.array(m['pos'], float).reshape(-1, 3)
            out.append(v @ R.T + t)
    return np.concatenate(out) * 100  # cm


def frame(main, second):
    a = main / np.linalg.norm(main)
    b = second - a * np.dot(second, a); b /= np.linalg.norm(b)
    return np.stack([a, b, np.cross(a, b)], 1)


def pca(v):
    c = v - v.mean(0)
    _, vec = np.linalg.eigh(c.T @ c)
    return vec[:, ::-1].T  # main first


def oriented(v, axis):
    p = v @ axis
    return axis if abs(p.max()) >= abs(p.min()) else -axis


def euler_xyz(M):
    # three.js Euler order 'XYZ' (matrix = Rx * Ry * Rz)
    y = np.arcsin(np.clip(M[0, 2], -1, 1))
    if abs(M[0, 2]) < 0.9999999:
        x = np.arctan2(-M[1, 2], M[2, 2]); z = np.arctan2(-M[0, 1], M[0, 0])
    else:
        x = np.arctan2(M[2, 1], M[1, 1]); z = 0.0
    return np.round(np.degrees([x, y, z]), 1)


def grip(src_frame, dst_frame):
    return dst_frame @ src_frame.T


def main():
    ks, kg, rq, br = sys.argv[1:5]
    R = np.diag([-1.0, 1, 1])

    # KOTOR vibroblade (game axes): blade = main PCA axis toward the tip, width = 2nd toward the heavier side
    v = kotor_verts(ks) @ K2G.T
    ax = pca(v); blade = oriented(v, ax[0]); width = oriented(v, ax[1])
    ksf = frame(blade, width)
    # Red Queen
    w = positions(rq)
    axr = pca(w); rblade = oriented(w, axr[0]); rwidth = oriented(w, axr[1])
    print('vibroblade blade', np.round(blade, 3), 'width', np.round(width, 3), '| Red Queen blade', np.round(rblade, 3), 'width', np.round(rwidth, 3))

    # KOTOR blaster: barrel +Y (muzzlehook), barrel above the grip +Z (KOTOR axes)
    kgf = frame(K2G @ [0, 1, 0], K2G @ [0, 0, 1])
    # Blue Rose: barrel = main axis toward the muzzle, up = grip -> barrel centroid
    b = positions(br)
    axb = pca(b); barrel = oriented(b, axb[0])
    far = b[(b @ barrel) > 0.5 * (b @ barrel).max()].mean(0)
    up = far - barrel * np.dot(far, barrel)
    print('Blue Rose barrel', np.round(barrel, 3), 'up', np.round(up / np.linalg.norm(up), 3))

    for mirrored in (False, True):
        sf = frame(R @ rblade, R @ rwidth) if mirrored else frame(rblade, rwidth)
        gf = frame(R @ barrel, R @ up) if mirrored else frame(barrel, up)
        print(f"reflected={mirrored}: sword {euler_xyz(grip(ksf, sf)).tolist()}  gun {euler_xyz(grip(kgf, gf)).tolist()}")


if __name__ == '__main__':
    main()
