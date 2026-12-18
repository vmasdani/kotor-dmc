// Player special effects that live on their own after the move that made them:
// - DriveWave: Dante's Drive / Over Drive and Force Edge's Drive (a blade of light runs along the
//   ground, hits each enemy once, stops at walls)
// - SpiralSwords: Dante's hold-B summon (DMC5 Devil Sword Dante's spiral swords). Jedi = spinning
//   Force swords that cut whoever comes close; soldier (no Force yet) = attack drones that orbit
//   and shoot the nearest enemy
// All sprites are KOTOR's (kfx.js).
import * as THREE from 'three';
import { makeProp } from './kotor.js';
import { fxMat, fxSprite } from './kfx.js';
import { NERO_BONES } from './stick.js';

const _v = new THREE.Vector3(), _c = new THREE.Vector3();
const _home = new THREE.Vector3(), _w = new THREE.Vector3(), _to = new THREE.Vector3(), _d = new THREE.Vector3(), _X = new THREE.Vector3(1, 0, 0);
const disposeTree = (o) => o.traverse((n) => { if (!n.isSprite) n.geometry?.dispose(); n.material?.dispose(); });

export class DriveWave {
  // flat: lying on its side (Juyo's third Drive, the slow horizontal sweep)
  constructor(g, from, dir, { dmg, size = 1, color = 0xff5040, name = 'Drive', push = 4, sap, flat = false }) {
    // (these sat behind the sap comment: size was undefined, the hit radius NaN, and every wave hit every enemy
    // at its height on its first frame, anywhere on the map)
    this.g = g; this.dmg = dmg; this.sap = sap; // sap: a shield breaker's wave (eshield.js)
    this.size = size; this.push = push; this.name = name; this.color = color;
    this.dir = dir.clone().setY(0).normalize();
    this.pos = from.clone();
    // flat (user: much slower, as DMC5's last Drive): it crawls forward, and lasts long enough to go as far
    this.speed = flat ? 7 : 22; this.life = this.max = flat ? 1.8 : 0.7;
    this.hit = new Set();
    this.left = g.world?.wallDist ? g.world.wallDist(_v.copy(from).setY(from.y + 0.8), this.dir, this.speed * this.life + 1) : Infinity;
    const grp = new THREE.Group(), h = 2.0 * size, w = 0.9 * size;
    this.mats = [fxMat('fx_laser_01', color, 1), fxMat('fx_laser_01', 0xffffff, 0.85)];
    const a = new THREE.Mesh(new THREE.PlaneGeometry(w, h), this.mats[0]);                    // faces along the path
    const b = new THREE.Mesh(new THREE.PlaneGeometry(w * 2.2, h), this.mats[0]); b.rotation.y = Math.PI / 2; // side view
    const c = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.35, h * 0.85), this.mats[1]);
    const d = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.8, h * 0.85), this.mats[1]); d.rotation.y = Math.PI / 2;
    grp.add(a, b, c, d);
    this.glow = fxSprite('fx_flare02', color, 2.2 * size, 0.7);
    grp.add(this.glow);
    grp.position.copy(this.pos).setY(this.pos.y + h * 0.45);
    grp.lookAt(_v.copy(grp.position).add(this.dir));
    if (flat) { grp.rotateZ(Math.PI / 2); grp.position.y = this.pos.y + 1.0; }
    this.mesh = grp;
    g.scene.add(grp);
    this.dead = false;
  }
  update(dt) {
    const g = this.g;
    this.life -= dt;
    const step = this.speed * dt;
    this.left -= step;
    this.pos.addScaledVector(this.dir, step);
    this.mesh.position.addScaledVector(this.dir, step);
    const k = 1 - Math.max(0, this.life) / this.max;
    this.mats[0].opacity = k > 0.7 ? (1 - k) / 0.3 : 1;
    this.mats[1].opacity = 0.85 * this.mats[0].opacity;
    this.mesh.scale.y = 1 + 0.25 * k;
    const r = 1.3 * this.size;
    for (const e of g.enemies) {
      if (!e.hittable || this.hit.has(e)) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z;
      if (dx * dx + dz * dz > r * r || Math.abs(e.pos.y - this.pos.y) > 2) continue;
      this.hit.add(e);
      e.takeHit({ dmg: this.dmg, dir: this.dir.clone(), push: this.push, launch: 0, stun: 0.6, sap: this.sap });
      g.onHit(e, { kind: 'melee', name: this.name, dmg: this.dmg }, false);
      g.fx.impact?.(e.chestPos(_c), this.color, 1.2);
    }
    if (this.left <= 0) { g.fx.impact?.(this.pos.clone().setY(this.pos.y + 0.9), this.color, 1.4); this.life = 0; }
    if (this.life <= 0) this.kill();
  }
  kill() { if (this.dead) return; this.dead = true; this.g.scene.remove(this.mesh); disposeTree(this.mesh); }
}

// a lightsaber blade (Spiral Swords, Yamato's sword shield): bright core + KOTOR bolt glow,
// blade along local +X, hilt at -X. Spectral (user): see-through, blade and hilt alike
export function makeForceBlade(color = 0x4a9cff) {
  const o = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 6).rotateZ(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: 0xbfe0ff, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  // fx_laser_01's long axis is V: build tall, turn it along X (one upright, one flat)
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.25).rotateZ(Math.PI / 2), fxMat('fx_laser_01', color, 0.28));
  const glow2 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.25).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), fxMat('fx_laser_01', color, 0.28));
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8).rotateZ(Math.PI / 2).translate(-0.62, 0, 0),
    new THREE.MeshBasicMaterial({ color: 0x7fb4ff, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
  // a wide soft light round the see-through blade (user: make it glow), breathing a little (update)
  const halo = fxMat('fx_laser_01', color, 0.5);
  const h1 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.6).rotateZ(Math.PI / 2), halo);
  const h2 = new THREE.Mesh(new THREE.PlaneGeometry(0.55, 1.6).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), halo);
  const at = fxSprite('fx_flare02', color, 0.7, 0.45);
  o.add(core, glow, glow2, hilt, h1, h2, at);
  return o;
}

// slash trail for a blade spinning about its own centre (Spiral Swords, user: look like it spins):
// two flat arcs, one behind each end of the blade, bright at the blade and fading over TRAIL_ARC
// rad, additive. Added to the spinning group, so they turn with it. The group spins with
// rotation.y increasing: the +X end moves toward -Z, so its trail lies on the +Z side.
const TRAIL_ARC = 2.4;
function makeSpinTrail(color = 0x7cc0ff, inner = 0.12, outer = 0.56) {
  const geo = new THREE.RingGeometry(inner, outer, 28, 2, -TRAIL_ARC, TRAIL_ARC).rotateX(-Math.PI / 2);
  // per-vertex brightness: 1 at the blade (angle 0), 0 at the arc's tail, brighter toward the tip
  const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), c = new THREE.Color(color);
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const ang = Math.atan2(z, x);                  // 0 .. TRAIL_ARC on the +Z side
    const along = 1 - Math.min(1, Math.max(0, ang / TRAIL_ARC));
    const r = (Math.hypot(x, z) - inner) / (outer - inner);
    const k = along * along * (0.35 + 0.65 * r) * 0.9;
    col[i * 3] = c.r * k; col[i * 3 + 1] = c.g * k; col[i * 3 + 2] = c.b * k;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide });
  const g = new THREE.Group();
  const a = new THREE.Mesh(geo, mat), b = new THREE.Mesh(geo, mat);
  b.rotation.y = Math.PI; // the other end of the blade
  g.add(a, b);
  return g;
}

// --- Yamato sword shield (user: hold the gun button = spinning swords as a shield) -------------
// SHIELD_N spectral blades lie flat (horizontal), tip to tail around Vergil at chest height, and
// the whole ring turns (user: the blades themselves don't spin). Summoned by one hold, it stays
// SHIELD_DUR s (user: not only while held; holding again renews it). Up: bolts are stopped from
// every side (player.blocks), melee hits are cut to SHIELD_MELEE, and enemies that touch the ring
// are cut every SHIELD_TICK (light, no hitstop) and shoved back out. Then it fades and removes itself.
const SHIELD_N = 6, SHIELD_R = 1.05, SHIELD_TICK = 0.35, SHIELD_DMG = 1.5, SHIELD_DUR = 5;
export const SHIELD_MELEE = 0.35; // share of melee damage that gets through the ring
export class SwordShield {
  // mode 'drone' (soldier Vergil, user): a ring of spinning attack drones instead of the blades
  constructor(g, player, mode = 'force') {
    this.g = g; this.p = player; this.mode = mode;
    this.t = 0; this.w = 0; this.held = true; this.dead = false;
    this.left = SHIELD_DUR; // seconds until it fades (renew() restarts it)
    this.root = new THREE.Group();
    this.items = [];
    this.cd = new Map(); // enemy -> next time the ring can cut it
    this.col = mode === 'drone' ? 0xff6040 : 0x6fb0ff;
    this.base = mode === 'drone' ? 1 : 0.85; // item scale
    for (let i = 0; i < SHIELD_N; i++) {
      const pivot = new THREE.Group(), b = mode === 'drone' ? makeDrone() : makeForceBlade(0x6fa8ff);
      b.scale.setScalar(this.base);
      pivot.add(b);
      this.root.add(pivot);
      this.items.push({ pivot, b });
    }
    g.scene.add(this.root);
    g.fx.flash?.(player.pos.clone().setY(player.pos.y + 1.2), this.col, 0.4);
    g.audio.sfx('sabSwingBig', 0.5, 1.2, 0);
  }
  get up() { return !this.dead && this.held && this.w >= 0.5; }
  renew() { this.held = true; this.left = SHIELD_DUR; }
  update(dt) {
    const g = this.g, p = this.p;
    if (p.dead) this.held = false;
    this.t += dt;
    this.left -= dt;
    if (this.left <= 0) this.held = false;
    this.w += ((this.held ? 1 : 0) - this.w) * Math.min(1, dt * (this.held ? 10 : 14));
    if (!this.held && this.w < 0.03) return this.kill();
    this.root.position.set(p.pos.x, p.pos.y + 1.15, p.pos.z);
    const spin = this.t * 5; // the ring turns ~0.8 rev / s
    this.items.forEach(({ pivot, b }, i) => {
      const a = spin + (i / SHIELD_N) * Math.PI * 2;
      const R = SHIELD_R * (0.4 + 0.6 * this.w);
      pivot.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
      // along the circle (tangent): blade = local +X
      pivot.rotation.set(0, -a - Math.PI / 2, 0);
      b.scale.setScalar(this.base * this.w);
      if (this.mode !== 'drone') b.rotation.z = Math.PI / 2 - 0.3; // standing up, leaning into the turn, like Niman's ring (user)
      if (this.mode === 'drone') b.rotation.y = this.t * 14 + i; // each drone spins too
    });
    // a soft whirr while up
    this.hum = (this.hum || 0) - dt;
    if (this.up && this.hum <= 0) { this.hum = 0.45; g.audio.sfx('sabSwing', 0.15, 1.7); }
    if (!this.up) return true;
    // cut and shove enemies that touch the ring
    for (const e of g.enemies) {
      if (!e.hittable || e.dead) continue;
      const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
      if (d > SHIELD_R + (e.radius || 0.5) + 0.25 || Math.abs(e.pos.y - p.pos.y) > 2.2) continue;
      if ((this.cd.get(e) || 0) > this.t) continue;
      this.cd.set(e, this.t + SHIELD_TICK);
      _v.set(dx, 0, dz);
      if (_v.lengthSq() < 1e-6) _v.copy(p.facing());
      _v.normalize();
      e.takeHit({ dmg: SHIELD_DMG * p.dmgMul(), dir: _v.clone(), push: 1.2, stun: 0.15 });
      g.onHit(e, { kind: 'melee', name: this.mode === 'drone' ? 'Drone Shield' : 'Sword Shield', dmg: SHIELD_DMG, noStop: true }, false);
      g.fx.sparks?.(e.chestPos(_to), this.mode === 'drone' ? 0xff8060 : 0x7cc0ff, 3, 3, 0.1);
    }
    return true;
  }
  // a bolt or blow stopped: flare the ring
  pulse() {
    this.g.fx.sparks?.(_w.copy(this.p.pos).setY(this.p.pos.y + 1.15), 0x9cd0ff, 5, 3, 0.12);
    this.g.audio.sfx('parryBlade', 0.35, 1.3);
  }
  kill() {
    if (this.dead) return false;
    this.dead = true;
    this.g.scene.remove(this.root);
    disposeTree(this.root);
    return false;
  }
}

// --- Spiral Swords / attack drones ---------------------------------------------------------------
// The small droids of every style are the games' own (user), with no glow added: KOTOR 1's floating astro droids
// (they hover by the Ebon Hawk on Dantooine), the red-eyed one for the attack and shield droids and the
// orange-eyed one for the shoulder; KOTOR 2's sensor ball, the training remote, for all of them. Without
// their files (built before this feature): a polished chrome ball with a glowing band
const DROIDS = { k1: { model: 'l_astro02', tex: 'n_astro03', shoulder: 'n_astro02' }, k2: { model: 'k2/c_senball' } };
const DROID_D = 0.13; // m across: one size for every droid in both games (user), so nothing scales them further
let droidKit = null;
export function droidModel(game) { return DROIDS[game === 'k2' ? 'k2' : 'k1'].model; }
export function setDroids(game, data) {
  droidKit = null;
  if (!data) return;
  const D = DROIDS[game === 'k2' ? 'k2' : 'k1'];
  const make = (tex) => {
    const prop = makeProp(data);
    if (tex) prop.userData.kmodel.retexture(tex);
    const box = new THREE.Box3().setFromObject(prop), s = DROID_D / Math.max(1e-3, box.max.x - box.min.x);
    const turn = new THREE.Group();
    prop.position.copy(box.getCenter(new THREE.Vector3())).multiplyScalar(-s);
    prop.scale.setScalar(s);
    turn.add(prop);
    // (KModel already stands it upright, looking along +z)
    prop.userData = {}; // clone() copies it
    return turn;
  };
  droidKit = { red: make(D.tex) };
  droidKit.shoulder = D.shoulder ? make(D.shoulder) : droidKit.red;
}
export function makeDrone(shoulder = false) { // shoulder: the one that floats beside him (Niman, Shii-Cho)
  const o = new THREE.Group();
  if (droidKit) { o.add((shoulder ? droidKit.shoulder : droidKit.red).clone(true)); return o; }
  const body = new THREE.Mesh(new THREE.SphereGeometry(0.06, 16, 12), new THREE.MeshStandardMaterial({ color: 0xd8dde4, metalness: 1, roughness: 0.12 }));
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.061, 0.006, 6, 24).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: shoulder ? 0x4aa8ff : 0xff5a3a }));
  const eye = fxSprite('fx_flare01', shoulder ? 0x3d8bff : 0xff3020, 0.14);
  eye.position.z = 0.055;
  o.add(body, band, eye);
  return o;
}
// (user: 2 swords, spinning, each latching onto an enemy; the 6 chain-stabbing ones hit too hard)
const SWORD_N = 2, DRONE_N = 4;
const SWORD_TICK = 0.4, SWORD_DMG = 2; // each sword cuts its enemy every 0.4 s: 5 dmg / s per sword
export class SpiralSwords {
  constructor(g, player, mode) {
    this.g = g; this.p = player; this.mode = mode; // 'force' | 'drone'
    this.t = 0; this.dur = 10; this.dead = false;
    this.root = new THREE.Group();
    this.items = [];
    this.cd = new Map();      // enemy -> next time it can be cut again
    this.fireT = 0.4;
    const n = mode === 'force' ? SWORD_N : DRONE_N;
    for (let i = 0; i < n; i++) {
      const o = new THREE.Group();
      if (mode === 'force') {
        o.add(makeForceBlade(), makeSpinTrail());
      } else {
        o.add(makeDrone());
      }
      this.root.add(o);
      this.items.push(o);
    }
    g.scene.add(this.root);
    g.fx.flash?.(player.pos.clone().setY(player.pos.y + 1.2), mode === 'force' ? 0x6fb0ff : 0xff6040, 0.5);
  }
  update(dt) {
    const g = this.g, p = this.p;
    this.t += dt;
    if (this.t >= this.dur || p.dead) return this.kill();
    const fade = Math.min(1, (this.dur - this.t) / 0.5, this.t / 0.3);
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    const n = this.items.length;
    if (this.mode === 'force') {
      // DSD summoned swords (user: 2 swords, spinning, they go to the enemies and stay on them):
      // each blade spins flat like a buzzsaw the whole time, flies to an enemy (the locked one
      // first, else the nearest within 25 m; the two prefer different enemies), sticks to it
      // circling its chest and cuts it every SWORD_TICK, then moves on when it dies. With nobody
      // left they wait beside Dante's shoulders.
      const f = p.facing();
      this.items.forEach((o, i) => {
        const u = o.userData;
        o.scale.setScalar(fade);
        o.rotation.set(0, this.t * 32 + i * Math.PI, 0.12); // the spin (user: faster) (blade = local X, flat)
        _w.copy(o.position).add(this.root.position); // blade in world space (root = player)
        // keep a live target; the other sword's target is the last choice
        const other = this.items[1 - i] && this.items[1 - i].userData.tgt;
        if (!u.tgt || !u.tgt.hittable || u.tgt.dead) u.tgt = fade >= 1 ? this.pickFor(_w, other) : null;
        let speed;
        if (u.tgt) {
          // goal: circling the target's chest
          const a = this.t * 4 + i * Math.PI;
          u.tgt.chestPos(_to);
          _to.x += Math.cos(a) * 0.55; _to.z += Math.sin(a) * 0.55;
          speed = 22;
          // cutting: only while actually at the target
          u.cd = (u.cd || 0) - dt;
          if (u.cd <= 0 && _w.distanceTo(_to) < 1.2) {
            u.cd = SWORD_TICK;
            const t = u.tgt;
            _v.subVectors(t.pos, p.pos).setY(0);
            if (_v.lengthSq() < 1e-6) _v.set(f.x, 0, f.z);
            _v.normalize();
            t.takeHit({ dmg: SWORD_DMG * p.dmgMul(), dir: _v.clone(), push: 0.1, stun: 0.12 });
            // (user: the hit sound was too loud) hitVol 0.3 instead of a full slash's 0.85
            g.onHit(t, { kind: 'melee', name: 'Spiral Swords', dmg: SWORD_DMG, noStop: true, hitVol: 0.3 }, false);
            g.fx.sparks?.(_w.clone(), 0x7cc0ff, 3, 3, 0.1);
            g.audio.sfx('sabSwing', 0.1, 1.6, 0);
          }
        } else {
          // waiting: one at each shoulder, a little behind
          const s = i ? 1 : -1;
          _to.set(p.pos.x - f.x * 0.5 - f.z * s * 0.8, p.pos.y + 1.9, p.pos.z - f.z * 0.5 + f.x * s * 0.8);
          speed = 16;
        }
        _d.subVectors(_to, _w);
        const dist = _d.length();
        if (dist > 1e-4) _w.addScaledVector(_d, Math.min(dist, speed * dt) / dist);
        o.position.copy(_w).sub(this.root.position);
      });
    } else {
      // quick, slightly erratic orbits at different radii / heights, like they're darting about
      const spin = this.t * 2.6;
      this.items.forEach((o, i) => {
        const a = spin * (1 + 0.15 * i) + (i / n) * Math.PI * 2;
        const R = 0.95 + 0.25 * Math.sin(this.t * 1.7 + i * 2.1);
        o.position.set(Math.cos(a) * R, 1.75 + 0.3 * Math.sin(this.t * 2.3 + i * 1.3), Math.sin(a) * R);
        o.rotation.y = -a;
        o.scale.setScalar(fade);
      });
      // one drone fires every 0.3 s (each about once a second) at the nearest enemy in 16 m
      this.fireT -= dt;
      if (this.fireT <= 0) {
        this.fireT = 0.3;
        const o = this.items[(this._k = ((this._k || 0) + 1) % n)];
        const from = o.getWorldPosition(new THREE.Vector3());
        const t = p.locked && p.locked.hittable ? p.locked : g.pickTarget(p.pos, p.facing(), 16, -1);
        if (t && t.hittable) {
          const to = t.chestPos(new THREE.Vector3());
          if (!g.world?.clearLine || g.world.clearLine(from, to)) {
            g.fx.tracer(from, to, 0xff5a30);
            _v.subVectors(t.pos, p.pos).setY(0).normalize();
            t.takeHit({ dmg: 3 * p.dmgMul(), dir: _v.clone(), push: 0.3, juggle: 1.2, stun: 0.2, gun: true });
            g.onHit(t, { kind: 'gun', name: 'Attack Drone', dmg: 3, noStop: true }, false);
            g.audio.sfx('blast', 0.25, 1.4);
          }
        }
      }
    }
    return true;
  }
  // a target for a flying sword: the locked enemy first, else the nearest hittable enemy within 25 m
  // of the player (nearest to `from` when given), preferring one other than `skip`
  pickFor(from, skip = null) {
    const g = this.g, p = this.p;
    if (p.locked && p.locked.hittable && p.locked !== skip) return p.locked;
    let best = null, bestD = Infinity, fallback = null;
    for (const e of g.enemies) {
      if (!e.hittable || e.dead) continue;
      if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > 25) continue;
      if (e === skip) { fallback = e; continue; }
      const o = from || p.pos;
      const d = Math.hypot(e.pos.x - o.x, e.pos.z - o.z);
      if (d < bestD) { bestD = d; best = e; }
    }
    return best || fallback;
  }
  kill() {
    if (this.dead) return false;
    this.dead = true;
    this.g.scene.remove(this.root);
    disposeTree(this.root);
    return false;
  }
}

// Yamato Y Y (pause) Y finisher: a small Void Slash taste - a quick ring of light and three cuts
// fanned across the front (much lighter than voidSlashFx)
export function yamatoFinishFx(g, pos, f, color = 0x9fd0ff) {
  const c = new THREE.Vector3(pos.x + f.x * 1.8, pos.y + 1.15, pos.z + f.z * 1.8);
  const r = fxSprite('fx_lensring', color, 0.25);
  r.position.copy(c);
  g.fx.add(r, 0.3, (it, k) => { r.scale.setScalar(0.4 + 3 * (1 - (1 - k) * (1 - k))); r.material.opacity = 0.8 * (1 - k); });
  // (user: the two strikes, then ONE big slash with a flare; no extra cuts) one cut, a big flare
  g.fx.heavySlash?.(c.clone(), color);
  const fl = fxSprite('fx_flare08', color, 1, 0.8);
  fl.position.copy(c);
  g.fx.add(fl, 0.35, (it, k) => { fl.scale.setScalar(2.5 + 4 * k); fl.material.opacity = 0.8 * (1 - k); });
  g.hitstop = Math.max(g.hitstop || 0, 0.08);
  g.shake?.(0.2);
}

// Dance Macabre's closing swings (user: grand effects, the last swing the finale).
// big = false: one of the hits before the end (a red ring, a cut, a heavy whoosh);
// big = true: the final baseball swing - a crescent of cuts across the front, a ring, a small
// flare, sparks, a short hit pause and shake, a heavy hit with a power crack under it
export function danceSwingFx(g, pos, f, big = false, color = 0xff5a3a) {
  const c = new THREE.Vector3(pos.x + f.x * 1.9, pos.y + 1.15, pos.z + f.z * 1.9);
  const ring = (delay, life, size, op) => {
    const r = fxSprite('fx_lensring', color, 0.25);
    r.position.copy(c);
    r.scale.setScalar(0.01);
    setTimeout(() => g.fx.add(r, life, (it, k) => { r.scale.setScalar(0.5 + size * (1 - (1 - k) * (1 - k))); r.material.opacity = op * (1 - k); }), delay);
  };
  if (!big) {
    ring(0, 0.25, 2.2, 0.7);
    g.fx.heavySlash?.(c.clone(), color);
    g.audio.sfx('swingBig', 0.7, 0.85);
    g.shake?.(0.12);
    return;
  }
  // (user: too grand, milder) one ring, a small flare, three cuts, a short pause and shake
  ring(0, 0.4, 4, 0.75);
  const fl = fxSprite('fx_flare08', 0xffb070, 1, 0.6);
  fl.position.copy(c);
  g.fx.add(fl, 0.3, (it, k) => { fl.scale.setScalar(1.5 + 3 * k); fl.material.opacity = 0.6 * (1 - k); });
  // the swing's crescent: three cuts swept across the front, left to right
  for (let i = 0; i < 3; i++) {
    const s = (i - 1) * 0.8;
    const p = new THREE.Vector3(c.x - f.z * s, c.y + 0.12 * (i - 1), c.z + f.x * s);
    setTimeout(() => g.fx.heavySlash?.(p, color), i * 40);
  }
  g.fx.sparks?.(c.clone(), 0xffa060, 10, 5, 0.18);
  g.hitstop = Math.max(g.hitstop || 0, 0.1);
  g.shake?.(0.25);
  g.audio.sfx('blastPower', 0.6, 0.8, 0);
  g.audio.sfx('hitHeavy', 0.8, 0.8, 0);
}

// Yamato Void Slash: space splits in front of Vergil, a sphere of cuts
export function voidSlashFx(g, center, color = 0x9fd0ff) {
  const r = fxSprite('fx_lensring', color, 0.3);
  r.position.copy(center);
  g.fx.add(r, 0.5, (it, k) => { r.scale.setScalar(0.5 + 6 * (1 - (1 - k) * (1 - k))); r.material.opacity = 0.9 * (1 - k); });
  const dis = fxSprite('fx_distortion', 0x6a8cff, 1, 0.7);
  dis.position.copy(center);
  g.fx.add(dis, 0.6, (it, k) => { dis.scale.setScalar(2 + 4 * k); dis.material.opacity = 0.7 * (1 - k); dis.material.rotation = k * 2; });
  const dark = fxSprite('fx_flare08', 0x7a9cff, 1, 0.9);
  dark.position.copy(center);
  g.fx.add(dark, 0.4, (it, k) => { dark.scale.setScalar(3 + 5 * k); dark.material.opacity = 0.9 * (1 - k); });
  for (let i = 0; i < 6; i++) {
    const p = center.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 1.6, (Math.random() - 0.5) * 3));
    setTimeout(() => g.fx.heavySlash?.(p, color), 40 + i * 45);
  }
  g.shake?.(0.3);
}

// --- Shii-Cho saber throw (Dante's Round Trip as a lightsaber throw) ------------------------------
// The blade leaves the hand spinning flat like a buzzsaw, flies to the target (lock-on, else the
// enemy ahead, else THROW_RANGE straight on), grinds there for THROW_HOLD s cutting everyone within
// THROW_R (each enemy every THROW_TICK), then flies back to the hand. Melee while it is out calls
// it back early (player.startAction). Soldier (vibroblade): the same, with a pale steel blade.
const THROW_RANGE = 11, THROW_HOLD = 2.6, THROW_R = 1.5, THROW_TICK = 0.18, THROW_DMG = 3.2; // hold 1.1 -> 2.6 s (user: longer)
export class ThrownSaber {
  constructor(g, player, { color = 0x4a9cff, target = null } = {}) {
    this.g = g; this.p = player; this.dead = false;
    this.state = 'out'; this.t = 0; this.cd = new Map();
    this.color = color;
    this.root = new THREE.Group();
    const blade = makeForceBlade(color);
    blade.scale.setScalar(1.15);
    this.spin = new THREE.Group();
    this.spin.add(blade, makeSpinTrail(color, 0.15, 0.7));
    this.root.add(this.spin);
    this.glow = fxSprite('fx_flare02', color, 1.6, 0.5);
    this.root.add(this.glow);
    this.pos = player.fig.bonePos(NERO_BONES.swordMount, new THREE.Vector3());
    this.root.position.copy(this.pos);
    this.target = target;
    const f = player.facing();
    this.aim = new THREE.Vector3(player.pos.x + f.x * THROW_RANGE, player.pos.y + 1.2, player.pos.z + f.z * THROW_RANGE);
    g.scene.add(this.root);
    g.audio.sfx('sabSwing', 0.7, 0.8);
  }
  goal(out) {
    if (this.state === 'back') return this.p.fig.bonePos(NERO_BONES.swordMount, out);
    if (this.target && this.target.hittable && !this.target.dead) return this.target.chestPos(out);
    return out.copy(this.aim);
  }
  recall() { if (this.state !== 'back') { this.state = 'back'; this.g.audio.sfx('sabSwing', 0.5, 1.1); } }
  update(dt) {
    const g = this.g, p = this.p;
    if (p.dead) return this.kill();
    this.t += dt;
    this.spin.rotation.set(0, this.t * 30, 0.1);
    this.glow.material.opacity = 0.35 + 0.15 * Math.sin(this.t * 40);
    const to = this.goal(_to);
    _d.subVectors(to, this.pos);
    const dist = _d.length();
    const speed = this.state === 'back' ? 26 : this.state === 'out' ? 22 : 6;
    if (this.state === 'hold') {
      // grind: small circles on the spot
      to.x += Math.cos(this.t * 5) * 0.4; to.z += Math.sin(this.t * 5) * 0.4;
      _d.subVectors(to, this.pos);
      if ((this.holdT -= dt) <= 0) this.recall();
    }
    const dd = _d.length();
    if (dd > 1e-4) this.pos.addScaledVector(_d, Math.min(dd, speed * dt) / dd);
    if (this.state === 'out') {
      // stop at walls too (sight line from the player's chest)
      const wall = g.world?.clearLine && !g.world.clearLine(_w.copy(p.pos).setY(p.pos.y + 1.2), this.pos);
      if (dist < 0.4 || wall || this.t > 1.2) { this.state = 'hold'; this.holdT = THROW_HOLD; }
    } else if (this.state === 'back' && dist < 0.5) return this.kill(true);
    this.root.position.copy(this.pos);
    // cutting: everyone near the spinning blade, each every THROW_TICK
    for (const e of g.enemies) {
      if (!e.hittable || e.dead) continue;
      e.chestPos(_c);
      if (_c.distanceTo(this.pos) > THROW_R) continue;
      const next = this.cd.get(e) || 0;
      if (g.time < next) continue;
      this.cd.set(e, g.time + THROW_TICK);
      _v.subVectors(e.pos, p.pos).setY(0);
      if (_v.lengthSq() < 1e-6) _v.set(0, 0, 1);
      _v.normalize();
      e.takeHit({ dmg: THROW_DMG * p.dmgMul(), dir: _v.clone(), push: 0.25, stun: 0.3 });
      g.onHit(e, { kind: 'melee', name: 'Saber Throw', dmg: THROW_DMG, noStop: true, hitVol: 0.45 }, false);
      p.disarm?.(e);
      g.fx.sparks?.(_c.clone(), this.color, 4, 3, 0.12);
    }
    return true;
  }
  kill(caught = false) {
    if (this.dead) return false;
    this.dead = true;
    this.g.scene.remove(this.root);
    disposeTree(this.root);
    if (caught) this.g.audio.sfx('sabClash', 0.35, 1.4, 0);
    return false;
  }
}