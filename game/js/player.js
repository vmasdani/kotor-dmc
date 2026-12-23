// Nero-style player controller: locomotion, lock-on, input buffering with cancel windows,
// Red Queen combos, Streak / High Roller, aerial rave, Split, Blue Rose, Snatch / Buster,
// evasion with i-frames, enemy step. (The Exceed / rev system was removed by request.)
import { SAP, breakerSap } from './eshield.js';
import { STYLES, styleAt } from './loadout.js';
import * as THREE from 'three';
import { Animator, FPS } from './anim.js';
import { StickFigure, NERO_BONES } from './stick.js';
import { ACTIONS, TUNING, gunStagger, TOMBOY_ACTIONS, TB_ZIG_MAX } from './moves.js';
import { SABER_COLORS, SaberTrail } from './kotor.js';
import { phantomCuts, lightningVolley, griffonThunder, griffonStrike, royalFork, CUTS, crackle, shockBurst, AssistDroid, blasterBurst, chargedBolt, piercingBolt } from './familiars.js';
import { DriveWave, SpiralSwords, ThrownSaber, SwordShield, makeForceBlade, SHIELD_MELEE, voidSlashFx, yamatoFinishFx, danceSwingFx, makeDrone, SeekerRemote, gerberaLaser, gerberaBeam, gerberaRing, gadgetTarget, PetalRay, petalDir } from './specials.js';

// Blue Rose arm = the weapon arm (32-35 clavicle..hand, fingers 36-51, mount/helper joints
// 52-55), for shooting on the move
// Yamato gun button (user): a tap (released before SHIELD_HOLD s) = Summoned Swords, held =
// the spinning sword shield (specials.js SwordShield) until released
// seconds before a vambrace's held B can be charged again, by the level used (user: it was too strong). Each vambrace has
// its own wait (user: the Seeker Remote's held Overture and Gerbera up too): player.js spendCharge
const PLANT_COOL = { overture: [5, 7, 30], punchline: [5, 7, 30], gerbera: [5, 7, 30] };
const PLANT_HOLD = 1.2; // Nero, hold B: the claw that plants a charge; levels at 1.2 / 2.4 / 3.6 s
const SHIELD_HOLD = 0.28;
// Djem So's spinning split bounce, one after another (user: "cannot exploit ground bounce forever"): each bounce goes
// this much of the first one's height, Nero's and the slammed enemies' alike; past the last he lands as usual. The
// count starts again once he stands on the floor
const TB_BOUNCES = [1, 0.75, 0.55, 0.4];
// the Buster's slam on the enemies around the one slammed (slamFx): a sixth of its own damage, out to the ring's edge
const BUSTER_QUAKE = { r: 3.2, dmg: 15, stun: 1.5 };
// Nero's vambraces (user: DMC5's Devil Breakers, renamed; in code "gadgets"): B uses the one on his arm, the gadget button
// (input.js) changes it, in this order. Options > Player has the one he starts with (GADGET_KEY). Punch Line is the
// Seeker Remote (user). GADGET_ICONS: KOTOR 1's own pictures (setup.ps1, game/assets/kotor/ui): the Force Lightning
// power and the beam; the Seeker Remote's is a picture of the remote droid itself (user), drawn at load (main.js droidIcon)
export const GADGETS = ['overture', 'punchline', 'gerbera'];
export const GADGET_NAMES = { overture: 'Overture', punchline: 'Seeker Remote', gerbera: 'Gerbera' };
export const GADGET_ICONS = { overture: 'ip_lightning', punchline: 'i_droidac', gerbera: 'i_beam' };
// v2: the Seeker Remote became the default (user), over a choice saved before
export const GADGET_KEY = 'kotordmc.gadget.v2';
// the vambraces carried (user: choose what to equip, as DMC5's Devil Breakers; campaign and Bloody Palace alike):
// the switch button goes through these only. Never none: the last one can't be put away
export const GADGET_SET_KEY = 'kotordmc.gadgetSet.v1';
export const equippedGadgets = () => {
  const s = (localStorage.getItem(GADGET_SET_KEY) || '').split(',');
  const on = GADGETS.filter((g) => s.includes(g));
  return on.length ? on : [...GADGETS];
};
export function toggleGadget(id) {
  const on = equippedGadgets();
  if (on.includes(id) && on.length === 1) return false;
  localStorage.setItem(GADGET_SET_KEY, GADGETS.filter((g) => (g === id ? !on.includes(g) : on.includes(g))).join(','));
  return true;
}
// nothing picked: the Seeker Remote (user: the default vambrace everywhere), if carried
export const defaultGadget = () => { const v = localStorage.getItem(GADGET_KEY), on = equippedGadgets(); return on.includes(v) ? v : on.includes('punchline') ? 'punchline' : on[0]; };
const GUN_ARM = Array.from({ length: 24 }, (_, i) => 32 + i);
// Dante aims Ebony & Ivory with both arms (5-28 and 32-55)
const BOTH_ARMS = [...Array.from({ length: 24 }, (_, i) => 5 + i), ...GUN_ARM];
// pelvis (0), leg root (58) and both legs (59-62, 67-70): planted-stance overlay under
// upper-body moves. Hip height comes via the overlay's hipPos; anim.js counter-rotates the
// spine so the move's upper body (the aim) is unchanged.
const LOWER_BODY = [0, 58, 59, 60, 61, 62, 67, 68, 69, 70];
// A Jedi's guard (user: no force field on lock-on, a saber block): DMC5's own guard clips on
// everything above the hips, so the legs keep strafing. `hold`: the pose while lock-on is held.
// `all` (Vergil, user): stops bolts from every side (blocks()). `spin` (him too): a quick spin of the blade
// as each one is stopped, instead of the parry; until a bolt comes he just walks, no guard pose (user), GUARD_SHOW s of it
// per bolt. `hit`: the parry
// for a bolt from the front; the sides and the back have their own.
const UPPER_BODY = Array.from({ length: 57 }, (_, i) => i + 1);
const YG = (clip, endAt) => ({ bank: 'vergil_damage', clip, endAt }), RG = (clip, endAt) => ({ bank: 'dante_royalguard', clip, endAt });
const PARRY_SIDE = { left: RG(7, 20), right: RG(6, 20), behind: RG(8, 18) }; // RoyalGuard Block_R / _L / _B (banks are mirrored)
// (user: head-banging) YMT_Guard_A is a 0.4 s loop that jumps back at its end, so the hold only sways in its
// first frames, and the hits throw head and back by 40 degrees, so those stay near the hold pose (parry)
const BLADE_GUARD = { hold: { ...YG(34), sway: 8 }, hit: [YG(35, 13), YG(39, 18)] };         // YMT_Guard_A loop / end, B end
const VERGIL_GUARD = { ...BLADE_GUARD, all: true, spin: true }, GUARD_SHOW = 0.45;
const GUARDS = {
  nero: BLADE_GUARD, dante: BLADE_GUARD, staff: BLADE_GUARD,
  yamato: VERGIL_GUARD, forceedge: VERGIL_GUARD,
  balrog: { hold: RG(1), hit: [RG(5, 14)] }, balrogKick: { hold: RG(1), hit: [RG(5, 14)] },
};
// Two styles, swapped live on the D-pad (left / right, keys 1 / 2): each moveset fights in a
// lightsaber form.
//   left  Nero  = Form III Soresu (balanced): steady damage, -25% damage taken, the lock-on guard
//                 stops bolts from every side (guardAll)
//   left twice (double tap) Nero = Form V Djem So (brute strength) = DMC5's Tomboy moveset at its
//                 own speed: x2.4 damage, orange-hot blade, heavy hit pause, guard only in front
//   right Dante = Form IV Ataru (max offense): +38% damage, faster swings, higher jumps, air
//                 hits +25%, but +15% damage taken
//   right twice (double tap) Dante = Form I Shii-Cho (crowds): -10% damage, wider / longer swings
//                 (wide), cuts disarm troopers, Prop / Shredder spins, Round Trip saber throw
export const FORMS = {
  soresu: { name: 'Nero · Form III: Soresu (balanced)', color: '#7dff8a', dealt: 1, air: 1, taken: 0.75, speed: 1, jump: 1, guardAll: true },
  djemso: { name: 'Nero · Form V: Djem So (brute)', color: '#ffb347', dealt: 2.4, air: 1.8, taken: 0.95, speed: 1, jump: 1,
    tomboy: true }, // Tomboy clips at their own speed (user: the slow-to-fast ramp was too slow; rampSwing kept for forms with ramp).
  // The combo now speeds up swing by swing instead (user: slow first, then fast; moves.js TB_SPEED)
  // autoBlock (user, Shii-Cho's bonus): blaster bolts are stopped from every side with or without
  // (a saber deflects them back; without one a floating droid just stops them: updateGuardDroid)
  shiicho: { name: 'Dante · Form I: Shii-Cho (crowds)', color: '#ffd166', dealt: 0.9, air: 1.1, taken: 1, speed: 1.1, jump: 1.1,
    shiicho: true, wide: true, autoBlock: true },
  // Echani (Dante, double-tap down) = DMC5's Balrog: the unarmed art, Punch and Kick modes
  tkPunch: { name: 'Dante · Echani (punch)', color: '#ff9a5a', dealt: 1.1, air: 1.1, taken: 1, speed: 1, jump: 1, tk: 'punch' },
  tkKick: { name: 'Dante · Echani (kick)', color: '#ffc05a', dealt: 1.1, air: 1.1, taken: 1, speed: 1, jump: 1, tk: 'kick' },
  // speed 1.3, dealt / air 1.5 (user: faster and harder hitting, Dante took longer to kill; were 1.15 and 1.25)
  // (user, later: 10% above DMC5's damage, not 20%) the bases are DMC5's for x1.25 dealt and x1.25 air: x1.375 is +10% on the
  // ground and in the air (x1.5 for both had put the air moves 44% up)
  ataru: { name: 'Dante · Form IV: Ataru (max offense)', color: '#ff6a4a', dealt: 1.375, air: 1.25, taken: 1.15, speed: 1.3, jump: 1.1 },
  // Makashi 1.15 -> 1.5, Juyo 1.4 -> 2.1 (user: Vergil too low next to Nero and Dante). Their moves matched DMC5's table one by
  // one, but Dante has his x1.2 and the follower saber's 25% on top, and Juyo's slow clips did the least per second of all
  // (user, later: all Vergil's moves 10% more, as Dante's) 1.5 -> 1.65, 2.1 -> 2.31: the ones kept at DMC5's numbers are 10% above them
  makashi: { name: 'Vergil · Yamato · Form II: Makashi (precision)', color: '#7fa8ff', dealt: 1.65, air: 1, taken: 1, speed: 1.1, jump: 1 },
  // Niman (Vergil, double-tap up) = DMC5's V animations: unseen Force attacks cast on the move,
  // ordinary toughness (user: not frail like V), the lock-on guard always up and all-round
  niman: { name: 'V · Form VI: Niman (Force)', color: '#9a7cff', dealt: 1, air: 1, taken: 1, speed: 1, jump: 1, guardAll: true, alwaysGuard: true },
  juyo: { name: 'Vergil · Force Edge · Form VII: Juyo (max power)', color: '#c040ff', dealt: 2.31, air: 1.1, taken: 1.25, speed: 1, jump: 1 },
};
//   up    Vergil Yamato     = Form II Makashi (precision): +65% damage, 10% faster swings
//   down  Vergil Force Edge = Form VII Juyo (max power): +131% damage, +25% damage taken
// Vergil's gun button = Summoned Swords (Force blades), his Force button = Trick (teleport dash)
const STYLE_BUTTONS = [['formLeft', 'left'], ['formRight', 'right'], ['formUp', 'up'], ['formDown', 'down']];
export const STYLE_FORM = { nero: 'soresu', dante: 'ataru', staff: 'shiicho', yamato: 'makashi', forceedge: 'juyo', niman: 'niman', balrog: 'tkPunch', balrogKick: 'tkKick' };
const TK_FLARE_HITS = 10, TK_FLARE_HOLD = 0.6, TK_FLARE_DUR = 30, TK_FLARE_MUL = 2; // (user) flared hits: x2 damage // Echani flare-up (DMC5 Balrog's Flush)
const V_CHARGE = 0.6;    // s held for Niman's charged Y
const X_STEP = 0.6;      // s of holding X per charge level of Niman's Griffon Thunder (user: three levels, longer to charge)
// hitSfx (user): a blade hit, the vibroblade one even with a lightsaber equipped, not a blaster hit
// a Jedi's Summoned Swords (user: as in DMC5, the blades appear, pause a moment, then launch): s hanging, m/s in flight
const SWORD_HOVER = 0.16, SWORD_SPEED = 48, _SX = new THREE.Vector3(1, 0, 0);
const HELPER_SIDES = { 1: [0.6], 2: [-0.75, 0.75], 3: [-0.9, 0.2, 0.9] }; // the soldier's helper drones (helperStrike): where each appears, m to his side
// Ataru's helper sabers (helperStrike): the follower plays the swing GHOST_DELAY s behind, GHOST_SIDE m to his right and a little
// up; Stinger's pyramid: three blades from a ring DRILL_R wide to an apex DRILL_A ahead, spinning DRILL_SPIN rad/s
// HELPER_AUTO (user: a spectral saber augmenting each hit): a move with no DMC5 helper number of its own gets this share of
// each hit as the follower's cut (DMC5: Four Handed 25 on DSD's Combo A of 120)
// Vergil's Focus (user; DMC5's Concentration), one gauge for Makashi and Juyo, 0 to 1. Landing hits, standing his ground and
// dodging through an attack fill it; running and being hit drain it. Level 1 at half, level 2 when full: his damage goes up
// (mul), and Ataru's spectral follower saber joins every cut, for `ghost` of the hit's damage
const FOCUS = { at: [0.5, 1], mul: [1, 1.1, 1.2], ghost: 0.1, hit: 0.05, hitGap: 0.12, still: 0.06, dodge: 0.2, run: 0.05, hurt: 0.35, bolt: 0.15 };
// Dante's spectral sabers as a Jedi: the colour of the lightsaber in his hand (user; were always red). HELPER_COL: the soldier's drones
// the colour of the blade in the hand, not just the menu's: Juyo's sabers have colours of their own
const saberCol = (g) => {
  const c = g.player?.fig?.k?.sword?.userData?.blades?.[0]?.userData?.color;
  return c?.isColor ? c.getHex() : SABER_COLORS[g.saberColor] || SABER_COLORS.blue;
};
const HELPER_COL = 0xff4a30, GHOST_DELAY = 0.09, GHOST_SIDE = 0.42, DRILL_R = 0.38, DRILL_A = 1.5, DRILL_SPIN = 16, HELPER_AUTO = 0.25;
const _gb = new THREE.Vector3(), _gt = new THREE.Vector3(), _go = new THREE.Vector3(), _gz = new THREE.Vector3(0, 0, 1);
const SUMMON = { name: 'Summoned Swords', dmg: 1.8, push: 0.2, juggle: 1.2, kind: 'gun', hitSfx: ['hitBlade', 'hitBladeArmor'] };

// banks whose clips animate the weapon mount joints (DMC4 Red Queen / Blue Rose, DMC5 RQ / BR)
const SWORD_BANKS = new Set(['pl000_04', 'dmc5_rq', 'dmc5_rq_skill', 'dante_rebellion', 'dante_rebellion_skill', 'dante_staff', 'vergil_yamato', 'vergil_forceedge', 'dmc5_gt_reinf',
  'v_battle', 'v_basic', 'v_move', 'v_damage', 'v_special', 'dante_maken_skill']); // V: the cane is always in hand
const _cmdF = new THREE.Vector3(); // command(): the direction to the lock-on target
const GUN_BANKS = new Set(['pl000_06', 'dmc5_br', 'dante_ebo_ivo']);

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _h = new THREE.Vector3();
// where a blow is measured to: the nearest point of a big body (boss.js near: the krayt's hull), else the enemy's root
const _near = new THREE.Vector3();
const nearOf = (e, from) => (e.hull ? e.near(from, _near) : e.pos);
// Blue Rose charge: seconds held per level, damage multiplier per level
export const CHARGE_STEP = 1.6;   // was 0.7 (user: much slower to charge, like DMC5)
const CHARGE_MUL = [0, 1, 1.6, 2.4];
const VOLLEY_STEP = 0.9;          // Ebony & Ivory charge faster
const chargeLevel = (held, step = CHARGE_STEP) => Math.min(3, Math.floor(held / step));
const SLIDE_DECAY = 5; // def.slam's knock-back along the floor: speed lost per second (exponential)

// Without a lightsaber only: the saber itself is the guard (updateGuard).
// Wrist energy shield, KOTOR force-field style: a rounded square of light with scrolling TV
// scanlines and a bright rim (shader: rounded-box distance in the plane), additive.
function makeShield() {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    uniforms: { time: { value: 0 }, color: { value: new THREE.Color(0x4aa8ff) }, halfW: { value: 0.3 }, radius: { value: 0.08 } },
    vertexShader: 'varying vec2 vP; void main() { vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform float time; uniform vec3 color; uniform float halfW; uniform float radius; varying vec2 vP;
      void main() {
        vec2 q = abs(vP) - vec2(halfW - radius);
        float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - radius;  // rounded square SDF
        if (d > 0.0) discard;
        float rim = smoothstep(-0.025, 0.0, d);                              // bright edge
        float lines = 0.5 + 0.5 * sin((vP.y * 140.0) - time * 9.0);         // TV scanlines, rolling
        float band = smoothstep(0.0, 0.04, abs(fract(vP.y * 1.6 - time * 0.7) - 0.5) - 0.42); // slow sweep
        float flick = 0.9 + 0.1 * sin(time * 37.0);
        float a = (0.16 + 0.22 * lines + 0.25 * (1.0 - band)) * flick + rim * 0.85;
        gl_FragColor = vec4(color * a + vec3(rim * 0.35), 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  g.add(new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), mat));
  g.visible = false;
  g.userData.pulse = 0;
  g.userData.mat = mat;
  return g;
}

// Niman's guard while lock-on is held (user: no force field): see-through sabers in the player's own colour,
// standing upright, or attack drones for a soldier without powers, circling the body. Only the look: blocks() is the guard
const RING_N = 4;
function makeGuardRing(saber, color) {
  const g = new THREE.Group();
  for (let i = 0; i < RING_N; i++) {
    const a = (i / RING_N) * Math.PI * 2, pivot = new THREE.Group(), b = saber ? makeForceBlade(color) : makeDrone();
    if (saber) b.rotation.z = Math.PI / 2 - 0.3; // blade (+X) up, leaning into the turn
    pivot.add(b);
    pivot.position.set(Math.cos(a), 0, Math.sin(a));
    pivot.rotation.y = saber ? -a - Math.PI / 2 : Math.PI / 2 - a; // blade along the circle; a drone's eye outward
    g.add(pivot);
  }
  g.position.y = saber ? 1.15 : 1.3;
  g.visible = false;
  g.userData = { pulse: 0, color, size: saber ? 0.85 : 1 };
  return g;
}

function wrapAngle(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
function turnToward(cur, target, maxStep) {
  const d = wrapAngle(target - cur);
  return cur + Math.max(-maxStep, Math.min(maxStep, d));
}

export class Player {
  constructor(game) {
    this.game = game;
    this.anim = new Animator(game.lib);
    this.fig = new StickFigure(game.lib);
    this.pos = this.fig.group.position;
    this.yaw = 0;
    this.vel = new THREE.Vector3();
    this.onGround = true;
    this.hp = TUNING.maxHp;
    this.iframes = 0;
    this.locked = null;
    this.action = null;
    this.def = null;
    this.hitSet = new Set();
    this.hitWindow = -1;
    this.buffer = null;
    this.setForm(STYLE_FORM[game.moveset] || 'soresu');
    this.loco = '';
    this.gadget = defaultGadget();
    this.gunHeld = 0;
    this.aimStance = false;    // locked on: blaster drawn (updateAimStance)
    this.lastHitTime = -10;
    this.firedShots = 0;
    this.devilStage = 0;
    this.grabbed = null;
    this.dead = false;
    this.input = null;
    this.moveDir = new THREE.Vector3();
    this._facing = new THREE.Vector3();
    this.lastMelee = -99;      // time of the last sword action (sword goes back on the back)
    this.prev = new THREE.Vector3();
    this.groundY = 0;          // floor height under the player
    this.ovShot = null;        // Blue Rose fired as an arm overlay while moving
    // mini energy shield on the blaster / Devil Bringer hand, up while locked on and not
    // attacking; blocks blaster bolts coming from the front and deflects them back
    this.shield = makeShield();
    this.fig.group.add(this.shield);
    this.shieldW = 0;
    this.shielding = false;
    // battle idle fills bones that lower-body-only clips (lock-on strafes) leave out
    const bb = game.bindings.battleIdle;
    this.anim.setBase(bb && game.lib.get(bb.bank, bb.clip));
    this.playLoco('idle');
    this.anim.update(0);
  }

  // ---------- helpers ----------
  facing() { return this._facing.set(Math.sin(this.yaw), 0, Math.cos(this.yaw)); }

  faceToward(p, maxStep = Infinity) {
    const dx = p.x - this.pos.x, dz = p.z - this.pos.z;
    if (dx * dx + dz * dz < 1e-4) return;
    this.yaw = turnToward(this.yaw, Math.atan2(dx, dz), maxStep);
  }

  playAnim(name, opts = {}) {
    const b = this.game.bindings[name];
    if (!b) return false;
    const clip = this.game.lib.get(b.bank, b.clip);
    if (!clip) return false;
    this.curBank = b.bank;
    return this.anim.play(clip, {
      loop: opts.loop ?? !!b.loop, blend: opts.blend ?? 0.1,
      speed: opts.speed ?? (b.speed || 1), start: opts.start || 0,
    });
  }

  playLoco(name, speed = 1) {
    if (this.loco === name) { this.anim.speed = speed; return; }
    this.loco = name;
    this.playAnim(name, { loop: true, blend: 0.18, speed });
  }

  // stick direction relative to the camera, in world XZ
  updateMoveDir(input) {
    const cy = this.game.camYaw;
    const fx = -Math.sin(cy), fz = -Math.cos(cy), rx = Math.cos(cy), rz = -Math.sin(cy);
    this.moveDir.set(fx * input.move.y + rx * input.move.x, 0, fz * input.move.y + rz * input.move.x);
    return this.moveDir;
  }

  // directional command relative to facing: 'fwd' | 'back' | 'left' | 'right' | null
  // Locked on, directions are read toward the target, as in DMC (user: after Rapid Slash carried
  // Vergil past the enemy, pushing at it read as back and gave Upper Slash; in the air, facing away
  // from the target, Rapid Slash never came out)
  command() {
    const d = this.moveDir, m = d.length();
    if (m < 0.5) return null;
    let f = this.facing();
    const t = this.locked;
    if (t && t.pos) {
      const tx = t.pos.x - this.pos.x, tz = t.pos.z - this.pos.z, tl = Math.hypot(tx, tz);
      if (tl > 0.3) f = _cmdF.set(tx / tl, 0, tz / tl);
    }
    const fwd = (d.x * f.x + d.z * f.z) / m;
    const left = (d.x * f.z - d.z * f.x) / m; // dot with (cos yaw, 0, -sin yaw)
    if (fwd > 0.6) return 'fwd';
    if (fwd < -0.6) return 'back';
    return left > 0 ? 'left' : 'right';
  }

  // ---------- main update ----------
  update(dt, input) {
    const g = this.game;
    this.input = input;
    this.prev.copy(this.pos);
    this.iframes = Math.max(0, this.iframes - dt);
    this.updateMoveDir(input);

    if (this.dead) {
      this.anim.update(dt);
      this.fig.group.rotation.y = this.yaw;
      this.fig.update(this.anim);
      return;
    }

    // lock-on (hold)
    // lock-on held with nothing to lock onto still counts (strafe, keep facing, lock-on commands
    // like Streak / High Roller): combos can be practised without enemies
    this.lockHeld = input.down('lock');
    // Djem So (user): RB is only the modifier for its Y moves: no target locked, so no lock marker and
    // no camera change (updateCamera follows p.locked), and no strafing (updateFree)
    if (input.down('lock') && !this.tbNoLock()) {
      if (!this.locked || !this.locked.targetable) this.locked = g.pickTarget(this.pos, this.facing(), TUNING.lockRange, -1);
    } else this.locked = null;

    // Force Charge rev (LT / E): +1 level (max 3); revved right as a slash connects = full charge
    // (MAX-Act). The weapon hand glows by level. Nero only (his Exceed); switching style drops it.
    // Djem So (Tomboy) has no Force Charge / Overcharge either (user): gauge dropped, rev ignored
    const noCharge = g.moveset !== 'nero' || !!this.formDef.tomboy;
    if (noCharge && (this.exceed > 0 || this.revN)) {
      this.exceed = 0; this.revN = 0;
      this.fig.setExceed(0);
      g.hudExceed?.(0);
    }
    // DMC Exceed rhythm (user: like actual DMC Nero): three revs fill ONE bar (TUNING.revsPerBar),
    // so nine for a full gauge. A rev takes TUNING.revReady s (the grip twist); pressing again
    // before it has spun up does nothing, from the flash on (the cue: a small spark at the hand)
    // the next press counts. Revving right as a slash connects is MAX-Act: all three bars at
    // once. Bars stay until spent (one per charged move); a part-filled bar is kept too.
    const hand = () => this.fig.handPos?.('sword') || this.pos.clone().setY(this.pos.y + 1.2);
    const chargeCol = g.force ? 0x7fc0ff : 0xff5a3a;
    if (input.pressed('rev') && !noCharge) {
      this.exceed ??= 0;
      const sinceHit = g.time - (this.lastHitTime ?? -9);
      const max = sinceHit <= TUNING.exceedMaxWindow + 0.1;
      // EX-Act (user: generous, 20-40% of tries in a Y combo should land): a rev while a slash is
      // swinging or just after it, timed from the slash's start (hit or miss) or the last hit,
      // whichever is later = one whole bar at once. One per slash, so mashing doesn't fill it.
      const exRef = Math.max(this.swingT ?? -9, this.lastHitTime ?? -9);
      const exAct = !max && g.time - exRef <= TUNING.exActWindow && this.exActRef !== exRef;
      const ready = g.time - (this.revT ?? -9) >= TUNING.revReady;
      if (max || exAct || ready) {
        if (max || exAct) this.exActRef = exRef;
        this.revT = g.time;
        this.revCue = true;
        this.fig.revPulse?.(); // weapon + hand flare up, then settle to the bar's glow
        let lv = this.exceed;
        if (max) { lv = 3; this.revN = 0; }
        else if (exAct && lv < 3) { lv++; this.revN = 0; } // (user: no EX-ACT / MAX popups, the sound says it)
        else if (lv < 3) {
          this.revN = (this.revN || 0) + 1;
          if (this.revN >= TUNING.revsPerBar) { this.revN = 0; lv++; }
        }
        if (lv !== this.exceed) {
          this.exceed = lv;
          this.fig.setExceed(lv);
          g.hudExceed?.(lv, this.revN);
          g.fx.flash(hand(), max ? 0xffffff : chargeCol, max ? 0.5 : exAct ? 0.35 : 0.25);
          // DMC5 sounds (user): every rev press = s004 (audio.dmc('rev')), each one-third fill adds
          // s001 (audio.dmc('third')); EX-Act / MAX-Act keep their own ignition over the rev.
          // Without the DMC5 files the KOTOR whoosh stands in.
          const revved = g.audio.dmc('rev', 0.7, 1 + 0.04 * lv);
          if (max) g.audio.sfx('blastPower', 0.7, 1.4);
          else if (exAct) {
            // EX-Act ignition: a sharp power crack over the rev, pitched up per bar
            g.audio.sfx('blastPower', 0.55, 1.7 + 0.15 * lv);
            g.audio.sfx('parryBlast', 0.35, 1.5 + 0.1 * lv, 0);
          } else if (!g.audio.dmc('third', 0.8, 1 + 0.06 * lv) && !revved) g.audio.sfx('rev', 0.4, 1.6 + 0.15 * lv); // the third that completes a bar
        } else if (lv < 3) {
          // a rev into the bar: small spark, pitch climbs with each third
          g.hudExceed?.(lv, this.revN);
          g.fx.flash(hand(), chargeCol, 0.12);
          const revved = g.audio.dmc('rev', 0.65, 0.96 + 0.03 * this.revN + 0.04 * lv);
          if (!g.audio.dmc('third', 0.7, 0.94 + 0.04 * this.revN + 0.06 * lv) && !revved)
            g.audio.sfx('rev', 0.3, 1.3 + 0.1 * this.revN + 0.15 * lv);
        } else if (!g.audio.dmc('rev', 0.6, 1.1)) g.audio.sfx('rev', 0.25, 2); // full: the engine just roars
      } else if (!g.audio.dmc('rev', 0.3, 0.9)) g.audio.sfx('rev', 0.12, 0.8);  // too early: the rev didn't catch
    }
    // rev cue: the moment the next rev counts
    if (this.revCue && g.time - this.revT >= TUNING.revReady) {
      this.revCue = false;
      if (this.exceed > 0 && this.exceed < 3 && g.moveset === 'nero') g.fx.flash(hand(), chargeCol, 0.1);
    }

    // style switch (D-pad, keys 1-4), live: each direction has two styles, tap and double tap (within
    // 0.4 s): left Nero (Soresu / Djem So), right Dante (Ataru / Shii-Cho), up Vergil Yamato (Makashi)
    // / V (Niman), down Vergil Force Edge (Juyo) / Dante's Echani. A style the story has not
    // unlocked yet only flashes on the D-pad view; a direction whose double-tap style is the only one
    // open gives it on a single tap
    for (const [btn, dir] of STYLE_BUTTONS) {
      if (!input.pressed(btn)) continue;
      const last = (this._styleTapT ||= {})[dir] ?? -9, dbl = g.time - last < 0.4;
      this._styleTapT[dir] = dbl ? -9 : g.time;
      const one = styleAt(dir, false), two = styleAt(dir, true);
      if (dbl && g.hasStyle(two)) this.selectStyle(two);
      else if (dbl) g.dpad?.deny(two);
      else if (g.hasStyle(one)) this.selectStyle(one);
      else if (g.hasStyle(two)) this.selectStyle(two);
      else { g.dpad?.deny(one); g.dpad?.deny(two); }
    }
    this.updateTkFlare(dt, input);
    this.updateBarrages(dt);
    this.updateSlides(dt);
    this.updateZapDrone();
    this.updateSwords();
    this.updateGhost();
    this.updateSpecials(dt);

    // buffered inputs (direction captured at press time)
    // lock-on, back then forward (within 0.45 s) = the 'backFwd' command (Shuffle, Calibur, Drive, Void Slash)
    const lockCmd = this.lockHeld ? this.command() : null;
    // a move started with back (Helm Breaker / Split, High Roller, back jump) uses the back press
    // up (_backUsed) until back is let go and pushed again: holding back through Helm Breaker,
    // then forward + Y on landing, was read as Drive / Void Slash / Shuffle instead of Stinger /
    // Rapid Slash / Streak (user). The 0.45 s still counts from the last frame back was held.
    if (lockCmd === 'back' && this._prevLockCmd !== 'back') this._backUsed = false;
    if (lockCmd === 'back' && !this._backUsed) this._backT = g.time;
    this._prevLockCmd = lockCmd;
    // a stick turned round (user: Royal Fork is lock-on + a circle + B, as in DMC5): the angle swept one way, in
    // the last 0.9 s; a press of B with 250 degrees or more behind it counts as the circle (_circleAt)
    {
      const m = input.move, mag = Math.hypot(m.x, m.y), C = (this._circ ||= { a: null, sum: 0, t0: 0, t: -9 });
      if (mag > 0.5) {
        const a = Math.atan2(m.y, m.x);
        if (C.a != null) {
          const d = Math.atan2(Math.sin(a - C.a), Math.cos(a - C.a));
          if (d * C.sum < 0 || g.time - C.t0 > 0.9) { C.sum = 0; C.t0 = g.time; }
          C.sum += d;
        } else C.t0 = g.time;
        C.a = a; C.t = g.time;
      } else if (g.time - C.t > 0.25) { C.a = null; C.sum = 0; }
      if (input.pressed('devil')) this._circleAt = Math.abs(C.sum) >= 4.36 && g.time - C.t < 0.3 ? g.time : -9;
    }
    const cmdNow = lockCmd === 'fwd' && g.time - (this._backT ?? -9) < 0.45 ? 'backFwd' : lockCmd;
    // Dante, no lock-on: B is a tap (Trickster dash, on release) or a hold (0.5 s: Spiral Swords)
    // (Niman's hold B, the Force Storm, was removed (user): its B acts on the press, like the other styles)
    // Ataru (user): Devil Sword Dante's Swordmaster: tap = the summoned-sword strike, hold = Spiral
    // Swords. Shii-Cho (user): the hold too (the drones / flying sabers of Spiral Swords), so its
    // Trickster B goes on release as a tap
    const ataru = g.moveset === 'dante' || g.moveset === 'staff';
    const danteB = ataru && !this.lockHeld;
    if (ataru && input.down('devil')) {
      const before = this.devilHeld || 0;
      this.devilHeld = before + dt;
      if (danteB && ataru && before < 0.5 && this.devilHeld >= 0.5) this.summonSpiral();
    }
    // Nero, B (user): it acts as the button is let go. A tap: Overture, Soresu's lock-on Snatch. Charged for
    // PLANT_HOLD s or longer, lock-on or not, the claw: he lunges, plants a charge on an enemy within reach and kicks off
    // Djem So (user): the sword only. B, X (shot, charge shot), RT (Buster) and the blaster aim do
    // nothing; Y, jump and the dodges stay
    const swordOnly = this.tbNoLock();
    const neroB = g.moveset === 'nero' && !swordOnly;
    if (neroB && input.pressed('gadget')) this.cycleGadget();
    if (input.pressed('devil')) this._plantWant = this._plantT = 0; // _plantT: when this press planted
    if (neroB && input.down('devil')) {
      const before = this.devilHeld || 0;
      // still recovering from the last charge: the hold doesn't build up, and letting go is a plain tap
      this.devilHeld = g.time < (this._cool?.[this.gadget]?.ready || 0) ? Math.min(before + dt, 0.1) : before + dt;
      const lv = chargeLevel(this.devilHeld, PLANT_HOLD);
      if (lv > chargeLevel(before, PLANT_HOLD)) g.audio.sfx('mineBeep', 0.6, 1 + 0.2 * lv, 0); // a level ready: let go to use it
    }
    // Vergil (Yamato and Force Edge, user), gun button: tap = Summoned Swords (on release), hold =
    // sword shield. Soldier (no Force yet): attack drones fire instead, and the hold spins a
    // ring of drones (SwordShield 'drone')
    const yamatoGun = g.moveset === 'yamato' || g.moveset === 'forceedge';
    if (yamatoGun && input.down('gun')) {
      const before = this.gunHold || 0;
      this.gunHold = before + dt;
      // one hold summons it; it then stays its own few seconds (holding again renews it)
      if (before < SHIELD_HOLD && this.gunHold >= SHIELD_HOLD && !this.dead) {
        if (this.swordShield && !this.swordShield.dead) this.swordShield.renew();
        else this.swordShield = new SwordShield(g, this, g.force ? 'force' : 'drone'); // Meetra is a Jedi from the start: spectral sabers even before her own lightsaber (user)
      }
    }
    // style switch / powers off: the ring fades early
    if (this.swordShield && !this.swordShield.dead && !yamatoGun) this.swordShield.held = false;
    const niman = g.moveset === 'niman';
    if (niman) this.updateNimanInput(input, cmdNow);
    if (input.pressed('melee')) this._meleePressT = g.time; // def.follow: a fresh press is not a hold
    for (const n of ['melee', 'gun', 'devil', 'jump', 'buster']) {
      if (niman && (n === 'melee' || n === 'gun')) continue; // cast on release (updateNimanInput)
      if (swordOnly && n !== 'melee' && n !== 'jump') continue;
      // act / pr: which move was playing and how far, for pause combos
      const mk = () => ({ n, t: g.time, cmd: cmdNow, lock: this.lockHeld, act: this.action, pr: this.action ? this.anim.progress : -1, circle: n === 'devil' && g.time - (this._circleAt ?? -9) < 1.2 });
      if (n === 'devil' && danteB) {
        if (input.released(n) && (this.devilHeld || 0) < 0.35) this.buffer = mk();
        continue;
      }
      if (n === 'devil' && neroB) {
        if (input.released(n)) { if ((this.devilHeld || 0) < PLANT_HOLD) this.buffer = mk(); else { this._plantWant = g.time; this._plantLv = chargeLevel(this.devilHeld, PLANT_HOLD); } }
        continue;
      }
      // the blaster fires as the button is let go (user): a tap = a shot, a hold = the charge shot only,
      // with no shot first, so the guard stays up while charging. Ebony & Ivory: one shot per tap
      if (n === 'gun' && (g.moveset === 'nero' || this.rapidGuns || this.kalina)) {
        if (input.released(n) && chargeLevel(this.gunHeld, this.gunStep) === 0
          && !(this.rapidGuns && this.rapidShot())) this.buffer = mk();
        continue;
      }
      if (n === 'gun' && yamatoGun) {
        // fired at once, even mid-attack (user): the swords have no body animation, so they don't
        // wait in the buffer for a cancel window and don't interrupt the move playing
        if (input.released(n) && (this.gunHold || 0) < SHIELD_HOLD && !this.dead) this.summonSwords();
        continue;
      }
      if (input.pressed(n)) this.buffer = mk();
    }
    if (!input.down('devil')) this.devilHeld = 0;
    if (!input.down('gun')) this.gunHold = 0;
    // Blue Rose charge shot: hold gun; levels at 1.6 / 3.2 / 4.8 s, fire on release
    // Dante's Ebony & Ivory (user): the same, sooner
    const step = this.gunStep;
    if (input.down('gun') && (g.moveset === 'nero' || this.rapidGuns || this.kalina) && !swordOnly) {
      const before = chargeLevel(this.gunHeld, step);
      this.gunHeld += dt;
      if (chargeLevel(this.gunHeld, step) > before) g.audio.sfx('parryBlast', 0.35, 1.3 + 0.2 * before, 0); // level-up ping
    } else {
      const lv = chargeLevel(this.gunHeld, step);
      if (lv > 0) this.buffer = { n: 'charge', t: g.time, cmd: null, level: lv };
      this.gunHeld = 0;
    }
    // let go when charged, the claw is asked for until it has been used, for 0.8 s at most: a swing still playing, more
    // attack presses or a blow taken don't swallow it. A jump or a dodge goes first
    if (this._plantWant && !this._plantT && g.moveset === 'nero' && g.time - this._plantWant < 0.8 && !/^claw/.test(this.action || '')
      && !(this.buffer && this.buffer.n === 'jump')) {
      this.buffer = { n: 'devil', t: g.time, cmd: null, lock: this.lockHeld, plant: true, act: this.action, pr: this.action ? this.anim.progress : -1 };
    }
    // the bomb has recharged: a blip, in any style (user: sound only)
    for (const c of Object.values(this._cool || {})) if (c.wait && g.time >= c.ready) { c.wait = false; if (!this.dead) g.audio.sfx('mineBeep', 0.7, 1.7, 0); }
    // Niman (user: an indicator for the charge): the X ring shows Griffon Thunder's three levels as X is held
    const nim = g.moveset === 'niman';
    const cd = this._cool?.[this.gadget], cool = Math.max(0, (cd?.ready || 0) - g.time), coolOf = cd?.of; // the one on the arm
    const nimX = nim && this.vHold?.gun != null ? g.time - this.vHold.gun : 0;
    // Djem So (user): neither the shot nor the bomb indicator, its X and B do nothing
    g.chargeHud(swordOnly ? null : g.moveset === 'nero' || this.rapidGuns || this.kalina ? this.gunHeld : nim ? nimX : null, nim ? X_STEP : step, g.moveset === 'nero' && !swordOnly ? this.devilHeld || 0 : null,
      PLANT_HOLD, cool, coolOf, GADGET_NAMES[this.gadget], this.gadget);
    // charging: the gun hand glows, brighter per charge level
    // charge shot hand glow: blue while charging to level 1, then purple at 2, red at 3 (user)
    // (Niman's casting hand glows in updateNimanInput)
    const clv = chargeLevel(this.gunHeld || 0, step);
    if (!nim) this.fig.setGunGlow?.(this.gunHeld > 0.15 ? 0.3 + 0.7 * clv / 3 : 0, [0x7fc8ff, 0x7fc8ff, 0xb05aff, 0xff3a3a][clv]);

    if (this.action) this.updateAction(dt);
    else this.updateFree(dt);
    // Buster (user): the grabbing hand shines blue through the whole move
    const bust = /^buster/.test(this.action || '') ? (this.grabbed ? 1.6 : 1) : 0;
    if (bust || this._bust) this.fig.setGunGlow?.(bust, 0x4fa8ff);
    this._bust = bust;
    // holding B: the hand glows as for the charge shot, blue, purple at level 2, red at 3; it throbs once a level is ready
    const pk = g.moveset === 'nero' && !bust && (this.devilHeld || 0) > 0.25 ? Math.min(1, this.devilHeld / PLANT_HOLD) : 0;
    const plv = pk ? chargeLevel(this.devilHeld, PLANT_HOLD) : 0;
    if (pk || this._pk) this.fig.setGunGlow?.(plv ? 0.6 + 0.2 * plv + 0.2 * Math.sin(g.time * 30) : pk * 0.5, [0x7fc8ff, 0x7fc8ff, 0xb05aff, 0xff3a3a][plv]);
    this._pk = pk;
    this.fig.forceMove = !!(this.action && this.def && this.def.exceed);
    // passThrough (Djem So's Tomboy Streak, user): Nero goes through the enemy, who must not be shoved ahead of him
    if (this.action && this.def && this.def.kind === 'melee' && !this.def.through && !this.def.passThrough) this.keepInFront(dt);
    this.updateFocus(dt);
    this.updateDash(dt);
    this.updateLunge(dt);
    this.updateTbBounce(dt);
    this.updateSlamFx(dt);
    this.updateTrailDash();
    this.updateOverlayShot();
    this.updateAimStance();
    const guard = this.updateGuard();

    if (this.action && this.def.kind === 'melee') this.lastMelee = g.time;
    // Nero / Dante out of combat: blade sheathed on the back (stick.js sheathOnBack); drawn for
    // any sword move or once a fight is near (inCombat). Force Edge: the soldier's vibrosword
    // pair crossed on the back (stick.js: not the sabers). Yamato keeps his blade in hand.
    const cutting = !!(this.action && this.def && this.def.kind === 'melee');
    this.fig.swordOnBack = g.moveset === 'forceedge' ? !cutting // soldier pair: sheathed again right after each attack
      // saber mode (user): a lightsaber isn't sheathed on the back, it stays in the hand
      : (g.moveset === 'nero' || g.moveset === 'dante' || g.moveset === 'staff') && !g.saber && !this.lockHeld && !cutting && !guard && !this.inCombat();
    // out of a fight and not cutting: Nero / Dante switch the saber off (or sheathe the sword on
    // the back) as they drop to the plain walk / run, not COMBAT_HOLD later (stick.js)
    this.fig.combatOff = !cutting && !guard && !this.lockHeld && !this.inCombat();
    // Yamato outside a cut: held in the iaido (scabbard) hand, like the A1-2 hilt strikes
    this.fig.yamatoRest = g.moveset === 'yamato' && !cutting && !guard;
    // weapons follow DMC's animated mount joints in clips that animate them (Red Queen bank:
    // combos, battle idle, strafes, follow-throughs; Blue Rose bank: shooting). Common-bank
    // locomotion leaves them meaningless, so the KOTOR hand grip is used there.
    this.fig.swordActive = !!guard || SWORD_BANKS.has(this.curBank);
    // Niman's Final Attack (user): a single blade, backhanded, in the cane's place for the stab: a spectral saber for a
    // Jedi, with or without her lightsaber; the soldier's vibroblade (stick.js swordFin). The kill keeps it out through the plunge
    // and the twirl after it
    this.fig.caneLit = g.moveset === 'niman' && ((this.action === 'backFwd' && this.anim.progress < 0.5) || (this.action === 'vFinalKill' && this.anim.progress < 0.45));
    this._spinLeft = guard ? Math.max(0, (this._spinLeft || 0) - dt * Math.PI * 2 / 0.28) : 0; // a turn in 0.28 s
    this.fig.guardSpin = this._spinLeft;
    this.fig.guardStill = guard === 'hold' && !this._spinLeft; // no swing trail off a blade that is only held up
    // in a melee move's hit window (a little either side): fist / kick trails (stick.js)
    const hw = this.action && this.def && this.def.kind === 'melee' && this.def.hits, hp = this.anim.progress;
    this.fig.strikeActive = !!hw && (this.def.dive || hw.some(([a, b]) => hp >= a - 0.05 && hp <= b + 0.05));
    this.fig.gunActive = GUN_BANKS.has(this.curBank) || !!this.ovShot || this.aimStance || this.gunLoose || g.time < (this.vAimT || 0);
    this.fig.gunLoose = !!this.gunLoose;
    this.fig.offhandSword = !!(this.def && this.def.offhand) && this.fig.swordActive; // Yamato A1-2 backhand
    this.fig.noOffTrail = !!(this.def && this.def.noOffTrail); // Force Edge Combo A: the Yamato hand doesn't swing (user)
    // weapon-drawn walk / run (not a cut): Yamato stays sheathed (saber off) while walking
    this.fig.locoDrawn = !this.action && !guard && /Battle$/.test(this.loco || '');
    // walking / running: blade carried level (stick.js levelBlade)
    this.fig.carry = !this.action && !guard && this.onGround && /^(walk|run)/.test(this.loco || '');

    this.anim.update(dt);
    this.applyRootMotion();
    this.physics(dt);

    // walkable area (arena circle or KOTOR walkmesh)
    g.world.constrain(this.pos, this.prev);

    this.updateGunAim(dt);
    this.fig.group.rotation.y = this.yaw;
    this.fig.update(this.anim);
    this.updateDrill(dt); // after the move: the Stinger dash covers metres a frame at its start, and the pyramid leads it
    this.updateShield(dt);
    this.updateGuardDroid(dt);
    // move readout (diagnosing combos): current move + progress, last buffered press
    const dbg = this.action ? `${this.action} ${Math.round(this.anim.progress * 100)}%` + (this.buffer ? ` · queued ${this.buffer.n}` : '') : '';
    if (dbg !== this._dbg) { this._dbg = dbg; const el = this._dbgEl || (this._dbgEl = document.getElementById('dbgMove')); if (el) el.textContent = dbg; }
  }

  selectStyle(id) {
    const g = this.game, S = STYLES[id];
    if (S.moveset === 'balrog' && g.moveset === 'balrogKick') return; // Echani already, Kick mode
    if (g.moveset !== S.moveset) g.setMoveset(S.moveset);
    if (S.moveset !== 'nero') return; // one form each
    if (this.form === S.form) return;
    this.setForm(S.form, true);
    if (id === 'djemso') this.tomboySwitch();
  }
  // Tomboy switch (user: like DMC5's, the limiter release stuns the enemies around it, on the ground
  // or mid-air). The activation clip plays when free (or past a move's cancel point); the blast comes
  // either way, at most once in 3 s (switching back and forth is no stun-lock)
  tomboySwitch() {
    const g = this.game, air = !this.onGround, d = this.def;
    if (!this.action || (d && d.cancel < 1 && this.anim.progress >= d.cancel)) this.startAction(air ? 'tomboyStartAir' : 'tomboyStart');
    if (g.time < (this._tbBlastT ?? -9)) return;
    this._tbBlastT = g.time + 3;
    // (user) a small, quiet blast: 4 m, faint ring, low sound
    const R = 4, chest = this.pos.clone().setY(this.pos.y + 1.1);
    if (air) { g.fx.exceedBurst?.(chest, 0.9, 1, true); g.fx.flash(chest, 0xff8a30, 0.9); }
    else g.fx.groundQuake(this.pos, 0xff8a30, R, 0.3);
    this.fig.tomboyFlare?.(0.7);
    g.audio.sfx('blastPower', 0.2, 0.8);
    g.shake(0.12);
    for (const e of g.enemies) {
      if (!e.hittable || (e.cfg && e.cfg.ally)) continue;
      _h.subVectors(e.pos, this.pos).setY(0);
      const dist = _h.length();
      if (dist > R || Math.abs(e.pos.y - this.pos.y) > (air ? 4 : 2.5)) continue;
      e.takeHit({ dmg: 0, dir: dist > 0.01 ? _h.divideScalar(dist).clone() : this.facing().clone(), push: 3, stun: 1.8 });
    }
  }
  setForm(f, announce = false) {
    this.form = FORMS[f] ? f : 'soresu';
    const F = FORMS[this.form], el = document.getElementById('form');
    if (el) { el.textContent = this.form === 'niman' && !this.game.force ? 'V · Form VI: Niman (Droid)' : F.name; el.style.color = F.color; }
    this.game.dpad?.update(this.form);
    this.fig?.setTomboy?.(!!F.tomboy); // Djem So = Tomboy: the blade's scanline heat glow
    this.game.hudExceed?.(F.tomboy ? 0 : this.exceed || 0); // gauge hidden in Djem So (no Force Charge)
    if (announce) { this.game.audio.sfx('sabClash', 0.4, 1.2, 0); }
  }
  get formDef() { return FORMS[this.form] || FORMS.soresu; }
  // damage multiplier for the current form (air hits get Ataru's bonus)
  dmgMul(def) {
    const F = this.formDef;
    const flare = def && def.tk && (this.tkFlareT || 0) > this.game.time ? TK_FLARE_MUL : 1; // Echani flared up
    return F.dealt * (def && def.air ? F.air : 1) * flare * FOCUS.mul[this.focusLv];
  }
  get vergil() { const m = this.game.moveset; return m === 'yamato' || m === 'forceedge'; }
  // the Focus level in effect: 0 in any other style (the gauge waits there as it was left)
  get focusLv() { return this.vergil ? this._focusLv || 0 : 0; }
  addFocus(d) {
    if (!this.vergil) return;
    const g = this.game, was = this._focusLv || 0;
    this.focus = Math.min(1, Math.max(0, (this.focus || 0) + d));
    if (this.focus > 0.999) this.focus = 1;
    // a level once reached holds until the gauge is a little below its mark, so it does not flicker there
    let lv = 0;
    FOCUS.at.forEach((a, i) => { if (this.focus >= a - (was > i ? 0.08 : 0)) lv = i + 1; });
    this._focusLv = lv;
    if (lv > was) {
      const c = this.pos.clone().setY(this.pos.y + 1.2), col = g.force ? saberCol(g) : HELPER_COL;
      g.fx.flash?.(c, col, 0.3 + 0.2 * lv);
      g.fx.sparks?.(c, col, 8 * lv, 4, 0.12);
      g.audio.sfx('parryBlast', 0.4, 1.2 + 0.25 * lv, 0);
    }
  }
  // an attack went through his dodge (the dodge's own untouchable time, not the one after a hit): Focus. Also called by
  // the melee enemies, whose blows never reach hurt() then (boss.js)
  dodged() {
    if (this.dead || this.iframes <= 0 || this.def?.kind !== 'evade' || this.game.time - (this._focusDodge ?? -9) < 0.5) return;
    this._focusDodge = this.game.time;
    this.addFocus(FOCUS.dodge);
  }
  updateFocus(dt) {
    const g = this.game;
    if (this.vergil && !this.dead) {
      const m = this.moveDir.length();
      if (!this.action && this.onGround) {
        if (m < 0.15) this.addFocus(FOCUS.still * dt);
        else if (this.lockHeld || m < 0.55) this.addFocus(FOCUS.still * 0.5 * dt); // walking, eyes on the enemy
        else this.addFocus(-FOCUS.run * dt);
      }
    }
    this.game.hudFocus?.(this.vergil, this.focus || 0, this.focusLv);
    this.fig.stepFocus?.(this.vergil && !this.dead, this.focusLv, !g.force, dt);
  }
  // Dante's body with Ebony & Ivory: Rebellion and Echani
  // (user) Ataru carries Kalina Ann instead (kalina): the other Dante styles keep Ebony & Ivory
  get rapidGuns() { return this.game.moveset === 'staff' && !this.fig.noGun; }
  // Ataru's Kalina Ann (user): DMC5's rocket launcher on Nero's Blue Rose clips; a rocket per press, standing (user: no
  // walking shots), hold for the charged rocket, three levels as Blue Rose's (High Explosive)
  get kalina() { return this.game.moveset === 'dante' && !this.fig.noGun; }
  get gunStep() { return this.rapidGuns ? VOLLEY_STEP : CHARGE_STEP; }
  get fists() { const m = this.game.moveset; return m === 'balrog' || m === 'balrogKick'; } // Echani: bare hands

  // the blade guard and its parries need a lightsaber (user): Revan has one from Dantooine on, Meetra from
  // the one she builds aboard the Ebon Hawk. Before that both hold the energy shield and the drawn blaster
  get saberGuard() { const g = this.game; return g.force && g.saber && !g.story?.fists && !this.fists; }

  // Shii-Cho without a lightsaber (user): a small droid floats at the shoulder and darts to every bolt, a disc of light
  // in front of it. Only seen: what stops the bolt is autoBlock (blocks)
  // Lock-on without a lightsaber (user: no force field for a soldier): the same droid comes round to the front
  // and stays there for as long as lock-on is held (guarding: what blocks is updateShield / blocks)
  updateGuardDroid(dt) {
    const g = this.game, auto = !!this.formDef.autoBlock && !g.saber && !this.fig.bare;
    const guarding = !this.saberGuard && g.moveset !== 'niman' && (this.shielding || this.shieldW > 0.05);
    const want = (auto || guarding) && !this.dead;
    let d = this.guardDroid;
    if (!want) { if (d) d.visible = false; return; }
    if (!d) {
      d = this.guardDroid = makeDrone(true);
      const disc = new THREE.Mesh(new THREE.RingGeometry(0.04, 0.34, 28), new THREE.MeshBasicMaterial({ color: 0x6ab8ff, transparent: true, opacity: 0,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.012, 6, 32), disc.material);
      disc.position.z = rim.position.z = 0.15;
      d.add(disc, rim);
      d.userData.disc = disc.material;
      d.visible = false;
      g.scene.add(d);
    }
    const U = d.userData, f = this.facing(), t = g.time;
    // at rest: behind the right shoulder, bobbing, looking where he looks
    _w.set(this.pos.x - f.x * 0.25 - f.z * 0.6, this.pos.y + 1.75 + Math.sin(t * 2.6) * 0.05, this.pos.z - f.z * 0.25 + f.x * 0.6);
    if (!d.visible || d.position.distanceTo(_w) > 8) { d.position.copy(_w); d.rotation.set(0, this.yaw, 0); d.visible = true; }
    U.block = Math.max(0, (U.block || 0) - dt);
    if (U.block > 0.12) d.position.lerp(U.at.copy(this.pos).add(U.off), 1 - Math.exp(-40 * dt));
    else if (guarding && this.shielding) { // out in front at shoulder height, on the right: seen past his back
      _w.set(this.pos.x + f.x * 0.75 - f.z * 0.5, this.pos.y + 1.5 + Math.sin(t * 2.6) * 0.03, this.pos.z + f.z * 0.75 + f.x * 0.5);
      d.position.lerp(_w, 1 - Math.exp(-16 * dt));
      d.rotation.set(0, d.rotation.y + wrapAngle(this.yaw - d.rotation.y) * (1 - Math.exp(-16 * dt)), 0);
    } else {
      d.position.lerp(_w, 1 - Math.exp(-9 * dt));
      d.rotation.set(0, d.rotation.y + wrapAngle(this.yaw - d.rotation.y) * (1 - Math.exp(-9 * dt)), 0);
    }
    U.disc.opacity = Math.min(1, U.block / 0.3) * 0.75; // its disc of light only as it stops a bolt
  }
  droidBlocks(dir, at) {
    const d = this.guardDroid;
    if (!d?.visible) return;
    const U = d.userData;
    U.at ||= new THREE.Vector3();
    // between him and the bolt, the disc towards where it came from
    const p = (U.off ||= new THREE.Vector3()).copy(at || this.pos).sub(this.pos);
    if (!at) p.set(-dir.x * 0.7, 1.2, -dir.z * 0.7);
    d.position.lerp(_w.copy(this.pos).add(p), 0.75); // there at once
    d.rotation.set(0, Math.atan2(-dir.x, -dir.z), 0);
    U.block = 0.4;
    this.game.fx.sparks?.(_w, 0x9fd0ff, 6, 3, 0.1);
    this.game.fx.flash(_w.clone(), 0x6ab8ff, 0.18);
  }

  updateShield(dt) {
    // alwaysGuard (Niman, user): the force field stays up the whole time lock-on is held, even mid-move
    // in the air (user, every style): the guard is always up, lock-on or not, mid-move too, and stops bolts from every
    // side (blocks). The remote / drone shield as on the ground; a lightsaber stops them at the blade with no pose of
    // its own (user: not to disrupt the air moves): parry only animates with no move playing, and the held guard pose is
    // the ground's (updateGuard). On the ground it stays as it was
    const airShield = !this.onGround;
    this.shielding = !this.dead && !this.game.story?.fists /* a bare-handed duel */ &&
      (airShield || (!!this.lockHeld && (this.formDef.alwaysGuard || (!this.action && !this.ovShot))));
    this.shieldW += ((this.shielding ? 1 : 0) - this.shieldW) * Math.min(1, dt * 14);
    // with a lightsaber the blade is the guard (updateGuard), without one a panel of light in front.
    // Niman: the ring of sabers or drones
    // the ring is the Force's, not the hand's: sabers for anyone with powers (KOTOR 2's Exile before her lightsaber too, user)
    const jedi = this.saberGuard, ring = this.game.moveset === 'niman', want = ring && this.shieldW > 0.02, forceRing = this.game.force;
    const col = forceRing ? SABER_COLORS[this.game.saberColor] || SABER_COLORS.blue : 'drones';
    let q = this.guardRing;
    if (want && (!q || q.userData.color !== col)) {
      if (q) { q.removeFromParent(); q.traverse((o) => { if (!o.isSprite) o.geometry?.dispose(); o.material?.dispose(); }); }
      q = this.guardRing = makeGuardRing(forceRing, col);
      this.fig.group.add(q);
    }
    if (q) q.visible = want;
    if (want) {
      const pu = q.userData.pulse = Math.max(0, q.userData.pulse - dt * 4), w = this.shieldW;
      q.rotation.y -= dt * (2.6 + 5 * pu);
      for (const p of q.children) {
        const a = Math.atan2(p.position.z, p.position.x), R = 0.35 + 0.5 * w;
        p.position.set(Math.cos(a) * R, 0, Math.sin(a) * R);
        p.children[0].scale.setScalar(q.userData.size * w * (1 + 0.25 * pu));
      }
    }
    const s = this.shield;
    s.visible = false; // (user) no panel of light for a soldier: the guard droid holds the front (updateGuardDroid)
    if (!s.visible) return;
    // held just in front of the hand, facing forward (group-local +Z)
    const grp = this.fig.group;
    grp.updateMatrixWorld();
    // in front of the stomach, clear of the gun (aiming) and both arms: hips bone, raised a little,
    // pushed forward past the outstretched blaster hand's reach under it
    grp.worldToLocal(this.fig.bonePos(NERO_BONES.hips, _v));
    s.position.set(_v.x * 0.3, _v.y + 0.2, Math.max(_v.z, 0) + 0.55);
    s.scale.setScalar(this.shieldW * (1 + Math.max(0, s.userData.pulse) * 0.25));
    s.userData.pulse = Math.max(0, s.userData.pulse - dt * 4);
    s.userData.mat.uniforms.time.value += dt;
  }

  // called by a bolt about to hit: true if the shield takes it
  // guardAll forms (Nero's Djem So): the guard stops bolts from every side. Shien: mid-swing deflection too.
  // at: where the bolt is (a Jedi's parry sparks there)
  blocks(dir, at) {
    // Yamato sword shield up: bolts are cut down from every side
    if (this.swordShield && this.swordShield.up) { this.swordShield.pulse(); if (this.saberGuard && this.shielding) this.parry(dir, at); return true; }
    const f = this.facing();
    const front = dir.x * f.x + dir.z * f.z <= -0.3; // bolt coming at the player's front
    const guard = this.shielding && this.shieldW >= 0.5;
    let ok = false;
    if (guard && (front || !this.onGround || this.formDef.guardAll || (this.saberGuard && GUARDS[this.game.moveset]?.all))) ok = true;
    // Shii-Cho (user): bolts are blocked from every side, lock-on or not, unless he is reeling
    else if (this.formDef.autoBlock && !this.dead && this.action !== 'hurt' && this.action !== 'knockdown' && !(this.fig.swordThrown && this.game.saber)) {
      const hp = this.fig.handPos?.('sword') || this.pos.clone().setY(this.pos.y + 1.2);
      const saber = this.game.saber;
      if (!saber) { this.droidBlocks(dir, at); return 'absorb'; } // the guard droid: stopped, not sent back
      this.game.fx.flash(hp, SABER_COLORS[this.game.saberColor] || SABER_COLORS.blue, 0.14);
      this.game.fx.sparks?.(hp, 0x9fd0ff, 5, 2.5, 0.1);
      if (this.saberGuard) this.parry(dir, at);
      return true;
    }
    else if (this.form === 'shien' && front && this.action && this.def.kind === 'melee') ok = true;
    if (!ok) return false;
    if (guard) { this.shield.userData.pulse = 1; if (this.guardRing) this.guardRing.userData.pulse = 1; }
    if (guard && !this.saberGuard && this.game.moveset !== 'niman') this.droidBlocks(dir, at); // the soldier's droid takes it
    if (this.saberGuard) this.parry(dir, at);
    return true;
  }

  // a Jedi turning a bolt: the blade swats it on the side it came from.
  // Niman has no hand free and may be mid-cast: an unseen blade does it, like its Phantom Cuts
  parry(dir, at) {
    const g = this.game, f = this.facing();
    const p = at ? at.clone() : this.pos.clone().setY(this.pos.y + 1.2);
    const col = g.moveset === 'niman' ? (SABER_COLORS[g.saberColor] || SABER_COLORS.blue) : g.saber ? (SABER_COLORS[g.saberColor] || SABER_COLORS.blue) : 0xfff0c0;
    g.fx.flash(p, col, 0.22);
    g.fx.sparks?.(p, col, 6, 3, 0.1);
    if (g.moveset === 'niman') {
      const s = (this._parryN = (this._parryN || 0) + 1) % 2 ? 1 : -1; // crossing the bolt's path, left and right in turn
      const a = p.clone(), b = p.clone();
      a.x += dir.z * 0.8 * s; a.z -= dir.x * 0.8 * s; a.y += 0.6;
      b.x -= dir.z * 0.8 * s; b.z += dir.x * 0.8 * s; b.y -= 0.5;
      g.fx.spectralBlade(a, b, col);
      return;
    }
    const G = GUARDS[g.moveset];
    if (!G || this.action || this.ovShot) return; // mid-move: the move goes on
    if (G.spin) { // Vergil: the blade comes up for one quick turn, whichever side the bolt came from
      this._guardShow = g.time + GUARD_SHOW; // (updateGuard)
      if ((this._spinLeft || 0) < Math.PI) { this._spinLeft = (this._spinLeft || 0) + Math.PI * 2; g.audio.sfx('sabSwing', 0.4, 1.5); }
      return;
    }
    const a = wrapAngle(Math.atan2(-dir.x, -dir.z) - Math.atan2(f.x, f.z));
    const c = Math.abs(a) < 0.95 ? G.hit[(this._parryN = (this._parryN || 0) + 1) % G.hit.length]
      : Math.abs(a) > 2.3 ? PARRY_SIDE.behind : a > 0 ? PARRY_SIDE.left : PARRY_SIDE.right;
    const clip = g.lib.get(c.bank, c.clip);
    if (!clip || !this.anim.crossOverlay(clip, UPPER_BODY, 0.06, false)) return;
    this.anim.ov.guard = 'hit';
    this.anim.ov.stay = true; // straight back into the hold, no dip into the pose underneath (updateGuard)
    const H = G === BLADE_GUARD && g.lib.get(G.hold.bank, G.hold.clip); // the arms parry, the body hardly moves
    if (H) this.anim.ov.trunk = { clip: H, k: 0.8 };
    this.anim.ov.endAt = c.endAt;
  }
  // the saber guard while lock-on is held (only with a lightsaber: saberGuard; without one he keeps the energy shield and the drawn
  // blaster). Returns 'hold' / 'hit' while the blade is up, else null
  updateGuard() {
    const g = this.game, a = this.anim, ov = a.ov;
    if (!this.saberGuard) return null;
    const free = !this.action && !this.ovShot && !this.dead && !this.fig.bare;
    const G = GUARDS[g.moveset], c = G?.spin && (this._guardShow || 0) <= g.time ? null : G?.hold;
    if (ov?.guard === 'hit' && !ov.ending && !ov.done) { if (!free) a.releaseOverlay(); }
    else if (free && c && this.lockHeld && this.onGround && !this.aimStance && !(this.thrown && !this.thrown.dead)) {
      if (ov?.guard !== 'hold' || ov.ending) {
        const clip = g.lib.get(c.bank, c.clip);
        if (clip && a.crossOverlay(clip, UPPER_BODY, G.spin ? 0.06 : 0.12, true)) { a.ov.guard = 'hold'; a.ov.sway = c.sway; }
      }
    } else if (ov?.guard && !ov.ending) a.releaseOverlay();
    return a.ov?.guard && !this.action ? a.ov.guard : null;
  }

  consumeBuffer() {
    const b = this.buffer;
    if (!b) return null;
    if (this.game.time - b.t > TUNING.bufferTime) { this.buffer = null; return null; }
    this.buffer = null;
    return b;
  }

  updateFree(dt) {
    const g = this.game;
    const b = this.consumeBuffer();
    if (b && this.startFromInput(b)) return;
    const dir = this.moveDir, mag = Math.min(1, dir.length());

    if (!this.onGround) {
      // air control
      this.pos.addScaledVector(dir, 3.0 * dt);
      if (mag > 0.2) this.yaw = turnToward(this.yaw, Math.atan2(dir.x, dir.z), TUNING.turnRate * 0.3 * dt);
      return;
    }

    if (this.lockHeld && !this.tbNoLock()) {
      if (this.locked) this.faceToward(this.locked.pos, TUNING.turnRate * dt);
      if (mag > 0.15) {
        this.pos.addScaledVector(dir, TUNING.strafeSpeed * dt); // |dir| = stick magnitude
        const c = this.command() || 'fwd';
        const name = { fwd: 'strafeF', back: 'strafeB', left: 'strafeL', right: 'strafeR' }[c];
        this.playLoco(name, 0.6 + 0.6 * mag);
      } else this.playLoco('battleIdle');
      return;
    }

    // a shot on the move at someone off to the side or behind: he turns to them and strafes for as long as it lasts
    if (this.ovShot && mag > 0.15 && this._gunT?.targetable && this.gunTurn(this._gunT)) {
      this.faceToward(this._gunT.pos, TUNING.turnRate * dt);
      this.pos.addScaledVector(dir, TUNING.strafeSpeed * dt);
      this.playLoco({ fwd: 'strafeF', back: 'strafeB', left: 'strafeL', right: 'strafeR' }[this.command() || 'fwd'], 0.6 + 0.6 * mag);
      return;
    }
    if (mag > 0.1) {
      this.yaw = turnToward(this.yaw, Math.atan2(dir.x, dir.z), TUNING.turnRate * dt);
      const run = mag > 0.65;
      const speed = run ? TUNING.runSpeed : TUNING.walkSpeed * (mag / 0.65);
      _v.copy(dir).normalize();
      this.pos.addScaledVector(_v, speed * dt);
      // in combat: the weapon-drawn walk / run (Nero Red Queen, Dante Rebellion, Yamato hand on
      // the sheath) where the style has one; out of combat the plain walk / run
      const n = run ? 'run' : 'walk';
      this.playLoco(this.inCombat() && g.bindings[n + 'Battle'] ? n + 'Battle' : n, run ? 1 : Math.max(0.5, mag / 0.65));
    } else {
      this.playLoco(this.inCombat() ? 'battleIdle' : 'idle');
    }
  }

  // fighting: an enemy close by, or a hit / sword move in the last few seconds
  inCombat() {
    const g = this.game;
    if (g.time - this.lastHitTime < 4 || g.time - (this.lastMelee ?? -9) < 4) return true;
    if ((this._ict = (this._ict || 0) - 1) > 0) return this._icv; // enemy scan ~6x a second
    this._ict = 10;
    this._icv = false;
    for (const e of g.enemies) {
      if (e.targetable && Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z) < 16 && Math.abs(e.pos.y - this.pos.y) < 4) { this._icv = true; break; }
    }
    const b = g.boss;
    if (!this._icv && b && b.targetable && Math.hypot(b.pos.x - this.pos.x, b.pos.z - this.pos.z) < 16) this._icv = true;
    return this._icv;
  }

  // returns true if the input started something
  startFromInput(b) {
    const g = this.game, air = !this.onGround;
    this._chainT0 = g.time; // when this input's move (and its then / follow chain) began
    // a back / back-forward input that starts something uses up the back press (see _backT)
    if (b.cmd === 'back' || b.cmd === 'backFwd') { this._backT = -9; this._backUsed = true; }
    // back-forward counts as forward for everything but the ground melee move
    const cmd = b.cmd === 'backFwd' && (b.n !== 'melee' || air) ? 'fwd' : b.cmd;
    switch (b.n) {
      case 'melee':
        // a combo's pause branch held open past the clip's end (def.pauseAfter): pressed right
        // away = the plain next hit, after a beat = the pause combo
        if (this._pauseNext && !!this._pauseNext.air === air && !b.cmd && g.time < this._pauseNext.until) { // air: Roulette Spin
          const pn = this._pauseNext;
          this._pauseNext = null;
          if (this.startAction(g.time < pn.from ? pn.next : pn.name)) return true;
        }
        // Djem So = DMC5's Tomboy (user): its own moves only, nothing from Soresu (no High Roller,
        // Shuffle, Payline, pause combos), and no stick direction needed. Ground: Y = the Tomboy
        // combo, lock-on + Y = Tomboy Streak (zigzags on through the enemies in reach, launching
        // each). Air: Y = the spin, Y again = Tomboy Split; lock-on + Y = the spinning split
        if (g.moveset === 'nero' && this.formDef.tomboy) {
          if (air) return this.startAction(b.lock ? 'tbWaza' : 'air1');
          return this.startAction(b.lock ? 'streak' : 'combo1');
        }
        // Echani (DMC5 Balrog's commands): lock-on + back + Y = switch mode (both modes). Kick:
        // air Y = Friction (homing dive), lock-on + forward + Y = Updraft, back-forward + Y =
        // Whirlwind Kick
        if (g.moveset === 'balrog' || g.moveset === 'balrogKick') {
          if (b.lock && cmd === 'back') { this.tkSwitchMode(); return true; } // (user) midair too
          if (g.moveset === 'balrogKick') {
            if (air) return this.startAction('payline');
            if (b.cmd === 'backFwd') return this.startAction('streak');
            if (cmd === 'fwd') return this.startAction('highRoller');
          }
        }
        // Soresu in the air, lock-on, back-forward + Y: Calibur (DMC5). The other styles read it as forward there
        if (air && b.cmd === 'backFwd' && g.moveset === 'nero' && this.startAction('calibur')) return true;
        // lock-on, back-forward + Y: Shuffle / Drive (+ Over Drive) / Void Slash / FE Drive
        if (cmd === 'backFwd') return this.startAction('backFwd') || this.startAction('streak');
        if (air) {
          // lock-on + forward = Payline (long diagonal dive), lock-on + back = Split
          if (cmd === 'fwd') return this.startAction('payline') || this.startAction('split');
          if (cmd === 'back') return this.startAction('split');
          return this.startAction('air1');
        }
        if (cmd === 'fwd') return this.startAction('streak');
        if (cmd === 'back') return this.startAction('highRoller');
        return this.startAction('combo1');
      case 'gun':
        if (this.fig.noGun) return this.summonSwords();
        if (this.rapidGuns) return this.rapidShot(true);
        // on the ground and moving: shoot with the arm only, keep running / strafing (not Kalina Ann: he stops to fire it)
        if (!air && !this.action && this.moveDir.length() > 0.15 && !this.kalina) return this.startOverlayShot();
        return this.startAction(air ? 'shootAir' : 'shoot');
      case 'charge': {
        if (!((air && this.startAction('chargeShotAir')) || this.startAction('chargeShot'))) return false;
        // charge level 1-3 scales the shot
        const lv = b.level || 1;
        this.chargeLv = lv;
        // the DMC5 charge-shot clip hops the feet off the ground with the recoil: plant the legs
        // in the battle idle stance on the ground
        if (!air) this.plantLegs();
        const n = this.def.volley?.[lv - 1]; // Dante: so many bolts, spread over the clip
        const R = this.def.rocket; // Kalina Ann: damage and blast by level (moves.js)
        this.def = R ? { ...this.def, dmg: R.dmg[lv - 1], blastR: R.blast[lv - 1], big: lv >= 2, name: 'High Explosive ' + 'I'.repeat(lv) } : n ? { ...this.def, dmg: this.def.volleyDmg[lv - 1], shots: Array.from({ length: n }, (_, i) => 0.1 + 0.65 * i / n), name: 'Charged Volley ' + 'I'.repeat(lv) }
          : { ...this.def, dmg: this.def.dmgByLv ? this.def.dmgByLv[lv - 1] : this.def.dmg * CHARGE_MUL[lv], push: this.def.push * (0.8 + 0.2 * lv), name: 'Charge Shot ' + 'I'.repeat(lv) };
        g.onPlayerAction(this.action, this.def);
        return true;
      }
      case 'devil': {
        // B follows each DMC5 character / style (user: snatch only for Nero's Soresu; DMC5's Wire
        // Snatch is lock-on + B and nobody else has a pull). Lock-on + B per style: Soresu = Snatch
        // (grappling hook as a soldier, Force pull as a Jedi); Shii-Cho (Trickster) lock-on + forward
        // = Air Trick, lock-on back, forward = Ground Trick; Yamato / Force Edge (Vergil's tricks)
        // lock-on + B = Air Trick; Ataru / Echani neutral lock-on + B = the plain B move; Djem So
        // and the rest = the plain B. Without lock-on: Dante Trickster, Vergil Trick (dashes, no
        // Force needed), Nero Force Lightning, Force Edge Force Push.
        const trickStyle = g.moveset === 'staff' || g.moveset === 'yamato';
        // Dante, lock-on + B: back, forward = Dance Macabre (user: DMC's motion; plain forward
        // no longer does it), else Ground Trick (in the air: Air Trick). b.cmd, not cmd: cmd
        // turns back-forward into forward for every button but melee
        // V (Niman), lock-on + B: Final Attack, the cane finisher (lock, back-forward + Y is Hedgehog)
        // lock-on + a circle of the stick + B (DMC5's input, user), or lock-on + back + B: Royal Fork, every stunned
        // enemy at once (nobody stunned: the Final Attack)
        if (b.lock && g.moveset === 'niman' && (b.circle || b.cmd === 'back') && royalFork(g, this)) { if (!air) this.startAction('vRoyalFork'); g.onPlayerAction('royalFork', { name: 'Royal Fork' }); return true; }
        // plain B (user): the same finisher, at the nearest stunned enemy, else the one ahead (none: a thrust on the
        // spot). In the air only with someone to land at. A stunned target gets DMC5's kill (vFinalKill), anyone
        // else the thrust
        if (g.moveset === 'niman' && (b.lock ? !air : true)) {
          const t = b.lock ? this.locked : this.finisherTarget();
          if (air && !t) return !!(g.force && this.startAction('forcePushAir'));
          this._finT = t;
          const ok = (t?.stale && this.startAction('vFinalKill')) || this.startAction('backFwd');
          this._finT = null;
          return ok;
        }
        // Echani = DMC5 Balrog's B commands (moves.js). Punch: B = Middle Break, air B =
        // Cruiser Dive, lock-on + forward + B = Minimum Dragon (B again: Rising / Divine Dragon),
        // lock-on + back + B = Real Impact. Kick: B = Break Spiral, air B = Firestorm, lock-on +
        // back + B = Flint Wheel, lock-on + forward + B = Pyromania (Kick 13). Heat Up is hold Y
        // (updateTkFlare). Plain lock-on + B is Snatch, below
        if (g.moveset === 'balrog' || g.moveset === 'balrogKick') {
          const kick = g.moveset === 'balrogKick';
          // (user) Real Impact and Pyromania (Kick 13) only while flared, as in DMC5; unflared the
          // input does the plain B move, with a hint
          const flared = (this.tkFlareT || 0) > g.time;
          const needFlare = () => {
            return this.startAction(kick ? 'tkSpiral' : 'tkWeave');
          };
          if (air) return this.startAction(kick ? 'air1' : 'payline');
          if (!air && b.lock && b.cmd === 'back') return kick ? this.startAction('tkBackflip') : flared ? this.startAction('tkImpact') : needFlare();
          if (!air && b.lock && cmd === 'fwd') return !kick ? this.startAction('tkMinDragon') : flared ? this.startAction('tk13') : needFlare();
          return this.startAction(kick ? 'tkSpiral' : 'tkWeave'); // neutral lock-on + B too (DMC5)
        }
        // Dante, Shii-Cho = Trickster, DMC5's inputs: lock-on + forward + B = Air Trick, lock-on
        // back, forward + B = Ground Trick (air: Air Trick); other lock-on + B = the dash
        if (b.lock && g.moveset === 'staff' && this.locked) {
          if (b.cmd === 'backFwd') return this.startAction(air ? 'airTrick' : 'groundTrick');
          if (cmd === 'fwd') return this.startAction('airTrick');
        }
        // Vergil (Yamato, Force Edge), DMC5's tricks: lock-on back, forward + B = Trick Down (in the
        // air: straight down; on the ground: the Trick back); lock-on + B = Air Trick to the target
        if (b.lock && b.cmd === 'backFwd' && (g.moveset === 'yamato' || g.moveset === 'forceedge')) return this.startAction(air ? 'trickDown' : 'trickB');
        // (user) on the ground in front of the target, never on top of it, from the air too
        if (b.lock && (g.moveset === 'yamato' || g.moveset === 'forceedge') && this.locked && this.startAction('groundTrick')) return true;
        // Dante, Ataru = Devil Sword Dante's Swordmaster (user): no Trickster. Lock-on back, forward
        // + B = Dance Macabre, lock-on + forward + B = the summoned-sword lunge, lock-on back + B =
        // Round Trip; plain B (air too) = the summoned-sword strike; hold B = Spiral Swords
        if (g.moveset === 'dante') {
          if (b.lock && b.cmd === 'backFwd' && !air && this.startAction('danceM1')) return true;
          if (b.lock && cmd === 'fwd') return this.summonLunge();
          if (b.lock && b.cmd === 'back' && !air) return this.startAction('smRoundTrip');
          // a soldier (no Force, user: a regular B, no drones): the Swordmaster B, Prop (B again: Shredder), in the air
          // Aerial Rave (B again: the next swing)
          if (!g.force) return this.startAction(air ? 'smAir1' : 'smProp');
          // plain B, ground or air (user: like DSD, not Prop / Shredder): the summoned-sword strike from
          // behind Dante; neutral lock-on + B too
          return this.summonLunge();
        }
        // Gerbera with the stick: the dodge (locked on: back or to the side; forward stays the Snatch)
        if (g.moveset === 'nero' && this.gadget === 'gerbera' && !b.plant && this.moveDir.length() > 0.3
          && (!b.lock || b.cmd === 'back' || b.cmd === 'left' || b.cmd === 'right')) return this.gerberaDodge(air);
        // Snatch: Nero's Soresu only
        if (b.lock && g.moveset === 'nero' && !this.formDef.tomboy && !b.plant) {
          if (this.startAction('snatch')) return true;
          console.warn('Snatch clip missing: instant snatch');
          this.snatchNow();
          return true;
        }
        // Vergil, air B (user): Trick Down, the teleport to the ground (Yamato and Force Edge)
        if (air && (g.moveset === 'yamato' || g.moveset === 'forceedge')) return this.startAction('trickDown');
        if (trickStyle) {
          // in the air, once per jump: Shii-Cho = Sky Star (air dash)
          if (air) {
            if ((this._airDash || 0) >= 1) return false;
            if (!this.startAction(g.moveset === 'yamato' ? 'trickUp' : 'skyStar')) return false;
            this._airDash = (this._airDash || 0) + 1;
            return true;
          }
          // Yamato: B with the stick = the Trick dodge; (user) with the stick at rest, nothing (it was Trick Up, the
          // teleport straight up)
          if (g.moveset === 'yamato' && !this.command() && this.moveDir.length() <= 0.3) return false;
          const c = this.command() || (this.moveDir.length() > 0.3 ? 'fwd' : 'back');
          return this.startAction({ fwd: 'trickF', back: 'trickB', left: 'trickL', right: 'trickR' }[c]);
        }
        // stages before Dantooine: not a Jedi yet, no Force powers
        // Nero as a soldier (no Force yet, user): B deploys a drone that throws the electric strike,
        // the same Overture move (devilUpdate: the lightning comes from the drone)
        if (g.moveset === 'nero') {
          // the other gadgets: the Break Age when held (the press is spent: _plantT), else the plain move
          const gd = this.gadget;
          // B while the Seeker Remote is out (user): it comes back. Held B still sends it in for the Break Age
          if (gd === 'punchline' && !b.plant && this.remote && !this.remote.dead && !this.remote.home && !this.remote.ram) {
            this.remote.recall();
            g.audio.sfx('mineBeep', 0.4, 1.2, 0);
            return true;
          }
          if (gd === 'punchline' || gd === 'gerbera') {
            const n = gd === 'punchline' ? (b.plant ? 'punchMax' : 'punchLine') : b.plant ? 'gerberaBeam' : 'gerbera';
            // Petal Ray (held in the air): the arm points down at enemies below him, or with nobody there
            if (gd === 'gerbera' && b.plant && air) {
              const t = gadgetTarget(g, this, 26);
              if ((!t || this.pos.y - t.pos.y > 1.2) && this.startAction('gerberaPetalDown')) { this._plantT = g.time; return true; }
            }
            const ok = !!((air && this.startAction(n + 'Air')) || this.startAction(n));
            if (ok && b.plant) this._plantT = g.time;
            // the Seeker Remote's launch (user: the clip's legs looked wrong): the legs keep the battle stance and he
            // stays where he is, as for the charge shot. In the air (user: he fell flat on his back, legs straight) the
            // hips and legs keep the falling pose
            if (ok && gd === 'punchline') { if (air) this.airLegs(); else this.plantLegs(); }
            return ok;
          }
          if (b.plant) { // held: the claw (devilUpdate)
            if (this.locked && this.locked.hittable) this.faceToward(this.locked.pos);
            return !!((air && this.startAction('clawAir')) || this.startAction('claw'));
          }
          return !!((air && this.startAction('overtureAir')) || this.startAction('overture'));
        }
        if (!g.force) return false;
        return !!((air && this.startAction('forcePushAir')) || this.startAction('forcePush'));
      }
      case 'buster': // RT: Nero only (either form); ground slam or air slam
        if (g.moveset !== 'nero') return false;
        return this.startAction(air ? 'busterAir' : 'buster');
      case 'jump':
        if (air) {
          const e = g.enemyNear(this.pos, 2.2, 2.2);
          if (e) { // enemy step
            this.endAction();
            this.vel.set(0, TUNING.jumpVel, 0);
            this.playAnim('jump', { blend: 0.05, start: 6 });
            this.loco = 'air';
            g.addStyle(45, 'Enemy Step');
            this._airJump = 0; // as in DMC: an enemy step gives the double jump back
            return true;
          }
          // (user) double jump: once per time in the air, every style
          if (!this._airJump) { this._airJump = 1; this.airJump(); return true; }
          return false;
        }
        if (cmd === 'left') return this.startAction('rollL');
        if (cmd === 'right') return this.startAction('rollR');
        // lock-on + back + jump: a real backward jump, still facing the target (DMC5 style)
        if (cmd === 'back') { this.jump(true); return true; }
        this.jump();
        return true;
    }
    return false;
  }

  // the second jump in the air: a little lower than the first, steered by the stick
  airJump() {
    this.endAction();
    const dir = this.moveDir, mag = Math.min(1, dir.length());
    this.vel.y = TUNING.jumpVel * this.formDef.jump * 0.9;
    if (mag > 0.3) {
      _v.copy(dir).normalize().multiplyScalar(TUNING.runSpeed * 0.75 * mag);
      this.vel.x = _v.x; this.vel.z = _v.z;
      if (!this.locked) this.yaw = Math.atan2(dir.x, dir.z);
    }
    if (!this.playAnim('jump2', { blend: 0.05 })) this.playAnim('jump', { blend: 0.05, start: 6 });
    this.loco = 'air';
    this.game.audio.sfx('swing', 0.35, 0.7);
  }

  jump(back = false) {
    this.endAction();
    const dir = this.moveDir, mag = Math.min(1, dir.length());
    this.onGround = false;
    this.vel.set(0, TUNING.jumpVel * this.formDef.jump, 0); // Ataru jumps higher
    if (back) {
      const f = this.facing();
      this.vel.x = -f.x * TUNING.runSpeed * 0.6;
      this.vel.z = -f.z * TUNING.runSpeed * 0.6;
      if (!this.playAnim('jumpBack', { blend: 0.06 })) this.playAnim('jump', { blend: 0.06, start: 4 });
      this.loco = 'air';
      return;
    }
    if (mag > 0.3) {
      _v.copy(dir).normalize().multiplyScalar(TUNING.runSpeed * 0.75 * mag);
      this.vel.x = _v.x; this.vel.z = _v.z;
      this.yaw = Math.atan2(dir.x, dir.z);
    }
    this.playAnim(mag > 0.3 ? 'jumpFwd' : 'jump', { blend: 0.06, start: 4 });
    this.loco = 'air';
  }

  // locked on (and free, on the ground): blaster drawn and aimed at the target, DMC5 Blue Rose
  // lock-on style. The gun arm holds the lock-on aim pose as a looping overlay over idle/strafes;
  // gunActive moves the blaster into the weapon hand and the blade to the other hand.
  updateAimStance() {
    // a Jedi holds the blade up instead (updateGuard), also while charging a shot (user)
    // the whole time lock-on is held, target or not, jumping too (user: after a shot the sword came back
    // into the hand). Yamato keeps the sheathed blade in hand and walks like Vergil (user)
    const gunGuard = this.lockHeld && !this.dead && !this.fig.noGun && !this.fig.bare && !this.saberGuard
      && this.game.moveset !== 'yamato' && this.game.moveset !== 'niman' && !this.game.story?.fists && !this.tbNoLock(); // Djem So: no blaster
    const want = gunGuard && !this.action && !this.ovShot;
    // a roll or dodge: the blaster stays in the hand, unaimed
    this.gunLoose = gunGuard && this.def?.kind === 'evade';
    const a = this.anim;
    if (want) {
      if (!a.ov || !a.ov.aim) {
        const b = this.game.bindings.lockAim || this.game.bindings.shoot;
        const clip = b && this.game.lib.get(b.bank, b.clip);
        if (clip && a.crossOverlay(clip, this.rapidGuns ? BOTH_ARMS : GUN_ARM, 0.12, true)) a.ov.aim = a.ov.steady = true;
      }
    } else if (a.ov && a.ov.aim && !a.ov.ending) a.releaseOverlay();
    this.aimStance = want;
  }

  startOverlayShot(def = ACTIONS.shoot) {
    // gun cooldown (Blue Rose, rifle burst): walking shots can't skip the pause between shots
    if (def.cooldown && this.game.time < (this.gunReadyT || 0)) return false;
    const b = this.game.bindings.shoot;
    const clip = b && this.game.lib.get(b.bank, b.clip);
    if (!clip || !this.anim.playOverlay(clip, this.rapidGuns ? BOTH_ARMS : GUN_ARM)) return false;
    this.anim.ov.steady = true; // running twists the torso as much as strafing: the arm must not swing with it
    this.ovShot = { def, fired: 0 };
    const gt = this.gunTarget(def.rocket ? 40 : 30);
    if (gt && this.gunTurn(gt)) this.gunFace(gt);
    if (def.cooldown) this.gunReadyT = this.game.time + def.cooldown;
    if (def === ACTIONS.shoot) this.game.onPlayerAction('shoot', ACTIONS.shoot);
    return true;
  }

  updateOverlayShot() {
    const s = this.ovShot;
    if (!s) return;
    if (!this.anim.ov || (this.anim.ov.ending && s.fired >= s.def.shots.length)) { this.ovShot = null; return; } // (ending: the aim pose takes over from the shot's, the arm never drops)
    const pr = this.anim.overlayProgress;
    while (s.fired < s.def.shots.length && pr >= s.def.shots[s.fired]) { this.fireGun(s.def, !!this.locked || this.gunTurn(this.gunTarget())); s.fired++; }
    // another shot can be queued once the first two are out
    if (pr >= s.def.cancel && this.buffer && this.buffer.n === 'gun' && !this.action) {
      this.buffer = null;
      if (this.moveDir.length() > 0.15) this.startOverlayShot();
    }
  }

  startAction(name) {
    // Djem So form = the Tomboy moveset: its clips and timings over Nero's defs
    const tb = this.formDef.tomboy && this.game.moveset === 'nero' ? TOMBOY_ACTIONS[name] : null;
    const base = tb ? { ...(ACTIONS[name] || {}), ...tb } : ACTIONS[name];
    // (user) Tomboy a bit stronger: each hit slightly above Soresu's Red Queen hit (a swing ~11.5 against 9-11),
    // the payoff coming from the heavy strike itself (hit pause, flare). x1.2 on top of the form's x2.4
    if (tb && base.dmg) base.dmg *= 1.2;
    if (!base) return false;
    // Middle Break (def.barrage): not while its barrage runs, nor for 1 s after it ends (user)
    if (base.barrage && ((this.barrages && this.barrages.length) || this.game.time < (this._barrageReady || 0))) return false;
    // maxLoops (user: barrages such as Million Stab, the Force Edge thrusts and Yamato's flurry ran
    // as long as the button was mashed): a move restarting itself (or another of its loopGroup)
    // counts; at the cap it goes on to def.loopEnd (else def.then) instead
    if (base.maxLoops) {
      const same = name === this.action || (base.loopGroup && this.def && this.def.loopGroup === base.loopGroup);
      if (!same) this._loopN = 1;
      else if (++this._loopN > base.maxLoops) {
        const to = base.loopEnd || base.then;
        this._loopN = 0;
        return to && to !== name ? this.startAction(to) : false;
      }
    }
    // saber out (Shii-Cho throw): the throw button calls it back; any other melee move snaps it
    // back to the hand first
    if (this.thrown && !this.thrown.dead && base.kind === 'melee') {
      if (base.throwAt != null) { this.thrown.recall(); return false; }
      this.thrown.kill(true);
    }
    if (base.cooldown && this.game.time < (this.gunReadyT || 0)) return false; // gun cooldown
    if (this.anim.ov) { this.anim.ov = null; this.ovShot = null; }
    // Force Charge (DMC Exceed, renamed): a charged melee move uses its EX version when the
    // moveset has the clip (Nero: Streak, High Roller, Split), else the normal clip; either way
    // stronger, named 'Force ...', and it spends one charge level
    let def = base, ok;
    const charged = this.exceed > 0 && base.kind === 'melee' && !base.noExceed;
    if (charged) {
      // DMC: a skill move (Streak, High Roller, Split, Payline: the ones with EX versions) burns
      // every stored bar and hits harder per bar; a normal combo slash uses one
      const skill = !!base.ex || !!base.skill;
      const spent = skill ? this.exceed : 1;
      // Lv 1 = the normal clip, charged; Lv 2-3 = DMC5's EX clip (EX Streak roll, EX High Roller,
      // EX Split), so the levels look different
      // (exByLv: one EX clip per level, e.g. Shuffle-EX L1 / L2 / L3)
      const exD = base.exByLv ? base.exByLv[Math.min(3, Math.max(1, spent))] : base.ex && spent >= 2 ? base.ex : null;
      const cand = exD ? { ...base, ...exD } : null;
      ok = !!cand && this.playAnim(cand.anim, { loop: false, blend: 0.06 });
      def = ok ? cand : { ...base };
      if (!ok) ok = this.playAnim(base.anim, { loop: false, blend: 0.06 });
      if (ok) {
        // exDmg (moves.js): DMC5's EX damage for this level; else the stock multiplier per bar
        const ed = exD?.exDmg ?? base.exDmg;
        def.dmg = ed != null ? (Array.isArray(ed) ? ed[Math.min(3, spent) - 1] : ed) : (def.dmg || 0) * (1 + (TUNING.exceedDmgMul - 1) * spent);
        def.push = (def.push || 0) * (1 + 0.25 * (spent - 1));
        def.exceed = true;
        def.exLv = spent;
        def.name = (this.game.force ? 'Force ' : 'Charged ') + (def.name || 'Slash').replace(/^EX /, '') + (spent > 1 ? ' ' + 'I'.repeat(spent) : '');
        // Force move start: burst at the weapon hand, bigger per bar
        const hp = this.fig.handPos?.('sword') || this.pos.clone().setY(this.pos.y + 1.2);
        this.game.fx.exceedBurst?.(hp, 0.6 + 0.3 * spent, spent);
        this.game.audio.sfx('blastPower', 0.4 + 0.15 * spent, 1.8 - 0.2 * spent);
        if (spent >= 3) this.game.shake?.(0.2);
        this.exceed -= spent - 1; // (the line below takes the last one)
        this.exceed--;
        this.fig.setExceed(this.exceed);
        this.game.hudExceed?.(this.exceed);
      }
    } else {
      // def.from: start partway into the clip (a fraction; its timings stay fractions of the whole clip)
      const c = def.from && this.game.bindings[def.anim] && this.game.lib.get(this.game.bindings[def.anim].bank, this.game.bindings[def.anim].clip);
      ok = this.playAnim(def.anim, { loop: !!def.loopClip, blend: def.blend ?? 0.06, start: c ? def.from * c.last : 0 }); // def.blend: longer cross-fade (Dance Macabre pieces)
    }
    if (!ok) {
      console.warn('No clip bound for', name);
      return false;
    }
    if (def.cooldown) this.gunReadyT = this.game.time + def.cooldown;
    if (def.kind === 'melee') this.anim.speed *= this.formDef.speed; // Ataru / Juyo: quicker swings
    if (def.speed) this.anim.speed *= def.speed; // a move's own playback rate (Dance Macabre: fast)
    this.actSpeed = this.anim.speed;             // rampSwing scales from this
    const g = this.game;
    this.action = name;
    this.def = def;
    this._landed = false;   // def.thenOnHit: did this move connect
    this._selfLaunched = false; // def.selfLaunchAt done
    this._flareDone = false; // def.flareAt fired
    this._pauseNext = null; // def.pauseAfter window (a new move closes it)
    this.hitSet.clear();
    this.hitWindow = -1; this._loopPr = 0;
    this.firedShots = 0;
    this._rmT = def.stopAt ? (this.locked || this._finT || g.pickTarget(this.pos, this.facing(), 14, 0.3)) : null; // stopAt's target
    this._lungeDone = false; // def.lunge (Tomboy Streak): aim at the lock-on or the enemy ahead
    this._lungeT = def.lunge ? (this.locked || g.pickTarget(this.pos, this.facing(), 14, 0.3)) : null;
    this.wavesFired = 0;   // def.waves (Drive) fired so far
    this.fxDone = false;   // def.fx (Void Slash) played
    this.thrownDone = false; // def.throwAt (Shii-Cho saber throw) done
    this._helped = null; // def.helper: who this move's helper sword has cut
    if ((g.moveset === 'dante' || this.focusLv) && g.force) { // Ataru's helper sabers (helperStrike): the follower and Stinger's pyramid start with the move. Vergil in Focus: the follower
      if (def.kind === 'melee' && def.hits?.length && def.helper?.kind !== 'pyramid') this.startGhost(name);
      if (def.helperDrill && !(this._drill && !this._drill.out)) this.startDrill();
    }
    this.holdStart = g.time;               // Drive readied pose: how long Y has been held
    if (def.driveStart) this.driveLv = 0;  // Drive charge level (0-2), carried into the cut / Over Drive
    this.devilStage = 0;
    this.buffer = null;
    this.loco = '';
    if (def.kind === 'evade' || def.iframes) this.iframes = def.iframes; // (+ Dance Macabre's dash)
    if (def.iframesAll) this.iframes = 1.2;
    // Djem So (user: "able to change direction the next attack"): each new Tomboy move turns to where the stick points
    // as it starts (the Streak then looks for its enemy that way); with the stick at rest, magnetism as usual
    const tbTurn = this.formDef.tomboy && g.moveset === 'nero' && def.kind === 'melee' && !def.tbCutPhase && this.moveDir.length() > 0.3; // not the Streak's cut, mid-move
    if (tbTurn) this.yaw = Math.atan2(this.moveDir.x, this.moveDir.z);
    // Rapid Slash: dash through the target to a point past it (or straight ahead)
    if (def.through && !this.dashTo) {
      const t = this.locked || g.pickTarget(this.pos, this.facing(), 12, 0.3);
      if (t) this.faceToward(t.pos);
      const ff = this.facing(), d = t ? Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) : 0;
      const len = Math.min(13, Math.max(6, d + 3));
      this.dashFrom = this.pos.clone();
      this._dashZig = !!def.zigzag; // Yamato Rapid Slash: zig-zag cuts along the path at the end
      this._dashT = t;
      // heldLaunch: when the press began, and whether Y was let go since (a tap = pass-through)
      if (name !== 'streakSlash') { this._dashT0 = this.game.time; this._dashRel = false; }
      this.dashTo = new THREE.Vector3(this.pos.x + ff.x * len, this.pos.y, this.pos.z + ff.z * len);
    }
    // def.tbDash (Djem So's Tomboy Streak, user: like DMC5's, one enemy only): slide THROUGH the target
    // to 1.6 m past it over the start clip; the cut launches it (tbSingle, syncLaunch: Nero rises too).
    // The air passes (def.air, _tbZig: updateAction) go back through the same enemy at its height,
    // each one angled 50 degrees the other way past it, so the path zigzags. Fresh: the enemy ahead
    // (Djem So never locks on); nobody: a short step forward. An orange streak marks each leg
    if (def.tbDash) {
      const zig = this._tbZig && this._tbT && !this._tbT.dead;
      this._tbZig = false;
      if (!zig) { this._tbz = { n: 0, side: 1 }; this._tbQ = null; this._tbStartT = g.time; } // _tbStartT: the starting press isn't a second one
      const t = zig ? this._tbT : g.pickTarget(this.pos, this.facing(), 10, 0);
      this._tbz.n++;
      this._tbT = t;
      if (t) this.faceToward(t.pos);
      const ff = this.facing();
      let to;
      if (t) {
        const dt0 = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
        if (zig) { // past the enemy, turned off the line of approach
          const a = 0.87 * (this._tbz.side = -this._tbz.side), c = Math.cos(a), sn = Math.sin(a);
          const ox = ff.x * c + ff.z * sn, oz = -ff.x * sn + ff.z * c;
          // and up / down in turn (user: the chain zigzags on the diagonal): each leg crosses the enemy from above to
          // below it or back, never into the floor
          const dy = this._tbz.side > 0 ? 1.3 : -1.3;
          to = new THREE.Vector3(t.pos.x + ox * 1.8, Math.max(this.groundY + 0.3, t.pos.y + dy), t.pos.z + oz * 1.8);
        } else {
          const d = Math.min(13, dt0 + 1.6);
          to = new THREE.Vector3(this.pos.x + ff.x * d, this.pos.y, this.pos.z + ff.z * d);
        }
      } else to = new THREE.Vector3(this.pos.x + ff.x * 2.5, this.pos.y, this.pos.z + ff.z * 2.5);
      const d = Math.hypot(to.x - this.pos.x, to.z - this.pos.z);
      if (d > 0.2) {
        // fly: an air pass also moves to the enemy's height (updateDash), falling held off meanwhile
        // an air pass flies slower (user: the zigzag was too fast): about 14 m/s, 0.2-0.35 s a leg
        this.zip = { from: this.pos.clone(), to, t: 0, dur: zig ? THREE.MathUtils.clamp(d / 14, 0.2, 0.35) : Math.min(0.28, Math.max(0.08, d / 34)), fly: !!def.air };
        if (def.air) this.vel.y = 0;
        g.fx.dashTrail(this.pos.clone().setY(this.pos.y + 1.1), to.clone().setY(to.y + 1.1), true, true);
      }
    }

    // magnetism: snap facing toward the locked or nearest enemy in range
    if (def.magnet && !tbTurn) {
      const t = this.locked || g.pickTarget(this.pos, this.facing(), def.magnet, -0.2);
      if (t) this.faceToward(t.pos);
    } else if ((def.kind === 'gun' || def.kind === 'devil') && this.locked) this.faceToward(this.locked.pos);
    else if (def.kind === 'gun') { const gt = this.gunTarget(def.rocket ? 40 : 30); if (gt) this.gunFace(gt); }

    if (def.air) {
      this.vel.x = this.vel.z = 0;
      this.vel.y = Math.max(this.vel.y, def.hover ?? 0);
    }
    if (def.teleport && def.ground) {
      // Ground Trick: appear on the ground right in front of the locked target, facing it
      // (_finT: Niman's plain-B finisher, picked without lock-on)
      const t = this.locked || this._finT;
      if (t) {
        g.fx.flash(this.pos.clone().setY(this.pos.y + 1), 0xff4040, 0.35);
        _v.subVectors(this.pos, t.pos).setY(0);
        if (_v.lengthSq() < 1e-4) _v.set(0, 0, 1);
        _v.normalize();
        // on the floor even when the target is up in the air (user: never on top of it)
        // trickDist: how far out (V's finishers: further, his thrust closes in and went through the body, user)
        const { x: gx, z: gz, y: gy } = this._trickSpot(t, _v, def.trickDist ?? 1.4);
        this.pos.set(gx, gy, gz);
        this.groundY = gy; this.onGround = true;
        this.prev.copy(this.pos);
        this.vel.set(0, 0, 0);
        this.faceToward(t.pos);
        g.fx.flash(this.pos.clone().setY(this.pos.y + 1), 0xff4040, 0.45);
      }
    } else if (def.teleport) {
      // Air Trick: appear above and just in front of the locked target, facing it
      const t = this.locked;
      if (t) {
        _v.subVectors(this.pos, t.pos).setY(0);
        if (_v.lengthSq() < 1e-4) _v.set(0, 0, 1);
        _v.normalize();
        const at = this._trickSpot(t, _v, 1.2);
        this.pos.set(at.x, Math.min(t.pos.y + 2.4, at.y + g.world.airCap(at.x, at.z, at.y)), at.z);
        this.prev.copy(this.pos);
        this.faceToward(t.pos);
        g.fx.flash(this.pos, 0xff4040, 0.4);
      }
      this.onGround = false;
      this.vel.set(0, 1.5, 0);
    }
    // Sky Star (Trickster air B): a dash through the air along the stick, a streak ahead of it
    if (def.skyStar) {
      const d = this.moveDir.length() > 0.2 ? _v.copy(this.moveDir).setY(0).normalize() : _v.copy(this.facing());
      this.yaw = Math.atan2(d.x, d.z);
      this.vel.set(d.x * 13, 1.5, d.z * 13);
      const a = this.pos.clone().setY(this.pos.y + 1.1);
      g.fx.flash(a, 0xffd166, 0.3);
      g.fx.dashTrail(a, a.clone().addScaledVector(d, 5), true, true);
      g.audio.sfx('swingBig', 0.4, 1.4);
    }
    // Trick Up (Vergil): straight up out of a flash, a pale streak left below
    if (def.trickUp) {
      const a = this.pos.clone().setY(this.pos.y + 1.1);
      g.fx.flash(a, 0x8fd0ff, 0.4);
      g.fx.dashTrail(a, a.clone().setY(a.y + 3.5), true);
      this.onGround = false;
      this.vel.set(0, 13, 0);
      g.audio.sfx('swingBig', 0.35, 1.6);
    }
    // Trick Down (Vergil, in the air): a teleport straight to the floor below (user): gone in a
    // flash, back on the ground in another; the landing (landTo) follows on the next physics step
    if (def.trickDown) {
      const a = this.pos.clone().setY(this.pos.y + 1.1);
      const gy = g.world.groundAt(this.pos.x, this.pos.z, this.pos.y) ?? this.groundY;
      g.fx.flash(a, 0x8fd0ff, 0.4);
      g.fx.dashTrail(a, a.clone().setY(gy + 1.1), true);
      this.pos.y = gy + 0.02;
      g.fx.flash(this.pos.clone().setY(gy + 1.1), 0x8fd0ff, 0.4);
      this.vel.set(0, -45, 0);
      g.audio.sfx('swingBig', 0.35, 1.3);
    }
    this._diveHang = false;
    if (def.dive) {
      this.diveTarget = null;
      // def.dropAt (moves.js split): hangs where he is until the cut comes down, then drops (updateAction)
      if (def.dropAt) { this._diveHang = true; this.vel.set(0, 1.2, 0); }
      else this.startDive(def);
    }
    if (def.kind === 'gun' && !this.onGround) this.vel.y = Math.max(this.vel.y, 1.2);
    if (def.launchSelf) {
      this.onGround = false;
      this.vel.set(0, def.launchSelf, 0);
      // def.launchFwd (Tomboy Streak): fly forward too, at most launchFwd m/s, slowed to land the
      // flight about on the target (lock-on or the enemy ahead) instead of sailing past it
      if (def.launchFwd) {
        const t = this.locked || g.pickTarget(this.pos, this.facing(), 14, 0.3);
        if (t) this.faceToward(t.pos);
        const air = 2 * def.launchSelf / TUNING.gravity;
        const sp = t ? Math.max(4, Math.min(def.launchFwd, Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) / air)) : def.launchFwd;
        const f = this.facing();
        this.vel.x = f.x * sp; this.vel.z = f.z * sp;
      }
    }
    // def.whirl (Echani Rising Dragon, Real Impact's uppercut): the rising whirlwind, in the
    // flare colour while the fists burn, else pale blue (Jedi) / ember orange (soldier)
    if (def.whirl) {
      const fl = (this.tkFlareT || 0) > g.time;
      g.fx.whirlwind?.(() => this.pos, fl ? (g.force ? 0x3d8bff : 0xff3020) : g.force ? 0x9fd0ff : 0xffa050);
      g.audio.sfx('blastPower', 0.35, 1.5);
    }
    // def.barrage (Middle Break): unseen blows that keep landing on the target (or the spot ahead)
    // on their own (updateBarrages) while Dante is free to keep attacking. One at a time (user: stacking
    // them was cheating): while one runs, B is just the punch
    if (def.barrage && !(this.barrages && this.barrages.length)) {
      const B = def.barrage, dir = this.facing().clone();
      const t = this.locked || g.pickTarget(this.pos, dir, B.ahead + 3, 0.3);
      (this.barrages ||= []).push({ B, def, t, dir, at: this.pos.clone().addScaledVector(dir, B.ahead), until: g.time + B.dur, next: g.time + 0.1 });
    }
    g.onPlayerAction(name, def);
    return true;
  }

  endAction() {
    if (this.grabbed) { this.grabbed.release(); this.grabbed = null; }
    if (this.anim.ov && this.anim.ov.legs) this.anim.releaseOverlay();
    this.action = null;
    this.def = null;
    this.loco = '';
    this.fig.sheathK = null;
  }

  // Djem So brute swings (form.ramp): playback starts slow and speeds up through the wind-up,
  // peaks fast through the hit window, then the recovery plays at the form's own rate.
  // Before the first hit, with t = p / hitStart: linear rate = from + (to - from) t (user's pick),
  // otherwise exponential rate = from * (to / from) ^ t. `to` until the last hit window ends.
  rampSwing() {
    const R = this.formDef.ramp, def = this.def;
    if (!R || !def || def.kind !== 'melee' || def.chargeHold || def.noRamp || !this.actSpeed) return;
    const pr = this.anim.progress, h0 = def.hits?.[0]?.[0] ?? 0.25, h1 = def.hits?.[def.hits.length - 1]?.[1] ?? h0 + 0.1;
    let k;
    if (pr < h0) {
      const t = pr / Math.max(0.01, h0);
      k = R.curve === 'linear' ? R.from + (R.to - R.from) * t : R.from * Math.pow(R.to / R.from, t);
    }
    else if (pr <= h1) k = R.to;
    else k = 1;
    this.anim.speed = this.actSpeed * k;
  }

  // the drop of a dive: straight down, or homing in on the target (def.homing)
  startDive(def) {
    const g = this.game;
    this._diveHang = false;
    const [h, v] = def.diveVel || [9, -26];
    this.diveTarget = null;
    if (def.homing) {
      // home in: pick the target, then choose a horizontal speed that lands on it
      const t = this.locked || g.pickTarget(this.pos, this.facing(), 14, 0.3);
      if (t) {
        this.diveTarget = t;
        this.faceToward(t.pos);
        const ff = this.facing(), dist = Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z);
        const drop = Math.max(0.2, this.pos.y - t.pos.y), G = TUNING.gravity;
        const flight = (v + Math.sqrt(v * v + 2 * G * drop)) / G;
        const hs = Math.min(h * 1.3, Math.max(1, (dist - 0.7) / flight));
        this.vel.set(ff.x * hs, v, ff.z * hs);
      } else {
        const f = this.facing();
        this.vel.set(f.x * h * 0.5, v, f.z * h * 0.5); // no target: short dive, stays in the area
      }
    } else {
      const f = this.facing();
      this.vel.set(f.x * h, v, f.z * h);
    }
  }

  updateAction() {
    this.rampSwing();
    const g = this.game, def = this.def, pr = this.anim.progress;
    // a looping clip (def.loopClip) starts its hit windows over on every pass: with one window a loop (Shii-Cho's Revolver
    // dive, user: hit on every turn like Djem So's spin) the same enemy was hit once for the whole dive
    if (def?.loopClip) { if (pr < (this._loopPr ?? 0)) this.hitWindow = -1; this._loopPr = pr; }
    // Gerbera on Nero's arm cuts off whatever is playing (user: "able to cancel ALL moves"): a B press doesn't wait for
    // the move's cancel window, even an uncancellable one
    const gb = this.buffer && g.time - this.buffer.t <= TUNING.bufferTime ? this.buffer : null;
    if (gb && gb.n === 'devil' && g.moveset === 'nero' && this.gadget === 'gerbera' && !this.grabbed) {
      this.buffer = null;
      if (this.startFromInput(gb)) return;
    }

    // Drive readied (Y still held after the wind-up): hold the pose, charge up to 2 levels (one
    // per 0.5 s, the blade flashing brighter), cut when Y is let go (or after 1.6 s)
    if (def.chargeHold) {
      const held = g.time - (this.holdStart || g.time);
      const lv = Math.min(2, Math.floor(held / 0.5));
      if (lv > (this.driveLv || 0) && !def.noChargeFx) {
        this.driveLv = lv;
        const hp = this.fig.handPos?.('sword') || this.pos.clone().setY(this.pos.y + 1.3);
        const cc = g.force ? saberCol(g) : 0xff4a30; // as the wave it charges
        g.fx.flash(hp, cc, 0.25 + 0.12 * lv);
        g.fx.sparks?.(hp, g.force ? cc : 0xff6a40, 6 + 4 * lv, 3, 0.14);
        g.audio.sfx('parryBlast', 0.35, 1.2 + 0.2 * lv, 0);
      }
      if (!(this.input && this.input.down('melee')) || held > (def.holdMax || 1.6)) { // holdMax: Beast Uppercut fires by itself, held on = Rising Dragon
        if (def.tapSwitch && held < (def.tapTime || 0.25)) this.tkSwitchMode();
        else this.startAction(def.then);
      }
      return;
    }

    if (def.hits) {
      for (let w = 0; w < def.hits.length; w++) {
        const [a, b] = def.hits[w];
        if (pr >= a && pr <= b) {
          if (this.hitWindow !== w) {
            this.hitWindow = w; this.hitSet.clear();
            this.swingT = g.time; // EX-Act timing reference: each slash as it starts (hit or miss)
            // swing whoosh as each slash starts; heavy moves get the large-blade sound + a shout
            const big = (def.dmg || 0) >= 14;
            if (this.fists) g.audio.sfxRaw('swingFist', 0.8, big ? 0.8 : 1);
            else g.audio.sfx(big ? 'swingBig' : 'swing', 0.8);
            g.audio.say(big ? 'big' : 'attack', big ? 0.8 : 0.4);
          }
          this.meleeHits(def);
        }
      }
    }
    if (def.shots) {
      while (this.firedShots < def.shots.length && pr >= def.shots[this.firedShots]) { this.fireGun(def); this.firedShots++; }
    }
    // Drive waves ([progress, size]) and one-off move effects (Void Slash)
    if (def.waves) {
      while (this.wavesFired < def.waves.length && pr >= def.waves[this.wavesFired][0]) { const w = def.waves[this.wavesFired]; this.fireWave(def, w[1], w[2] === 'flat'); this.wavesFired++; }
    }
    if (def.throwAt != null && !this.thrownDone && pr >= def.throwAt) { this.thrownDone = true; this.throwSaber(); }
    if (def.fx && !this.fxDone && pr >= (def.fxAt || 0)) {
      this.fxDone = true;
      if (def.fx === 'voidSlash') {
        const f = this.facing();
        voidSlashFx(g, new THREE.Vector3(this.pos.x + f.x * 2.8, this.pos.y + 1.2, this.pos.z + f.z * 2.8));
      } else if (def.fx === 'yamatoFinish') {
        yamatoFinishFx(g, this.pos, this.facing());
      } else if (def.fx === 'danceSwing' || def.fx === 'danceFinale') {
        danceSwingFx(g, this.pos, this.facing(), def.fx === 'danceFinale');
      }
    }
    if (this._diveHang && def.dive && pr >= def.dropAt) this.startDive(def);
    // homing dive (Payline): steer the horizontal velocity at the target, stop over it
    if (def.dive && def.homing && this.diveTarget && this.diveTarget.targetable && !this.onGround) {
      const t = this.diveTarget;
      _w.set(t.pos.x - this.pos.x, 0, t.pos.z - this.pos.z);
      const d = _w.length(), hs = Math.hypot(this.vel.x, this.vel.z);
      if (d < 0.7) { this.vel.x *= 0.5; this.vel.z *= 0.5; } else { _w.multiplyScalar(hs / d); this.vel.x = _w.x; this.vel.z = _w.z; }
      this.faceToward(t.pos);
    }
    if (def.kind === 'devil') this.devilUpdate(def, pr);
    if (!this.action) return; // devilUpdate may have ended it

    // def.flareAt: the Echani flare ignites at that point of the move (Heat Up)
    if (def.flareAt != null && pr >= def.flareAt && !this._flareDone) { this._flareDone = true; this.flareUp(); }
    // High Roller: still holding melee late in the swing = jump up after the enemy. Held = the
    // press that started the move, never let go (user: Y, Y again also launched)
    if (def.follow && pr >= def.followAt && this.input && this.input.down('melee')
      && (this._meleePressT ?? -1) <= (this._chainT0 ?? 0)) {
      if (this.startAction(def.follow)) return;
    }

    // Tomboy Streak's inputs (user: a pass only on a press, and no pause to break off). During the
    // Streak and its zigzag: lock-on button + Y = the next pass back through the enemy (at most
    // TB_ZIG_MAX in all; past that, or with the enemy gone, the spinning split); Y alone = break off
    // into the air spin (Y again: Tomboy Split). A press is kept (_tbQ; startAction wipes the buffer
    // between the dash and the cut) until it can act: Y alone right away on an air dash, anything at a
    // cut's cancel point (just after its hit). No press by the cut's end: the Streak stops there
    if (def.tbBreakable && this.input && this.input.pressed('melee') && g.time !== this._tbStartT) this._tbQ = this.lockHeld ? 'cont' : 'spin';
    if (def.tbBreakable && this._tbQ && (def.tbCutPhase ? pr >= def.cancel : def.air && this._tbQ === 'spin')) {
      const q = this._tbQ, t = this._tbT;
      this._tbQ = null;
      const canZig = def.tbCutPhase && t && !t.dead && t.hittable && this._tbz && this._tbz.n < TB_ZIG_MAX
        && Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) < 7;
      const next = q === 'cont' && canZig ? def.tbAlt : !this.onGround ? (q === 'cont' ? 'tbWaza' : 'air1') : q === 'cont' ? 'streak' : 'combo1';
      this._tbZig = next === def.tbAlt;
      if (this.startAction(next)) return;
      this._tbZig = false;
    }
    // def.selfLaunchAt (the Streak's first cut, user): Nero goes up even when nothing was hit (no enemy
    // around, or out of reach); a hit has already sent him up with it (syncLaunch)
    if (def.selfLaunchAt != null && pr >= def.selfLaunchAt && this.onGround && !this._selfLaunched) {
      this._selfLaunched = true;
      this.onGround = false;
      this.vel.y = Math.max(this.vel.y, (def.launch || 10) * Math.sqrt(1 / 0.8));
    }

    const b = this.buffer && g.time - this.buffer.t <= TUNING.bufferTime ? this.buffer : null;
    // cancel >= 1 = uncancellable (Streak / Stinger): progress reaches 1 as the clip ends, which
    // would otherwise let a buffered press jump in ahead of the `then` follow-up
    // def.sheath: Vergil's sheathing tail after the move's end (below) takes any press
    const sheathing = !!def.sheath && pr >= def.end;
    if ((def.cancel < 1 && pr >= def.cancel || sheathing) && b) {
      this.buffer = null;
      const sameGround = !!def.air === !this.onGround;
      // (nextAnyCmd: Over Drive goes on even with the stick still held)
      // Djem So: lock-on + Y mid-combo is the Streak / spinning split (startFromInput), never the next swing
      const tbLock = b.lock && this.formDef.tomboy && g.moveset === 'nero';
      if (b.n === 'melee' && (def.next || def.pauseNext) && (!b.cmd || def.nextAnyCmd) && sameGround && !tbLock) {
        this._chainT0 = g.time; // a combo step from a press: its own hold check (def.follow)
        // pressed after a pause (late in this move) = the pause-combo branch
        const paused = def.pauseNext && def.pauseAt !== undefined && b.act === this.action && b.pr >= def.pauseAt;
        if (paused && this.startAction(def.pauseNext)) return;
        if (def.next && this.startAction(def.next)) return;
      }
      // B again during a Swordmaster move: its follow-up (Prop -> Shredder, Aerial Rave chain)
      // (nextBAny: lock-on held and up into the air are fine: the Balrog dragon chain)
      if (b.n === 'devil' && def.nextB && (def.nextBAny || (!b.lock && sameGround)) && this.startAction(def.nextB)) return;
      if (this.startFromInput(b)) return;
    }
    // dives last until they land (land() ends them), however short their clip
    // endOnHit / thenOnHit: a move that goes on only when it connected (Real Impact's follow-up)
    const landed = this._landed && def.thenOnHit;
    if (!def.dive && (pr >= (landed && def.endOnHit ? def.endOnHit : def.end) || this.anim.finished)) {
      // def.sheath [from, at]: Yamato finishers play on through DMC's own sheathing (the blade
      // slides into the scabbard from `from`, home at `at`: stick.js) unless the stick moves or a
      // press starts something (above); then the clip plays out (hand on the hilt, back to rest)
      const sh = def.sheath;
      if (sh && !this.anim.finished && pr < 0.995 && this.moveDir.length() <= 0.2) { // the rest of the clip
        // sheathAt: the tail starts further into the clip (Combo B's finisher: its last swing is cut)
        if (def.sheathAt && pr < def.sheathAt) {
          const c = this.anim.clip;
          this.anim.play(c, { blend: 0.25, speed: this.anim.speed, start: def.sheathAt * c.last });
        }
        this.fig.sheathK = Math.min(1, Math.max(0, (pr - sh[0]) / (sh[1] - sh[0])));
        return;
      }
      if (def.flareAtEnd) this.flareUp(); // Heat Up: the fists ignite as the dance finishes
      // pauseAfter: the combo's pause branch stays open a moment after the clip (player waits)
      if (def.pauseAfter && def.pauseNext) this._pauseNext = { name: def.pauseNext, next: def.next, from: g.time + (def.pauseGap ?? 0), until: g.time + (def.pauseWin ?? 0.8), air: !!def.air };
      // multi-clip moves (e.g. Streak: dash start -> lunge slash); thenHeld: the button is still
      // held (Drive wind-up -> readied pose)
      const nxt = landed ? def.thenOnHit : def.thenHeld && this.input && this.input.down('melee') ? def.thenHeld : def.then;
      if (nxt && this.startAction(nxt)) return;
      if (nxt !== def.then && def.then && this.startAction(def.then)) return;
      // presses made during an uncancellable move are dropped, not replayed the instant it ends
      if (def.cancel >= 1) this.buffer = null;
      this.endAction();
    }
  }

  // Streak / Stinger (def.trail): spectral streak along the charge, drawn piece by piece WHILE he
  // moves (each ~0.8 m step), not when the move ends (EX Streak is one long clip: the trail used to
  // show up after the attack)
  updateTrailDash() {
    const def = this.action && this.def;
    const seg = (a, b, last) => this.game.fx.dashTrail(a.clone().setY(a.y + 1.1), b.clone().setY(b.y + 1.1), !last, !!(this._trailHot));
    if (def && def.trail) {
      if (this._trailDef !== def) { this._trailDef = def; this._trailFrom = this.pos.clone(); this._trailHot = !!def.tomboyFx; }
      const a = this._trailFrom;
      if (Math.hypot(this.pos.x - a.x, this.pos.z - a.z) > 0.8) { seg(a, this.pos, false); this._trailFrom = this.pos.clone(); }
      return;
    }
    if (this._trailFrom) {
      const a = this._trailFrom;
      if (Math.hypot(this.pos.x - a.x, this.pos.z - a.z) > 0.3) seg(a, this.pos, true);
      this._trailFrom = null;
      this._trailDef = null;
    }
  }

  tbNoLock() { return !!this.formDef.tomboy && this.game.moveset === 'nero'; } // Djem So: RB never locks on

  // the Buster's slam reaching the floor: a longer freeze (user), blue shockwave and flash where he lands, the bang
  slamFx(e) {
    const g = this.game, col = 0x8fd0ff;
    g.hitstop = Math.max(g.hitstop, 0.22);
    const at = e.pos.clone(); at.y = e.groundY ?? g.world.groundAt(e.pos.x, e.pos.z, this.groundY) ?? this.groundY;
    g.fx.groundQuake(at, col, 3.2, 0.6);
    g.fx.flash(at.clone().setY(at.y + 0.6), col, 1.1);
    g.audio.sfx('blastPower', 0.7, 0.8);
    g.shake(0.6);
    // the shaking floor hurts whoever stands within the ring a little and stuns them (user); not those up in the air
    for (const o of g.enemies) {
      if (o === e || !o.hittable || o.dead || o.cfg?.ally) continue;
      const op = nearOf(o, at);
      _h.subVectors(op, at).setY(0);
      const d = _h.length();
      if (d > BUSTER_QUAKE.r || Math.abs(op.y - at.y) > 1.2) continue;
      const dir = d > 0.01 ? _h.divideScalar(d).clone() : this.facing().clone();
      o.takeHit({ dmg: BUSTER_QUAKE.dmg * this.dmgMul(), dir, push: 2, stun: BUSTER_QUAKE.stun });
      g.onHit(o, { kind: 'gun', name: 'Buster Quake', dmg: BUSTER_QUAKE.dmg, noStop: true }, false);
    }
  }
  // the air Buster's enemy on his way down: the slam when he touches the floor (or dies, or after 1.5 s at most)
  updateSlamFx(dt) {
    const s = this._slamFx;
    if (!s) return;
    s.t += dt;
    const e = s.e, floor = e.groundY ?? this.game.world.groundAt(e.pos.x, e.pos.z, this.groundY) ?? this.groundY; // fighters keep no groundY
    if (s.t > 1.5 || e.removed || e.pos.y - floor < 0.15) { this._slamFx = null; if (!e.removed) this.slamFx(e); }
  }

  // Djem So's bounce (land): the backwards spin, then the jump clip. A move started meanwhile takes over. Standing on the
  // floor starts the bounce count again (TB_BOUNCES)
  updateTbBounce(dt) {
    if (this.onGround && !this.action) this._tbBounceN = 0;
    if (!this._tbSpinT) return;
    if (this.action || this.onGround) { this._tbSpinT = 0; return; }
    if ((this._tbSpinT -= dt) <= 0) {
      this._tbSpinT = 0;
      this.playAnim('jump', { blend: 0.08, start: 10 });
      this.loco = 'air';
    }
  }

  // def.lunge (no move uses it now; Tomboy Streak first did, user wanted it airborne): drive forward at lunge m/s until lungeUntil (progress); with a live
  // lock-on target, stop at lungeStop metres from it and, if def.lungeEnd, go straight to def.then
  updateLunge(dt) {
    const def = this.def;
    if (!this.action || !def || !def.lunge || this.anim.progress > (def.lungeUntil ?? 1)) return;
    const t = this.locked || this._lungeT;
    if (t && !t.dead && !t.removed && Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) < (def.lungeStop ?? 2.2)) {
      if (def.lungeEnd && def.then && !this._lungeDone) { this._lungeDone = true; this.startAction(def.then); }
      return;
    }
    if (t && !t.dead) this.faceToward(t.pos);
    // an air lunge (Calibur) flies at the target's height too, arriving level with it as it gets in reach
    // (flying level, it passed over anyone below it)
    if (def.air && t && !t.dead) {
      const left = Math.max(0.05, (Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) - (def.lungeStop ?? 2.2)) / def.lunge);
      const vy = THREE.MathUtils.clamp((t.pos.y + 0.2 - this.pos.y) / left, -14, 14);
      this.pos.y = Math.max(this.groundY, this.pos.y + vy * dt);
    }
    const f = this.facing(), s = def.lunge * dt;
    this.pos.x += f.x * s; this.pos.z += f.z * s;
  }

  // dash-through step (Rapid Slash): fast slide to dashTo, held to the walkmesh; ends with a
  // spectral streak along the path
  updateDash(dt) {
    // Snatch on a heavy target: eased slide to just in front of it
    if (this.zip) {
      const z = this.zip;
      z.t += dt;
      const k = Math.min(1, z.t / z.dur), e = 1 - (1 - k) * (1 - k);
      const px = this.pos.x, pz = this.pos.z;
      this.pos.x = z.from.x + (z.to.x - z.from.x) * e;
      this.pos.z = z.from.z + (z.to.z - z.from.z) * e;
      if (this.onGround) this.pos.y = Math.max(this.pos.y, z.from.y + (z.to.y - z.from.y) * e);
      else if (z.fly) { this.pos.y = z.from.y + (z.to.y - z.from.y) * e; this.vel.y = 0; } // Tomboy Streak's air pass
      this.game.world.constrain(this.pos, _w.set(px, this.pos.y, pz));
      if (k >= 1) this.zip = null;
    }
    if (!this.dashTo) return;
    const done = () => {
      if (this.def?.dashTrail !== false) this.game.fx.dashTrail(this.dashFrom.clone().setY(this.dashFrom.y + 1.1), this.pos.clone().setY(this.pos.y + 1.1)); // (Rapid Slash: none, moves.js)
      if (this._dashZig) this.game.fx.zigzagCuts?.(this.dashFrom.clone().setY(this.dashFrom.y + 1.1), this.pos.clone().setY(this.pos.y + 1.1));
      this._dashZig = false;
      this.dashTo = null;
    };
    if (!this.def || !this.def.through) { done(); return; }
    // heldLaunch (Yamato Rapid Slash, user): Y still held on reaching the target = no pass-through;
    // the dash stops at it and turns into Rising Star (DMC5's held Rapid Slash, only when the dash
    // connects), which launches it, Vergil rising after it
    const ht = this._dashT;
    if (this.input && !this.input.down('melee')) this._dashRel = true;
    // held = Y kept down since the press. Reaching the target while Y is still down, the dash waits
    // there until the press has lasted 0.18 s: still held = Rising Star (however close it started,
    // user); let go first = a tap, the dash goes on through
    if (this.def.heldLaunch && ht && ht.hittable && !this._dashRel
      && Math.hypot(ht.pos.x - this.pos.x, ht.pos.z - this.pos.z) < 2.2) {
      if (this.game.time - (this._dashT0 || 0) < 0.18) return; // not decided yet: hold the spot
      this._dashZig = false;
      done(); // the dash's streak still drawn, from the start to where it stopped (user)
      this.faceToward(ht.pos);
      this.startAction('risingStar');
      return;
    }
    _w.set(this.dashTo.x - this.pos.x, 0, this.dashTo.z - this.pos.z);
    const d = _w.length(), step = Math.min(d, 26 * dt);
    if (d < 0.05) { done(); return; }
    const px = this.pos.x, pz = this.pos.z;
    this.pos.x += (_w.x / d) * step;
    this.pos.z += (_w.z / d) * step;
    this.game.world.constrain(this.pos, this.prev);
    if (Math.hypot(this.pos.x - px, this.pos.z - pz) < step * 0.3) done(); // wall
  }

  // combo spacing: during melee moves the player closes on the target instead of the target being moved (user: easing
  // every enemy near him to a spot in front bunched them all up in one place). The target is the lock-on, or else the
  // nearest enemy ahead: he turns to it, steps in when it is just out of reach, and backs off when inside it. Nobody
  // else is touched
  keepInFront(dt) {
    const g = this.game;
    let t = this.locked;
    if (!t || !t.hittable || (t.cfg && t.cfg.ally) || Math.abs(t.pos.y - this.pos.y) > 1.7) {
      t = g.pickTarget(this.pos, this.facing(), 3.2, 0.2);
      if (t && (!t.hittable || (t.cfg && t.cfg.ally) || Math.abs(t.pos.y - this.pos.y) > 1.7)) t = null;
    }
    if (!t) return;
    const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z;
    const d = Math.hypot(dx, dz);
    const minD = 0.9 + ((t.cfg && t.cfg.radius) || 0.4);
    if (d < 1e-3 || d > minD + 2.6) return;
    this.faceToward(t.pos, dt * 14);
    // in reach: stay; a little further: step in; inside: step out. The step is along the line to him
    // def.noClose (the Drives, user: no lunging at the enemy): they cut from where he stands, the wave does the reaching
    let step = 0;
    if (d > minD + 0.25) step = this.def?.noClose ? 0 : Math.min(d - minD - 0.15, dt * 7);
    else if (d < minD - 0.1) step = -Math.min(minD - d, dt * 6);
    if (!step) return;
    const px = this.pos.x, pz = this.pos.z;
    this.pos.x += (dx / d) * step;
    this.pos.z += (dz / d) * step;
    g.world.constrain(this.pos, _v.set(px, this.pos.y, pz));
  }

  meleeHits(def) {
    const g = this.game, f = this.facing();
    // def.tbSingle (Tomboy Streak's cut): only the leg's target, wherever it is around (just passed through)
    const only = def.tbSingle && this._tbT && !this._tbT.dead ? this._tbT : null;
    for (const e of g.enemies) {
      if (!e.hittable || this.hitSet.has(e) || (only && e !== only)) continue;
      if (def.air && (e._slamDown || 0) > g.time) continue; // slammed down (def.slam): out of reach of air moves till it is up
      const ep = nearOf(e, this.pos);
      _v.subVectors(ep, this.pos);
      const dy = ep.y - this.pos.y;
      _v.y = 0;
      const d = _v.length();
      const wide = this.formDef.wide; // Shii-Cho: sweeping swings, longer and wider
      if (d > def.range + 0.4 + (wide ? 0.6 : 0)) continue;
      // vReach: reaches further up / down. A big body (hull) stands tall: its head and neck are up there too
      if (Math.abs(dy) > (def.vReach ?? (def.air ? 2.4 : 1.7)) + (e.hull ? 2.5 : 0)) continue;
      if (!only && d > 1.2 && _v.dot(f) / d < (wide ? Math.min(def.arc ?? 0, -0.35) : def.arc ?? 0)) continue; // point-blank: any angle connects
      this.hitSet.add(e);
      const dir = d > 0.01 ? _w.copy(_v).divideScalar(d) : _w.copy(f);
      let dmg = def.dmg * this.dmgMul(def);
      // lastMul / lastLaunch / lastPush / lastHeavy: the move's last hit window lands harder (Real Impact's
      // uppercut, the charged Streak's barrage)
      const last = def.hits && this.hitWindow === def.hits.length - 1;
      if (last && def.lastMul) dmg *= def.lastMul;
      // V's Final Attack (def.execute): the cane ends an enemy his attacks have stunned (stalemate.js); with two hits
      // (the kill: the stab, then the plunge, user: both land with weight) only the last one ends it
      const fin = !!def.execute && (!def.hits || def.hits.length < 2 || last);
      if (fin && e.stale) {
        g.addStyle(60, 'Final Attack');
        g.fx.heavySlash?.(e.chestPos(new THREE.Vector3()), 0x9a7cff);
        g.shake(0.35);
      } // the first hit: the usual heavy hit (onHit: hit stop, slash, shake), as on any enemy
      const launchV = (last && def.lastLaunch) || def.launch || 0;
      e.takeHit({ dmg, dir, push: (last && def.lastPush) || def.push || 0, launch: launchV, juggle: last ? def.lastJuggle ?? def.juggle : def.juggle, stun: def.grand || def.stagger ? 1.6 : 0.7, // stagger: a heavy hit (Djem So's ground swings)
        sap: breakerSap(this.form, def), djem: !!def.tomboyFx, finish: fin }); // sap: a shield breaker (eshield.js)
      // syncLaunch (Rising Star): rise with the launched enemy to the same height. Enemies fall at
      // 0.8 gravity (enemy.js), so the same peak needs launchV * sqrt(1 / 0.8) under full gravity
      if (def.syncLaunch && launchV) {
        this.onGround = false;
        this.vel.y = Math.max(this.vel.y, launchV * Math.sqrt(1 / 0.8));
      }
      this.lastHitTime = g.time;
      this._landed = true;
      g.onHit(e, last && def.lastHeavy ? { ...def, heavyFx: true } : def, !!def.exceed);
      this.disarm(e);
      if (def.slam && last) this.slamOff(e, dir); // the last cut only (Aerial Rave B's finisher has two)
      if (def.tk) this.tkHit(e);
      if (def.grand && (!def.grand.last || last)) this.grandHit(e, def.grand);
      if (def.exceed) g.fx.exceedBurst?.(e.chestPos(new THREE.Vector3()), 1 + 0.35 * (def.exLv || 1), def.exLv || 1); // Force move hit: shock of light
      // Ataru's helper sabers: a move's DMC5 helper number once per enemy, else HELPER_AUTO of every hit (helperStrike)
      if (g.moveset === 'dante') {
        if (!def.helper) this.helperStrike(e, def, dmg * HELPER_AUTO);
        else if (!(this._helped ||= new Set()).has(e)) { this._helped.add(e); this.helperStrike(e, def); }
      }
      if (this.vergil) {
        // the hilt strikes (offhand) have no blade to follow
        if (this.focusLv && !def.offhand) this.helperStrike(e, def, dmg * FOCUS.ghost);
        if (g.time - (this._focusHit ?? -1) >= FOCUS.hitGap) { this._focusHit = g.time; this.addFocus(FOCUS.hit); } // a sweep through a crowd counts once
      }
      if (def.air) this.vel.y = Math.max(this.vel.y, def.hover || 0);
    }
  }

  // Devil Sword Dante's helper swords (def.helper, moves.js; Ataru only), once per enemy per move. With the Force, red
  // spectral sabers: kind 'follow' (user: following the slash), the saber that follows the swing cuts the enemy as it
  // passes, GHOST_DELAY s after the slash did; kind 'pyramid' (user: Stinger, a spinning pyramid helping the attack),
  // the pyramid leading the charge drills the one the thrust hit, n ticks. The soldier (no Force) has no spectral
  // blades: def.helper.n drone shots from over the shoulders, as with his Spiral Swords and Sword Lunge
  // auto: the HELPER_AUTO cut of a move with no helper number (its damage, already scaled), by the follower
  helperStrike(e, def, auto = null) {
    const g = this.game, h = auto != null ? { kind: 'follow', n: 1 } : def.helper, dmg = auto ?? h.dmg * this.formDef.dealt;
    const name = (def.name || 'Rebellion') + ' (Helper Sword)';
    const gh = g.force && h.kind === 'follow' && (this._ghosts || []).find((x) => x.action === this.action && !x.out);
    if (gh) { gh.hits.push({ e, at: g.time + GHOST_DELAY, dmg, name }); return; }
    if (g.force && h.kind === 'pyramid' && this._drill && !this._drill.out) { this._drill.strike(e, dmg, name, h.n || 3); return; }
    const n = h.n || 1, sides = HELPER_SIDES[n] || HELPER_SIDES[1];
    for (let i = 0; i < n; i++) (this.swordQ ||= []).push({ at: g.time + i * 0.06, side: sides[i % sides.length], drone: !g.force, helper: { e, dmg: dmg / n, name, color: g.force ? saberCol(g) : HELPER_COL } });
    this.swordQ.sort((p, q) => p.at - q.at);
  }
  // one helper saber's cut (no hit stop: it comes on top of the move's own hit)
  helperHit(e, dmg, name, at = null) {
    if (!e.hittable || e.dead) return;
    const g = this.game, c = at ? at.clone() : e.chestPos(new THREE.Vector3()), dir = _w.subVectors(e.pos, this.pos).setY(0);
    if (dir.lengthSq() < 1e-4) dir.copy(this.facing()); else dir.normalize();
    const down = (e._slamDown || 0) > g.time && e.vel.y < 0; // slammed (AIR_SLAM): this cut, a beat later, must not lift it again
    e.takeHit({ dmg, dir: dir.clone(), push: 0.6, stun: 0.5, juggle: down ? e.vel.y : undefined });
    g.onHit(e, { kind: 'melee', name, dmg, noStop: true, hitVol: 0.5 }, false);
    g.fx.sparks?.(c, g.force ? saberCol(g) : HELPER_COL, 5, 2.5, 0.09);
  }
  // the blade in the hand, world base and tip: a saber's lit blade, else the weapon's trail anchor (vibroblade)
  handBlade(base, tip) {
    const p = this.fig.k?.sword, b = p && ((p.userData.blades || []).find((x) => x.visible) || (p.userData.trailAnchors || [])[0]);
    if (!b) return false;
    const sc = b.scale.z || 1;
    base.set(0, 0, (b.userData.base || 0) * sc); b.localToWorld(base);
    tip.set(0, 0, b.userData.len * sc); b.localToWorld(tip);
    return tip.distanceToSquared(base) > 0.04;
  }
  // the follower (every Ataru slash, with the Force): records the hand's blade while the move lasts and plays it back
  // GHOST_DELAY s later as a spectral saber beside him, with its own swing trail; the cuts it owes land on time
  // (helperStrike). One per move: the last one still plays out while the next move's starts
  startGhost(action) {
    const g = this.game, list = (this._ghosts ||= []);
    for (const x of list) if (!x.out) x.cut = true; // the move it followed is over
    while (list.length > 3) this.endGhost(list[0]);
    const blade = makeForceBlade(saberCol(g));
    blade.visible = false;
    g.scene.add(blade);
    list.push({ action, hist: [], hits: [], blade, trail: new SaberTrail(g.scene, new THREE.Color(saberCol(g))), stop: null, out: false, cut: false });
  }
  updateGhost() {
    for (const gh of [...(this._ghosts || [])]) this.stepGhost(gh);
  }
  stepGhost(gh) {
    const g = this.game, now = g.time, H = gh.hist;
    const on = !gh.out && !gh.cut && this.action === gh.action, seen = on && this.handBlade(_gb, _gt);
    if (seen) H.push({ t: now, b: _gb.clone(), p: _gt.clone() });
    else if (on && this.vergil) { /* Yamato's blade is only lit for the cut: wait for it */ }
    else if (!gh.out) { gh.out = true; gh.stop = (H.length ? H[H.length - 1].t : now) + GHOST_DELAY; }
    for (const h of gh.hits) if (!h.done && now >= h.at) { h.done = true; this.helperHit(h.e, h.dmg, h.name); }
    const t = now - GHOST_DELAY;
    let i = H.length - 1;
    while (i > 0 && H[i].t > t) i--;
    const shown = H.length && H[0].t <= t && (!gh.out || now <= gh.stop) && t - H[i].t < 0.12; // (not while the blade it follows was out)
    if (shown) {
      const A = H[i], B = H[Math.min(i + 1, H.length - 1)], k = B.t > A.t ? Math.min(1, (t - A.t) / (B.t - A.t)) : 0;
      const f = this.facing();
      _go.set(-f.z * GHOST_SIDE, 0.12, f.x * GHOST_SIDE); // to his right, a little up
      _gb.lerpVectors(A.b, B.b, k).add(_go); _gt.lerpVectors(A.p, B.p, k).add(_go);
      const bl = gh.blade, d = _w.subVectors(_gt, _gb), len = d.length();
      bl.visible = true;
      bl.position.addVectors(_gb, _gt).multiplyScalar(0.5);
      bl.quaternion.setFromUnitVectors(_SX, d.divideScalar(len || 1));
      bl.scale.set(len / 1.1, 1.4, 1.4);
    } else gh.blade.visible = false;
    gh.trail.update(_gb, _gt, !!shown);
    // gone: once played back and its trail has faded, or a long move cut off
    if ((gh.out && now > gh.stop + 0.35) || now - (H[0]?.t ?? now) > 3) this.endGhost(gh);
  }
  endGhost(gh) {
    for (const h of gh.hits) if (!h.done) this.helperHit(h.e, h.dmg, h.name); // owed cuts still land
    gh.blade.removeFromParent();
    gh.blade.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); }); // new every move: free them (the texture is shared, kept)
    gh.trail.mesh.removeFromParent();
    gh.trail.mesh.geometry.dispose(); gh.trail.mesh.material.dispose();
    const list = this._ghosts, i = list.indexOf(gh);
    if (i >= 0) list.splice(i, 1);
  }
  // Stinger's pyramid (def.helperDrill on Dante's Stinger dash, user): three spectral sabers from a ring around the
  // charge's line to an apex ahead of him, spinning like a drill in front of the thrust through the dash and the
  // thrust; the thrust's hit (helperStrike) has it drill that enemy, n ticks, spinning faster
  startDrill() {
    const g = this.game;
    this.endDrill();
    const grp = new THREE.Group(), spin = new THREE.Group(), apex = new THREE.Vector3(0, 0, DRILL_A);
    grp.add(spin);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2, base = new THREE.Vector3(Math.cos(a) * DRILL_R, Math.sin(a) * DRILL_R, 0);
      const d = new THREE.Vector3().subVectors(apex, base), b = makeForceBlade(saberCol(g));
      b.traverse((m) => { if (m.material) m.material.userData.op = m.material.opacity; }); // (its own materials: fade them)
      b.position.addVectors(apex, base).multiplyScalar(0.5);
      b.scale.set(d.length() / 1.1, 1.5, 1.5);
      b.quaternion.setFromUnitVectors(_SX, d.normalize());
      spin.add(b);
    }
    g.scene.add(grp);
    g.fx.flash?.(this.pos.clone().setY(this.pos.y + 1.2), saberCol(g), 0.3);
    this._drill = { grp, spin, t: 0, out: false, fade: 1, ticks: [], boost: 0,
      strike(e, dmg, name, n) { for (let k = 0; k < n; k++) this.ticks.push({ e, at: g.time + k * 0.08, dmg: dmg / n, name }); this.boost = 0.35; } };
  }
  updateDrill(dt) {
    const dr = this._drill;
    if (!dr) return;
    const g = this.game, f = this.facing();
    dr.t += dt;
    if (!dr.out && (this.action !== 'streak' && this.action !== 'streakSlash' || dr.t > 4)) dr.out = true;
    dr.boost = Math.max(0, dr.boost - dt);
    dr.spin.rotation.z += dt * DRILL_SPIN * (dr.boost > 0 ? 2.2 : 1);
    dr.grp.position.set(this.pos.x + f.x * 0.45, this.pos.y + 1.15, this.pos.z + f.z * 0.45);
    dr.grp.quaternion.setFromUnitVectors(_gz, f);
    const grow = Math.min(1, dr.t / 0.12); // it opens out of the thrust's line as the charge starts
    dr.grp.scale.setScalar(Math.max(0.01, grow));
    for (const tk of dr.ticks) if (!tk.done && g.time >= tk.at) {
      tk.done = true;
      _gb.set(0, 0, DRILL_A); dr.grp.localToWorld(_gb);
      this.helperHit(tk.e, tk.dmg, tk.name, _gb);
    }
    if (dr.out) {
      dr.fade -= dt / 0.18;
      if (dr.fade <= 0 && dr.ticks.every((tk) => tk.done)) return this.endDrill();
    }
    const op = Math.max(0, dr.fade);
    dr.spin.traverse((m) => { if (m.material) m.material.opacity = m.material.userData.op * op; });
  }
  endDrill() {
    const dr = this._drill;
    if (!dr) return;
    for (const tk of dr.ticks) if (!tk.done) this.helperHit(tk.e, tk.dmg, tk.name);
    dr.grp.removeFromParent();
    dr.grp.traverse((m) => { m.geometry?.dispose(); m.material?.dispose(); });
    this._drill = null;
  }

  // Vergil's Summoned Swords: three spectral blades appear over his shoulders one after another, hang there a
  // moment aimed at the target and fly at it (launchSword), or straight ahead. No body
  // animation (DMC5 has none either): usable mid-combo and on the move. Tiny damage; keeps a
  // juggle up and flinches gunmen out of their aim.
  summonSwords() {
    const g = this.game;
    if ((this.swordCd || 0) > g.time) return false;
    this.swordCd = g.time + 0.3;
    // soldier: drone shots (red bolts from three drones over the shoulders), same damage
    for (let i = 0; i < 3; i++) (this.swordQ ||= []).push({ at: g.time + i * 0.07, side: (i - 1) * 0.45, drone: !g.force });
    g.onPlayerAction('summon', g.force ? SUMMON : { ...SUMMON, name: 'Drone Shot' });
    return true;
  }

  // Drive / Over Drive wave (specials.js), Dante's and Force Edge's: the lightsaber's colour (user); the soldier's red / blue
  fireWave(def, size = 1, flat = false) {
    const g = this.game, f = this.facing();
    const from = new THREE.Vector3(this.pos.x + f.x * 0.8, this.pos.y, this.pos.z + f.z * 0.8);
    const color = g.force ? saberCol(g) : g.moveset === 'dante' || g.moveset === 'staff' ? 0xff4a30 : 0x6fb0ff;
    const s0 = size, lv = this.driveLv || 0;
    if (g.moveset === 'dante' || def.chargeWave) size *= 1 + 0.3 * lv; // (Shii-Cho's Drive has no readied charge) // readied Drive: bigger waves
    // waveDmgByLv (moves.js): DMC5's damage for each charge level, per unit of the wave's own size (the charge's growth is only its look)
    const per = def.waveDmgByLv && (g.moveset === 'dante' || def.chargeWave) ? def.waveDmgByLv[Math.min(lv, def.waveDmgByLv.length - 1)] * s0 : (def.waveDmg || 12) * size;
    const dmg = per * this.dmgMul(def) * (def.exceed ? TUNING.exceedDmgMul : 1);
    (this.waves ||= []).push(new DriveWave(g, from, f, { dmg, size, color, name: def.name, push: 3 + 2 * size, sap: breakerSap(this.form, def), flat }));
    g.audio.sfx('swingBig', 0.7, 1.15 - 0.1 * size);
    g.shake?.(0.08 * size);
  }
  // Dante, hold B: Spiral Swords for 10 s. A Jedi gets spinning Force swords; a soldier (no Force
  // powers yet) gets blade droids that do the same (user: same damage)
  summonSpiral() {
    const g = this.game;
    if (this.spiral && !this.spiral.dead) return;
    this.spiral = new SpiralSwords(g, this, g.force ? 'force' : 'drone');
    g.onPlayerAction('spiral', { name: g.force ? 'Spiral Swords' : 'Blade Droids' });
    g.audio.sfx(g.force ? 'sabSwing' : 'blastPower', 0.6, 0.9);
  }
  // Ataru, lock-on + forward + B (user: DSD's Swordmaster is mostly summoned swords): a fan of six
  // blades appears behind Dante and they lunge one after another into the target, the last one
  // hardest. No body animation, like the Summoned Swords. A soldier's attack drones fire a red
  // volley instead
  summonLunge() {
    const g = this.game;
    if ((this.lungeCd || 0) > g.time) return false;
    this.lungeCd = g.time + 0.9;
    const t = this.locked;
    if (t) this.faceToward(t.pos);
    const color = g.force ? saberCol(g) : 0xff6040; // Jedi: spectral swords like his helper sabers, in the lightsaber's colour (user)
    for (let i = 0; i < 6; i++) {
      const side = (i % 2 ? 1 : -1) * (0.5 + 0.35 * Math.floor(i / 2));
      (this.swordQ ||= []).push({ at: g.time + 0.12 + i * 0.07, side, dmg: i === 5 ? 9 : 4.5, push: i === 5 ? 6 : 1.2, color, lunge: true });
    }
    const f = this.facing();
    for (const s of [-1, 1]) g.fx.flash(new THREE.Vector3(this.pos.x - f.x * 0.6 - f.z * s, this.pos.y + 2, this.pos.z - f.z * 0.6 + f.x * s), color, 0.3);
    g.audio.sfx(g.force ? 'sabSwing' : 'blastPower', 0.6, 0.8);
    g.onPlayerAction('lunge', { name: g.force ? 'Sword Lunge' : 'Drone Volley' });
    g.addStyle?.(20, 'Sword Lunge');
    return true;
  }
  // Ebony & Ivory (user: rapid, as quick as the button press allows, no pause between): each press
  // fires one shot at once; the aim clip only holds the pose. force: from a buffered press at a
  // move's cancel point (ends that move)
  rapidShot(force = false) {
    const g = this.game, air = !this.onGround;
    if (this.dead || this.action === 'hurt' || this.action === 'knockdown') return false;
    if (this.action && this.def.kind !== 'gun') { if (!force) return false; this.endAction(); }
    if (g.time - (this._eiT ?? -9) < 0.045) return true;
    this._eiT = g.time;
    const name = air ? 'shootAir' : 'shoot', def = ACTIONS[name];
    if (!def) return false;
    if (!air && !this.action && this.moveDir.length() > 0.15) {
      // on the move: arm overlay, re-armed while firing
      if (!this.ovShot || this.anim.overlayProgress > 0.3) this.startOverlayShot(def);
    } else if (this.action !== name || this.anim.progress > 0.2) this.startAction(name);
    this.fireGun(def, !this.ovShot || !!this.locked || this.gunTurn(this.gunTarget()));
    if (air) this.vel.y = Math.max(this.vel.y, 1.2); // DMC: the shots keep him up a little
    return true;
  }
  // Echani flare-up (DMC5 Balrog's Flush): Punch every TK_FLARE_HITS hits, Kick by holding Y
  // TK_FLARE_HOLD s (plays the Flush burst). Flared: the fists burn (soldier red, Jedi blue)
  // and every Echani hit does TK_FLARE_MUL damage, TK_FLARE_DUR s
  tkHit() {
    // (user) no counting while flared: the 10th hit used to flare again and restart the timer
    if (this.game.moveset !== 'balrog' || this.action === 'tkFlare' || (this.tkFlareT || 0) > this.game.time) return;
    this.tkHits = (this.tkHits || 0) + 1;
    if (this.tkHits >= TK_FLARE_HITS) { this.tkHits = 0; this.flareUp(); }
  }
  // a Echani power blow landing (def.grand: Real Impact, Divine Dragon): the world stops on the
  // blow, a burst of the flare colour at the enemy, a shockwave over the floor, the screen shakes
  grandHit(e, gr) {
    // stop / scale: one value, or one per hit window
    const w = Math.max(0, this.hitWindow), pick = (v, d) => (Array.isArray(v) ? v[Math.min(w, v.length - 1)] : v ?? d);
    const g = this.game, s = pick(gr.scale, 1), col = g.force ? 0x3d8bff : 0xff3020;
    const p = e.chestPos(new THREE.Vector3());
    g.hitstop = Math.max(g.hitstop || 0, pick(gr.stop, 0.3));
    g.fx.exceedBurst?.(p, 1.6 * s, 3, !g.force);
    g.fx.flash(p, 0xffffff, 1.4 * s);
    g.fx.flash(p, col, 2.6 * s);
    g.fx.sparks?.(p, col, Math.round(30 * s), 9, 0.2, 0.6);
    g.fx.sparks?.(p, 0xfff0d0, Math.round(20 * s), 12, 0.12, 0.4);
    g.fx.heavySlash?.(p, col);
    g.fx.groundQuake?.(new THREE.Vector3(e.pos.x, this.pos.y, e.pos.z), col, 3 + 2.5 * s, s);
    g.audio.sfx('blastPower', Math.min(1, 0.6 + 0.3 * s), 0.6);
    g.audio.sfx('swingBig', 1, 0.7);
    g.shake?.(0.35 + 0.3 * s);
  }
  // def.slam (Ataru's air Y Y Y Y finisher, user: the enemy stayed up, exploitable): besides the drop (juggle), the enemy
  // is knocked back along the floor, slowing to a stop (about push / SLIDE_DECAY m), and no air move reaches it for
  // def.slam.down s, so a second air combo can't pick it up again. The slide is moved here, for any kind of enemy
  slamOff(e, dir) {
    const S = this.def.slam;
    e._slamDown = this.game.time + (S.down ?? 1.2);
    (this.slides ||= []).push({ e, vx: dir.x * S.push, vz: dir.z * S.push });
  }
  updateSlides(dt) {
    const L = this.slides;
    if (!L || !L.length) return;
    const k = Math.exp(-SLIDE_DECAY * dt);
    for (let i = L.length - 1; i >= 0; i--) {
      const s = L[i], e = s.e;
      if (e.removed || Math.hypot(s.vx, s.vz) < 0.3) { L.splice(i, 1); continue; }
      _h.copy(e.pos);
      e.pos.x += s.vx * dt; e.pos.z += s.vz * dt;
      this.game.world.constrain(e.pos, _h);
      s.vx *= k; s.vz *= k;
    }
  }
  // Middle Break's barrage: every B.every s an unseen blow lands on each enemy within B.r of the
  // target (it follows the target; with none, the spot ahead), a flash of light across it like
  // Niman's phantom cuts (flare multiplier and colour included), for B.dur s
  updateBarrages(dt) {
    const g = this.game, L = this.barrages;
    if (!L || !L.length) return;
    for (let i = L.length - 1; i >= 0; i--) {
      const w = L[i], B = w.B;
      if (g.time >= w.until) { L.splice(i, 1); this._barrageReady = g.time + 1; continue; } // 1 s lock after it ends
      if (w.t && w.t.hittable) w.at.copy(w.t.pos);
      if (g.time < w.next) continue;
      const fl = (this.tkFlareT || 0) > g.time, col = fl ? (g.force ? 0x3d8bff : 0xff3020) : g.force ? 0x9fd0ff : 0xffa050;
      w.next = g.time + B.every;
      for (const e of g.enemies) {
        if (!e.hittable) continue;
        _h.subVectors(e.pos, w.at).setY(0);
        const d = _h.length();
        if (d > B.r || Math.abs(e.pos.y - w.at.y) > 2.5) continue;
        e.takeHit({ dmg: B.dmg * this.dmgMul(w.def), dir: d > 0.01 ? _h.divideScalar(d).clone() : w.dir.clone(), push: 0.3, launch: 0, stun: 0.35 });
        g.fx.heavySlash?.(e.chestPos(new THREE.Vector3()).add(_w.set((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.5)), col);
        g.onHit(e, { ...w.def, name: 'Middle Break', heavyFx: false }, false);
        this.lastHitTime = g.time;
      }
    }
  }
  // Echani: lock-on + back + Y tapped = Punch <-> Kick with the Switch move
  // (user) works in midair too: Switch_Punch_Fly / Switch_Kick_Fly (tkSwitchAir, hovers)
  tkSwitchMode() {
    const g = this.game, kick = g.moveset === 'balrogKick';
    g.setMoveset(kick ? 'balrog' : 'balrogKick');
    if (this.onGround || !this.startAction('tkSwitchAir')) this.startAction('tkSwitch');
  }
  flareUp() {
    const g = this.game;
    this.tkFlareT = g.time + TK_FLARE_DUR;
    const col = g.force ? 0x3d8bff : 0xff3020;
    for (const w of ['sword', 'gun']) {
      const hp = this.fig.handPos?.(w);
      if (hp) { g.fx.flash(hp, col, 0.7); g.fx.sparks?.(hp, col, 16, 5, 0.18); g.fx.exceedBurst?.(hp, 1.2, 2, !g.force); }
    }
    g.audio.sfx('blastPower', 0.7, 0.8);
    g.shake?.(0.15);
  }
  updateTkFlare(dt, input) {
    const g = this.game, tk = g.moveset === 'balrog' || g.moveset === 'balrogKick';
    const on = tk && (this.tkFlareT || 0) > g.time;
    // (user: a ring at the bottom left): Punch: filling up hit by hit; Kick: while Y is held; flared: running down
    g.flareHud(!tk ? null : on ? (this.tkFlareT - g.time) / TK_FLARE_DUR : g.moveset === 'balrog' ? (this.tkHits || 0) / TK_FLARE_HITS : Math.min(1, (this.tkHold || 0) / TK_FLARE_HOLD),
      on ? Math.ceil(this.tkFlareT - g.time) : 0, g.moveset === 'balrog' ? this.tkHits || 0 : null);
    this.fig.setFistGlow?.(on ? Math.min(1, ((this.tkFlareT - g.time) / 1.5)) * (0.75 + 0.25 * Math.sin(g.time * 12)) : 0, g.force ? 0x3d8bff : 0xff3020);
    // Kick: hold Y = Performance (DMC5's held kick routine), which flares the fists (user).
    // Not with lock-on held: lock-on + back + Y held is the Somersault
    if (g.moveset === 'balrogKick' && input.down('melee') && !this.lockHeld && this.onGround && !this.dead) {
      const before = this.tkHold || 0;
      this.tkHold = before + dt;
      if (before < TK_FLARE_HOLD && this.tkHold >= TK_FLARE_HOLD && (!this.action || /^combo/.test(this.action))) { // from idle or out of the Y combo (not the held capoeira spin)
        if (this.action) this.endAction();
        this.buffer = null;
        this.startAction('tkPerf'); // flares at 80% of the dance (tkPerf flareAt)
      }
    } else this.tkHold = 0;
  }
  // Shii-Cho saber throw (def.throwAt): the blade leaves the hand for the target (specials.js)
  throwSaber() {
    const g = this.game;
    const t = this.locked && this.locked.hittable ? this.locked : g.pickTarget(this.pos, this.facing(), 12, 0.4);
    if (t) this.faceToward(t.pos);
    const saber = g.saber;
    const color = saber ? SABER_COLORS[g.saberColor] || SABER_COLORS.blue : 0xd8e0ea; // vibroblade: steel
    this.thrown = new ThrownSaber(g, this, { color, target: t });
    this.fig.swordThrown = true;
  }
  // Shii-Cho disarm: a trooper it cuts drops his aim and can't fire for 3 s (bosses: no effect)
  disarm(e) {
    const g = this.game;
    if (!this.formDef.shiicho || !e.fig?.muzzle || e.boss || (e.disarmT || 0) > g.time) return;
    e.disarmT = g.time + 3;
    if (e.state === 'aim') e.dropAim();
    e.cool = Math.max(e.cool || 0, 3);
    g.addStyle(10, 'Disarm');
  }
  // ---- Niman (V's animations): Y / X cast at once on release, never stopping him (user) -------
  // No gesture at all (user): walking, running, strafing and standing go on as they are. Hold the button V_CHARGE s for the charged version. Effects: familiars.js
  // (unseen saber cuts, Force lightning; no familiars shown, user).
  vLater(delay, fn) { (this.vEvents ||= []).push({ at: this.game.time + delay, fn }); }
  updateNimanInput(input, cmd) {
    const g = this.game, h = (this.vHold ||= {});
    // a scene took the controls (input disabled): a held button is dropped, not let go. Read as a release it cast
    // the lightning in the middle of the talk
    if (!input.enabled) { if (h.melee != null || h.gun != null) { h.melee = h.gun = null; this.fig.setGunGlow?.(0); } this.devilHeld = 0; return; }
    const busy = this.dead || this.action === 'hurt' || this.action === 'knockdown';
    for (const n of ['melee', 'gun']) {
      if (input.pressed(n)) { h[n] = g.time; h[n + 'Cue'] = false; h[n + 'Lv'] = 0; }
      if (h[n] == null) continue;
      // X (user): three charge levels, X_STEP s each (the HUD's X ring); Y one level at V_CHARGE s
      const xLv = n === 'gun' ? chargeLevel(g.time - h[n], X_STEP) : 0;
      const k = n === 'gun' ? Math.min(1, (g.time - h[n]) / (3 * X_STEP)) : Math.min(1, (g.time - h[n]) / V_CHARGE);
      if (input.down(n)) {
        if (n === 'gun') {
          this.fig.setGunGlow?.(g.time - h[n] > 0.15 ? 0.3 + 0.7 * xLv / 3 : 0, [0x7fc8ff, 0x7fc8ff, 0xb05aff, 0xff3a3a][xLv]);
          if (xLv > h.gunLv) { // a level ready: a ping, a burst at the hand
            h.gunLv = xLv;
            if (g.force) shockBurst(g, this, this.vHand(n), 0.25 + 0.15 * xLv); else g.fx.muzzle(this.vHand(n), 0xff8a50);
            g.audio.sfx('parryBlast', 0.35, 1.1 + 0.25 * xLv, 0);
          }
        } else this.fig.setGunGlow?.(k * 0.8);
        // charging (user: grander electricity): arcs crackle round the hand, faster as it fills
        if (k > 0.25 && g.time >= (this._vArcT || 0)) {
          this._vArcT = g.time + (k >= 1 ? 0.04 : 0.1 - 0.05 * k);
          const hp = this.vHand(n);
          const r = 0.25 + 0.5 * k, end = hp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2 * r, (Math.random() - 0.3) * 2 * r, (Math.random() - 0.5) * 2 * r));
          if (g.force) g.fx.lightning(hp, end); else g.fx.sparks?.(hp, 0xff8a50, 3, 2 + 3 * k, 0.08); // soldier: the gun / droid heats up
        }
        if (n === 'melee' && k >= 1 && !h[n + 'Cue']) { // charged: a shock burst at the hand and a ping
          h[n + 'Cue'] = true;
          if (g.force) shockBurst(g, this, this.vHand(n), 0.5); else g.fx.muzzle(this.vHand(n), 0xff8a50);
          g.audio.sfx('sabClash', 0.4, 1.7, 0);
          g.audio.sfx('blastPower', 0.4, 1.6);
        }
        continue;
      }
      // released (charged: Y's charge, or X's level 1 to 3)
      const charged = n === 'gun' ? xLv : k >= 1;
      h[n] = null;
      this.fig.setGunGlow?.(0);
      if (busy) continue;
      if (this.action && this.action !== 'backFwd' && this.def?.kind !== 'melee') continue; // rolls, jumps' actions
      this.vCast(n, charged, cmd);
    }
  }
  vCast(n, charged, cmd) {
    const g = this.game, air = !this.onGround;
    // Shadow's pace (user: Y was too fast): one command at a time; a press made meanwhile waits
    // (one deep) and goes as soon as the current one is done. Lightning has a short gap too.
    const busyKey = n === 'melee' ? 'vBusyT' : 'vGunBusyT';
    if (g.time < (this[busyKey] || 0)) { (this.vPend ||= {})[n] = { charged, cmd, lock: this.lockHeld }; return; }
    const t = this.gunTarget(18); // all round: he casts as he walks, whichever way
    // soldier Y (user): a passive drone: the player doesn't turn, hop or animate; only the drone goes
    const droneOnly = n === 'melee' && !g.force;
    if (t && this.moveDir.length() < 0.15 && !this.action && !droneOnly) this.faceToward(t.pos); // standing: turn to it
    let move;
    if (n === 'melee') {
      if (charged) move = 'charged';
      else if (air) move = 'air';
      else if (this.lockHeld && cmd === 'backFwd') move = 'hedgehog';      // Shadow's Hedgehog
      else if (this.lockHeld && cmd === 'fwd') move = 'pierce';           // Shadow's Piercer
      else if (this.lockHeld && cmd === 'back') move = 'launch';
      else {
        // next in the combo if pressed within 1 s of the last command ending
        this.vCombo = g.time - (this.vBusyT ?? -9) < 1 ? ((this.vCombo || 0) + 1) % 3 : 0;
        move = ['slash', 'slash2', 'spin'][this.vCombo];
      }
      this.vComboT = g.time;
      if (cmd === 'back' || cmd === 'backFwd') { this._backT = -9; this._backUsed = true; }
      this.vBusyT = g.time + phantomCuts(g, this, t, move);
      g.onPlayerAction('vCut', { name: CUTS[move].name });
    } else {
      const hand = () => this.vHand('gun');
      // lock-on + forward + X: Griffon's strike, a lightning line through the target (user)
      const strike = !charged && this.lockHeld && (cmd === 'fwd' || cmd === 'backFwd');
      if (!g.force) {
        // soldier: the droid fires, the body does nothing (user)
        const fn = charged ? chargedBolt : strike ? piercingBolt : blasterBurst;
        this.vLater(0.06, () => fn(g, this, t, hand, charged));
        this.vGunBusyT = g.time + (charged ? 0.7 : strike ? 0.6 : 0.36);
        g.onPlayerAction('vBolt', { name: charged ? 'Charged Shot' : strike ? 'Piercing Bolt' : 'Blaster Burst' });
        if (air) this.vel.y = Math.max(this.vel.y, 2.5);
        return;
      }
      const fn = charged ? griffonThunder : strike ? griffonStrike : lightningVolley;
      this.vLater(0.08, () => fn(g, this, t, hand, charged));
      this.vGunBusyT = g.time + (charged ? 0.6 + 0.15 * charged : strike ? 0.7 : 0.4);
      g.onPlayerAction('vBolt', { name: charged ? 'Griffon Thunder' : strike ? 'Griffon Strike' : 'Force Lightning' });
    }
    if (droneOnly) return;
    if (air) this.vel.y = Math.max(this.vel.y, 2.5); // a little hang time, like an aerial rave
  }
  // plain B's finisher (user): the nearest stunned enemy within 12 m, else whoever is ahead within 8 m
  finisherTarget() {
    const g = this.game;
    let best = null, bd = 12;
    for (const e of g.enemies) {
      if (!e.stale || !e.hittable || e.dead) continue;
      const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
      if (d < bd && Math.abs(e.pos.y - this.pos.y) < 3) { bd = d; best = e; }
    }
    return best || g.pickTarget(this.pos, this.facing(), 8, 0.3) || null;
  }
  // where V's attacks come from: Force = the left hand; soldier = the droid
  vHand(n) {
    if (!this.game.force && this.droid) return this.droid.pos.clone();
    return this.fig.bonePos(NERO_BONES.lHand, new THREE.Vector3());
  }
  updateSpecials(dt) {
    // Niman: timed hits (vLater); they end with the style, and with a conversation or cutscene
    // starting (user: lightning crackled through the Ebon Hawk's cockpit talk)
    const v = this.game.moveset === 'niman' && !this.game.campaign?.modal;
    // a press queued while the previous command was still going
    if (v && this.vPend) {
      for (const n of ['melee', 'gun']) {
        const q = this.vPend[n];
        if (q && this.game.time >= ((n === 'melee' ? this.vBusyT : this.vGunBusyT) || 0)) { delete this.vPend[n]; this.vCast(n, q.charged, q.cmd); }
      }
    } else this.vPend = null;
    if (this.vEvents && this.vEvents.length) {
      const now = this.game.time, due = this.vEvents.filter((e) => e.at <= now);
      this.vEvents = v ? this.vEvents.filter((e) => e.at > now) : [];
      if (v) for (const e of due) e.fn();
    }
    // soldier V's assault droid: out while the style is on, gone with it
    const soldierV = v && !this.game.force && !this.dead;
    if (soldierV && !this.droid) this.droid = new AssistDroid(this.game, this);
    if (this.droid) { if (!soldierV) { this.droid.dispose(); this.droid = null; } else this.droid.update(dt); }
    if (this.thrown) {
      if (!this.thrown.dead) this.thrown.update(dt);
      if (this.thrown.dead) { this.thrown = null; this.fig.swordThrown = false; }
    }
    if (this.petals && this.petals.length) {
      for (const r of this.petals) r.update(dt);
      this.petals = this.petals.filter((r) => !r.dead);
    }
    if (this.waves && this.waves.length) {
      for (const w of this.waves) w.update(dt);
      this.waves = this.waves.filter((w) => !w.dead);
    }
    if (this.spiral && !this.spiral.dead) this.spiral.update(dt);
    if (this.remote && !this.remote.dead) this.remote.update(dt);
    if (this.swordShield && !this.swordShield.dead) this.swordShield.update(dt);
  }

  updateSwords() {
    const g = this.game, q = this.swordQ;
    if (!q || !q.length) return;
    while (q.length && q[0].at <= g.time) {
      const s = q.shift(), f = this.facing();
      const hp = s.helper; // Ataru's helper swords (helperStrike): their own enemy, gone if it is
      if (hp && (!hp.e.hittable || hp.e.dead)) continue;
      const t = hp ? hp.e : this.gunTarget(25); // all round, as the blasters (user: shots did not connect: running past or away from an enemy, the swords flew off ahead)
      const from = new THREE.Vector3(this.pos.x - f.z * s.side, this.pos.y + 2.1 + Math.abs(s.side) * 0.3, this.pos.z + f.x * s.side);
      if (hp && !s.drone) { from.addScaledVector(f, -0.4); this.launchSword(from, t, hp); continue; }
      if (!s.drone && !s.lunge) { this.launchSword(from, t && t.hittable ? t : null); continue; } // the visible blade
      const end = new THREE.Vector3();
      if (t && t.hittable) {
        t.chestPos(end);
        _v.subVectors(t.pos, this.pos).setY(0).normalize();
        // (s.dmg / s.push: the Ataru sword lunge's heavier blades)
        if (hp) { // the soldier's drone shot for a helper sword: the helper's own damage
          t.takeHit({ dmg: hp.dmg, dir: _v, push: 0.6, stun: 0.5, gun: true });
          g.onHit(t, { kind: 'gun', name: hp.name, dmg: hp.dmg, noStop: true, hitVol: 0.5 }, false);
        } else {
          t.takeHit({ dmg: (s.dmg ?? SUMMON.dmg) * this.dmgMul(SUMMON), dir: _v, push: s.push ?? SUMMON.push, juggle: SUMMON.juggle, stun: s.lunge ? 0.5 : 0.3, gun: true });
          g.onHit(t, s.lunge ? { ...SUMMON, name: 'Sword Lunge', dmg: s.dmg } : SUMMON, false);
        }
      } else end.copy(from).addScaledVector(f, 25);
      if (s.lunge) from.addScaledVector(f, -0.6); // the fan stands a little behind him
      if (s.drone) { // a drone blinks in over the shoulder and fires
        g.fx.flash(from, 0xff6040, 0.25);
        g.fx.tracer(from, end, 0xff5030);
        g.audio.sfx('blast', 0.35, 1.3);
      } else {
        g.fx.spectralBlade(from, end, s.color, s.lunge ? 0.6 : 1); // Dante's summoned swords smaller (user)
        g.audio.sfx('sabSwing', 0.35, 1.5, 0);
      }
    }
  }

  // one Summoned Sword (user: literal spectral sabers, like DMC5): appears at `from` pointing at the target, hangs there
  // SWORD_HOVER s, then flies at it, following it; the hit lands as it arrives. No target: straight ahead
  // o (Ataru's helper swords): { dmg, name, color }: the blade's colour, and its own damage instead of SUMMON's
  launchSword(from, t, o = null) {
    const g = this.game, col = o?.color ?? 0x8fc8ff, blade = makeForceBlade(col), f = this.facing().clone();
    const born = g.time, pos = from.clone(), aim = new THREE.Vector3(), dir = f.clone();
    let flying = false, went = 0, last = g.time;
    blade.position.copy(pos);
    blade.scale.setScalar(0.01);
    g.fx.flash(from, col, 0.15);
    g.fx.add(blade, 3, (it) => {
      const now = g.time, dt = Math.min(0.05, now - last);
      last = now;
      if (g.campaign?.modal) { it.life = 0; return; }
      if (!o && !(t && t.hittable && !t.dead)) t = this.gunTarget(25); // its enemy died on the way: the next one
      const live = t && t.hittable && !t.dead;
      if (live) { t.chestPos(aim); dir.subVectors(aim, pos); }
      const d = live ? dir.length() : Infinity;
      if (live && d > 1e-3) dir.divideScalar(d);
      if (!flying) {
        blade.scale.setScalar(Math.min(1, Math.max(0.01, (now - born) / 0.06)));
        if (now - born >= SWORD_HOVER) { flying = true; g.audio.sfx('sabSwing', 0.35, 1.5, 0); }
      } else {
        const step = SWORD_SPEED * dt;
        if (d <= step + 0.3) {
          _v.subVectors(t.pos, this.pos).setY(0).normalize();
          if (o) { // a helper sword: a sword's cut, the helper's damage
            t.takeHit({ dmg: o.dmg, dir: _v.clone(), push: 0.6, stun: 0.5 });
            g.onHit(t, { kind: 'melee', name: o.name, dmg: o.dmg, noStop: true, hitVol: 0.5 }, false);
          } else {
            t.takeHit({ dmg: SUMMON.dmg * this.dmgMul(SUMMON), dir: _v.clone(), push: SUMMON.push, juggle: SUMMON.juggle, stun: 0.3, gun: true });
            g.onHit(t, SUMMON, false);
          }
          g.fx.sparks?.(aim.clone(), col, 4, 2.5, 0.08);
          it.life = 0;
          return;
        }
        pos.addScaledVector(dir, step);
        if ((went += step) > 30) { it.life = 0; return; }
      }
      blade.position.copy(pos);
      blade.quaternion.setFromUnitVectors(_SX, dir); // the tip (+X) leads
    });
  }

  // who a shot goes at (user: shots sometimes did not point at the enemy): the locked one, else the best in front, else the
  // best all round. One behind a wall only counts straight ahead, with nobody in sight
  gunTarget(range = 30) {
    const g = this.game, f = this.facing();
    if (this.locked && this.locked.targetable) return (this._gunT = this.locked);
    if (this._gunT?.targetable && !this._gunT.dead && g.time - (this._gunTT ?? -9) < 0.12) return this._gunT;
    const eye = this.pos.clone().setY(this.pos.y + 1.4), c = new THREE.Vector3();
    let best = null, bs = Infinity;
    for (const e of g.enemies) {
      if (!e.targetable || e.dead) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz), dot = d > 0.01 ? (dx * f.x + dz * f.z) / d : 1;
      if (d > (dot >= 0.75 ? range : Math.min(range, 20))) continue;
      const score = d * (1.6 - dot) + (dot >= 0.75 ? 0 : 8);
      if (score < bs && (!g.world.clearLine || g.world.clearLine(eye, e.chestPos(c)))) { bs = score; best = e; }
    }
    this._gunTT = g.time;
    return (this._gunT = best || g.pickTarget(this.pos, f, range, 0.75));
  }
  gunFace(t) { this.faceToward(t.pos); this.fig.group.rotation.y = this.yaw; } // (the body at once too: the shot leaves the turned muzzle)
  // the target is too far round for the arm alone: the body turns to it too, on the move as well (updateFree)
  gunTurn(t) {
    if (!t) return false;
    const f = this.facing(), m = this.moveDir, l = m.length(), dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz) || 1;
    return (l > 0.15 ? (dx * m.x + dz * m.z) / (d * l) : (dx * f.x + dz * f.z) / d) < 0.72;
  }
  // every frame: the gun arm follows the target while a shot or the lock-on aim is up (stick.js _aimArms)
  updateGunAim(dt) {
    const F = this.fig, act = this.def?.kind === 'gun' && !!this.action, on = act || !!this.ovShot || (this.aimStance && !!this.locked);
    const t = on ? this.locked || this._gunT : null, ok = !!t && t.targetable && !t.dead && F.gunActive && !F.gunLoose;
    if (ok) {
      if (act) this.faceToward(t.pos, TUNING.turnRate * dt);
      F.aimAt = t.chestPos(F.aimAt || new THREE.Vector3());
      F.aimBoth = this.rapidGuns;
    }
    F.aimW = Math.max(0, Math.min(1, (F.aimW || 0) + (ok ? dt * 14 : -dt * 8)));
  }

  fireGun(def, face = true) {
    const g = this.game, f = this.facing();
    // Kalina Ann: a rocket that flies and blows up where it hits (main.js Rocket); the charged one bigger
    if (def.rocket && g.fireRocket) {
      const t = this.gunTarget(40);
      if (t && face) this.gunFace(t);
      const muzzle = this.fig.bonePos(NERO_BONES.gunMount, new THREE.Vector3());
      g.fireRocket(muzzle, this.facing().clone(), t, { ...def, dmg: def.dmg * this.dmgMul(def) });
      g.fx.muzzle(muzzle, 0xffa040);
      g.audio.sfx('blastPower', def.big ? 0.9 : 0.7, def.big ? 0.55 : 0.75);
      return;
    }
    // Nero's charge shot: a big straight bolt that bursts (main.js PlayerBolt)
    if ((this.action === 'chargeShot' || this.action === 'chargeShotAir') && g.fireBlob) {
      const t = this.gunTarget();
      if (t && face) this.gunFace(t);
      const muzzle = this.fig.bonePos(def.volley && this.firedShots % 2 ? NERO_BONES.offMount : NERO_BONES.gunMount, new THREE.Vector3());
      const m = this.dmgMul(def); // plantMul: the planted charge's plantByLv gets the same multiplier (main.js)
      g.fireBlob(muzzle, this.facing().clone(), t, { ...def, dmg: def.dmg * m, plantMul: m }, def.volley ? 1 : this.chargeLv || 1);
      g.fx.muzzle(muzzle, g.gun.color);
      g.audio.sfx('blastPower', def.volley ? 0.5 : 0.8, def.volley ? 1.1 : 0.7);
      return;
    }
    // Nero's regular Blue Rose shot: a fast straight bolt (charge shot = the big one)
    if (g.moveset === 'nero' && def.name === 'Blue Rose' && g.fireBlob) {
      const t = this.gunTarget();
      if (t && face) this.gunFace(t);
      const muzzle = this.fig.bonePos(NERO_BONES.gunMount, new THREE.Vector3());
      g.fireBlob(muzzle, this.facing().clone(), t, { ...def, dmg: def.dmg * this.dmgMul(def) }, 0);
      g.audio.sfx('blastPower', 0.6, 1.2);
      g.fx.muzzle(muzzle, g.gun.color);
      return;
    }
    const t = this.gunTarget();
    if (t && face) this.gunFace(t);
    const muzzle = this.fig.bonePos(NERO_BONES.gunMount, new THREE.Vector3());
    const end = new THREE.Vector3();
    g.audio.sfx((def.dmg || 0) >= 10 ? 'blastPower' : 'blast', 0.7);
    if (t) {
      t.chestPos(end);
      _v.subVectors(t.pos, this.pos).setY(0).normalize();
      t.takeHit({ dmg: def.dmg * this.dmgMul(def), dir: _v, push: def.push || 0.2, juggle: def.juggle, stun: 0.25, gun: true });
      g.onHit(t, def, false);
    } else {
      end.copy(muzzle).addScaledVector(f, 30);
    }
    g.fx.tracer(muzzle, end, g.gun.color);
  }

  // Force Push: everything in a cone in front (the locked target is turned to first) is blasted
  // back and knocked off its feet; closer = harder
  forcePush(def) {
    const g = this.game;
    if (this.locked && this.locked.targetable) this.faceToward(this.locked.pos);
    const f = this.facing();
    let n = 0;
    for (const e of g.enemies) {
      if (!e.hittable) continue;
      _h.subVectors(nearOf(e, this.pos), this.pos);
      const dy = _h.y; _h.y = 0;
      const d = _h.length();
      if (d > def.range || Math.abs(dy) > 3 || (d > 1.2 && _h.dot(f) / d < 0.5)) continue;
      const dir = d > 0.01 ? _h.divideScalar(d).clone() : f.clone();
      const k = 1 - 0.5 * d / def.range;
      e.takeHit({ dmg: def.dmg * this.dmgMul(def), dir, push: def.push * k, launch: def.launch * k, stun: 1.5 });
      g.onHit(e, def, false);
      n++;
    }
    const hand = this.fig.bonePos(NERO_BONES.rHand, new THREE.Vector3());
    g.fx.forcePush(hand, f);
    g.audio.sfx('blastPower', 0.7, 0.45);
    g.shake(0.2);
    if (n) g.addStyle(12 + 10 * n, 'Force Push');
  }

  zapHit(e, def, dmg, stun) {
    const g = this.game;
    _h.subVectors(e.pos, this.pos).setY(0);
    const d = _h.length();
    const dir = d > 0.01 ? _h.divideScalar(d).clone() : this.facing().clone();
    e.takeHit({ dmg, dir, push: stun > 1 ? def.push : 0.3, stun, sap: stun > 1 ? SAP.strike : SAP.jolt });
    this.lastHitTime = g.time;
    g.onHit(e, { ...def, kind: 'gun' }, false); // light hitstop, no blade sound
    g.addStyle(stun > 1 ? 30 : 8, 'Overture');
  }

  // Snatch effect (also used when the snatch clip can't play): pull the target in, or Revan to a
  // heavy one; hook / Force beam either way
  snatchNow() {
    const g = this.game, f = this.facing();
    const hand = this.fig.bonePos(NERO_BONES.rHand, new THREE.Vector3());
    const t = this.locked || g.pickTarget(this.pos, f, TUNING.snatchRange, 0.4);
    if (t) {
      this.faceToward(t.pos);
      // in the air (user): Nero's fall resets, he hangs a moment at the enemy's arrival height, so both
      // fall together and the air combo goes on
      if (!this.onGround) { this.vel.set(0, 0, 0); this._hangUntil = g.time + 0.45; }
      const ff = this.facing();
      const dest = new THREE.Vector3(this.pos.x + ff.x * 1.5, this.onGround ? this.groundY + Math.max(0, (t.pos.y - this.groundY) * 0.3) : this.pos.y, this.pos.z + ff.z * 1.5);
      if (g.force) g.fx.forceSnatch(hand, t.chestPos(new THREE.Vector3()));
      else g.fx.grapple(hand, t.chestPos(new THREE.Vector3()));
      // heavy targets (bosses, rancors) don't budge: Revan is pulled to them instead
      if (t.pullTo(dest) === false) {
        const away = new THREE.Vector3(this.pos.x - t.pos.x, 0, this.pos.z - t.pos.z).normalize();
        const gap = (t.cfg && t.cfg.radius ? t.cfg.radius : 0.8) + 1.0;
        this.zip = { from: this.pos.clone(), to: new THREE.Vector3(t.pos.x + away.x * gap, t.pos.y, t.pos.z + away.z * gap), t: 0, dur: 0.25 };
      }
      g.addStyle(25, 'Snatch');
    } else {
      const to = hand.clone().addScaledVector(f, TUNING.snatchRange * 0.6);
      if (g.force) g.fx.forceSnatch(hand, to); else g.fx.grapple(hand, to);
    }
  }

  // the soldier's Overture drone (devilUpdate): gone shortly after the move ends, in a flash
  updateZapDrone() {
    const d = this.zapDrone;
    if (!d || this.game.time < (d.userData.until ?? 0)) return;
    this.game.fx.flash(d.position.clone(), 0x9fd8ff, 0.3);
    this.game.scene.remove(d);
    this.zapDrone = null;
  }

  // Overture's Break Age, Nero's held B (user: like DMC5's). `claw`: the lunge; whoever is within arm's reach as
  // the hand comes out gets the charge, nobody there = it fails. Then the kick: the enemy is kicked away, or
  // he kicks himself off one too big to move (bosses, bolted-down turrets) and in the air
  clawUpdate(def, pr) {
    const g = this.game, f = this.facing();
    if (def.claw === 'grab') {
      if (def.air) this.vel.y = Math.max(this.vel.y, 0);
      if (this.devilStage !== 0 || pr < def.from0) return;
      this._plantT = g.time; // this press is spent, hit or miss
      let t = null, bd = TUNING.clawReach;
      for (const e of g.enemies) {
        if (!e.hittable || e.dead || (e.cfg && e.cfg.ally)) continue;
        _v.subVectors(nearOf(e, this.pos), this.pos);
        if (Math.abs(_v.y) > 2) continue;
        const c = _v.setY(0).length(), r = Math.max(0, c - Math.max(0, (e.cfg?.radius || 0.5) - 0.5)); // to the edge of a big one
        if (c > 0.6 && _v.dot(f) / c < 0.4) continue;
        if (r < bd) { bd = r; t = e; }
      }
      if (!t) { if (pr > def.to0) { this.devilStage = 1; g.audio.sfx('swing', 0.5, 0.8); } return; }
      this.devilStage = 1;
      const big = !!(t.cfg && (t.cfg.boss || t.cfg.fixed || (t.cfg.radius || 0) > 1.2));
      this.faceToward(t.pos);
      const cd = ACTIONS.chargeShot, at = t.chestPos(new THREE.Vector3());
      t.takeHit({ dmg: def.dmg, dir: f.clone(), push: 0, stun: 1, sap: SAP.grab }); // no style bonus on any of it, as for the tap (user)
      g.plantCharge(t, { ...cd, blast: def.bomb }, this._plantLv || 1);
      this.spendCharge('overture');
      g.fx.flash(at, 0xff5a3a, 0.5);
      g.audio.sfx('slam', 0.5, 1.4);
      g.hitstop = Math.max(g.hitstop, 0.08);
      g.shake(0.2);
      if (!this.startAction(def.air ? 'clawKickAir' : big ? 'clawKickOff' : 'clawKick')) return;
      this.iframes = Math.max(this.iframes, 0.9);
      this.clawed = { e: t, big };
      return;
    }
    const c = this.clawed;
    if (!c || this.devilStage !== 0) return;
    if (def.air) { this.vel.x = this.vel.z = 0; this.vel.y = Math.max(this.vel.y, 0); }
    const e = c.e, ok = !e.removed && e.hittable;
    if (pr < def.kickAt) { // held at arm's length till the foot comes
      if (ok && !c.big) { e.vel?.set(0, 0, 0); e.pos.x = this.pos.x + f.x * 1.05; e.pos.z = this.pos.z + f.z * 1.05; if (def.air) e.pos.y = this.pos.y; }
      return;
    }
    this.devilStage = 1;
    this.clawed = null;
    if (ok) {
      e.takeHit({ dmg: def.dmg, dir: f.clone(), push: def.push, launch: c.big ? 0 : def.launch, stun: 1.4, sap: SAP.kick });
      this.lastHitTime = g.time;
      g.onHit(e, { ...def, kind: 'melee', hitSfx: ['slam'] }, false);
      g.shake(0.35);
      g.addStyle(30, 'Overture');
    }
    if (def.air) { this.vel.set(-f.x * 5, 4.5, -f.z * 5); } // thrown back off the enemy
  }

  // the legs held in the battle idle stance under an upper-body move (charge shot, Seeker Remote)
  plantLegs() {
    const g = this.game, ib = g.bindings.battleIdle || g.bindings.idle;
    const ic = ib && g.lib.get(ib.bank, ib.clip);
    if (ic && this.anim.playOverlay(ic, LOWER_BODY, 0.06, true, true)) this.anim.ov.legs = true;
  }

  // the same in the air: the hips and legs hold the jump clip's last pose (the fall) under an upper-body move
  airLegs() {
    const g = this.game, jb = g.bindings.jump;
    const jc = jb && g.lib.get(jb.bank, jb.clip);
    if (!jc || !this.anim.playOverlay(jc, LOWER_BODY, 0.06, false, true)) return;
    const ov = this.anim.ov;
    ov.time = Math.max(0, jc.last - 2);
    ov.stay = true;
    ov.legs = true;
  }

  // the Seeker Remote is back on his arm (specials.js SeekerRemote): a blip, as when the Overture has recharged, and the
  // B ring flashes (user: an indicator)
  remoteBack() {
    const g = this.game;
    if (this.dead) return;
    g.audio.sfx('mineBeep', 0.7, 1.7, 0);
    g.gadgetBlip?.();
    g.fx.flash(this.gadgetHand(), 0xff7a40, 0.3);
  }

  // a vambrace's held B used: that one alone has to recharge
  spendCharge(id) {
    const of = PLANT_COOL[id][(this._plantLv || 1) - 1];
    (this._cool ||= {})[id] = { of, ready: this.game.time + of, wait: true };
  }

  // the gadget button (user: X in layout B): the next gadget on the arm
  cycleGadget() {
    const g = this.game;
    const on = equippedGadgets();
    if (on.length < 2 && on[0] === this.gadget) return; // only one carried: nothing to switch to
    this.gadget = on[(on.indexOf(this.gadget) + 1) % on.length];
    this._plantWant = 0; // a charge let go for the last one isn't this one's
    g.audio.sfx('mineBeep', 0.5, 1.25, 0);
    g.gadgetSwap?.();
  }

  // the gadget's own hand: the Devil Bringer arm's
  gadgetHand() {
    const h = this.fig.bonePos(NERO_BONES.rHand, new THREE.Vector3()), f = this.facing();
    return h.addScaledVector(f, 0.25);
  }
  // where the gadget aims from `from`: the locked target's chest, else ahead (in the air: down at 25 degrees)
  gadgetAim(from, air) {
    const t = this.locked && this.locked.hittable ? this.locked : null;
    if (t) return t.chestPos(new THREE.Vector3()).sub(from).normalize();
    const f = this.facing();
    return new THREE.Vector3(f.x, air ? -0.47 : 0, f.z).normalize();
  }

  // Gerbera with the stick (DMC5's Gerbera dodge): a shot one way throws Nero the other way and up, diagonally (user:
  // launch up, higher; the only effect a ring around him). Twice per jump in the air
  gerberaDodge(air) {
    const g = this.game;
    if (air && (this._airDash || 0) >= 2) return false;
    const m = new THREE.Vector3(this.moveDir.x, 0, this.moveDir.z).normalize(), f = this.facing();
    const fwd = m.x * f.x + m.z * f.z, side = m.x * f.z - m.z * f.x; // side > 0: to his left
    const n = Math.abs(fwd) >= Math.abs(side) ? (fwd > 0 ? 'gerberaF' : 'gerberaB') : side > 0 ? 'gerberaL' : 'gerberaR';
    if (!this.startAction(n)) return false;
    if (air) this._airDash = (this._airDash || 0) + 1;
    const sp = 6.5;
    this.vel.set(m.x * sp, air ? 7.5 : 9.5, m.z * sp);
    this.onGround = false;
    gerberaRing(g, this);
    g.audio.sfx('blast', 0.35, 1.9);
    // the push hurts and stuns whoever stands close (user: Gerbera stuns and does damage)
    for (const e of g.enemies) {
      if (e.dead || e.removed || !e.hittable || e.cfg?.ally) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z, d = Math.hypot(dx, dz);
      if (d > 2.6 || Math.abs(e.pos.y - this.pos.y) > 2) continue;
      const dir = d > 0.01 ? new THREE.Vector3(dx / d, 0, dz / d) : this.facing().clone();
      e.takeHit({ dmg: 12 * this.dmgMul(), dir, push: 4, stun: 1.0, heavy: true });
      g.onHit(e, { kind: 'devil', name: 'Gerbera', dmg: 12, noStop: true }, false);
    }
    return true;
  }

  // Punch Line and Gerbera (moves.js def.gadget), at their moment in the clip
  gadgetUpdate(def, pr) {
    const g = this.game, k = def.gadget;
    const lv = this._plantLv || 1;
    const spend = () => this.spendCharge(k === 'ram' ? 'punchline' : 'gerbera'); // a Break Age: its own wait (by the move: the arm may have changed since)
    if (k === 'beam') {
      const [a, b] = def.beam;
      if (this.devilStage === 0 && pr >= a) {
        this.devilStage = 1; this._beamNext = 0; spend(); g.audio.sfx('blastPower', 0.8, 1.3); g.shake(0.3);
        this._beamT = gadgetTarget(g, this, 26); // held on the locked enemy, else the nearest one ahead
      }
      if (this.devilStage !== 1) return;
      if (pr > b) { this.devilStage = 2; return; }
      const from = this.gadgetHand();
      const t = this.locked && this.locked.hittable ? this.locked : this._beamT && this._beamT.hittable && !this._beamT.dead ? this._beamT : null;
      let dir;
      if (t) { dir = t.chestPos(new THREE.Vector3()).sub(from).normalize(); this.faceToward(t.pos); }
      else { // nobody: a slow sweep across the front
        const f = this.facing(), sw = 0.55 * Math.sin(((pr - a) / (b - a)) * Math.PI * 2), c = Math.cos(sw), sn = Math.sin(sw);
        dir = new THREE.Vector3(f.x * c + f.z * sn, def.air ? -0.36 : 0, -f.x * sn + f.z * c).normalize();
      }
      const tick = g.time >= this._beamNext;
      if (tick) this._beamNext = g.time + 0.1;
      gerberaBeam(g, this, from, dir, def.dmg[lv - 1], tick);
      if (tick) { g.audio.sfx('blast', 0.2, 2.2, 0); g.shake(0.05); }
      return;
    }
    if (k === 'petal') { // Petal Ray: def.rays lasers spread over the def.beam span
      const [a, b] = def.beam;
      if (this.devilStage === 0 && pr >= a) {
        this.devilStage = 1; this._petalN = 0; spend(); g.audio.sfx('blastPower', 0.8, 1.3); g.shake(0.3);
        const t = gadgetTarget(g, this, 26);
        if (t) this.faceToward(t.pos);
      }
      if (this.devilStage !== 1) return;
      const due = Math.min(def.rays, Math.floor(((pr - a) / (b - a)) * def.rays) + 1);
      while (this._petalN < due) {
        const hand = this.gadgetHand(), i = this._petalN++;
        (this.petals ||= []).push(new PetalRay(g, this, hand, petalDir(g, this, hand, i), def.dmg[lv - 1]));
        if (i % 2 === 0) { g.fx.flash(hand, 0xff5ac8, 0.35); g.audio.sfx('blast', 0.3, 1.8 + 0.3 * Math.random(), 0); }
      }
      if (this._petalN >= def.rays) this.devilStage = 2;
      return;
    }
    if (this.devilStage !== 0 || pr < (def.fireAt || 0)) return;
    this.devilStage = 1;
    const hand = this.gadgetHand();
    if (k === 'laser') {
      gerberaLaser(g, this, hand, this.gadgetAim(hand, def.air), { dmg: def.dmg, bounces: def.bounces });
      g.fx.flash(hand, 0xff5ac8, 0.4);
      return;
    }
    if (k === 'remote' || k === 'ram') {
      const t = gadgetTarget(g, this);
      if (k === 'ram') spend();
      if (this.remote && !this.remote.dead) this.remote.renew(t);
      else this.remote = new SeekerRemote(g, this, hand, t);
      if (k === 'ram') { if (t) this.remote.detonate(t, def.dmg[lv - 1]); }
      g.audio.sfx('blastPower', 0.5, 1.5);
      g.addStyle(k === 'ram' ? 10 : 6, def.name);
    }
  }

  // Overture (user: the enemies stay stunned while it runs): everyone the lightning struck is held for as long as the move
  // goes on and a moment after, bosses and armoured ones too. Renewed every frame, so a cancel lets them go
  holdZapped() {
    for (const e of this._zapped || []) if (!e.dead && !e.removed) e.shock?.(this.game.time + 0.35);
  }

  devilUpdate(def, pr) {
    const g = this.game, f = this.facing();
    if (def.claw) { this.clawUpdate(def, pr); return; }
    if (def.gadget) { this.gadgetUpdate(def, pr); return; }
    if (this.action === 'overture' || this.action === 'overtureAir') {
      // soldier: the strike comes from a drone out in front of the raised hand
      if (!g.force && !this.zapDrone) {
        const d = makeDrone();
        this.zapDrone = d; g.scene.add(d);
        g.fx.flash(this.fig.bonePos(NERO_BONES.rHand, new THREE.Vector3()), 0x9fd8ff, 0.4);
      }
      if (this.zapDrone) {
        const h = this.fig.bonePos(NERO_BONES.rHand, new THREE.Vector3());
        this.zapDrone.position.set(h.x + f.x * 0.7, h.y + 0.35 + Math.sin(g.time * 9) * 0.04, h.z + f.z * 0.7);
        this.zapDrone.rotation.y = this.yaw;
        this.zapDrone.userData.until = g.time + 0.35; // lingers a moment after the move
      }
      const hand = () => this.zapDrone ? this.zapDrone.position.clone() : this.fig.bonePos(NERO_BONES.rHand, new THREE.Vector3());
      if (this.devilStage === 0 && pr >= def.fireAt) {
        this.devilStage = 1;
        // up to 3 targets in a cone in front (the locked one first)
        const list = [];
        if (this.locked && this.locked.hittable) list.push(this.locked);
        for (const e of g.enemies) {
          if (list.length >= 3) break;
          if (!e.hittable || list.includes(e)) continue;
          _v.subVectors(nearOf(e, this.pos), this.pos); _v.y = 0;
          const d = _v.length();
          if (d < def.range && (d < 1 || _v.dot(f) / d > 0.5)) list.push(e);
        }
        this.zap = { targets: list, start: g.time, t: 0, ticks: 0 };
        this._zapped = list;
        if (list[0]) this.faceToward(list[0].pos);
        g.audio.sfx('blastPower', 0.8, 0.6);
        g.audio.sfx('sabClash', 0.6, 0.7);
        g.shake(0.25 * (def.bolts || 1));
        for (const e of list) this.zapHit(e, def, def.dmg, 1.3);
        for (let i = 0; i < (def.bolts || 1); i++) {
          if (!list.length) g.fx.lightning(hand(), hand().addScaledVector(f, 6));
          for (const e of list) g.fx.flash?.(e.chestPos(new THREE.Vector3()), 0x9fd8ff, 0.5); // a burst on each target
        }
      }
      if (this.devilStage >= 1) this.holdZapped();
      // keep the lightning crackling for ~0.5 s, two more small jolts
      const z = this.zap;
      if (this.devilStage === 1 && z) {
        z.t = g.time - z.start;
        const h = hand();
        for (const e of z.targets) if (!e.removed) for (let i = 0; i < (def.bolts || 1); i++) g.fx.lightning(h, e.chestPos(new THREE.Vector3())); // def.bolts: arcs per target
        if (z.ticks < 2 && z.t > 0.18 * (z.ticks + 1)) {
          z.ticks++;
          for (const e of z.targets) if (e.hittable) this.zapHit(e, def, def.tick, 0.5);
        }
        if (z.t > 0.55) { this.devilStage = 2; this.zap = null; }
      }
      return;
    }
    if ((this.action === 'forcePush' || this.action === 'forcePushAir') && this.devilStage === 0 && pr >= def.fireAt) {
      this.devilStage = 1;
      this.forcePush(def);
      return;
    }
    if (this.action === 'snatch' && this.devilStage === 0 && pr >= def.fireAt) {
      this.devilStage = 1;
      this.snatchNow();
    }
    if (this.action === 'buster' || this.action === 'busterAir') {
      if (this.devilStage === 0 && pr >= def.grabAt) {
        this.devilStage = 1;
        // any enemy (user), always with the humanoid grab-and-slam clip; never a teammate
        let t = null, bd = TUNING.busterRange * 1.4;
        for (const e of g.enemies) {
          if (!e.hittable || (e.cfg && e.cfg.ally)) continue;
          const d = Math.hypot(e.pos.x - this.pos.x, e.pos.z - this.pos.z);
          if (d < bd && Math.abs(e.pos.y - this.pos.y) < 2.0) { bd = d; t = e; }
        }
        if (t) {
          this.grabbed = t; t.grab(this); this.faceToward(t.pos);
          // the Force takes hold (user): a burst on the grabbed enemy
          const c = t.chestPos(new THREE.Vector3());
          if (g.force) g.fx.forceSnatch(this.fig.bonePos(NERO_BONES.rHand, new THREE.Vector3()), c);
          g.fx.flash(c, 0x8fd0ff, 0.6);
        }
        // nobody there: the arm still reaches out and closes on nothing (user: the move was just cut off)
        else { if (!this.startAction(def.air ? 'busterAirMiss' : 'busterMiss')) this.endAction(); return; }
        // a short freeze as the hand closes, blue light on the hand and round the enemy till the slam,
        // and no hit in the meantime knocks him out of it (user)
        this.iframes = Math.max(this.iframes, 1.7);
        g.hitstop = Math.max(g.hitstop, 0.12);
        g.fx.gripGlow(() => t.chestPos(new THREE.Vector3()), () => this.grabbed === t);
      }
      // in the air: held up until the arm has followed through, then down
      if (def.air && pr < def.hangTo) this.vel.y = Math.max(this.vel.y, 0);
      if (this.devilStage === 1 && pr >= def.slamAt) {
        this.devilStage = 2;
        const e = this.grabbed;
        this.grabbed = null;
        if (e) {
          e.release();
          // air slam: driven straight down into the floor
          e.takeHit({ dmg: def.dmg * this.dmgMul(def), dir: this.facing().clone(), push: def.push, launch: def.slamDown ? 0 : def.launch, juggle: def.slamDown ? -24 : undefined, stun: 1.4, sap: breakerSap(this.form, def) });
          this.lastHitTime = g.time;
          g.onHit(e, def, false, true);
          // the floor shakes when he hits it: at once on the ground; in the air (user: the sound came first, the
          // enemy fell after) once he is down (updateSlamFx)
          if (def.air) this._slamFx = { e, t: 0 };
          else this.slamFx(e);
        }
      }
    }
  }

  applyRootMotion() {
    if (!this.def) return;
    const def = this.def;
    if (def.air) return; // aerial clips: physics drives position
    const s = (def.rootScale ?? 1) * 0.01;
    const [x, , z] = this.anim.rootDelta;
    const ry = this.yaw + (def.rootYaw || 0); // Vergil's trick: one forward dash clip, any direction
    const c = Math.cos(ry), sn = Math.sin(ry);
    let dx = (x * c + z * sn) * s, dz = (-x * sn + z * c) * s;
    // def.stopAt (Streak / Stinger charges): no further toward the target once within stopAt m of it
    const t = def.stopAt && (this.locked || this._rmT);
    if (t && t.pos && !t.dead) {
      const tx = t.pos.x - this.pos.x, tz = t.pos.z - this.pos.z;
      const len = Math.hypot(dx, dz), along = len > 0 ? (dx * tx + dz * tz) / len : 0;
      if (Math.hypot(tx, tz) < def.stopAt && along > 0) return;
      // a fast charge covers metres in one frame: this step ends at stopAt, not behind the target
      const off2 = tx * tx + tz * tz - along * along, r2 = def.stopAt * def.stopAt;
      if (along > 0 && off2 < r2) {
        const k = Math.min(1, (along - Math.sqrt(r2 - off2) + 0.01) / len);
        dx *= k; dz *= k;
      }
    }
    this.pos.x += dx;
    this.pos.z += dz;
  }

  physics(dt) {
    const def = this.def;
    // back on the floor before looking for it: a step past an edge must not start a fall
    this.game.world.constrain(this.pos, this.prev);
    const gy = this.game.world.floorAt(this.pos.x, this.pos.z, this.pos.y);
    if (gy !== null) { this.groundY = gy; if (this.pos.y < gy - 0.7) this.pos.y = this.prev.y = gy; }
    if (this._fellOff(dt, gy)) return;
    if (!this.onGround) {
      let grav = TUNING.gravity;
      if (def && def.air && !def.dive) grav *= 0.35;
      if (def && def.kind === 'gun') grav *= 0.5;
      if (this.grabbed) grav *= 0.25;
      if (this.game.time < (this._hangUntil || 0)) grav *= 0.15; // air Snatch: hangs while the enemy is reeled in
      if (this._diveHang && def && def.dive) grav *= 0.15; // def.dropAt: hangs through the raise of the blade
      // def.fallSpeed (Djem So's spinning split, user: the spin fast but the descent slow): a steady
      // sink at that many m/s instead of falling
      if (def && def.fallSpeed) { grav = 0; this.vel.y = -def.fallSpeed; }
      this.vel.y -= grav * dt;
      const y0 = this.pos.y;
      this.pos.addScaledVector(this.vel, dt);
      this.game.world.underCeiling(this.pos, this.vel, this.groundY, y0, dt);
      if (this.pos.y <= this.groundY) { this.pos.y = this.groundY; this.land(); }
    } else if (this.pos.y > this.groundY + 0.35) {
      this.onGround = false; // walked off a ledge
    } else {
      this.pos.y = this.groundY; // follow floors, steps and ramps
    }
  }

  // last resort: off the floor for a while, or far below the last place stood on -> put back there
  _fellOff(dt, gy) {
    const w = this.game.world, S = this._safe;
    this._offT = gy === null ? (this._offT || 0) + dt : 0;
    if (gy !== null && this.onGround) { this._safe = { w, p: (S?.p || new THREE.Vector3()).set(this.pos.x, gy, this.pos.z) }; return false; }
    if (!S || S.w !== w || (this._offT < 1.2 && this.pos.y > S.p.y - 3.5)) return false;
    this.pos.copy(S.p); this.prev.copy(S.p);
    this.groundY = S.p.y; this.onGround = true; this._offT = 0;
    this.vel.set(0, 0, 0);
    this.zip = this.dashTo = null;
    return true;
  }

  // where a trick lands by target `t`: `d` m toward us along `dir`, or right at it if there is no floor
  // on its level there (a ledge, a wall)
  _trickSpot(t, dir, d) {
    const w = this.game.world, base = t.groundY ?? t.pos.y, x = t.pos.x + dir.x * d, z = t.pos.z + dir.z * d;
    const y = w.floorAt(x, z, base);
    if (y !== null && base - y <= 1) return { x, z, y };
    return { x: t.pos.x, z: t.pos.z, y: w.floorAt(t.pos.x, t.pos.z, base) ?? base };
  }

  land() {
    const g = this.game, def = this.def;
    this.onGround = true;
    this._airDash = 0; // Sky Star / Trick Up: one per jump
    this._airJump = 0; // the double jump
    this.vel.set(0, 0, 0);
    if (def && def.dive) {
      for (const e of g.enemies) {
        if (!e.hittable || def.landHit === false) continue;
        const ep = nearOf(e, this.pos);
        _h.subVectors(ep, this.pos).setY(0);
        const d = _h.length();
        if (d > def.range || ep.y - this.pos.y > (def.landVReach ?? 3)) continue; // wide landing blast: dives rarely land dead on
        // an enemy still up in the air (landVReach: Split) is slammed down instead of launched
        const up = def.landVReach && ep.y - this.pos.y > 1;
        e.takeHit({ dmg: (def.landDmg ?? def.dmg) * this.dmgMul(def), dir: d > 0.01 ? _h.divideScalar(d).clone() : this.facing().clone(), push: def.push, launch: up ? 0 : def.launch, juggle: up ? -22 : undefined, stun: 1, sap: breakerSap(this.form, def), djem: !!def.tomboyFx,
          bounce: up && def.tbBounce && (this._tbBounceN || 0) < TB_BOUNCES.length ? 8 * TB_BOUNCES[this._tbBounceN || 0] : 0 }); // landDmg: a dive whose own hits are light. bounce: the spinning split's slam bounces the airborne ones back up off the floor (user: to hit again)
        g.onHit(e, def, false);
      }
      // Djem So (Tomboy) is the exception (user): the landing sends a shockwave over the ground
      // that also hits everyone out to 4 m who the blade itself missed, and lifts them
      // (user: toned down, then smaller and quieter again: 5.5 -> 4 m, fainter, softer sound)
      if (this.formDef.tomboy && g.moveset === 'nero') {
        g.fx.groundQuake(this.pos, 0xff8a30, 4, 0.3);
        for (const e of g.enemies) {
          if (!e.hittable) continue;
          const ep = nearOf(e, this.pos);
          _h.subVectors(ep, this.pos).setY(0);
          const d = _h.length();
          if (d <= def.range || d > 4 || Math.abs(ep.y - this.pos.y) > 2) continue;
          e.takeHit({ dmg: (def.landDmg ?? def.dmg) * 0.5 * this.dmgMul(def), dir: d > 0.01 ? _h.divideScalar(d).clone() : this.facing().clone(), push: 6, launch: 4, stun: 1, djem: true });
          g.onHit(e, { ...def, name: 'Tomboy Quake', tomboyFx: false }, false);
        }
        this.fig.tomboyFlare?.(0.6);
        g.audio.sfx('blastPower', 0.18, 0.75);
        g.hitstop = Math.max(g.hitstop || 0, 0.04);
        g.shake(0.15);
      } else if (def.tk) {
        // Echani dives (Cruiser Dive, Friction, Full House; user): the fist / heel slams the floor
        const fl = (this.tkFlareT || 0) > g.time;
        g.fx.groundQuake(this.pos, fl ? (g.force ? 0x3d8bff : 0xff3020) : 0xffa050, 4.5, 0.55);
        g.audio.sfx('blastPower', 0.3, 0.8);
        g.hitstop = Math.max(g.hitstop || 0, 0.05);
        g.shake(0.6);
      } else g.shake(0.35); // (no shockwave ring for the other styles: removed on request)
      this.endAction();
      // def.tbBounce (Djem So's spinning split only, user: like DMC5; Tomboy Split keeps its landing):
      // Nero bounces off the floor with the enemies (their h.bounce), back up in the air and free, so
      // Y / lock-on button + Y can go again, instead of the landing recovery
      // Each bounce is lower (TB_BOUNCES) and goes up and back on a diagonal (user), the spin turning back the other way
      // (user: "reverse spin at first then jump"): only the later half of the spin clip, backwards, then straight
      // into the jump clip (_tbSpinT, updateTbBounce)
      const bn = this._tbBounceN || 0;
      if (def.tbBounce && bn < TB_BOUNCES.length) {
        this._tbBounceN = bn + 1;
        this.onGround = false;
        const v = 9 * TB_BOUNCES[bn], f = this.facing();
        this.vel.set(-f.x * v * 0.6, v * 0.85, -f.z * v * 0.6);
        if (this.playAnim('tbWazaLoop', { blend: 0.04, speed: -1.6, start: 1e9 })) this._tbSpinT = this.anim.clip.last / 2 / (1.6 * FPS);
        else this.playAnim('jump', { blend: 0.05, start: 6 });
        this.loco = 'air';
        return;
      }
      if (def.land) this.startAction(def.land); // DMC5 landing recovery clip
    } else if (def && (def.air || def.kind === 'gun' || def.landEnds)) {
      // landEnds: a ground move flown through the air (Tomboy Streak) stops as it touches down
      if (def.tk && def.kind === 'melee') g.shake(0.3); // Echani air moves land heavy (user)
      this.endAction();
      if (def.landTo) this.startAction(def.landTo); // Trick Down's landing
    }
    this.loco = '';
  }

  hurt(dmg, dir, gun = false) { // gun: a blaster bolt
    const g = this.game;
    if (this.iframes > 0 || this.dead) {
      this.dodged();
      return false;
    }
    // Yamato sword shield up: blows mostly turned aside by the ring (still a hit, smaller)
    if (this.swordShield && this.swordShield.up) { dmg *= SHIELD_MELEE; this.swordShield.pulse(); }
    dmg = Math.round(dmg * this.formDef.taken);
    this.hp -= dmg;
    this.addFocus(-(gun ? FOCUS.bolt : FOCUS.hurt));
    g.onPlayerHurt(dmg);
    if (gun && this.hp > 0 && !gunStagger(this, g.time)) { this.iframes = Math.max(this.iframes, 0.5); return true; } // hurt, not stopped
    if (this.grabbed) { this.grabbed.release(); this.grabbed = null; }
    this.yaw = Math.atan2(-dir.x, -dir.z);
    if (this.hp <= 0) {
      this.hp = 0;
      this.dead = true;
      this.endAction();
      this.playAnim('knockdown', { blend: 0.05 });
      g.playerDied();
      return true;
    }
    const heavy = dmg >= 15 || !this.onGround;
    this.endAction();
    this.startAction(heavy ? 'knockdown' : 'hurt');
    this.iframes = Math.max(this.iframes, 0.5);
    return true;
  }

  respawn() {
    this.hp = TUNING.maxHp;
    this.dead = false;
    this.pos.set(0, 0, 0);
    this.vel.set(0, 0, 0);
    this.onGround = true;
    this.endAction();
    this.iframes = 2;
    this.playLoco('idle');
  }
}
