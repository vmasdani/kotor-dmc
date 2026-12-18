// Niman form (Vergil, double-tap D-pad up), built on DMC5's V animations. User: no visible
// familiars: V's commands land as unseen Force attacks instead (invisible saber cuts at the
// target, Force lightning from the hand, a Force storm), and they never stop him moving (player.js
// plays his gestures on the arms only). Soldier (no Force powers, user): Nero's animations, no
// sword; Y sends the attack drone (Dante's soldier drone, AssistDroid) lunging into the target on
// every cut; X is the blaster in his hand: a three-round burst, a charged shot, lock-on + forward
// = Piercing Bolt.
import * as THREE from 'three';
import { makeDrone, makeForceBlade } from './specials.js';
import { STORM_SAP } from './eshield.js';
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
  return g.enemies.filter((e) => e.hittable && !e.dead && Math.hypot(e.pos.x - pt.x, e.pos.z - pt.z) < r && Math.abs(e.pos.y - pt.y) < dy);
}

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
  // charged Y: a storm of unseen blades around the target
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

// schedule a move's cuts on the target (or a spot ahead): player.vLater runs them. Soldier: the
// droid rams the target on each cut (it is there when the hit lands)
export function phantomCuts(g, p, t, move) {
  const m = CUTS[move] || CUTS.slash;
  const at = t ? t.chestPos(new THREE.Vector3()) : p.pos.clone().addScaledVector(p.facing(), 2.5).setY(p.pos.y + 1);
  // (user) the target is held in stasis from the cast until the move is over (stalemate.js), anyone else cut
  // from their first cut; the move's last cut is let through, so a launch or a heavy push still throws them
  const end = g.time + m.lead + m.cuts[m.cuts.length - 1][0] - 0.01;
  if (t && t.hittable) stasis(g, t, end);
  m.cuts.forEach((c, i) => {
    if (!g.force && p.droid) p.droid.lunge(t, at, m.lead + c[0], m.ring ? i : -1);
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
// charged: one heavy bolt that bursts on impact and hurts everything near it
export function chargedBolt(g, p, t, muzzle) {
  const m = muzzle(), to = aimAt(p, m, t);
  g.fx.tracer(m, to, g.gun?.color ?? BLASTER); g.fx.tracer(m, to, 0xffd0a0);
  g.audio.sfx('blastPower', 0.9, 0.75);
  const life = m.distanceTo(to) / 90;
  p.vLater(life, () => {
    shockBurst(g, p, to, 1.1);
    for (const e of enemiesNear(g, to.clone().setY(to.y - 1), 3)) nimanHit(g, p, e, to, { dmg: e === t ? 20 : 9, name: 'Charged Shot', push: 4, stun: 1, heavy: e === t });
    g.shake(0.25);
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
// charged X (Chain Lightning), made grand (user): a thick writhing torrent from the hand for half a
// second, a shock burst on the target, then it leaps on to up to 5 enemies near it, each leap its
// own crackling arc and burst; a sky bolt drops on the first target too
export function chainLightning(g, p, t, hand) {
  g.audio.sfx('blastPower', 1, 0.6);
  g.audio.sfx('sabClash', 0.6, 0.6);
  if (!t) {
    const end = hand().addScaledVector(p.facing(), 12);
    crackle(g, p, hand, () => end, 0.5, 4);
    shockBurst(g, p, end, 0.8);
    return;
  }
  const chest = (e) => () => (e.dead ? null : e.chestPos(new THREE.Vector3()));
  crackle(g, p, hand, chest(t), 0.55, 5);
  const c0 = t.chestPos(new THREE.Vector3());
  shockBurst(g, p, c0, 1.4);
  // a bolt from the sky onto it
  const sky = c0.clone().add(new THREE.Vector3(0, 10, 0));
  crackle(g, p, () => sky, chest(t), 0.3, 3);
  if (t.hittable) nimanHit(g, p, t, p.pos, { dmg: 18, name: g.force ? 'Chain Lightning' : 'Droid Barrage', push: 2, stun: 1.2, heavy: true });
  // more jolts while the torrent holds
  for (let k = 1; k <= 3; k++) p.vLater(0.14 * k, () => { if (t.hittable) nimanHit(g, p, t, p.pos, { dmg: 2.5, name: 'Chain Lightning', push: 0.2, stun: 0.4 }); });
  let prev = t;
  const hit = new Set([t]);
  for (let i = 0; i < 5; i++) {
    const next = enemiesNear(g, prev.pos, 9, 4).filter((e) => !hit.has(e))
      .sort((a, b) => a.pos.distanceToSquared(prev.pos) - b.pos.distanceToSquared(prev.pos))[0];
    if (!next) break;
    hit.add(next);
    const from = prev, delay = 0.1 * (i + 1);
    p.vLater(delay, () => {
      crackle(g, p, chest(from), chest(next), 0.35, 3);
      if (!next.dead) shockBurst(g, p, next.chestPos(new THREE.Vector3()), 0.9);
      if (next.hittable) nimanHit(g, p, next, from.pos, { dmg: 11, name: g.force ? 'Chain Lightning' : 'Droid Barrage', push: 1.5, stun: 1, heavy: i === 0 });
      g.audio.sfx('blastPower', 0.5, 1.1 + 0.1 * i);
    });
    prev = next;
  }
  g.shake(0.35);
}
// ---------------------------------------------------------------- Force storm (hold B)
// no giant: an unseen slam where it lands, then lightning strikes from above on the enemies
// around it every STORM_TICK for STORM_DUR s
const STORM_DUR = 7, STORM_TICK = 0.45;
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

export class ForceStorm {
  // level (user): how long B was held, 1 to 3. 2: a wider slam and a longer storm. 3: the slam also wears down
  // every energy shield it lands on, as a heavy breaker (eshield.js STORM_SAP): Niman's shield breaker
  constructor(g, player, at, level = 1) {
    this.g = g; this.p = player; this.pos = at.clone(); this.t = 0; this.tick = 0.5; this.dead = false;
    this.level = level;
    this.dur = STORM_DUR * (level > 1 ? 1.4 : 1);
    this.slam(level > 1 ? 6 : 4.5, level > 2 ? 30 : 24, 8);
  }
  slam(r, dmg, launch) {
    const g = this.g, sap = this.level > 2 ? STORM_SAP : undefined;
    for (const e of enemiesNear(g, this.pos, r, 4)) nimanHit(g, this.p, e, this.pos, { dmg, name: g.force ? 'Force Storm' : 'Orbital Strike', push: 6, launch, stun: 1.2, heavy: true, sap });
    if (sap) g.fx.shockwave?.(this.pos.clone().setY(this.pos.y + 0.2));
    g.fx.flash(this.pos.clone().setY(this.pos.y + 0.3), color(g), 2.4);
    g.fx.sparks?.(this.pos.clone().setY(this.pos.y + 0.3), color(g), 18, 7, 0.2, 0.4);
    g.shake(0.45);
    g.audio.sfx('blastPower', 0.9, 0.45);
  }
  update(dt) {
    const g = this.g, p = this.p;
    if (p.dead) return this.kill();
    this.t += dt;
    if (this.t >= this.dur) return this.kill();
    // drifts with the lock-on target
    const lt = p.locked && p.locked.hittable ? p.locked : null;
    if (lt) this.pos.lerp(lt.pos, Math.min(1, dt * 1.5));
    if ((this.tick -= dt) <= 0) {
      this.tick = STORM_TICK;
      const list = enemiesNear(g, this.pos, this.level > 1 ? 11 : 9, 5);
      const e = list[Math.floor(Math.random() * list.length)];
      if (e) {
        const to = e.chestPos(new THREE.Vector3());
        const from = to.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, 9, (Math.random() - 0.5) * 2));
        if (g.force) { g.fx.lightning(from, to); g.fx.lightning(from, to); } else g.fx.tracer(from, to, 0xff5030);
        g.fx.flash(to, color(g), 0.8);
        nimanHit(g, p, e, from, { dmg: 6, name: g.force ? 'Force Storm' : 'Orbital Strike', push: 1, stun: 0.6 });
        g.audio.sfx('blastPower', 0.4, 1.2);
      }
    }
    return true;
  }
  kill() { this.dead = true; return false; }
}
