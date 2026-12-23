// Player special effects that live on their own after the move that made them:
// - DriveWave: Dante's Drive / Over Drive and Force Edge's Drive (a blade of light runs along the
//   ground, hits each enemy once, stops at walls)
// - SpiralSwords: Dante's hold-B summon (DMC5 Devil Sword Dante's spiral swords). Jedi = spinning
//   Force swords that latch onto enemies and cut them; soldier (no Force yet) = blade droids that do
//   the same (user: a spinning blade droid, the Jedi's damage)
// All sprites are KOTOR's (kfx.js).
import * as THREE from 'three';
import { makeProp, SaberTrail, SABER_COLORS } from './kotor.js';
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
  // hilt in the blade's own colour, core toward white (user: the red spinning sabers' hilts red too); the default blue keeps
  // its old pale blue core and blue hilt
  const def = color === 0x4a9cff, coreCol = def ? 0xbfe0ff : new THREE.Color(color).lerp(new THREE.Color(0xffffff), 0.5), hiltCol = def ? 0x7fb4ff : color;
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 1.05, 6).rotateZ(Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: coreCol, transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false }));
  // fx_laser_01's long axis is V: build tall, turn it along X (one upright, one flat)
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.25).rotateZ(Math.PI / 2), fxMat('fx_laser_01', color, 0.28));
  const glow2 = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 1.25).rotateZ(Math.PI / 2).rotateX(Math.PI / 2), fxMat('fx_laser_01', color, 0.28));
  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.22, 8).rotateZ(Math.PI / 2).translate(-0.62, 0, 0),
    new THREE.MeshBasicMaterial({ color: hiltCol, transparent: true, opacity: 0.2, blending: THREE.AdditiveBlending, depthWrite: false }));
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
// SHIELD_N spectral blades lie flat (horizontal), pointing outward from Vergil at chest height, and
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
      // blade = local +X. Sabers: flat, pointing straight out from his body like spokes, hilts inward (user, Makashi and Juyo)
      pivot.rotation.set(0, this.mode === 'drone' ? -a - Math.PI / 2 : -a, 0);
      b.scale.setScalar(this.base * this.w);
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
const SWORD_N = 2; // (user: tried 4, back to 2). The soldier's blade droids: as many
// the soldier's Spiral Swords (user): the small droid with two steel blades turning flat round it like a buzzsaw, a faint
// blur behind them. The droid keeps its one size (DROID_D); the blades reach about as far as a spiral sword's
const DROID_BLADE_COL = 0xff6040;
function makeBladeDroid() {
  const o = new THREE.Group(), spin = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0xc4ccd4, metalness: 0.6, roughness: 0.3 });
  for (const turn of [0, Math.PI]) {
    // from the droid's rim out, narrowing to the point
    const shape = new THREE.Shape([new THREE.Vector2(0.05, -0.022), new THREE.Vector2(0.3, -0.016), new THREE.Vector2(0.36, 0), new THREE.Vector2(0.3, 0.016), new THREE.Vector2(0.05, 0.022)]);
    const blade = new THREE.Mesh(new THREE.ShapeGeometry(shape).rotateX(-Math.PI / 2), mat);
    blade.material.side = THREE.DoubleSide;
    blade.rotation.y = turn;
    spin.add(blade);
  }
  spin.add(makeSpinTrail(0x9aa8b8, 0.08, 0.37));
  o.add(makeDrone(), spin);
  return { o, spin };
}
const SWORD_SIZE = 0.6; // the spiral swords' scale (user: smaller)
const SWORD_TICK = 0.4, SWORD_DMG = 2; // each sword cuts its enemy every 0.4 s: 5 dmg / s per sword
// Dante's spectral swords are red (user: like his helper sabers; Vergil's stay blue)
export class SpiralSwords {
  constructor(g, player, mode) {
    this.g = g; this.p = player; this.mode = mode; // 'force' | 'drone' (the soldier's blade droids)
    this.t = 0; this.dur = 10; this.dead = false;
    this.root = new THREE.Group();
    this.items = [];
    this.cd = new Map();      // enemy -> next time it can be cut again
    this.fireT = 0.4;
    this.col = mode === 'force' ? SABER_COLORS[g.saberColor] || SABER_COLORS.blue : DROID_BLADE_COL; // the lightsaber's colour (user; was always red)
    this.name = mode === 'force' ? 'Spiral Swords' : 'Blade Droid';
    for (let i = 0; i < SWORD_N; i++) {
      let o;
      if (mode === 'force') {
        o = new THREE.Group();
        o.add(makeForceBlade(this.col), makeSpinTrail(this.col));
      } else {
        const d = makeBladeDroid();
        o = d.o;
        o.userData.spin = d.spin;
      }
      this.root.add(o);
      this.items.push(o);
    }
    g.scene.add(this.root);
    g.fx.flash?.(player.pos.clone().setY(player.pos.y + 1.2), this.col, 0.5);
  }
  update(dt) {
    const g = this.g, p = this.p;
    this.t += dt;
    if (this.t >= this.dur || p.dead) return this.kill();
    const fade = Math.min(1, (this.dur - this.t) / 0.5, this.t / 0.3);
    this.root.position.set(p.pos.x, p.pos.y, p.pos.z);
    const n = this.items.length;
    {
      // DSD summoned swords (user: 2, spinning, they go to the enemies and stay on them):
      // each blade spins flat like a buzzsaw the whole time, flies to an enemy (the locked one
      // first, else the nearest within 25 m; they prefer enemies no other sword has), sticks to it
      // circling its chest and cuts it every SWORD_TICK, then moves on when it dies. With nobody
      // left they wait beside Dante's shoulders (more than two: stacked, two a side).
      // The soldier's blade droids do all of it the same, the blades spinning round the droid
      const f = p.facing(), step = Math.PI * 2 / n;
      this.items.forEach((o, i) => {
        const u = o.userData;
        if (u.spin) { o.scale.setScalar(fade); o.rotation.set(0, 0, 0.12); u.spin.rotation.y = this.t * 32 + i * step; }
        else { o.scale.setScalar(fade * SWORD_SIZE); o.rotation.set(0, this.t * 32 + i * step, 0.12); } // the spin (user: faster) (blade = local X, flat)
        _w.copy(o.position).add(this.root.position); // blade in world space (root = player)
        // keep a live target; the other swords' targets are the last choice
        if (!u.tgt || !u.tgt.hittable || u.tgt.dead) {
          const taken = new Set(this.items.filter((x) => x !== o && x.userData.tgt).map((x) => x.userData.tgt));
          u.tgt = fade >= 1 ? this.pickFor(_w, taken) : null;
        }
        let speed;
        if (u.tgt) {
          // goal: circling the target's chest (swords sharing an enemy spread round it)
          const a = this.t * 4 + i * step;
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
            g.onHit(t, { kind: 'melee', name: this.name, dmg: SWORD_DMG, noStop: true, hitVol: 0.3 }, false);
            g.fx.sparks?.(_w.clone(), this.col, 3, 3, 0.1);
            g.audio.sfx('sabSwing', 0.1, 1.6, 0);
          }
        } else {
          // waiting: two at each shoulder, a little behind, one above the other (user: same spot, only the height differs)
          const s = i % 2 ? 1 : -1, row = Math.floor(i / 2);
          _to.set(p.pos.x - f.x * 0.5 - f.z * s * 0.8, p.pos.y + 1.9 + 0.5 * row, p.pos.z - f.z * 0.5 + f.x * s * 0.8);
          speed = 16;
        }
        _d.subVectors(_to, _w);
        const dist = _d.length();
        if (dist > 1e-4) _w.addScaledVector(_d, Math.min(dist, speed * dt) / dist);
        o.position.copy(_w).sub(this.root.position);
      });
    }
    return true;
  }
  // a target for a flying sword: the locked enemy first, else the nearest hittable enemy within 25 m
  // of the player (nearest to `from` when given), preferring one other than `skip`
  // taken: enemies other swords are on (a Set), chosen only when nobody else is in reach (the nearest of them)
  pickFor(from, taken = new Set()) {
    const g = this.g, p = this.p;
    if (p.locked && p.locked.hittable && !taken.has(p.locked)) return p.locked;
    let best = null, bestD = Infinity, fallback = null, fbD = Infinity;
    for (const e of g.enemies) {
      if (!e.hittable || e.dead) continue;
      if (Math.hypot(e.pos.x - p.pos.x, e.pos.z - p.pos.z) > 25) continue;
      const o = from || p.pos;
      const d = Math.hypot(e.pos.x - o.x, e.pos.z - o.z);
      if (taken.has(e)) { if (d < fbD) { fbD = d; fallback = e; } continue; }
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
// ---------- Nero's gadgets (user: DMC5's Devil Breakers) ----------
const foe = (e) => e && e.hittable && !e.dead && !(e.cfg && e.cfg.ally);
// the enemy a gadget goes for: the locked one, else the nearest within `range` of the player, ahead first
export function gadgetTarget(g, p, range = 25) {
  if (foe(p.locked)) return p.locked;
  const f = p.facing();
  let best = null, bestS = Infinity;
  for (const e of g.enemies) {
    if (!foe(e)) continue;
    const dx = e.pos.x - p.pos.x, dz = e.pos.z - p.pos.z, d = Math.hypot(dx, dz);
    if (d > range) continue;
    const s = d * (d > 0.5 && (dx * f.x + dz * f.z) / d < 0.3 ? 2.5 : 1); // behind him: only if nobody is ahead
    if (s < bestS) { bestS = s; best = e; }
  }
  return best;
}

// Punch Line as the Seeker Remote (user: "remote / drone circling around enemy", damage like Dante's Spiral Swords, a
// shorter time): KOTOR's training remote flies to the target and circles its chest, lunging into it every REMOTE_TICK
// (user: no blaster, a lunge and a hit sound); a dead target hands it to the nearest enemy, nobody left sends it home.
// `ram` (the Break Age, hold B): it dives into the target and blows up for ram damage instead.
// When its time is up, or B is pressed while it is out (user), it flies back to his hand: back there, a blip (player.js
// remoteBack). A trail follows it while it attacks (user)
const REMOTE_TICK = 0.4, REMOTE_DMG = 9, REMOTE_DUR = 5, REMOTE_SPLASH = 2.2; // SPLASH: the others it hits on each bump (m) // (user: higher) about twice the Spiral Swords' rate, for half as long
export class SeekerRemote {
  constructor(g, player, from, target) {
    this.g = g; this.p = player;
    this.t = 0; this.dur = REMOTE_DUR; this.dead = false; this.cd = 0.25; this.dash = 0; // dash: lunging in
    this.tgt = target; this.ram = 0; this.home = false;
    this.o = makeDrone();
    this.o.scale.setScalar(1.6);
    this.o.position.copy(from);
    g.scene.add(this.o);
    this.trail = new SaberTrail(g.scene, new THREE.Color(0xff9a50));
    g.fx.flash(from.clone(), 0xff7a40, 0.4);
  }
  // pressed again while out: off to the new target, the time starts over
  renew(target) { if (target) this.tgt = target; this.t = 0; this.home = false; }
  // called back (B while it is out): home to his hand
  recall() { if (!this.ram) { this.home = true; this.tgt = null; } }
  // the Break Age: dives into its target (or the given one) and blows up
  detonate(target, dmg) { if (target) this.tgt = target; this.ram = dmg; this.t = Math.min(this.t, this.dur - 1.5); }
  update(dt) {
    const g = this.g, p = this.p, o = this.o;
    this.t += dt;
    if (p.dead || this.t >= this.dur + 4) return this.kill(true); // (lost on the way home: gone)
    if (this.t >= this.dur && !this.ram) this.recall();
    if (this.home) this.tgt = null;
    else if (!foe(this.tgt)) this.tgt = gadgetTarget(g, p);
    const a = this.t * 5.5;
    let speed = 18;
    if (this.tgt) {
      this.tgt.chestPos(_to);
      if (this.ram || this.dash > 0) speed = this.ram ? 26 : 24; // straight in
      else { _to.x += Math.cos(a) * 0.9; _to.z += Math.sin(a) * 0.9; _to.y += 0.25 + 0.15 * Math.sin(this.t * 3.1); }
    } else {
      // nobody left, called back or its time up: home to his hand, gone on arrival
      p.fig.bonePos(NERO_BONES.rHand, _to);
      speed = 16;
      if (o.position.distanceTo(_to) < 0.5) { this.kill(false); p.remoteBack?.(); return false; }
    }
    _d.subVectors(_to, o.position);
    const dist = _d.length();
    if (dist > 1e-4) o.position.addScaledVector(_d, Math.min(dist, speed * dt) / dist);
    if (this.tgt) { this.tgt.chestPos(_c); o.lookAt(_c); }
    // the trail: a short ribbon across its path while it goes for an enemy
    _c.set(0, 0.11, 0); _v.set(0, -0.11, 0);
    this.trail.update(_v.add(o.position), _c.add(o.position), !!this.tgt);
    if (!this.tgt) return true;
    if (this.ram) { if (dist < 0.4) this.blowUp(); return !this.dead; }
    this.cd -= dt;
    if (this.dash > 0) {
      this.dash -= dt;
      if (dist < 0.35) { // the bump: a hit, then back out to its circle
        this.dash = 0;
        const t = this.tgt;
        _v.subVectors(t.pos, p.pos).setY(0);
        if (_v.lengthSq() < 1e-6) _v.copy(p.facing());
        _v.normalize();
        t.takeHit({ dmg: REMOTE_DMG * p.dmgMul(), dir: _v.clone(), push: 0.2, stun: 0.15 });
        g.onHit(t, { kind: 'melee', name: 'Seeker Remote', dmg: REMOTE_DMG, noStop: true, hitSfx: ['fistMetal', 'fistHit2'] }, false);
        // and whoever else is close to it (user: the drone hurts the enemies near it too), a little less
        for (const e of g.enemies) {
          if (e === t || !foe(e)) continue;
          e.chestPos(_c);
          if (_c.distanceTo(o.position) > REMOTE_SPLASH) continue;
          const dir = new THREE.Vector3(_c.x - o.position.x, 0, _c.z - o.position.z);
          if (dir.lengthSq() < 1e-4) dir.copy(_v);
          e.takeHit({ dmg: REMOTE_DMG * 0.6 * p.dmgMul(), dir: dir.normalize(), push: 0.3, stun: 0.15 });
          g.onHit(e, { kind: 'melee', name: 'Seeker Remote', dmg: REMOTE_DMG * 0.6, noStop: true, hitVol: 0.5 }, false);
        }
        g.fx.sparks(o.position.clone(), 0xffd0a0, 4, 3, 0.08);
      }
    } else if (this.cd <= 0 && dist < 1.4) { this.cd = REMOTE_TICK; this.dash = 0.3; }
    return true;
  }
  blowUp() {
    const g = this.g, p = this.p, at = this.o.position.clone(), dmg = this.ram, R = 3;
    for (const e of g.enemies) {
      if (!foe(e)) continue;
      const c = e.chestPos(new THREE.Vector3()), d = c.distanceTo(at);
      if (e !== this.tgt && d > R) continue;
      const dir = new THREE.Vector3(c.x - at.x, 0, c.z - at.z);
      if (dir.lengthSq() < 0.01) dir.set(e.pos.x - p.pos.x, 0, e.pos.z - p.pos.z);
      if (dir.lengthSq() < 1e-4) dir.copy(p.facing());
      e.takeHit({ dmg: dmg * (e === this.tgt ? 1 : 0.5) * p.dmgMul(), dir: dir.normalize(), push: 7, launch: 5, stun: 1.2 });
      g.onHit(e, { kind: 'gun', name: 'Seeker Remote: Break', dmg, noStop: true }, false);
    }
    const ball = fxSprite('fx_flare02', 0xff5a28, 1);
    ball.position.copy(at);
    g.fx.add(ball, 0.45, (it, k) => { ball.scale.setScalar(R * (1 + 2 * Math.sqrt(k))); ball.material.opacity = 1 - k * k; });
    g.fx.flash(at.clone(), 0xfff0d0, 0.8);
    g.fx.sparks(at.clone(), 0xff9a50, 30, 8, 0.16, 0.5);
    g.audio.sfx('grenade', 1, 1.1);
    g.hitstop = Math.max(g.hitstop, 0.06);
    g.shake(0.4);
    g.addStyle(40, 'Seeker Remote: Break');
    this.kill(false);
  }
  kill(flash) {
    if (this.dead) return false;
    this.dead = true;
    if (flash) this.g.fx.flash(this.o.position.clone(), 0xff7a40, 0.3);
    this.g.scene.remove(this.o);
    this.g.scene.remove(this.trail.mesh);
    this.trail.mesh.geometry.dispose(); this.trail.mesh.material.dispose();
    return false;
  }
}

// Gerbera's push (user: no laser, just a ring around the player): a flat pink ring round his waist that spreads out and
// fades, going along with him as he flies
export function gerberaRing(g, p) {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 48).rotateX(-Math.PI / 2),
    new THREE.MeshBasicMaterial({ color: GERBERA, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  const set = () => m.position.set(p.pos.x, p.pos.y + 0.9, p.pos.z);
  set();
  g.fx.add(m, 0.4, (it, k) => { set(); m.scale.setScalar(0.5 + 1.6 * Math.sqrt(k)); m.material.opacity = 0.9 * (1 - k); });
}

// a picture of the remote droid (user: the Seeker Remote's icon is the droid itself): the model drawn once with the game's
// renderer into a small target, as a data URL; null while the droid model isn't loaded
export function droidIcon(renderer, out = 64) {
  if (!droidKit) return null;
  const size = 256; // drawn big, then cropped to the droid's own pixels
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.01, 10);
  const o = makeDrone();
  o.rotation.y = 0.6;
  scene.add(o, new THREE.AmbientLight(0xffffff, 1.2));
  const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.position.set(1, 2, 3); scene.add(sun);
  const box = new THREE.Box3().setFromObject(o), c = box.getCenter(new THREE.Vector3()), r = box.getSize(new THREE.Vector3()).length() / 2;
  cam.position.set(c.x, c.y + r * 0.6, c.z + r * 3.6); cam.lookAt(c);
  const rt = new THREE.WebGLRenderTarget(size, size);
  const was = renderer.getRenderTarget(), wasClear = renderer.getClearAlpha(), wasColor = renderer.getClearColor(new THREE.Color());
  renderer.setRenderTarget(rt); renderer.setClearColor(0x000000, 0); renderer.clear(); renderer.render(scene, cam);
  const px = new Uint8Array(size * size * 4);
  renderer.readRenderTargetPixels(rt, 0, 0, size, size, px);
  renderer.setRenderTarget(was); renderer.setClearColor(wasColor, wasClear);
  rt.dispose(); disposeTree(o);
  const cv = document.createElement('canvas'); cv.width = cv.height = size;
  const ctx = cv.getContext('2d'), im = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++) im.data.set(px.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4); // GL rows are bottom-first
  ctx.putImageData(im, 0, 0);
  let x0 = size, y0 = size, x1 = -1, y1 = -1;
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (im.data[(y * size + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (x1 < 0) return null;
  const side = Math.max(x1 - x0, y1 - y0) + 4, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const o2 = document.createElement('canvas'); o2.width = o2.height = out;
  const c2 = o2.getContext('2d');
  c2.filter = 'brightness(1.35) contrast(1.1)';
  c2.drawImage(cv, cx - side / 2, cy - side / 2, side, side, 0, 0, out, out);
  return o2.toDataURL();
}

// a laser segment a -> b (additive, a white core in a coloured glow), fading over `life`
const GERBERA = 0xff5ac8; // DMC5's Gerbera shines pink
export function laserFx(g, a, b, color = GERBERA, w = 0.09, life = 0.22) {
  const len = a.distanceTo(b);
  if (len < 0.05) return;
  const grp = new THREE.Group(), mats = [];
  for (const [r, c, op] of [[w, color, 0.55], [w * 0.35, 0xffffff, 0.95]]) {
    const m = new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false });
    m.userData.op = op;
    mats.push(m);
    grp.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), m));
  }
  grp.position.copy(a);
  grp.lookAt(b);
  grp.scale.set(1, 1, len);
  g.fx.add(grp, life, (it, k) => { for (const m of mats) m.opacity = m.userData.op * (1 - k); grp.scale.x = grp.scale.y = 1 + k; });
}

// enemies near the segment a -> b (within `r` of it, at about its height), nearest first
function alongSegment(g, a, b, r, skip) {
  const out = [], ab = _w.subVectors(b, a), L2 = ab.lengthSq();
  for (const e of g.enemies) {
    if (!foe(e) || skip.has(e)) continue;
    e.chestPos(_c);
    const t = L2 > 0 ? Math.max(0, Math.min(1, _v.subVectors(_c, a).dot(ab) / L2)) : 0;
    _home.copy(a).addScaledVector(ab, t);
    if (Math.hypot(_c.x - _home.x, _c.z - _home.z) < r + (e.cfg?.radius || 0.4) && Math.abs(_c.y - _home.y) < 1.4) out.push([t, e]);
  }
  return out.sort((x, y) => x[0] - y[0]).map((x) => x[1]);
}

// a wall's normal where a line from `from` along `dir` meets it at distance d (flat, from two side probes)
function wallNormal(g, from, dir, d) {
  const side = new THREE.Vector3(-dir.z, 0, dir.x);
  const pts = [];
  for (const s of [-0.25, 0.25]) {
    const o = from.clone().addScaledVector(side, s), dd = g.world.wallDist(o, dir, d + 3);
    if (!isFinite(dd)) return null;
    pts.push(o.addScaledVector(dir, dd));
  }
  const t = pts[1].sub(pts[0]).setY(0);
  if (t.lengthSq() < 1e-6) return dir.clone().negate();
  const n = new THREE.Vector3(-t.z, 0, t.x).normalize();
  return n.dot(dir) > 0 ? n.negate() : n;
}

// Gerbera's shot: a laser from `from` along `dir` that bounces off up to `bounces` walls (user: DMC5's Gerbera), hitting
// each enemy on its way once. Returns how many it hit
export function gerberaLaser(g, p, from, dir, { dmg = 14, bounces = 3, range = 34, name = 'Gerbera' } = {}) {
  const hit = new Set();
  let a = from.clone(), d = dir.clone().normalize(), left = range;
  for (let i = 0; i <= bounces && left > 0.5; i++) {
    const wd = g.world.wallDist ? g.world.wallDist(a, d, left) : Infinity;
    const len = Math.min(left, isFinite(wd) ? wd : left);
    const b = a.clone().addScaledVector(d, len);
    laserFx(g, a, b);
    for (const e of alongSegment(g, a, b, 0.5, hit)) {
      hit.add(e);
      // (user: Gerbera stuns and does damage) heavy: every hit staggers, not only every few as with blaster bolts
      e.takeHit({ dmg: dmg * p.dmgMul(), dir: d.clone().setY(0).normalize(), push: 2.5, stun: 1.0, gun: true, heavy: true });
      g.onHit(e, { kind: 'gun', name, dmg, noStop: true }, false);
      g.fx.flash(e.chestPos(new THREE.Vector3()), GERBERA, 0.35);
    }
    left -= len;
    if (!isFinite(wd) || wd > len + 0.01) break; // ran out of range in the open
    g.fx.flash(b.clone(), GERBERA, 0.3);
    const n = wallNormal(g, a, d, wd);
    if (!n) break;
    d.addScaledVector(n, -2 * d.dot(n)).normalize();
    a = b.addScaledVector(d, 0.05);
  }
  g.audio.sfx('blast', 0.45, 1.9);
  if (hit.size) g.addStyle(10 + 8 * hit.size, name);
  return hit.size;
}

// Gerbera's Break Age: one straight beam from the hand, swept by the caller; `tick` = deal damage this frame
export function gerberaBeam(g, p, from, dir, dmg, tick, range = 26) {
  const wd = g.world.wallDist ? g.world.wallDist(from, dir, range) : Infinity;
  const b = from.clone().addScaledVector(dir, Math.min(range, isFinite(wd) ? wd : range));
  laserFx(g, from, b, GERBERA, 0.22, 0.08);
  if (!tick) return;
  for (const e of alongSegment(g, from, b, 0.9, new Set())) {
    e.takeHit({ dmg: dmg * p.dmgMul(), dir: dir.clone().setY(0).normalize(), push: 0.6, stun: 0.3, gun: true });
    g.onHit(e, { kind: 'gun', name: 'Gerbera: Break', dmg, noStop: true, hitVol: 0.4 }, false);
  }
  g.fx.sparks(b.clone(), GERBERA, 4, 4, 0.1);
}

// Petal Ray, Gerbera's Break Age in the air (user; DMC5: several lasers that ricochet off floors and walls). petalDir: where
// the i-th one goes. The even ones at the enemies around in turn, slightly off so they don't lie on one another, the odd
// ones open round the aim like petals
export function petalDir(g, p, from, i) {
  const near = g.enemies.filter((e) => foe(e) && e.pos.distanceTo(p.pos) < 18).sort((x, y) => (y === p.locked) - (x === p.locked) || x.pos.distanceTo(p.pos) - y.pos.distanceTo(p.pos)).slice(0, 5);
  const f = p.facing(), t = near.length ? near[(i >> 1) % near.length] : null;
  const axis = t ? t.chestPos(new THREE.Vector3()).sub(from).normalize() : new THREE.Vector3(f.x, -1, f.z).normalize();
  const side = new THREE.Vector3(-axis.z, 0, axis.x);
  if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
  side.normalize();
  const up = new THREE.Vector3().crossVectors(side, axis), a = i * 2.4, r = i % 2 ? 0.75 : t ? 0.03 : 0.3; // 2.4: the golden angle, an even spread
  return axis.addScaledVector(side, Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r).normalize();
}
// one ray: a short bolt of laser in flight. It hits each enemy once between two bounces, passes through, and as it comes off
// the floor or a wall it bends toward an enemy that is roughly on its way
const PETAL = { speed: 30, range: 45, bounces: 6, len: 3.2, r: 0.45 };
export class PetalRay {
  constructor(g, p, from, dir, dmg) {
    this.g = g; this.p = p; this.dmg = dmg; this.dead = false;
    this.pos = from.clone(); this.dir = dir.clone(); this.left = PETAL.range; this.n = 0; this.hit = new Set();
    this.floor = p.groundY ?? 0;
    this.o = new THREE.Group();
    for (const [r, c, op] of [[0.08, GERBERA, 0.6], [0.028, 0xffffff, 0.95]]) {
      this.o.add(new THREE.Mesh(new THREE.CylinderGeometry(r, r, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5),
        new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })));
    }
    g.scene.add(this.o);
    this.leg();
  }
  // a new straight stretch: where it starts, and how far off the next wall is
  leg() {
    this.start = this.pos.clone();
    this.gone = 0;
    this.wall = this.g.world.wallDist ? this.g.world.wallDist(this.pos, this.dir, this.left) : Infinity;
    this.hit.clear();
  }
  update(dt) {
    if (this.dead) return;
    const g = this.g;
    let step = Math.min(PETAL.speed * dt, this.left);
    while (step > 1e-4 && !this.dead) {
      const d = Math.min(step, 0.5, Math.max(0.001, this.wall - this.gone));
      const a = this.pos.clone();
      this.pos.addScaledVector(this.dir, d);
      this.gone += d; this.left -= d; step -= d;
      for (const e of alongSegment(g, a, this.pos, PETAL.r, this.hit)) {
        this.hit.add(e);
        const dir = new THREE.Vector3(this.dir.x, 0, this.dir.z);
        if (dir.lengthSq() < 1e-4) dir.copy(this.p.facing());
        e.takeHit({ dmg: this.dmg * this.p.dmgMul(), dir: dir.normalize(), push: 0.8, stun: 0.7, juggle: 2.5, gun: true, heavy: true });
        g.onHit(e, { kind: 'gun', name: 'Petal Ray', dmg: this.dmg, noStop: true, hitVol: 0.4 }, false);
        g.fx.flash(e.chestPos(new THREE.Vector3()), GERBERA, 0.3);
        g.addStyle(4, 'Petal Ray');
      }
      // off the floor (its height under the ray; past the walkmesh the last one known) and the ceiling
      const fy = g.world.floorAt(this.pos.x, this.pos.z, this.pos.y + 0.5);
      if (fy !== null) this.floor = fy;
      const top = this.floor + (g.world.airCap?.(this.pos.x, this.pos.z, this.floor) ?? 7) + 2;
      if (this.dir.y < 0 && this.pos.y <= this.floor + 0.06) { this.pos.y = this.floor + 0.07; this.bounce(new THREE.Vector3(0, 1, 0)); }
      else if (this.dir.y > 0 && this.pos.y >= top) this.bounce(new THREE.Vector3(0, -1, 0));
      else if (this.gone >= this.wall - 0.002) this.bounce(wallNormal(g, this.start, this.dir, this.wall) || this.dir.clone().negate());
    }
    if (this.dead) return;
    if (this.left <= 1e-3) return this.kill();
    const len = Math.max(0.05, Math.min(PETAL.len, this.gone));
    this.o.position.copy(this.pos).addScaledVector(this.dir, -len);
    this.o.lookAt(this.pos);
    this.o.scale.set(1, 1, len);
  }
  bounce(n) {
    const g = this.g, tail = Math.min(PETAL.len, this.gone);
    laserFx(g, this.pos.clone().addScaledVector(this.dir, -tail), this.pos, GERBERA, 0.08, 0.16);
    g.fx.flash(this.pos.clone(), GERBERA, 0.25);
    if (++this.n > PETAL.bounces) return this.kill();
    if (this.dir.dot(n) < 0) this.dir.addScaledVector(n, -2 * this.dir.dot(n));
    this.pos.addScaledVector(n, 0.03);
    let best = null, bd = 12;
    for (const e of g.enemies) {
      if (!foe(e)) continue;
      const to = e.chestPos(new THREE.Vector3()).sub(this.pos), d = to.length();
      if (d < 0.3 || d > bd || to.dot(this.dir) / d < 0.4) continue;
      bd = d; best = to.divideScalar(d);
    }
    if (best) this.dir.lerp(best, 0.6);
    this.dir.normalize();
    this.leg();
  }
  kill() {
    if (this.dead) return;
    this.dead = true;
    this.g.scene.remove(this.o);
    disposeTree(this.o);
  }
}
