// Niman fights like DMC5's V (user): his attacks never kill. An enemy whose health they run out is stunned
// instead, held in the stance KOTOR puts a stunned body in (`paralyzed`, Force Stun / Stasis; user: no sphere,
// just that), its body pale. The cane finishes it: Final Attack (B, lock-on or not), or Royal Fork for every
// stunned enemy at once (lock-on + back + B). Left alone it wakes with part of its health. Another style of the
// player's kills it as always; teammates leave it for the cane (in the first test they cut every stunned enemy
// down before V got to it, and nothing was left to finish).
// Y's cuts (user) also hold what they hit in that stance, like KOTOR 2's level 3 light-side stun (Force Stasis
// Field), but only while the move lasts, not the long stun of the game (stasis()).
// Bodies without the clip (droids, beasts) stop where they are.
import * as THREE from 'three';

const HOLD = 8, HOLD_BOSS = 5;        // s stunned (user: fine)
const WAKE = 0.2, WAKE_BOSS = 0.1;    // share of its health it wakes with
const LEAD = 0.25;                    // s of reeling from the blow before it freezes

// KOTOR's stun stance for a humanoid: Fighters (boss.js) animate through e.anim, troopers through their figure.
// The clip a Fighter was in is put back on release: its state machine only picks a clip when its state changes
function animOf(e) { return e.anim?.has ? e.anim : e.fig?.k?.ka || null; }
function stunPose(e, dt, mem) {
  const A = animOf(e);
  if (!A?.has('paralyzed')) return;
  if (!mem.prev && A.clip && A.clip !== A.clips.get('paralyzed')) mem.prev = { clip: A.clip, loop: A.loop, speed: A.speed, k: A.time / (A.clip.length || 1) };
  A.play('paralyzed', { loop: true, blend: 0.15 });
  A.update(dt);
}
function unPose(e, mem) {
  const A = animOf(e), p = mem.prev;
  mem.prev = null;
  if (!A || !p) return;
  for (const [n, c] of A.clips) if (c === p.clip) { A.play(n, { loop: p.loop, speed: p.speed, blend: 0.2, restart: true, start: p.loop ? p.k : 0 }); break; }
}
export function tint(e, hex, k) {
  const lit = (e.mats || e.fig?.mats || []).filter((m) => m.emissive).map((m) => ({ m, hex: m.emissive.getHex(), k: m.emissiveIntensity }));
  for (const { m } of lit) { m.emissive.setHex(hex); m.emissiveIntensity = k; }
  return lit;
}
export function untint(lit) { for (const { m, hex, k } of lit || []) { m.emissive.setHex(hex); m.emissiveIntensity = k; } }

export const STASIS_FORCE = 0x9fd4ff;
const STASIS_DROID = 0xffd9a0; // body tint: light side blue; the soldier's droid: a stun ray's amber
// hold e frozen until game time `until` (extends a hold already on it); staleWatch must have installed it
export function stasis(g, e, until) {
  if (!e || e.dead || e.stale || e.cfg?.ally || !e._staleOn) return;
  if (!e.hold) {
    e.hold = { until, on: false, lit: null };
    g.fx.sparks?.(e.chestPos(new THREE.Vector3()), 0xffffff, 10, 3, 0.18); // v_stun_imp's motes
  } else e.hold.until = Math.max(e.hold.until, until);
}

// every enemy gets the rule the first frame it is seen (whichever way it was spawned)
export function staleWatch(g) {
  for (const e of g.enemies) if (!e._staleOn && !e.cfg?.ally) install(g, e);
}

function install(g, e) {
  e._staleOn = true;
  const takeHit = e.takeHit.bind(e), update = e.update.bind(e), remove = e.remove?.bind(e);
  const boss = !!e.cfg?.boss;
  let frozen = false, lit = null, blinkT = 0;
  const mem = { prev: null }; // the clip to go back to

  const freeze = () => {
    if (frozen) return;
    frozen = true;
    lit = tint(e, 0xffffff, 0.45); // pale: waiting for the cane
    g.audio.sfx('parryBlast', 0.5, 0.6);
  };
  const thaw = () => {
    e.stale = null;
    if (frozen) unPose(e, mem);
    frozen = false;
    untint(lit);
    lit = null;
  };

  e.takeHit = (h) => {
    const byV = g.moveset === 'niman' && !h.ally;
    if (e.stale) {
      // V's other attacks, and teammates, do nothing more to it: only the cane ends it (h.finish)
      if ((byV || h.ally) && !h.finish) { if (h.dmg > 0) g.fx.sparks?.(e.chestPos(new THREE.Vector3()), 0xffffff, 4, 3, 0.08); return; }
      thaw();
      e.hp = Math.min(e.hp, 0.01);
      return takeHit({ ...h, dmg: Math.max(h.dmg || 0, 1) });
    }
    if (byV && h.dmg > 0 && h.dmg >= e.hp && e.hittable && !e.dead && !(e.shield > 0) && !g.dummies) {
      e.hp = Math.min(e.hp, 1);
      e.stale = { t: boss ? HOLD_BOSS : HOLD, max: boss ? HOLD_BOSS : HOLD, lead: LEAD };
      takeHit({ ...h, dmg: 0, launch: 0 }); // it reels from the blow, then holds still
      g.addStyle?.(30, 'Stalemate');
      return;
    }
    return takeHit(h);
  };
  // Y's stasis (stasis()): held until the move ends, then it reels from what it took meanwhile
  const unhold = () => {
    const h = e.hold;
    if (!h) return;
    e.hold = null;
    if (h.on && !frozen) unPose(e, mem);
    if (!lit) untint(h.lit);
  };
  const held = (dt) => {
    const h = e.hold;
    if (e.stale || e.dead || e.removed || g.moveset !== 'niman' || g.time >= h.until) { unhold(); return false; }
    if (!h.on) { h.on = true; h.lit = tint(e, g.force ? STASIS_FORCE : STASIS_DROID, 0.3); }
    stunPose(e, dt, mem);
    return true;
  };
  e.update = (dt, player) => {
    if (e.hold && held(dt)) return;
    const s = e.stale;
    if (!s) return update(dt, player);
    if (e.dead || e.removed) { thaw(); return update(dt, player); }
    // still falling, or still reeling: it freezes where it comes to rest
    if (e.air || (s.lead -= dt) > 0) return update(dt, player);
    freeze();
    stunPose(e, dt, mem);
    s.t -= dt;
    // about to wake: the pale body flickers
    if (s.t < s.max * 0.25 && (blinkT += dt) > 0.12) { blinkT = 0; for (const { m } of lit || []) m.emissiveIntensity = m.emissiveIntensity > 0.2 ? 0.05 : 0.45; }
    if (s.t <= 0) {
      thaw();
      e.hp = Math.max(e.hp, (e.maxHp || 100) * (boss ? WAKE_BOSS : WAKE));
      g.fx.flash(e.chestPos(new THREE.Vector3()), 0xffffff, 0.8);
    }
  };
  if (remove) e.remove = (...a) => { unhold(); thaw(); return remove(...a); };
}
