// Cloth on Jedi robes (user: the robes looked flat). Runs after the animation each frame: every hanging
// strip of a robe is a chain of two or three bones, simulated as points on a string (Verlet) that swing
// with the body, drag behind it, fall with gravity and are kept off the legs.
// KOTOR 2's robes bring the bones (frobe front, mrobe / lrobe / rrobe back, sleeves), which the DMC motions
// never move. KOTOR 1's long hooded robe (pmbjm) is skinned to the legs only: skirtBones() adds the bones.
// Its short tunic (pmbim) is one closed surface with the trousers, so there is nothing loose to move.
import * as THREE from 'three';

const CHAINS = [
  { names: ['frobe1_g', 'frobe2_g'], tip: 0.36, legs: true, out: [0, 1] },
  { names: ['mrobe1_g', 'mrobe2_g', 'mrobe3_g'], tip: 0.36, legs: true, out: [0, -1] },
  { names: ['rrobe1_g', 'rrobe2_g', 'rrobe3_g'], tip: 0.36, legs: true, out: [0.8, -0.6] },
  { names: ['lrobe1_g', 'lrobe2_g', 'lrobe3_g'], tip: 0.36, legs: true, out: [-0.8, -0.6] },
  { names: ['rsleeve1_g', 'rsleeve2_g'], tip: 0.1, sleeve: true },
  { names: ['lsleeve1_g', 'lsleeve2_g'], tip: 0.1, sleeve: true },
  // Darth Revan's cape (n_darthrevan / m / f, user: "cape flat"): one strip of five bones down the back from the shoulders
  { names: ['cape01_g', 'cape02_g', 'cape03_g', 'cape04_g', 'cape05_g'], tip: 0.3, legs: true, out: [0, -1], stiff: [70, 40, 24, 15, 10] },
];
// the added skirt of KOTOR 1: six strips around the hips
const SKIRT = [[0, 1], [0.87, 0.5], [0.87, -0.5], [0, -1], [-0.87, -0.5], [-0.87, 0.5]];
SKIRT.forEach((out, i) => CHAINS.push({ names: [1, 2, 3].map((k) => `skirt${i}_${k}`), tip: 0.25, legs: true, out, skirt: true })); // a closed skirt: stiffer, or it blows up like a balloon

const STIFF = [60, 26, 13], STIFF_SLEEVE = [140, 90, 60], STIFF_SKIRT = [150, 90, 55];
const GRAVITY = 7, DRAG = 3.6, MAX_BEND = 1.15, MAX_BEND_SKIRT = 0.5, STEP = 1 / 120;
const LEG_R = 0.115;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const _q = new THREE.Quaternion(), _pq = new THREE.Quaternion(), _cur = new THREE.Quaternion(), _dq = new THREE.Quaternion();

export class Robe {
  // the cloth of a KModel, or null if it has no robe bones (looked up once per model)
  static of(model) {
    if (model.robe === undefined) { const r = new Robe(model); model.robe = r.chains.length ? r : null; }
    return model.robe;
  }

  constructor(model) {
    this.model = model;
    this.t = Math.random() * 10;
    this.legs = [['lthigh_g', 'lshin_g'], ['lshin_g', 'lfoot_g'], ['rthigh_g', 'rshin_g'], ['rshin_g', 'rfoot_g']]
      .map((p) => p.map((n) => model.node(n))).filter((p) => p.every(Boolean)).map(([a, b]) => ({ a, b, pa: new THREE.Vector3(), pb: new THREE.Vector3() }));
    this.pelvis = model.node('pelvis_g') || model.root;
    this.chains = [];
    for (const c of CHAINS) {
      const idx = c.names.map((n) => model.byName.get(n));
      if (idx.some((i) => i === undefined)) continue;
      const nodes = idx.map((i) => model.nodes[i]), bones = nodes.map((n) => n.obj);
      // where each bone points in its own frame: at the next one; the last goes on in the same direction
      const dirs = bones.slice(1).map((b) => b.position.clone());
      const last = dirs[dirs.length - 1].clone().setLength(c.tip);
      dirs.push(last);
      const n = bones.length + 1;
      this.chains.push({ ...c, nodes, bones, dirs, n, P: vecs(n), V: vecs(n), R: vecs(n), R0: vecs(n), len: new Array(n).fill(0), outW: new THREE.Vector3() });
    }
    this.fresh = true;
  }

  update(dt) {
    if (!(dt > 0)) return this._pose();
    const m = this.model;
    for (const c of this.chains) for (const n of c.nodes) { n.obj.quaternion.copy(n.restQ); n.obj.position.copy(n.restP); }
    m.root.updateWorldMatrix(true, true);
    m.root.getWorldPosition(_a);
    this.floor = _a.y + 0.04;
    // facing: KOTOR bodies look along +Y of their own frame
    m.root.getWorldQuaternion(_q);
    const fwd = _c.set(0, 1, 0).applyQuaternion(_q).setY(0).normalize(), right = _d.set(-fwd.z, 0, fwd.x);
    for (const l of this.legs) { l.a.getWorldPosition(l.pa); l.b.getWorldPosition(l.pb); }
    for (const c of this.chains) {
      for (let i = 0; i < c.n; i++) c.R0[i].copy(c.R[i]);
      for (let i = 0; i < c.bones.length; i++) c.bones[i].getWorldPosition(c.R[i]);
      c.bones[c.bones.length - 1].localToWorld(c.R[c.n - 1].copy(c.dirs[c.dirs.length - 1]));
      for (let i = 1; i < c.n; i++) c.len[i] = c.R[i].distanceTo(c.R[i - 1]);
      if (c.out) c.outW.copy(right).multiplyScalar(c.out[0]).addScaledVector(fwd, c.out[1]).normalize();
      // first frame, or the body jumped (teleport, respawn): start from the rest pose
      if (this.fresh || c.R[0].distanceToSquared(c.R0[0]) > 4) for (let i = 0; i < c.n; i++) { c.P[i].copy(c.R[i]); c.R0[i].copy(c.R[i]); c.V[i].set(0, 0, 0); }
    }
    this.fresh = false;
    dt = Math.min(dt, 0.05);
    const steps = Math.max(1, Math.ceil(dt / STEP)), h = dt / steps;
    for (let s = 1; s <= steps; s++) { this.t += h; for (const c of this.chains) this._step(c, h, s / steps); }
    this._pose();
  }

  _step(c, h, k) {
    const max = c.skirt ? MAX_BEND_SKIRT : MAX_BEND;
    const st = c.stiff || (c.sleeve ? STIFF_SLEEVE : c.skirt ? STIFF_SKIRT : STIFF), damp = Math.exp(-DRAG * h);
    _a.lerpVectors(c.R0[0], c.R[0], k);
    c.P[0].copy(_a);
    const wind = c.sleeve ? 0 : 0.9;
    for (let i = 1; i < c.n; i++) {
      const p = c.P[i], v = c.V[i], old = _d.copy(p);
      _b.lerpVectors(c.R0[i], c.R[i], k);               // the animated pose, drawn to
      v.multiplyScalar(damp).addScaledVector(_c.subVectors(_b, p), st[i - 1] * h);
      v.y -= GRAVITY * h;
      v.x += Math.sin(this.t * 1.7 + i + c.R[0].z * 2) * wind * h; v.z += Math.cos(this.t * 1.3 + i * 2 + c.R[0].x * 2) * wind * h;
      p.addScaledVector(v, h);
      if (c.legs) this._offLegs(p, c.outW);
      if (p.y < this.floor) p.y = this.floor;
      // keep the strip's length, and no sharper bend than MAX_BEND away from the animated pose
      const up = c.P[i - 1];
      _c.subVectors(p, up).normalize();
      _b.lerpVectors(c.R0[i], c.R[i], k).sub(_a.lerpVectors(c.R0[i - 1], c.R[i - 1], k)).normalize(); // (_offLegs uses _b)
      const cos = _c.dot(_b);
      if (cos < Math.cos(max)) { // turn back towards the pose, up to the limit
        const ang = Math.acos(THREE.MathUtils.clamp(cos, -1, 1)), f = 1 - max / ang;
        _q.setFromUnitVectors(_c, _b); _dq.identity().slerp(_q, f); _c.applyQuaternion(_dq);
      }
      p.copy(up).addScaledVector(_c, c.len[i]);
      v.subVectors(p, old).divideScalar(h);
      if (v.lengthSq() > 225) v.setLength(15);
    }
  }

  // a leg swinging out pushes the cloth outwards, on the side the strip hangs
  _offLegs(p, out) {
    for (const l of this.legs) {
      _a.subVectors(l.pb, l.pa);
      const t = THREE.MathUtils.clamp(_b.subVectors(p, l.pa).dot(_a) / Math.max(1e-6, _a.lengthSq()), 0, 1);
      _b.copy(l.pa).addScaledVector(_a, t);
      _a.subVectors(p, _b);
      const along = _a.dot(out);
      if (along > LEG_R) continue;
      const side = Math.sqrt(Math.max(0, _a.lengthSq() - along * along));
      if (side < LEG_R * 1.3 && along > -0.45) p.addScaledVector(out, LEG_R * Math.sqrt(1 - (side / (LEG_R * 1.3)) ** 2) - Math.min(along, LEG_R * Math.sqrt(1 - (side / (LEG_R * 1.3)) ** 2)));
    }
  }

  // turn the bones along the simulated points
  _pose() {
    if (this.fresh) return;
    for (const c of this.chains) {
      c.bones[0].parent.getWorldQuaternion(_pq);
      for (let i = 0; i < c.bones.length; i++) {
        _cur.copy(_pq).multiply(c.nodes[i].restQ);
        _a.copy(c.dirs[i]).normalize().applyQuaternion(_cur);
        _b.subVectors(c.P[i + 1], c.P[i]).normalize();
        _cur.premultiply(_q.setFromUnitVectors(_a, _b));
        c.bones[i].quaternion.copy(_pq.invert().multiply(_cur));
        _pq.copy(_cur);
      }
    }
  }
}

function vecs(n) { return Array.from({ length: n }, () => new THREE.Vector3()); }

// KOTOR 1's long robe moves with the legs, like trousers: give the skirt below the hips its own strips of
// bones (CHAINS skirt0..5) and hand most of its vertices over to them. Changes a copy of the model data
const SKIRT_BODIES = new Set(['pmbjm']), LEGS = ['pelvis_g', 'lthigh_g', 'lshin_g', 'rthigh_g', 'rshin_g'];
const TOP = 0.95, SEG = 0.25, RING = [0.15, 0.2, 0.25, 0.3];
export function skirtBones(data) {
  if (!SKIRT_BODIES.has(String(data.name).toLowerCase()) || data.skirt) return data;
  const nodes = data.nodes.slice(), at = (name) => nodes.findIndex((n) => n.name === name);
  const W = []; // rest pose in the model's own space (meters, Z up)
  for (const n of nodes) {
    const q = new THREE.Quaternion().fromArray(n.rot), p = new THREE.Vector3().fromArray(n.pos);
    if (n.parent >= 0) { p.applyQuaternion(W[n.parent].q).add(W[n.parent].p); q.premultiply(W[n.parent].q); }
    W.push({ p, q });
  }
  const pi = at('pelvis_g'), feet = new Set(['lfoot_g', 'rfoot_g', 'lfoott_g', 'rfoott_g'].map((n) => nodes[at(n)]?.ni));
  const legs = new Set(LEGS.map((n) => nodes[at(n)]?.ni));
  const hip = W[pi].p, inv = W[pi].q.clone().invert();
  let ni = Math.max(...nodes.map((n, i) => n.ni ?? i)) + 1;
  const ids = SKIRT.map((out, c) => {
    let parent = pi;
    return [0, 1, 2].map((k) => {
      const w = (j) => new THREE.Vector3(hip.x + out[0] * RING[j], hip.y + out[1] * RING[j], TOP - SEG * j);
      const pos = k ? w(k).sub(w(k - 1)) : w(0).sub(hip).applyQuaternion(inv);
      nodes.push({ name: `skirt${c}_${k + 1}`, num: -1, ni, parent, type: 1, pos: pos.toArray(), rot: (k ? new THREE.Quaternion() : inv).toArray() });
      parent = nodes.length - 1;
      return ni++;
    });
  });
  data.nodes.forEach((n, i) => {
    const s = n.mesh?.render && n.mesh.skin;
    if (!s) return;
    const boot = bootVerts(n.mesh, feet);
    const bones = s.bones.slice(), ws = s.w.slice(), v = new THREE.Vector3();
    for (let a = 0; a < bones.length; a += 4) {
      let leg = 0;
      for (let k = 0; k < 4; k++) if (legs.has(bones[a + k])) leg += ws[a + k];
      v.fromArray(n.mesh.pos, a / 4 * 3).applyQuaternion(W[i].q).add(W[i].p);
      if (leg < 0.5 || boot(a / 4) || v.z > TOP) continue;
      const t = (TOP - v.z) / SEG, share = 0.85 * THREE.MathUtils.smoothstep(t, 0, 1);
      const x = v.x - hip.x, y = v.y - hip.y, r = Math.hypot(x, y) || 1;
      const near = SKIRT.map((o, c) => [(x * o[0] + y * o[1]) / r - 0.45, c]).sort((p, q) => q[0] - p[0]).slice(0, 2).filter((p) => p[0] > 0);
      const sum = near.reduce((p, q) => p + q[0], 0), u = THREE.MathUtils.clamp(t - 0.5, 0, 2), lo = Math.min(1, Math.floor(u)), f = u - lo;
      const all = [];
      for (let k = 0; k < 4; k++) if (bones[a + k] >= 0) all.push([bones[a + k], ws[a + k] * (1 - share)]);
      for (const [w, c] of near) all.push([ids[c][lo], share * w / sum * (1 - f)], [ids[c][lo + 1], share * w / sum * f]);
      all.sort((p, q) => q[1] - p[1]);
      for (let k = 0; k < 4; k++) { bones[a + k] = all[k]?.[1] > 0 ? all[k][0] : -1; ws[a + k] = all[k]?.[1] || 0; }
    }
    nodes[i] = { ...n, mesh: { ...n.mesh, skin: { ...s, bones, w: ws } } };
  });
  return { ...data, nodes, skirt: true };
}

// the boots under the skirt are separate pieces of the same mesh: the pieces with a vertex on a foot bone
function bootVerts(m, feet) {
  const par = Array.from({ length: m.pos.length / 3 }, (_, i) => i), seen = new Map();
  const root = (a) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  par.forEach((_, i) => {
    const k = [0, 1, 2].map((c) => m.pos[i * 3 + c].toFixed(3)).join();
    if (seen.has(k)) par[root(i)] = root(seen.get(k)); else seen.set(k, i);
  });
  for (let t = 0; t < m.idx.length; t += 3) { par[root(m.idx[t + 1])] = root(m.idx[t]); par[root(m.idx[t + 2])] = root(m.idx[t]); }
  const on = new Set();
  m.skin.bones.forEach((b, k) => { if (feet.has(b) && m.skin.w[k] > 0.01) on.add(root(k >> 2)); });
  return (i) => on.has(root(i));
}
