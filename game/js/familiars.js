// Niman form (Vergil, double-tap D-pad up), built on DMC5's V animations. User: no visible
// familiars: V's commands land as Force attacks instead (spectral sabers that appear at the target
// and cut, user: "literal sabers, not just effect"; Force lightning from the hand; held X, Griffon's
// charged thunder running along the ground), and they never stop him moving (player.js
// plays his gestures on the arms only). Soldier (no Force powers, user): Nero's animations, no
// sword; Y sends the attack drone (Dante's soldier drone, AssistDroid) lunging into the target on
// every cut; X is the blaster in his hand: a three-round burst, a charged shot (three levels, as
// the Force's thunder), lock-on + forward = Piercing Bolt. The Force Storm (hold B) is gone (user).
import * as THREE from 'three';
import { makeDrone, makeForceBlade } from './specials.js';
import { THUNDER_SAP } from './eshield.js';
import { stasis } from './stalemate.js';

const _v = new THREE.Vector3(), _c = new THREE.Vector3();

// one hit: damage scales with the player's form (dmgMul); small hits skip the hit pause
export function nimanHit(g, p, e, from, { dmg, name, push = 1, launch = 0, stun = 0.5, juggle, heavy = false, gun = false, sap, finish }) {
  _v.subVectors(e.pos, from).setY(0);
  if (_v.lengthSq() < 1e-6) _v.copy(p.facing());
  _v.normalize();
  e.takeHit({ dmg: dmg * p.dmgMul(), dir: _v.clone(), push, launch, stun, juggle, gun, sap, finish }); // sap: breaks shields (eshield.js); finish: ends a stunned enemy (stalemate.js)
  g.onHit(e, { kind: 'melee', name, dmg, noStop: !heavy, heavyFx: heavy, hitVol: 0.6 }, false);
}

// every hittable enemy within r of pt (and roughly level with it)
export function enemiesNear(g, pt, r, dy = 2.5) {
  return g.enemies.filter((e) => {
    if (!e.hittable || e.dead) return false;
    const q = e.hull ? e.near(pt, _nearF) : e.pos; // a big body (the krayt's hull): anywhere on it
    return Math.hypot(q.x - pt.x, q.z - pt.z) < r && Math.abs(q.y - pt.y) < dy;
  });
}
const _nearF = new THREE.Vector3();

// ---------------------------------------------------------------- invisible saber (Y)
// Paced like DMC5's Shadow (user: Y was too fast): each command takes `dur` s (player.js queues a
// press made meanwhile), its first cut lands after `lead` s (the beast reaching the target), and
// the cuts inside a move are spread out like Shadow's swipes.
// cuts: [delay s, dmg, push, launch]; r: radius around the target that is cut too
export const CUTS = {
  slash: { name: 'Phantom Cut', lead: 0.22, dur: 0.6, cuts: [[0, 8, 1.2, 0]], r: 1.6 },
  slash2: { name: 'Phantom Cut', lead: 0.2, dur: 0.75, cuts: [[0, 7, 1, 0], [0.24, 7, 1.4, 0]], r: 1.6 },
  spin: { name: 'Phantom Cut', lead: 0.2, dur: 1, cuts: [[0, 6, 1, 0], [0.2, 6, 1, 0], [0.42, 12, 6, 0]], r: 2.6, heavy: true },
  launch: { name: 'Phantom Rise', lead: 0.22, dur: 0.7, cuts: [[0, 10, 0.5, 9]], r: 1.6 },
  air: { name: 'Phantom Cut', lead: 0.18, dur: 0.6, cuts: [[0, 8, 1, 2.5]], r: 2 },
  // charged Y: a storm of blades around the target
  charged: { name: 'Phantom Blades', lead: 0.2, dur: 1.2, cuts: [[0, 7, 0.5, 0], [0.14, 7, 0.5, 0], [0.28, 7, 0.5, 0], [0.42, 7, 0.5, 0], [0.62, 22, 8, 3]], r: 3.6, heavy: true },
  // Shadow's lock-on + forward + Y (Piercer): the beast becomes a spear and drives through the
  // target; drill hits, then the heavy one (phantomPierce draws the line)
  pierce: { name: 'Phantom Piercer', lead: 0.25, dur: 1.1, cuts: [[0, 5, 0.6, 0], [0.12, 5, 0.6, 0], [0.24, 5, 0.6, 0], [0.4, 16, 10, 0]], r: 1.8, heavy: true, line: true },
  // Shadow's lock-on, back then forward + Y (Hedgehog): spikes burst out all around the target
  hedgehog: { name: 'Phantom Hedgehog', lead: 0.3, dur: 1.2, cuts: [[0, 8, 3, 2], [0.22, 8, 3, 2], [0.46, 14, 8, 5]], r: 3.6, heavy: true, ring: true },
};
const color = (g) => (g.force ? 0x9a7cff : 0xd8e0ea);

// a cut lands on (and around) the target: a slash of light across it, sparks, the hit. at = the
// target's last known chest spot (kept when it dies or vanishes mid-combo)
function cutAt(g, p, t, at, m, [, dmg, push, launch], last, end = 0) {
  if (t && t.hittable) t.chestPos(at);
  const centre = at.clone();
  const heavy = last && m.heavy;
  if (m.ring) {
    // spikes all around: slashes in a ring, sparks flung out
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.random() * 0.4;
      g.fx.heavySlash?.(centre.clone().add(new THREE.Vector3(Math.cos(a) * 1.4, -0.4 + Math.random() * 0.5, Math.sin(a) * 1.4)), color(g));
    }
    g.fx.flash(centre.clone(), color(g), heavy ? 1.6 : 0.9);
  } else if (m.line) {
    // the spear: a bright line from the player through the target
    const from = p.pos.clone().setY(p.pos.y + 1.1), dir = centre.clone().sub(from).setY(0).normalize();
    g.fx.tracer(from, centre.clone().addScaledVector(dir, 2.5), color(g));
    g.fx.heavySlash?.(centre.clone(), color(g));
  } else {
    // an unseen blade: only its cut shows, at a random angle across the target
    g.fx.heavySlash?.(centre.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4, (Math.random() - 0.5) * 0.4)), color(g));
  }
  if (heavy) { g.fx.heavySlash?.(centre.clone(), color(g)); g.shake(0.18); }
  // charged Phantom Blades: every blade crackles with lightning, the last one explodes in it (user)
  if (m === CUTS.charged) {
    const end = centre.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, (Math.random() - 0.5) * 2, (Math.random() - 0.5) * 3));
    crackle(g, p, () => centre, () => end, 0.18, 2);
    if (last) shockBurst(g, p, centre, 1.5);
  }
  g.fx.sparks?.(centre.clone(), color(g), heavy ? 12 : 6, heavy ? 6 : 4, 0.12);
  g.audio.sfx(heavy ? 'swingBig' : 'sabSwing', heavy ? 0.6 : 0.4, 0.9 + 0.3 * Math.random());
  for (const e of enemiesNear(g, centre.clone().setY(centre.y - 1), m.r)) {
    if (!last) stasis(g, e, end);
    nimanHit(g, p, e, p.pos, { dmg, name: g.force ? m.name : m.name.replace('Phantom', 'Droid'), push, launch, juggle: launch ? undefined : 1.5, heavy });
  }
}

// the blade itself (user: Y should be literal spectral sabers attacking, not just the cut's effect): a Jedi's cut is
// a see-through saber (specials.js makeForceBlade) that appears beside the target, swings through it and is gone.
// It shows SWING * SWING_HIT s before the cut lands, so the blade crosses the target as the hit does. Piercer: one
// thrust along the line from the player; Hedgehog: blades burst out of the floor all round; rising cut: from below
const SWING = 0.2, SWING_HIT = 0.5, SWING_ARC = 1.35, SWING_OUT = 0.12; // s the swing takes; how far in it hits; half arc, rad; s fading
const _X = new THREE.Vector3(1, 0, 0), _UP = new THREE.Vector3(0, 1, 0), _m4 = new THREE.Matrix4();
function rndPerp(x) { // a random unit vector at right angles to x
  const r = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5);
  return r.addScaledVector(x, -r.dot(x)).normalize();
}
// one blade: hilt at the pivot, swung `from` to `to` rad about the pivot's z, or slid along x (slide = [a, b] m)
function swingBlade(g, pivot, x, up, { size = 1, from = -SWING_ARC, to = SWING_ARC, slide = null, dur = SWING } = {}) {
  const z = new THREE.Vector3().crossVectors(x, up).normalize(), y = new THREE.Vector3().crossVectors(z, x);
  const root = new THREE.Group(), arm = new THREE.Group(), blade = makeForceBlade(color(g));
  blade.position.x = 0.62 * size; // the hilt end (x = -0.62) at the pivot
  blade.scale.setScalar(size);
  arm.add(blade); root.add(arm);
  root.position.copy(pivot);
  root.quaternion.setFromRotationMatrix(_m4.makeBasis(x, y, z));
  const life = dur + SWING_OUT;
  g.fx.add(root, life, (it, k) => {
    const s = k * life, u = Math.min(1, s / dur), e = u * u * (3 - 2 * u);
    if (slide) { arm.position.x = slide[0] + (slide[1] - slide[0]) * e; arm.rotation.z = 0; } else arm.rotation.z = from + (to - from) * e;
    const w = s < 0.04 ? s / 0.04 : s > dur ? Math.max(0, 1 - (s - dur) / SWING_OUT) : 1;
    arm.scale.set(1, w, w); // appears and thins out to nothing
  });
}
function phantomSaber(g, p, t, at, m, last) {
  if (t && t.hittable) t.chestPos(at);
  const c = at.clone(), heavy = last && m.heavy;
  const toward = new THREE.Vector3(c.x - p.pos.x, 0, c.z - p.pos.z);
  if (toward.lengthSq() < 1e-4) toward.copy(p.facing());
  toward.normalize();
  if (m.line) { // Piercer: one long blade thrust from the player's side through the target
    const pivot = c.clone().addScaledVector(toward, -2.2);
    swingBlade(g, pivot, toward, _UP, { size: last ? 1.7 : 1.2, slide: [-0.6, 2.6] });
  } else if (m.ring) { // Hedgehog: blades burst up out of the floor all round it, leaning outward
    const n = last ? 8 : 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.5, out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const x = out.clone().multiplyScalar(0.45).add(_UP).normalize();
      const pivot = new THREE.Vector3(c.x + out.x * (0.6 + Math.random() * 0.8), c.y - 1.4, c.z + out.z * (0.6 + Math.random() * 0.8));
      swingBlade(g, pivot, x, rndPerp(x), { size: heavy ? 1.4 : 1.1, slide: [-1.2, 0.4], dur: 0.14 });
    }
  } else if (m === CUTS.launch) { // rising cut: from the floor in front of it, up through it
    const pivot = c.clone().addScaledVector(toward, -0.8).setY(c.y - 0.2);
    const up = _UP.clone().addScaledVector(toward, -0.3).normalize();
    swingBlade(g, pivot, toward, up, { size: 1.3, from: -SWING_ARC * 1.1, to: SWING_ARC * 1.2 });
  } else {
    // a cut from a random side and angle; a heavy last cut (Phantom Blades, the spin's end) is a big overhead chop
    const n = m === CUTS.charged ? 2 : 1;
    for (let i = 0; i < n; i++) {
      const spot = m === CUTS.charged && !heavy ? c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, 0, (Math.random() - 0.5) * 2.4)) : c;
      const a = Math.random() * Math.PI * 2, side = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      if (heavy) side.copy(toward).negate();
      const pivot = spot.clone().addScaledVector(side, heavy ? 1.2 : 0.75).setY(spot.y + (heavy ? 0.9 : (Math.random() - 0.3) * 0.6));
      const x = spot.clone().sub(pivot).normalize();
      swingBlade(g, pivot, x, heavy ? _UP.clone().addScaledVector(x, -x.y).normalize() : rndPerp(x), { size: heavy ? 1.8 : 1.15, from: heavy ? SWING_ARC : -SWING_ARC, to: heavy ? -SWING_ARC : SWING_ARC });
    }
  }
  g.audio.sfx('sabSwing', heavy ? 0.45 : 0.3, 1.2 + 0.3 * Math.random(), 0);
}

// schedule a move's cuts on the target (or a spot ahead): player.vLater runs them. Soldier: the
// droid rams the target on each cut (it is there when the hit lands); a Jedi's spectral saber swings into it
export function phantomCuts(g, p, t, move) {
  const m = CUTS[move] || CUTS.slash;
  const at = t ? t.chestPos(new THREE.Vector3()) : p.pos.clone().addScaledVector(p.facing(), 2.5).setY(p.pos.y + 1);
  // (user) the target is held in stasis from the cast until the move is over (stalemate.js), anyone else cut
  // from their first cut; the move's last cut is let through, so a launch or a heavy push still throws them
  const end = g.time + m.lead + m.cuts[m.cuts.length - 1][0] - 0.01;
  if (t && t.hittable) stasis(g, t, end);
  m.cuts.forEach((c, i) => {
    if (!g.force && p.droid) p.droid.lunge(t, at, m.lead + c[0], m.ring ? i : -1);
    if (g.force) p.vLater(Math.max(0, m.lead + c[0] - SWING * SWING_HIT), () => phantomSaber(g, p, t, at, m, i === m.cuts.length - 1));
    p.vLater(m.lead + c[0], () => cutAt(g, p, t, at, m, c, i === m.cuts.length - 1, end));
  });
  return m.dur;
}

// ---------------------------------------------------------------- assault drone (soldier Y)
// the attack drone of Dante's soldier kit (specials.js makeDrone): floats at
// the shoulder, dives at the target just before each cut lands, punches through, swings back
const DROID_LEAD = 0.16, DROID_HOLD = 0.12;
export class AssistDroid {
  constructor(g, p) {
    this.g = g; this.p = p; this.dead = false;
    this.group = makeDrone(true);
    this.pos = this.group.position;
    this.home(this.pos);
    this.yaw = p.yaw;
    this.lunges = [];
    g.scene.add(this.group);
  }
  // where it floats: over the right shoulder, a little behind, bobbing
  home(out) {
    const p = this.p, f = p.facing(), t = this.g.time;
    return out.set(p.pos.x - f.z * 0.55 - f.x * 0.2, p.pos.y + 1.75 + Math.sin(t * 2.3) * 0.06, p.pos.z + f.x * 0.55 - f.z * 0.2);
  }
  // dive at the target so it arrives `delay` s from now; ring moves (Hedgehog) circle round it
  lunge(t, at, delay, ringIdx = -1) {
    const now = this.g.time;
    this.lunges.push({ t, at: at.clone(), start: now + delay - DROID_LEAD, hit: now + delay, end: now + delay + DROID_HOLD, ring: ringIdx });
  }
  update(dt) {
    const g = this.g, now = g.time;
    this.lunges = this.lunges.filter((l) => l.end > now);
    const l = this.lunges.find((x) => x.start <= now);
    const want = this.home(_c);
    let k;
    if (l) {
      if (l.t && l.t.hittable) l.t.chestPos(l.at);
      // through the target: aim past it along the line it flies in on
      _v.subVectors(l.at, this.pos).setY(0);
      const d = _v.length() || 1;
      want.copy(l.at).addScaledVector(_v, (now < l.hit ? 0.6 : 1.4) / d);
      if (l.ring >= 0) { const a = l.ring * 2.1 + now * 9; want.x += Math.cos(a) * 1.3; want.z += Math.sin(a) * 1.3; }
      k = 1 - Math.exp(-dt * 26);
      if (!l.trail) { l.trail = true; g.audio.sfx('swingBig', 0.35, 1.5); }
    } else k = 1 - Math.exp(-dt * 7);
    this.pos.lerp(want, k);
    // faces where it is flying while lunging, else the player's way
    _v.subVectors(l ? l.at : want, this.pos).setY(0);
    const yaw = l && _v.lengthSq() > 0.01 ? Math.atan2(_v.x, _v.z) : this.p.yaw;
    this.yaw += Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) * Math.min(1, dt * 12);
    this.group.rotation.y = this.yaw;
  }
  dispose() { this.dead = true; this.g.scene.remove(this.group); }
}

// ---------------------------------------------------------------- blaster (soldier X)
const BLASTER = 0xff4a2a;
function shot(g, p, from, to, t, dmg, name, stun = 0.35, push = 0.3) {
  g.fx.tracer(from, to, g.gun?.color ?? BLASTER);
  if (t && t.hittable) nimanHit(g, p, t, p.pos, { dmg, name, push, stun, juggle: 1.4, gun: true });
}
const aimAt = (p, from, t) => (t && t.hittable ? t.chestPos(new THREE.Vector3()) : from.clone().addScaledVector(p.facing(), 18));
// three-round burst
export function blasterBurst(g, p, t, muzzle) {
  for (let i = 0; i < 3; i++) p.vLater(i * 0.09, () => { const m = muzzle(); shot(g, p, m, aimAt(p, m, t), t, 3.5, 'Blaster Burst'); g.audio.sfx('blast', 0.4, 1.15); });
}
// charged: one heavy bolt that bursts on impact and hurts everything near it. lv 1 to 3 (user: three charge levels,
// the old damage at level 3)
const LV_DMG = [0, 0.45, 0.7, 1];
export function chargedBolt(g, p, t, muzzle, lv = 3) {
  const m = muzzle(), to = aimAt(p, m, t), k = LV_DMG[lv];
  g.fx.tracer(m, to, g.gun?.color ?? BLASTER); g.fx.tracer(m, to, 0xffd0a0);
  g.audio.sfx('blastPower', 0.9, 0.75);
  const life = m.distanceTo(to) / 90;
  p.vLater(life, () => {
    shockBurst(g, p, to, 0.5 + 0.2 * lv);
    for (const e of enemiesNear(g, to.clone().setY(to.y - 1), 1.5 + 0.5 * lv)) nimanHit(g, p, e, to, { dmg: (e === t ? 20 : 9) * k, name: 'Charged Shot', push: 1 + lv, stun: 0.4 + 0.2 * lv, heavy: e === t && lv > 1, sap: lv > 2 && e === t ? THUNDER_SAP : undefined });
    g.shake(0.08 * lv);
  });
}
// lock-on + forward: a bolt that punches through every enemy in a line
export function piercingBolt(g, p, t, muzzle) {
  const from = muzzle(), end = aimAt(p, from, t);
  const dir = end.clone().sub(from).setY(0); const len = dir.length() + 10; dir.normalize();
  end.copy(from).addScaledVector(dir, len).setY(end.y);
  g.fx.tracer(from, end, g.gun?.color ?? BLASTER); g.fx.tracer(from, end, 0xfff0d0);
  g.audio.sfx('blastPower', 0.7, 1.2);
  for (const e of g.enemies) {
    if (!e.hittable || e.dead) continue;
    _v.subVectors(e.pos, from).setY(0);
    const along = _v.dot(dir);
    if (along < 0 || along > len || Math.abs(_v.x * dir.z - _v.z * dir.x) > 1.1 || Math.abs(e.pos.y - p.pos.y) > 3) continue;
    p.vLater(along / 90, () => nimanHit(g, p, e, p.pos, { dmg: 15, name: 'Piercing Bolt', push: 5, stun: 0.9, heavy: true }));
  }
  g.shake(0.12);
}

// Griffon's lock-on + forward strike (user): a bolt of lightning tears from the player through
// the target and 4 m past it, hitting everything along the line, twice
export function griffonStrike(g, p, t, hand) {
  const from = hand();
  const end = t ? t.chestPos(new THREE.Vector3()) : from.clone().addScaledVector(p.facing(), 10);
  const dir = end.clone().sub(from).setY(0);
  const len = dir.length() + 4;
  dir.normalize();
  end.copy(from).addScaledVector(dir, len);
  for (let k = 0; k < 2; k++) {
    p.vLater(0.05 + k * 0.18, () => {
      if (g.force) { g.fx.lightning(from, end); g.fx.lightning(from, end); g.fx.lightning(from, end); } else g.fx.tracer(from, end, 0xff6a3a);
      g.fx.flash(end, color(g), 0.8);
      g.audio.sfx('blastPower', 0.6, 1.1);
      for (const e of g.enemies) {
        if (!e.hittable || e.dead) continue;
        _v.subVectors(e.pos, from).setY(0);
        const along = _v.dot(dir);
        if (along < 0 || along > len) continue;
        const side = Math.abs(_v.x * dir.z - _v.z * dir.x);
        if (side > 1.4 || Math.abs(e.pos.y - p.pos.y) > 3) continue;
        nimanHit(g, p, e, p.pos, { dmg: k ? 12 : 7, name: g.force ? 'Griffon Strike' : 'Droid Strafe', push: k ? 6 : 1, stun: 0.8, heavy: !!k });
      }
    });
  }
  g.shake(0.15);
}
// ---------------------------------------------------------------- lightning (X)
function bolt(g, p, from, t, dmg, name, stun = 0.35) {
  const to = t ? t.chestPos(new THREE.Vector3()) : from.clone().addScaledVector(p.facing(), 12);
  if (g.force) { g.fx.lightning(from, to); g.fx.lightning(from, to); } else g.fx.tracer(from, to, 0xff6a3a);
  if (t && t.hittable) nimanHit(g, p, t, p.pos, { dmg, name: g.force ? name : 'Droid Fire', push: 0.3, stun, juggle: 1.4, gun: !g.force });
  g.audio.sfx(g.force ? 'blastPower' : 'blast', 0.35, 1.5);
}
// three quick bolts from the hand
export function lightningVolley(g, p, t, hand) {
  for (let i = 0; i < 3; i++) p.vLater(i * 0.09, () => bolt(g, p, hand(), t && t.hittable ? t : null, 3, 'Force Lightning'));
}
// crackling lightning: `n` jagged bolts from a to b redrawn every 0.035 s for `dur` s, so it
// flickers and writhes instead of flashing once (ends are functions: they follow moving targets)
export function crackle(g, p, from, to, dur = 0.4, n = 3) {
  for (let t = 0; t < dur; t += 0.035) {
    p.vLater(t, () => {
      const a = from(), b = to();
      if (!a || !b) return;
      if (g.force) for (let i = 0; i < n; i++) g.fx.lightning(a, b);
      else g.fx.tracer(a, b, 0xff6a3a);
    });
  }
}
// a burst of electricity at a point: flash, Force burst, sparks, short arcs flung outward
export function shockBurst(g, p, at, size = 1) {
  g.fx.flash(at.clone(), g.force ? 0xb8a8ff : 0xff8a50, 1.6 * size);
  if (g.force) g.fx.exceedBurst?.(at.clone(), 0.8 * size, 2);
  g.fx.sparks?.(at.clone(), g.force ? 0xd8d0ff : 0xffb080, Math.round(18 * size), 7 * size, 0.14, 0.4);
  for (let i = 0; i < Math.round(5 * size); i++) {
    const end = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3 * size, (Math.random() - 0.3) * 2 * size, (Math.random() - 0.5) * 3 * size));
    crackle(g, p, () => at, () => end, 0.15 + Math.random() * 0.15, 1);
  }
}
// charged X: Griffon's thunder (user: "vertical electrics running to enemies, like the actual Griffon charge in DMC5").
// Bolts drop from the sky one after another along the floor from V to the target and on past it, each striking
// whoever is under it. The hold charges in three levels (player.js X_STEP, the X ring on the HUD): one line, two, three
// fanned out. Level 3 has the old Chain Lightning's damage (user): the lines' jolts, a great bolt on the target that
// wears its shield down (eshield.js THUNDER_SAP, Niman's shield breaker), then arcs on to five more enemies
const RUN_STEP = 1.3, RUN_DT = 0.045, RUN_R = 1.3; // m between strikes, s between strikes, m a strike reaches
const THUNDER = [null,
  { lines: [0], jolt: 7, big: 4, chain: 0, chainDmg: 0 },
  { lines: [-0.13, 0.13], jolt: 5, big: 8, chain: 2, chainDmg: 7 },
  { lines: [-0.24, 0, 0.24], jolt: 2.5, big: 18, chain: 5, chainDmg: 11 }];
const floorY = (g, x, z, y) => g.world?.floorAt?.(x, z, y + 1.5) ?? y;
function skyBolt(g, p, at, size = 1) { // one vertical strike: a writhing bolt from high above to the floor
  const top = at.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.5, 9 + Math.random() * 3, (Math.random() - 0.5) * 1.5));
  if (g.force) crackle(g, p, () => top, () => at, 0.08 + 0.05 * size, size > 1 ? 3 : 2);
  else g.fx.tracer(top, at, 0xff5030);
  g.fx.flash(at.clone().setY(at.y + 0.2), color(g), 0.45 * size);
  g.fx.sparks?.(at.clone().setY(at.y + 0.1), g.force ? 0xd8d0ff : 0xffb080, 5, 3 * size, 0.1);
}
export function griffonThunder(g, p, t, hand, lv = 3) {
  const L = THUNDER[lv] || THUNDER[3], name = g.force ? 'Griffon Thunder' : 'Droid Barrage';
  g.audio.sfx('blastPower', 0.6 + 0.15 * lv, 0.9 - 0.1 * lv);
  g.audio.sfx('sabClash', 0.4 + 0.1 * lv, 0.7);
  const h = hand();
  g.fx.flash(h, color(g), 0.4 + 0.2 * lv);
  const base = new THREE.Vector3(t ? t.pos.x - p.pos.x : p.facing().x, 0, t ? t.pos.z - p.pos.z : p.facing().z);
  const reach = Math.min(22, (t ? base.length() : 10) + 3);
  base.normalize();
  const start = 1.2, n = Math.max(2, Math.ceil((reach - start) / RUN_STEP));
  L.lines.forEach((ang, li) => {
    const dir = base.clone().applyAxisAngle(_UP, ang), struck = new Set();
    for (let i = 0; i <= n; i++) {
      p.vLater(0.05 + i * RUN_DT + li * 0.02, () => {
        const d = start + i * RUN_STEP, x = p.pos.x, z = p.pos.z; // runs out from where V stands as it goes
        const at = new THREE.Vector3(x + dir.x * d, 0, z + dir.z * d);
        at.y = floorY(g, at.x, at.z, t ? t.pos.y : p.pos.y);
        skyBolt(g, p, at, 0.8 + 0.1 * lv);
        if (i % 2 === 0) g.audio.sfx('blastPower', 0.25, 1.3 + Math.random() * 0.3);
        for (const e of enemiesNear(g, at, RUN_R, 3)) {
          if (struck.has(e)) continue;
          struck.add(e);
          nimanHit(g, p, e, p.pos, { dmg: L.jolt, name, push: 0.6, stun: 0.6, juggle: 1.4 });
        }
      });
    }
  });
  g.shake(0.06 * lv);
  if (!t) return;
  // the lines reach it: one great bolt on the target, then it leaps on to the enemies near it
  const arrive = 0.05 + (base.length() ? Math.ceil((reach - 3 - start) / RUN_STEP) : 0) * RUN_DT + 0.04;
  const chest = (e) => () => (e.dead ? null : e.chestPos(new THREE.Vector3()));
  p.vLater(arrive, () => {
    if (t.dead) return;
    const c0 = t.chestPos(new THREE.Vector3()), foot = t.pos.clone();
    const sky = c0.clone().add(new THREE.Vector3(0, 11, 0));
    if (g.force) crackle(g, p, () => sky, () => foot, 0.15 + 0.1 * lv, 2 + lv); else for (let j = 0; j < lv; j++) g.fx.tracer(sky.clone().add(new THREE.Vector3((j - 1) * 0.4, 0, 0)), foot, 0xff5030);
    shockBurst(g, p, c0, 0.5 + 0.3 * lv);
    if (lv > 2) g.fx.groundQuake?.(foot.clone(), color(g), 3, 0.7);
    if (t.hittable) nimanHit(g, p, t, p.pos, { dmg: L.big, name, push: lv, stun: 0.6 + 0.2 * lv, heavy: lv > 1, sap: lv > 2 ? THUNDER_SAP : undefined });
    g.audio.sfx('blastPower', 0.5 + 0.2 * lv, 0.6);
    g.shake(0.1 * lv);
    let prev = t;
    const hit = new Set([t]);
    for (let i = 0; i < L.chain; i++) {
      const next = enemiesNear(g, prev.pos, 9, 4).filter((e) => !hit.has(e))
        .sort((a, b) => a.pos.distanceToSquared(prev.pos) - b.pos.distanceToSquared(prev.pos))[0];
      if (!next) break;
      hit.add(next);
      const from = prev;
      p.vLater(0.1 * (i + 1), () => {
        crackle(g, p, chest(from), chest(next), 0.3, 3);
        if (!next.dead) skyBolt(g, p, next.pos.clone(), 1.2);
        if (next.hittable) nimanHit(g, p, next, from.pos, { dmg: L.chainDmg, name, push: 1.5, stun: 1, heavy: i === 0 });
        g.audio.sfx('blastPower', 0.5, 1.1 + 0.1 * i);
      });
      prev = next;
    }
  });
}
// ---------------------------------------------------------------- Royal Fork (lock-on + B)
// Royal Fork (user: lock-on + a circle of the stick + B as in DMC5, or lock-on + back + B): spectral sabers appear
// over every stunned enemy, hang there point down (user: "held on top of enemies first, then fall"), then rain down
// as V points his cane at the floor (player.js vRoyalFork), the last one through each body, ending them all
// (stalemate.js). A soldier: drones hover in a ring over each, then circle and rain bolts down, then a last volley
const RAIN = 8, HOVER = 0.55, RAIN_T = 0.35; // blades (bolts) per enemy; s hanging; s the rain takes
export function royalFork(g, p) {
  const list = g.enemies.filter((e) => e.stale && e.hittable && !e.dead);
  if (!list.length) return false;
  const col = g.force ? 0xb9a4ff : 0xff5030;
  list.forEach((e, i) => {
    const base = e.pos.clone();
    const spots = Array.from({ length: RAIN }, (_, k) => {
      const a = g.force ? Math.random() * Math.PI * 2 : (k / RAIN) * Math.PI * 2, r = g.force ? 0.5 + Math.random() * 1.2 : 1.6;
      return { a, to: new THREE.Vector3(base.x + Math.cos(a) * r, base.y, base.z + Math.sin(a) * r), h: 2.9 + Math.random() * 0.9 };
    });
    // hanging over it: blades point down (a soldier: drones in a ring, turning)
    const hang = new THREE.Group();
    const items = spots.map((s, k) => {
      const m = g.force ? makeForceBlade(col) : (k % 2 ? null : makeDrone(true));
      if (!m) return null;
      if (g.force) m.rotation.z = -Math.PI / 2; // +X (the tip) down, the hilt up
      hang.add(m);
      return m;
    });
    const over = makeForceBlade(col); // the last, right over the body
    if (g.force) { over.rotation.z = -Math.PI / 2; over.scale.setScalar(1.4); hang.add(over); }
    const life = HOVER + 0.05;
    g.fx.add(hang, life, (it, k) => {
      const t = k * life, grow = Math.min(1, t / 0.18), spin = g.time * 1.6;
      spots.forEach((s, j) => {
        const m = items[j];
        if (!m) return;
        const a = g.force ? s.a : s.a + spin;
        const r = g.force ? Math.hypot(s.to.x - base.x, s.to.z - base.z) : 2.2;
        m.position.set(base.x + Math.cos(a) * r, base.y + s.h + Math.sin(t * 6 + j) * 0.06, base.z + Math.sin(a) * r);
        m.scale.setScalar(grow * (g.force ? 1 : 0.9));
      });
      if (g.force) { over.position.set(base.x, base.y + 4.2, base.z); over.scale.setScalar(1.4 * grow); }
    });
    g.fx.flash(base.clone().setY(base.y + 3.5), col, 0.8);
    g.audio.sfx(g.force ? 'sabOn' : 'mineBeep', 0.4, g.force ? 1.2 : 1.5, 0);
    // the fall: each from where it hung
    spots.forEach((s, k) => p.vLater(HOVER + (k / RAIN) * RAIN_T, () => {
      const a = g.force ? s.a : s.a + g.time * 1.6, r = g.force ? Math.hypot(s.to.x - base.x, s.to.z - base.z) : 2.2;
      const from = new THREE.Vector3(base.x + Math.cos(a) * r, base.y + s.h, base.z + Math.sin(a) * r);
      if (g.force) {
        g.fx.spectralBlade(from, s.to.clone().setY(s.to.y - 0.4), col);
        if (k % 3 === 0) g.audio.sfx('sabSwing', 0.3, 1.4 + Math.random() * 0.3, 0);
      } else {
        g.fx.tracer(from, s.to, col);
        if (k % 2 === 0) g.audio.sfx('blast', 0.3, 1.25, 0);
      }
      g.fx.sparks?.(s.to.clone().setY(s.to.y + 0.05), col, 4, 3, 0.1);
    }));
    // the last: straight down through the body
    p.vLater(HOVER + RAIN_T + 0.08 + i * 0.04, () => {
      if (!e.stale || e.dead || !e.hittable) return;
      const to = e.chestPos(new THREE.Vector3()), from = new THREE.Vector3(base.x, base.y + 4.2, base.z);
      to.y -= 0.9; // through the body, into the floor
      if (g.force) { g.fx.spectralBlade(from, to, col); g.audio.sfx('sabSwing', 0.6, 1.1, 0); }
      else { for (let j = 0; j < 3; j++) g.fx.tracer(from.clone().add(new THREE.Vector3((j - 1) * 0.4, 0, 0)), to, col); g.audio.sfx('blast', 0.6, 1); }
      g.fx.flash(to, color(g), 1.5);
      g.fx.groundQuake?.(base.clone(), col, 3, 0.8);
      g.fx.heavySlash?.(e.chestPos(new THREE.Vector3()), 0x9a7cff);
      nimanHit(g, p, e, p.pos, { dmg: 10, name: 'Royal Fork', push: 3, stun: 1, heavy: true, finish: true });
      g.shake(0.3);
    });
  });
  g.addStyle?.(20 * list.length, 'Royal Fork');
  return true;
}

