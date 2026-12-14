// Nero-style player controller: locomotion, lock-on, input buffering with cancel windows,
// Red Queen combos, Streak / High Roller, aerial rave, Split, Blue Rose, Snatch / Buster,
// evasion with i-frames, enemy step. (The Exceed / rev system was removed by request.)
import * as THREE from 'three';
import { Animator } from './anim.js';
import { StickFigure, NERO_BONES } from './stick.js';
import { ACTIONS, TUNING, TOMBOY_ACTIONS, SHIICHO_ACTIONS } from './moves.js';
import { SABER_COLORS } from './kotor.js';
import { phantomCuts, lightningVolley, chainLightning, griffonStrike, ForceStorm, CUTS, crackle, shockBurst } from './familiars.js';
import { DriveWave, SpiralSwords, ThrownSaber, SwordShield, SHIELD_MELEE, voidSlashFx, yamatoFinishFx, danceSwingFx } from './specials.js';

// Blue Rose arm = the weapon arm (32-35 clavicle..hand, fingers 36-51, mount/helper joints
// 52-55), for shooting on the move
// Yamato gun button (user): a tap (released before SHIELD_HOLD s) = Summoned Swords, held =
// the spinning sword shield (specials.js SwordShield) until released
const SHIELD_HOLD = 0.28;
const GUN_ARM = Array.from({ length: 24 }, (_, i) => 32 + i);
// Dante aims Ebony & Ivory with both arms (5-28 and 32-55)
const BOTH_ARMS = [...Array.from({ length: 24 }, (_, i) => 5 + i), ...GUN_ARM];
// pelvis (0), leg root (58) and both legs (59-62, 67-70): planted-stance overlay under
// upper-body moves. Hip height comes via the overlay's hipPos; anim.js counter-rotates the
// spine so the move's upper body (the aim) is unchanged.
const LOWER_BODY = [0, 58, 59, 60, 61, 62, 67, 68, 69, 70];
// Two styles, swapped live on the D-pad (left / right, keys 1 / 2): each moveset fights in a
// lightsaber form.
//   left  Nero  = Form III Soresu (balanced): steady damage, -25% damage taken, the lock-on guard
//                 stops bolts from every side (guardAll)
//   left twice (double tap) Nero = Form V Djem So (brute strength) = DMC5's Tomboy moveset at its
//                 own speed: x2.4 damage, orange-hot blade, heavy hit pause, guard only in front
//   right Dante = Form IV Ataru (max offense): +25% damage, faster swings, higher jumps, air
//                 hits +25%, but +15% damage taken
//   right twice (double tap) Dante = Form I Shii-Cho (crowds): -10% damage, wider / longer swings
//                 (wide), cuts disarm troopers, Prop / Shredder spins, Round Trip saber throw
export const FORMS = {
  soresu: { name: 'Nero · Form III: Soresu (balanced)', color: '#7dff8a', dealt: 1, air: 1, taken: 0.75, speed: 1, jump: 1, guardAll: true },
  djemso: { name: 'Nero · Form V: Djem So (brute)', color: '#ffb347', dealt: 2.4, air: 1.8, taken: 0.95, speed: 1, jump: 1,
    tomboy: true }, // Tomboy clips at their own speed (user: the slow-to-fast ramp was too slow; rampSwing kept for forms with ramp)
  shiicho: { name: 'Dante · Form I: Shii-Cho (crowds)', color: '#ffd166', dealt: 0.9, air: 1.1, taken: 1, speed: 1.1, jump: 1.1,
    shiicho: true, wide: true },
  ataru: { name: 'Dante · Form IV: Ataru (max offense)', color: '#ff6a4a', dealt: 1.25, air: 1.25, taken: 1.15, speed: 1.15, jump: 1.1 },
  makashi: { name: 'Vergil · Yamato · Form II: Makashi (precision)', color: '#7fa8ff', dealt: 1.15, air: 1, taken: 1, speed: 1.1, jump: 1 },
  // Niman (Vergil, double-tap up) = DMC5's V animations: unseen Force attacks cast on the move,
  // ordinary toughness (user: not frail like V), the lock-on force field always up and all-round
  niman: { name: 'V · Form VI: Niman (Force)', color: '#9a7cff', dealt: 1, air: 1, taken: 1, speed: 1, jump: 1, guardAll: true, alwaysGuard: true },
  juyo: { name: 'Vergil · Force Edge · Form VII: Juyo (max power)', color: '#c040ff', dealt: 1.4, air: 1.1, taken: 1.25, speed: 1, jump: 1 },
};
//   up    Vergil Yamato     = Form II Makashi (precision): +15% damage, 10% faster swings
//   down  Vergil Force Edge = Form VII Juyo (max power): +40% damage, +25% damage taken
// Vergil's gun button = Summoned Swords (Force blades), his Force button = Trick (teleport dash)
export const STYLE_FORM = { nero: 'soresu', dante: 'ataru', yamato: 'makashi', forceedge: 'juyo', niman: 'niman' };
const NIGHTMARE_CD = 25; // s between Force Storms (Niman, hold B)
const V_CHARGE = 0.6;    // s held for a charged Niman cast
// hitSfx (user): a blade hit, the vibroblade one even with a lightsaber equipped, not a blaster hit
const SUMMON = { name: 'Summoned Swords', dmg: 1.8, push: 0.2, juggle: 1.2, kind: 'gun', hitSfx: ['hitBlade', 'hitBladeArmor'] };

// banks whose clips animate the weapon mount joints (DMC4 Red Queen / Blue Rose, DMC5 RQ / BR)
const SWORD_BANKS = new Set(['pl000_04', 'dmc5_rq', 'dmc5_rq_skill', 'dante_rebellion', 'dante_rebellion_skill', 'vergil_yamato', 'vergil_forceedge', 'dmc5_gt_reinf',
  'v_battle', 'v_basic', 'v_move', 'v_damage', 'v_special', 'dante_maken_skill']); // V: the cane is always in hand
const GUN_BANKS = new Set(['pl000_06', 'dmc5_br', 'dante_ebo_ivo']);

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _h = new THREE.Vector3();
// Blue Rose charge: seconds held per level, damage multiplier per level
export const CHARGE_STEP = 1.6;   // was 0.7 (user: much slower to charge, like DMC5)
const CHARGE_MUL = [0, 1, 1.6, 2.4];
const chargeLevel = (held) => Math.min(3, Math.floor(held / CHARGE_STEP));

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
  command() {
    const d = this.moveDir, m = d.length();
    if (m < 0.5) return null;
    const f = this.facing();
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
    if (input.down('lock')) {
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
    const chargeCol = g.powers ? 0x7fc0ff : 0xff5a3a;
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

    // style switch (D-pad left / right, keys 1 / 2): Nero <-> Dante, live
    // left = Nero in Soresu (balanced); left twice within 0.4 s = Nero in Djem So (brute)
    if (input.pressed('formLeft')) {
      const dbl = g.time - (this._formLeftT ?? -9) < 0.4;
      this._formLeftT = dbl ? -9 : g.time;
      if (g.moveset !== 'nero') g.setMoveset('nero');          // comes in as Soresu
      if (dbl) { if (this.form !== 'djemso') { this.setForm('djemso', true); if (!this.action) this.startAction('tomboyStart'); } }
      else if (this.form !== 'soresu') this.setForm('soresu', true);
    }
    // right = Dante in Ataru; right twice = Dante in Shii-Cho (crowds, saber throw)
    if (input.pressed('formRight')) {
      const dbl = g.time - (this._formRightT ?? -9) < 0.4;
      this._formRightT = dbl ? -9 : g.time;
      if (g.moveset !== 'dante') g.setMoveset('dante');         // comes in as Ataru
      if (dbl) { if (this.form !== 'shiicho') this.setForm('shiicho', true); }
      else if (this.form !== 'ataru') this.setForm('ataru', true);
    }
    // up = Vergil Yamato (Makashi); up twice = V (Niman)
    if (input.pressed('formUp')) {
      const dbl = g.time - (this._formUpT ?? -9) < 0.4;
      this._formUpT = dbl ? -9 : g.time;
      const want = dbl && g.movesets.niman ? 'niman' : 'yamato';
      if (g.moveset !== want) g.setMoveset(want);
    }
    if (input.pressed('formDown') && g.moveset !== 'forceedge') g.setMoveset('forceedge');
    this.updateSwords();
    this.updateSpecials(dt);

    // buffered inputs (direction captured at press time)
    // lock-on, back then forward (within 0.45 s) = the 'backFwd' command (Shuffle, Drive, Void Slash)
    const lockCmd = this.lockHeld ? this.command() : null;
    // a move started with back (Helm Breaker / Split, High Roller, back jump) uses the back press
    // up (_backUsed) until back is let go and pushed again: holding back through Helm Breaker,
    // then forward + Y on landing, was read as Drive / Void Slash / Shuffle instead of Stinger /
    // Rapid Slash / Streak (user). The 0.45 s still counts from the last frame back was held.
    if (lockCmd === 'back' && this._prevLockCmd !== 'back') this._backUsed = false;
    if (lockCmd === 'back' && !this._backUsed) this._backT = g.time;
    this._prevLockCmd = lockCmd;
    const cmdNow = lockCmd === 'fwd' && g.time - (this._backT ?? -9) < 0.45 ? 'backFwd' : lockCmd;
    // Dante, no lock-on: B is a tap (Trickster dash, on release) or a hold (0.5 s: Spiral Swords)
    // V (Niman) the same: tap = Force Push, hold = Nightmare
    const danteB = (g.moveset === 'dante' || g.moveset === 'niman') && !this.lockHeld;
    if ((g.moveset === 'dante' || g.moveset === 'niman') && input.down('devil')) {
      const before = this.devilHeld || 0;
      this.devilHeld = before + dt;
      if (danteB && before < 0.5 && this.devilHeld >= 0.5) {
        // Spiral Swords: both Dante forms (user wanted them back in Shii-Cho)
        if (g.moveset === 'dante') this.summonSpiral();
        else if (g.time >= (this.nightmareReadyT || 0) && !this.storm) this.summonNightmare();
        else g.popup?.('STORM NOT READY');
      }
    }
    // Yamato, gun button: tap = Summoned Swords (on release), hold = sword shield while held.
    // Force powers off: the rifle burst on press instead, no shield
    const yamatoGun = g.moveset === 'yamato' && g.powers;
    if (yamatoGun && input.down('gun')) {
      const before = this.gunHold || 0;
      this.gunHold = before + dt;
      // one hold summons it; it then stays its own few seconds (holding again renews it)
      if (before < SHIELD_HOLD && this.gunHold >= SHIELD_HOLD && !this.dead) {
        if (this.swordShield && !this.swordShield.dead) this.swordShield.renew();
        else this.swordShield = new SwordShield(g, this);
      }
    }
    // style switch / powers off: the ring fades early
    if (this.swordShield && !this.swordShield.dead && !yamatoGun) this.swordShield.held = false;
    const niman = g.moveset === 'niman';
    if (niman) this.updateNimanInput(input, cmdNow);
    for (const n of ['melee', 'gun', 'devil', 'jump']) {
      if (niman && (n === 'melee' || n === 'gun')) continue; // cast on release (updateNimanInput)
      // act / pr: which move was playing and how far, for pause combos
      const mk = () => ({ n, t: g.time, cmd: cmdNow, lock: this.lockHeld, act: this.action, pr: this.action ? this.anim.progress : -1 });
      if (n === 'devil' && danteB) {
        if (input.released(n) && (this.devilHeld || 0) < 0.35) this.buffer = mk();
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
    // (Nero only: Dante's Ebony & Ivory don't charge)
    if (input.down('gun') && g.moveset === 'nero') {
      const before = chargeLevel(this.gunHeld);
      this.gunHeld += dt;
      if (chargeLevel(this.gunHeld) > before) g.audio.sfx('parryBlast', 0.35, 1.3 + 0.2 * before, 0); // level-up ping
    } else {
      const lv = chargeLevel(this.gunHeld);
      if (lv > 0) this.buffer = { n: 'charge', t: g.time, cmd: null, level: lv };
      this.gunHeld = 0;
    }
    g.chargeHud(this.gunHeld);
    // charging: the gun hand glows, brighter per charge level
    // charge shot hand glow: blue while charging to level 1, then purple at 2, red at 3 (user)
    const clv = chargeLevel(this.gunHeld || 0);
    this.fig.setGunGlow?.(this.gunHeld > 0.15 ? 0.3 + 0.7 * clv / 3 : 0, [0x7fc8ff, 0x7fc8ff, 0xb05aff, 0xff3a3a][clv]);

    if (this.action) this.updateAction(dt);
    else this.updateFree(dt);
    this.fig.forceMove = !!(this.action && this.def && this.def.exceed);
    if (this.action && this.def && this.def.kind === 'melee' && !this.def.through) this.keepInFront(dt);
    this.updateDash(dt);
    this.updateLunge(dt);
    this.updateTrailDash();
    this.updateOverlayShot();
    this.updateAimStance();

    if (this.action && this.def.kind === 'melee') this.lastMelee = g.time;
    // Nero / Dante out of combat: blade sheathed on the back (stick.js sheathOnBack); drawn for
    // any sword move or once a fight is near (inCombat). Force Edge: the soldier's vibrosword
    // pair crossed on the back (stick.js: not the sabers). Yamato keeps his blade in hand.
    const cutting = !!(this.action && this.def && this.def.kind === 'melee');
    this.fig.swordOnBack = g.moveset === 'forceedge' ? !cutting // soldier pair: sheathed again right after each attack
      // saber mode (user): a lightsaber isn't sheathed on the back, it stays in the hand
      : (g.moveset === 'nero' || g.moveset === 'dante') && g.weapon !== 'saber' && !this.lockHeld && !cutting && !this.inCombat();
    // Yamato outside a cut: held in the iaido (scabbard) hand, like the A1-2 hilt strikes
    this.fig.yamatoRest = g.moveset === 'yamato' && !cutting;
    // weapons follow DMC's animated mount joints in clips that animate them (Red Queen bank:
    // combos, battle idle, strafes, follow-throughs; Blue Rose bank: shooting). Common-bank
    // locomotion leaves them meaningless, so the KOTOR hand grip is used there.
    this.fig.swordActive = SWORD_BANKS.has(this.curBank);
    this.fig.gunActive = GUN_BANKS.has(this.curBank) || !!this.ovShot || this.aimStance;
    this.fig.offhandSword = !!(this.def && this.def.offhand) && this.fig.swordActive; // Yamato A1-2 backhand
    // weapon-drawn walk / run (not a cut): Yamato stays sheathed (saber off) while walking
    this.fig.locoDrawn = !this.action && /Battle$/.test(this.loco || '');
    // walking / running: blade carried level (stick.js levelBlade)
    this.fig.carry = !this.action && this.onGround && /^(walk|run)/.test(this.loco || '');

    this.anim.update(dt);
    this.applyRootMotion();
    this.physics(dt);

    // walkable area (arena circle or KOTOR walkmesh)
    g.world.constrain(this.pos, this.prev);

    this.fig.group.rotation.y = this.yaw;
    this.fig.update(this.anim);
    this.updateShield(dt);
    // move readout (diagnosing combos): current move + progress, last buffered press
    const dbg = this.action ? `${this.action} ${Math.round(this.anim.progress * 100)}%` + (this.buffer ? ` · queued ${this.buffer.n}` : '') : '';
    if (dbg !== this._dbg) { this._dbg = dbg; const el = this._dbgEl || (this._dbgEl = document.getElementById('dbgMove')); if (el) el.textContent = dbg; }
  }

  setForm(f, announce = false) {
    this.form = FORMS[f] ? f : 'soresu';
    const F = FORMS[this.form], el = document.getElementById('form');
    if (el) { el.textContent = F.name; el.style.color = F.color; }
    this.fig?.setTomboy?.(!!F.tomboy); // Djem So = Tomboy: the blade's scanline heat glow
    this.game.hudExceed?.(F.tomboy ? 0 : this.exceed || 0); // gauge hidden in Djem So (no Force Charge)
    if (announce) { this.game.popup(F.name.toUpperCase()); this.game.audio.sfx('sabClash', 0.4, 1.2, 0); }
  }
  get formDef() { return FORMS[this.form] || FORMS.soresu; }
  // damage multiplier for the current form (air hits get Ataru's bonus)
  dmgMul(def) { const F = this.formDef; return F.dealt * (def && def.air ? F.air : 1); }

  updateShield(dt) {
    // alwaysGuard (Niman, user): the force field stays up the whole time lock-on is held, even mid-move
    this.shielding = !!this.lockHeld && !this.dead && (this.formDef.alwaysGuard || (!this.action && !this.ovShot));
    this.shieldW += ((this.shielding ? 1 : 0) - this.shieldW) * Math.min(1, dt * 14);
    const s = this.shield;
    s.visible = this.shieldW > 0.02;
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
  blocks(dir) {
    // Yamato sword shield up: bolts are cut down from every side
    if (this.swordShield && this.swordShield.up) { this.swordShield.pulse(); return true; }
    const f = this.facing();
    const front = dir.x * f.x + dir.z * f.z <= -0.3; // bolt coming at the player's front
    const guard = this.shielding && this.shieldW >= 0.5;
    let ok = false;
    if (guard && (front || this.formDef.guardAll)) ok = true;
    else if (this.form === 'shien' && front && this.action && this.def.kind === 'melee') ok = true;
    if (!ok) return false;
    if (guard) this.shield.userData.pulse = 1;
    return true;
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

    if (this.lockHeld) {
      if (this.locked) this.faceToward(this.locked.pos, TUNING.turnRate * dt);
      if (mag > 0.15) {
        this.pos.addScaledVector(dir, TUNING.strafeSpeed * dt); // |dir| = stick magnitude
        const c = this.command() || 'fwd';
        const name = { fwd: 'strafeF', back: 'strafeB', left: 'strafeL', right: 'strafeR' }[c];
        this.playLoco(name, 0.6 + 0.6 * mag);
      } else this.playLoco('battleIdle');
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
    // a back / back-forward input that starts something uses up the back press (see _backT)
    if (b.cmd === 'back' || b.cmd === 'backFwd') { this._backT = -9; this._backUsed = true; }
    // back-forward counts as forward for everything but the ground melee move
    const cmd = b.cmd === 'backFwd' && (b.n !== 'melee' || air) ? 'fwd' : b.cmd;
    switch (b.n) {
      case 'melee':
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
        // on the ground and moving: shoot with the arm only, keep running / strafing
        if (!air && !this.action && this.moveDir.length() > 0.15) return this.startOverlayShot();
        return this.startAction(air ? 'shootAir' : 'shoot');
      case 'charge': {
        if (!((air && this.startAction('chargeShotAir')) || this.startAction('chargeShot'))) return false;
        // charge level 1-3 scales the shot
        const lv = b.level || 1;
        this.chargeLv = lv;
        // the DMC5 charge-shot clip hops the feet off the ground with the recoil: plant the legs
        // in the battle idle stance on the ground
        if (!air) {
          const ib = g.bindings.battleIdle || g.bindings.idle;
          const ic = ib && g.lib.get(ib.bank, ib.clip);
          if (ic && this.anim.playOverlay(ic, LOWER_BODY, 0.06, true, true)) this.anim.ov.legs = true;
        }
        this.def = { ...this.def, dmg: this.def.dmg * CHARGE_MUL[lv], push: this.def.push * (0.8 + 0.2 * lv), name: 'Charge Shot ' + 'I'.repeat(lv) };
        g.onPlayerAction(this.action, this.def);
        return true;
      }
      case 'devil': {
        // lock-on + B = Snatch in every style (DMC4 Nero: lock + B), grappling hook as a soldier,
        // Force pull as a Jedi. Exception: Dante / Yamato lock-on + forward + B on a far target =
        // Air Trick. Without lock-on, B per style: Dante Trickster, Yamato Trick (dashes, no Force
        // needed), Nero Force Lightning, Force Edge Force Push.
        const trickStyle = g.moveset === 'dante' || g.moveset === 'yamato';
        // Dante, lock-on + B: back, forward = Dance Macabre (user: DMC's motion; plain forward
        // no longer does it), else Ground Trick (in the air: Air Trick). b.cmd, not cmd: cmd
        // turns back-forward into forward for every button but melee
        // V (Niman), lock-on + B: Final Attack, the cane finisher (lock, back-forward + Y is Hedgehog)
        if (b.lock && g.moveset === 'niman' && !air) return this.startAction('backFwd');
        if (b.lock && g.moveset === 'dante' && this.locked) {
          if (air) return this.startAction('airTrick');
          if (b.cmd === 'backFwd' && this.startAction('danceM1')) return true;
          return this.startAction('groundTrick');
        }
        if (b.lock) {
          const lt = this.locked;
          if (trickStyle && cmd === 'fwd' && lt && Math.hypot(lt.pos.x - this.pos.x, lt.pos.z - this.pos.z) > 5) return this.startAction('airTrick');
          if (this.startAction('snatch')) return true;
          console.warn('Snatch clip missing: instant snatch');
          this.snatchNow();
          return true;
        }
        if (trickStyle) {
          if (air) return false;
          const c = this.command() || (this.moveDir.length() > 0.3 ? 'fwd' : 'back');
          return this.startAction({ fwd: 'trickF', back: 'trickB', left: 'trickL', right: 'trickR' }[c]);
        }
        // stages before Dantooine: not a Jedi yet, no Force powers
        if (!g.powers) return false;
        if (g.moveset === 'nero') return !!((air && this.startAction('overtureAir')) || this.startAction('overture'));
        return !!((air && this.startAction('forcePushAir')) || this.startAction('forcePush'));
      }
      case 'jump':
        if (air) {
          const e = g.enemyNear(this.pos, 2.2, 2.2);
          if (e) { // enemy step
            this.endAction();
            this.vel.set(0, TUNING.jumpVel, 0);
            this.playAnim('jump', { blend: 0.05, start: 6 });
            this.loco = 'air';
            g.addStyle(45, 'Enemy Step');
            g.popup('ENEMY STEP');
            return true;
          }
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
    const want = !!this.locked && !this.action && !this.ovShot && this.onGround && !this.fig.noGun;
    const a = this.anim;
    if (want) {
      if (!a.ov || !a.ov.aim) {
        const b = this.game.bindings.lockAim || this.game.bindings.shoot;
        const clip = b && this.game.lib.get(b.bank, b.clip);
        if (clip && a.playOverlay(clip, this.game.moveset === 'dante' ? BOTH_ARMS : GUN_ARM, 0.12, true)) a.ov.aim = true;
      }
    } else if (a.ov && a.ov.aim && !a.ov.ending) a.releaseOverlay();
    this.aimStance = want;
  }

  startOverlayShot(def = ACTIONS.shoot) {
    // gun cooldown (Blue Rose, rifle burst): walking shots can't skip the pause between shots
    if (def.cooldown && this.game.time < (this.gunReadyT || 0)) return false;
    const b = this.game.bindings.shoot;
    const clip = b && this.game.lib.get(b.bank, b.clip);
    if (!clip || !this.anim.playOverlay(clip, this.game.moveset === 'dante' ? BOTH_ARMS : GUN_ARM)) return false;
    this.ovShot = { def, fired: 0 };
    if (def.cooldown) this.gunReadyT = this.game.time + def.cooldown;
    if (def === ACTIONS.shoot) this.game.onPlayerAction('shoot', ACTIONS.shoot);
    return true;
  }

  updateOverlayShot() {
    const s = this.ovShot;
    if (!s) return;
    if (!this.anim.ov) { this.ovShot = null; return; }
    const pr = this.anim.overlayProgress;
    while (s.fired < s.def.shots.length && pr >= s.def.shots[s.fired]) { this.fireGun(s.def, !!this.locked); s.fired++; }
    // another shot can be queued once the first two are out
    if (pr >= s.def.cancel && this.buffer && this.buffer.n === 'gun' && !this.action) {
      this.buffer = null;
      if (this.moveDir.length() > 0.15) this.startOverlayShot();
    }
  }

  startAction(name) {
    // Djem So form = the Tomboy moveset: its clips and timings over Nero's defs
    // Shii-Cho form = Dante's crowd moves (Prop, Shredder, saber throw) over his defs
    const tb = this.formDef.tomboy && this.game.moveset === 'nero' ? TOMBOY_ACTIONS[name]
      : this.formDef.shiicho && this.game.moveset === 'dante' ? SHIICHO_ACTIONS[name] : null;
    const base = tb ? { ...(ACTIONS[name] || {}), ...tb } : ACTIONS[name];
    if (!base) return false;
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
        def.dmg = (def.dmg || 0) * (1 + (TUNING.exceedDmgMul - 1) * spent);
        def.push = (def.push || 0) * (1 + 0.25 * (spent - 1));
        def.exceed = true;
        def.exLv = spent;
        def.name = (this.game.powers ? 'Force ' : 'Charged ') + (def.name || 'Slash').replace(/^EX /, '') + (spent > 1 ? ' ' + 'I'.repeat(spent) : '');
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
    } else ok = this.playAnim(def.anim, { loop: false, blend: def.blend ?? 0.06 }); // def.blend: longer cross-fade (Dance Macabre pieces)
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
    this.hitSet.clear();
    this.hitWindow = -1;
    this.firedShots = 0;
    this._lungeDone = false; // def.lunge (Tomboy Streak): aim at the lock-on or the enemy ahead
    this._lungeT = def.lunge ? (this.locked || g.pickTarget(this.pos, this.facing(), 14, 0.3)) : null;
    this.wavesFired = 0;   // def.waves (Drive) fired so far
    this.fxDone = false;   // def.fx (Void Slash) played
    this.thrownDone = false; // def.throwAt (Shii-Cho saber throw) done
    this.holdStart = g.time;               // Drive readied pose: how long Y has been held
    if (def.driveStart) this.driveLv = 0;  // Drive charge level (0-2), carried into the cut / Over Drive
    this.devilStage = 0;
    this.buffer = null;
    this.loco = '';
    if (def.kind === 'evade' || def.iframes) this.iframes = def.iframes; // (+ Dance Macabre's dash)
    if (def.iframesAll) this.iframes = 1.2;
    // Rapid Slash: dash through the target to a point past it (or straight ahead)
    if (def.through && !this.dashTo) {
      const t = this.locked || g.pickTarget(this.pos, this.facing(), 12, 0.3);
      if (t) this.faceToward(t.pos);
      const ff = this.facing(), d = t ? Math.hypot(t.pos.x - this.pos.x, t.pos.z - this.pos.z) : 0;
      const len = Math.min(13, Math.max(6, d + 3));
      this.dashFrom = this.pos.clone();
      this._dashZig = !!def.zigzag; // Yamato Rapid Slash: zig-zag cuts along the path at the end
      this.dashTo = new THREE.Vector3(this.pos.x + ff.x * len, this.pos.y, this.pos.z + ff.z * len);
    }

    // magnetism: snap facing toward the locked or nearest enemy in range
    if (def.magnet) {
      const t = this.locked || g.pickTarget(this.pos, this.facing(), def.magnet, -0.2);
      if (t) this.faceToward(t.pos);
    } else if ((def.kind === 'gun' || def.kind === 'devil') && this.locked) this.faceToward(this.locked.pos);

    if (def.air) {
      this.vel.x = this.vel.z = 0;
      this.vel.y = Math.max(this.vel.y, def.hover ?? 0);
    }
    if (def.teleport && def.ground) {
      // Ground Trick: appear on the ground right in front of the locked target, facing it
      const t = this.locked;
      if (t) {
        g.fx.flash(this.pos.clone().setY(this.pos.y + 1), 0xff4040, 0.35);
        _v.subVectors(this.pos, t.pos).setY(0);
        if (_v.lengthSq() < 1e-4) _v.set(0, 0, 1);
        _v.normalize();
        this.pos.set(t.pos.x + _v.x * 1.4, t.pos.y, t.pos.z + _v.z * 1.4);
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
        this.pos.set(t.pos.x + _v.x * 1.2, t.pos.y + 2.4, t.pos.z + _v.z * 1.2);
        this.prev.copy(this.pos);
        this.faceToward(t.pos);
        g.fx.flash(this.pos, 0xff4040, 0.4);
      }
      this.onGround = false;
      this.vel.set(0, 1.5, 0);
    }
    if (def.dive) {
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
    g.onPlayerAction(name, def);
    return true;
  }

  endAction() {
    if (this.grabbed) { this.grabbed.release(); this.grabbed = null; }
    if (this.anim.ov && this.anim.ov.legs) this.anim.releaseOverlay();
    this.action = null;
    this.def = null;
    this.loco = '';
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

  updateAction() {
    this.rampSwing();
    const g = this.game, def = this.def, pr = this.anim.progress;

    // Drive readied (Y still held after the wind-up): hold the pose, charge up to 2 levels (one
    // per 0.5 s, the blade flashing brighter), cut when Y is let go (or after 1.6 s)
    if (def.chargeHold) {
      const held = g.time - (this.holdStart || g.time);
      const lv = Math.min(2, Math.floor(held / 0.5));
      if (lv > (this.driveLv || 0)) {
        this.driveLv = lv;
        const hp = this.fig.handPos?.('sword') || this.pos.clone().setY(this.pos.y + 1.3);
        g.fx.flash(hp, 0xff4a30, 0.25 + 0.12 * lv);
        g.fx.sparks?.(hp, 0xff6a40, 6 + 4 * lv, 3, 0.14);
        g.audio.sfx('parryBlast', 0.35, 1.2 + 0.2 * lv, 0);
      }
      if (!(this.input && this.input.down('melee')) || held > 1.6) this.startAction(def.then);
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
            g.audio.sfx(big ? 'swingBig' : 'swing', 0.8);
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
      while (this.wavesFired < def.waves.length && pr >= def.waves[this.wavesFired][0]) { this.fireWave(def, def.waves[this.wavesFired][1]); this.wavesFired++; }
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

    // High Roller: still holding melee late in the swing = jump up after the enemy
    if (def.follow && pr >= def.followAt && this.input && this.input.down('melee')) {
      if (this.startAction(def.follow)) return;
    }

    const b = this.buffer && g.time - this.buffer.t <= TUNING.bufferTime ? this.buffer : null;
    // cancel >= 1 = uncancellable (Streak / Stinger): progress reaches 1 as the clip ends, which
    // would otherwise let a buffered press jump in ahead of the `then` follow-up
    if (def.cancel < 1 && pr >= def.cancel && b) {
      this.buffer = null;
      const sameGround = !!def.air === !this.onGround;
      // (nextAnyCmd: Over Drive goes on even with the stick still held)
      if (b.n === 'melee' && (def.next || def.pauseNext) && (!b.cmd || def.nextAnyCmd) && sameGround) {
        // pressed after a pause (late in this move) = the pause-combo branch
        const paused = def.pauseNext && def.pauseAt !== undefined && b.act === this.action && b.pr >= def.pauseAt;
        if (paused && this.startAction(def.pauseNext)) return;
        if (def.next && this.startAction(def.next)) return;
      }
      if (this.startFromInput(b)) return;
    }
    // dives last until they land (land() ends them), however short their clip
    if (!def.dive && (pr >= def.end || this.anim.finished)) {
      // multi-clip moves (e.g. Streak: dash start -> lunge slash); thenHeld: the button is still
      // held (Drive wind-up -> readied pose)
      const nxt = def.thenHeld && this.input && this.input.down('melee') ? def.thenHeld : def.then;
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
    const seg = (a, b, last) => this.game.fx.dashTrail(a.clone().setY(a.y + 1.1), b.clone().setY(b.y + 1.1), !last);
    if (def && def.trail) {
      if (this._trailDef !== def) { this._trailDef = def; this._trailFrom = this.pos.clone(); }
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
      this.game.world.constrain(this.pos, _w.set(px, this.pos.y, pz));
      if (k >= 1) this.zip = null;
    }
    if (!this.dashTo) return;
    const done = () => {
      this.game.fx.dashTrail(this.dashFrom.clone().setY(this.dashFrom.y + 1.1), this.pos.clone().setY(this.pos.y + 1.1));
      if (this._dashZig) this.game.fx.zigzagCuts?.(this.dashFrom.clone().setY(this.dashFrom.y + 1.1), this.pos.clone().setY(this.pos.y + 1.1));
      this._dashZig = false;
      this.dashTo = null;
    };
    if (!this.def || !this.def.through) { done(); return; }
    _w.set(this.dashTo.x - this.pos.x, 0, this.dashTo.z - this.pos.z);
    const d = _w.length(), step = Math.min(d, 26 * dt);
    if (d < 0.05) { done(); return; }
    const px = this.pos.x, pz = this.pos.z;
    this.pos.x += (_w.x / d) * step;
    this.pos.z += (_w.z / d) * step;
    this.game.world.constrain(this.pos, this.prev);
    if (Math.hypot(this.pos.x - px, this.pos.z - pz) < step * 0.3) done(); // wall
  }

  // combo spacing: during melee moves, enemies that end up inside Revan or behind him (lunging
  // into him, root motion carrying him past them) are eased back to a spot in front, so the combo
  // keeps connecting instead of passing through them
  keepInFront(dt) {
    const g = this.game, f = this.facing();
    const k = 1 - Math.exp(-dt * 18);
    for (const e of g.enemies) {
      if (!e.hittable || e.grabbedBy || e.pull || (e.cfg && e.cfg.ally)) continue;
      const dx = e.pos.x - this.pos.x, dz = e.pos.z - this.pos.z;
      if (Math.abs(e.pos.y - this.pos.y) > 1.7) continue;
      const d = Math.hypot(dx, dz);
      const minD = 0.9 + ((e.cfg && e.cfg.radius) || 0.4);
      if (d > minD + 0.6) continue;
      const along = dx * f.x + dz * f.z;       // distance in front (negative = behind)
      if (d >= minD && along > 0.3 * d) continue; // already in front, not overlapping
      // target spot: in front at minD, keeping a little of the enemy's sideways offset
      const side = -dx * f.z + dz * f.x;         // lateral offset (right of facing)
      const sx = THREE.MathUtils.clamp(side, -0.6, 0.6);
      const fwd = Math.sqrt(Math.max(0.01, minD * minD - sx * sx));
      _w.set(this.pos.x + f.x * fwd - f.z * sx, e.pos.y, this.pos.z + f.z * fwd + f.x * sx);
      const px = e.pos.x, pz = e.pos.z;
      e.pos.x += (_w.x - e.pos.x) * k;
      e.pos.z += (_w.z - e.pos.z) * k;
      g.world.constrain(e.pos, _v.set(px, e.pos.y, pz));
    }
  }

  meleeHits(def) {
    const g = this.game, f = this.facing();
    for (const e of g.enemies) {
      if (!e.hittable || this.hitSet.has(e)) continue;
      _v.subVectors(e.pos, this.pos);
      const dy = e.pos.y - this.pos.y;
      _v.y = 0;
      const d = _v.length();
      const wide = this.formDef.wide; // Shii-Cho: sweeping swings, longer and wider
      if (d > def.range + 0.4 + (wide ? 0.6 : 0)) continue;
      if (Math.abs(dy) > (def.air ? 2.4 : 1.7)) continue;
      if (d > 1.2 && _v.dot(f) / d < (wide ? Math.min(def.arc ?? 0, -0.35) : def.arc ?? 0)) continue; // point-blank: any angle connects
      this.hitSet.add(e);
      const dir = d > 0.01 ? _w.copy(_v).divideScalar(d) : _w.copy(f);
      let dmg = def.dmg * this.dmgMul(def);
      // V's Final Attack (def.execute): an enemy at or below that share of its health is finished
      // outright; a boss takes x3 instead
      if (def.execute && e.maxHp && e.hp <= e.maxHp * def.execute) {
        dmg = 'poise' in e ? dmg * 3 : e.hp + 1; // duelists / bosses (boss.js Fighter): x3
        g.popup?.('FINISH');
        g.addStyle(60, 'Final Attack');
        g.fx.heavySlash?.(e.chestPos(new THREE.Vector3()), 0x9a7cff);
        g.shake(0.35);
      }
      e.takeHit({ dmg, dir, push: def.push || 0, launch: def.launch || 0, juggle: def.juggle, stun: 0.7 });
      this.lastHitTime = g.time;
      g.onHit(e, def, !!def.exceed);
      this.disarm(e);
      if (def.exceed) g.fx.exceedBurst?.(e.chestPos(new THREE.Vector3()), 1 + 0.35 * (def.exLv || 1), def.exLv || 1); // Force move hit: shock of light
      if (def.air) this.vel.y = Math.max(this.vel.y, def.hover || 0);
    }
  }

  // Vergil's Summoned Swords: three spectral blades fly at the target (or straight ahead). No body
  // animation (DMC5 has none either): usable mid-combo and on the move. Tiny damage; keeps a
  // juggle up and flinches gunmen out of their aim.
  summonSwords() {
    const g = this.game;
    if ((this.swordCd || 0) > g.time) return false;
    this.swordCd = g.time + 0.3;
    for (let i = 0; i < 3; i++) (this.swordQ ||= []).push({ at: g.time + i * 0.07, side: (i - 1) * 0.45 });
    g.onPlayerAction('summon', SUMMON);
    return true;
  }

  // Drive / Over Drive wave (specials.js): Dante's red, Force Edge's blue
  fireWave(def, size = 1) {
    const g = this.game, f = this.facing();
    const from = new THREE.Vector3(this.pos.x + f.x * 0.8, this.pos.y, this.pos.z + f.z * 0.8);
    const color = g.moveset === 'dante' ? 0xff4a30 : 0x6fb0ff;
    if (g.moveset === 'dante' && !this.formDef.shiicho) size *= 1 + 0.3 * (this.driveLv || 0); // (Shii-Cho's Drive has no readied charge) // readied Drive: bigger waves
    const dmg = (def.waveDmg || 12) * size * this.dmgMul(def) * (def.exceed ? TUNING.exceedDmgMul : 1);
    (this.waves ||= []).push(new DriveWave(g, from, f, { dmg, size, color, name: def.name, push: 3 + 2 * size }));
    g.audio.sfx('swingBig', 0.7, 1.15 - 0.1 * size);
    g.shake?.(0.08 * size);
  }
  // Dante, hold B: Spiral Swords for 10 s. A Jedi gets spinning Force swords; a soldier (no Force
  // powers yet) gets attack drones instead
  summonSpiral() {
    const g = this.game;
    if (this.spiral && !this.spiral.dead) return;
    this.spiral = new SpiralSwords(g, this, g.powers ? 'force' : 'drone');
    g.onPlayerAction('spiral', { name: g.powers ? 'Spiral Swords' : 'Attack Drones' });
    g.audio.sfx(g.powers ? 'sabSwing' : 'blastPower', 0.6, 0.9);
  }
  // Shii-Cho saber throw (def.throwAt): the blade leaves the hand for the target (specials.js)
  throwSaber() {
    const g = this.game;
    const t = this.locked && this.locked.hittable ? this.locked : g.pickTarget(this.pos, this.facing(), 12, 0.4);
    if (t) this.faceToward(t.pos);
    const saber = !!this.fig.k?.swordMain?.userData.blades?.length;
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
  // The gesture plays on the arms only (anim overlay, cut short at endAt), so walking, running and
  // strafing go on. Hold the button V_CHARGE s for the charged version. Effects: familiars.js
  // (unseen saber cuts, Force lightning; no familiars shown, user).
  vLater(delay, fn) { (this.vEvents ||= []).push({ at: this.game.time + delay, fn }); }
  updateNimanInput(input, cmd) {
    const g = this.game, h = (this.vHold ||= {});
    const busy = this.dead || this.action === 'hurt' || this.action === 'knockdown';
    for (const n of ['melee', 'gun']) {
      if (input.pressed(n)) { h[n] = g.time; h[n + 'Cue'] = false; }
      if (h[n] == null) continue;
      const k = Math.min(1, (g.time - h[n]) / V_CHARGE);
      if (input.down(n)) {
        this.fig.setGunGlow?.(k * 0.8);
        // charging (user: grander electricity): arcs crackle round the hand, faster as it fills
        if (k > 0.25 && g.time >= (this._vArcT || 0)) {
          this._vArcT = g.time + (k >= 1 ? 0.04 : 0.1 - 0.05 * k);
          const hp = this.fig.bonePos(NERO_BONES.lHand, new THREE.Vector3());
          const r = 0.25 + 0.5 * k, end = hp.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2 * r, (Math.random() - 0.3) * 2 * r, (Math.random() - 0.5) * 2 * r));
          if (g.powers) g.fx.lightning(hp, end); else g.fx.tracer(hp, end, 0xff6a3a);
        }
        if (k >= 1 && !h[n + 'Cue']) { // charged: a shock burst at the hand and a ping
          h[n + 'Cue'] = true;
          shockBurst(g, this, this.fig.bonePos(NERO_BONES.lHand, new THREE.Vector3()), 0.5);
          g.audio.sfx('sabClash', 0.4, 1.7, 0);
          g.audio.sfx('blastPower', 0.4, 1.6);
        }
        continue;
      }
      // released
      const charged = k >= 1;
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
    const t = this.locked && this.locked.hittable ? this.locked : g.pickTarget(this.pos, this.facing(), 18, 0.3);
    if (t && this.moveDir.length() < 0.15 && !this.action) this.faceToward(t.pos); // standing: turn to it
    let key, move;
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
      key = { charged: 'combo3', air: 'vAirCmd', pierce: 'vSpike', hedgehog: 'combo3', launch: 'vLaunch', slash: 'combo1', slash2: 'combo2', spin: 'combo3' }[move];
      this.vBusyT = g.time + phantomCuts(g, this, t, move);
      g.onPlayerAction('vCut', { name: CUTS[move].name });
    } else {
      key = air ? 'vGriffonAir' : 'vGriffon';
      const hand = () => this.fig.bonePos(NERO_BONES.lHand, new THREE.Vector3());
      // lock-on + forward + X: Griffon's strike, a lightning line through the target (user)
      const strike = !charged && this.lockHeld && (cmd === 'fwd' || cmd === 'backFwd');
      const fn = charged ? chainLightning : strike ? griffonStrike : lightningVolley;
      this.vLater(0.08, () => fn(g, this, t, hand));
      this.vGunBusyT = g.time + (charged ? 0.8 : strike ? 0.7 : 0.4);
      g.onPlayerAction('vBolt', { name: charged ? 'Chain Lightning' : strike ? 'Griffon Strike' : 'Force Lightning' });
    }
    if (air) this.vel.y = Math.max(this.vel.y, 2.5); // a little hang time, like an aerial rave
    this.vGesture(key);
  }
  // V's command gesture on the arms only: just its pointing part (0.35 of the clip), sped up
  vGesture(key) {
    if (this.action) return; // a full-body move (Final Attack) owns the arms
    const b = this.game.bindings[key];
    const clip = b && this.game.lib.get(b.bank, b.clip);
    if (!clip || !this.anim.playOverlay(clip, BOTH_ARMS, 0.1)) return;
    this.anim.ov.endAt = clip.last * 0.35;
    this.anim.ov.speed = 1.5;
  }
  // hold B: Force Storm (no Nightmare shown): slam + lightning strikes around the target
  summonNightmare() {
    const g = this.game, f = this.facing();
    const t = this.locked && this.locked.hittable ? this.locked : g.pickTarget(this.pos, f, 18, 0.3);
    const at = t ? t.pos.clone() : this.pos.clone().addScaledVector(f, 4);
    this.storm = new ForceStorm(g, this, at);
    this.nightmareReadyT = g.time + NIGHTMARE_CD;
    this.vGesture('vNightmare');
    g.onPlayerAction('nightmare', { name: g.powers ? 'Force Storm' : 'Orbital Strike' });
  }
  updateSpecials(dt) {
    // Niman: timed hits (vLater) and the storm; both end with the style
    const v = this.game.moveset === 'niman';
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
    if (this.storm) {
      if (!v || this.storm.dead) this.storm = null;
      else this.storm.update(dt);
    }
    if (this.thrown) {
      if (!this.thrown.dead) this.thrown.update(dt);
      if (this.thrown.dead) { this.thrown = null; this.fig.swordThrown = false; }
    }
    if (this.waves && this.waves.length) {
      for (const w of this.waves) w.update(dt);
      this.waves = this.waves.filter((w) => !w.dead);
    }
    if (this.spiral && !this.spiral.dead) this.spiral.update(dt);
    if (this.swordShield && !this.swordShield.dead) this.swordShield.update(dt);
  }

  updateSwords() {
    const g = this.game, q = this.swordQ;
    if (!q || !q.length) return;
    while (q.length && q[0].at <= g.time) {
      const s = q.shift(), f = this.facing();
      const t = this.locked || g.pickTarget(this.pos, f, 25, 0.6);
      const from = new THREE.Vector3(this.pos.x - f.z * s.side, this.pos.y + 2.1 + Math.abs(s.side) * 0.3, this.pos.z + f.x * s.side);
      const end = new THREE.Vector3();
      if (t && t.hittable) {
        t.chestPos(end);
        _v.subVectors(t.pos, this.pos).setY(0).normalize();
        t.takeHit({ dmg: SUMMON.dmg * this.dmgMul(SUMMON), dir: _v, push: SUMMON.push, juggle: SUMMON.juggle, stun: 0.3, gun: true });
        g.onHit(t, SUMMON, false);
      } else end.copy(from).addScaledVector(f, 25);
      g.fx.spectralBlade(from, end);
      g.audio.sfx('sabSwing', 0.35, 1.5, 0);
    }
  }

  fireGun(def, face = true) {
    const g = this.game, f = this.facing();
    // Nero's charge shot: a slow homing energy blob instead of an instant bolt (main.js Blob)
    if ((this.action === 'chargeShot' || this.action === 'chargeShotAir') && g.fireBlob) {
      const t = this.locked || g.pickTarget(this.pos, f, 30, 0.75);
      if (t && face) this.faceToward(t.pos);
      const muzzle = this.fig.bonePos(NERO_BONES.gunMount, new THREE.Vector3());
      g.fireBlob(muzzle, this.facing().clone(), t, { ...def, dmg: def.dmg * this.dmgMul(def) }, this.chargeLv || 1);
      g.audio.sfx('blastPower', 0.8, 0.7);
      return;
    }
    // Nero's regular Blue Rose shot: a small fast energy blob (charge shot = the big one)
    if (g.moveset === 'nero' && def.name === 'Blue Rose' && g.fireBlob) {
      const t = this.locked || g.pickTarget(this.pos, f, 30, 0.75);
      if (t && face) this.faceToward(t.pos);
      const muzzle = this.fig.bonePos(NERO_BONES.gunMount, new THREE.Vector3());
      g.fireBlob(muzzle, this.facing().clone(), t, { ...def, dmg: def.dmg * this.dmgMul(def) }, 0);
      g.audio.sfx('blastPower', 0.6, 1.2);
      g.fx.flash(muzzle, 0x8fc8ff, 0.2);
      return;
    }
    const t = this.locked || g.pickTarget(this.pos, f, 30, 0.75);
    const muzzle = this.fig.bonePos(NERO_BONES.gunMount, new THREE.Vector3());
    const end = new THREE.Vector3();
    g.audio.sfx((def.dmg || 0) >= 10 ? 'blastPower' : 'blast', 0.7);
    if (t) {
      if (face) this.faceToward(t.pos);
      t.chestPos(end);
      _v.subVectors(t.pos, this.pos).setY(0).normalize();
      t.takeHit({ dmg: def.dmg * this.dmgMul(def), dir: _v, push: def.push || 0.2, juggle: def.juggle, stun: 0.25, gun: true });
      g.onHit(t, def, false);
    } else {
      end.copy(muzzle).addScaledVector(f, 30);
    }
    g.fx.tracer(muzzle, end);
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
      _h.subVectors(e.pos, this.pos);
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
    e.takeHit({ dmg, dir, push: stun > 1 ? def.push : 0.3, stun });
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
      const ff = this.facing();
      const dest = new THREE.Vector3(this.pos.x + ff.x * 1.5, this.onGround ? this.groundY + Math.max(0, (t.pos.y - this.groundY) * 0.3) : this.pos.y, this.pos.z + ff.z * 1.5);
      if (g.powers) g.fx.forceSnatch(hand, t.chestPos(new THREE.Vector3()));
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
      if (g.powers) g.fx.forceSnatch(hand, to); else g.fx.grapple(hand, to);
    }
  }

  devilUpdate(def, pr) {
    const g = this.game, f = this.facing();
    if (this.action === 'overture' || this.action === 'overtureAir') {
      const hand = () => this.fig.bonePos(NERO_BONES.rHand, new THREE.Vector3());
      if (this.devilStage === 0 && pr >= def.fireAt) {
        this.devilStage = 1;
        // up to 3 targets in a cone in front (the locked one first)
        const list = [];
        if (this.locked && this.locked.hittable) list.push(this.locked);
        for (const e of g.enemies) {
          if (list.length >= 3) break;
          if (!e.hittable || list.includes(e)) continue;
          _v.subVectors(e.pos, this.pos); _v.y = 0;
          const d = _v.length();
          if (d < def.range && (d < 1 || _v.dot(f) / d > 0.5)) list.push(e);
        }
        this.zap = { targets: list, start: g.time, t: 0, ticks: 0 };
        if (list[0]) this.faceToward(list[0].pos);
        g.audio.sfx('blastPower', 0.8, 0.6);
        g.audio.sfx('sabClash', 0.6, 0.7);
        g.shake(0.25);
        for (const e of list) this.zapHit(e, def, def.dmg, 1.3);
        if (!list.length) g.fx.lightning(hand(), hand().addScaledVector(f, 6));
      }
      // keep the lightning crackling for ~0.5 s, two more small jolts
      const z = this.zap;
      if (this.devilStage === 1 && z) {
        z.t = g.time - z.start;
        const h = hand();
        for (const e of z.targets) if (!e.removed) g.fx.lightning(h, e.chestPos(new THREE.Vector3()));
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
    if (this.action === 'buster') {
      if (this.devilStage === 0 && pr >= def.grabAt) {
        this.devilStage = 1;
        const t = g.enemyNear(this.pos, TUNING.busterRange * 1.4, 2.0);
        if (t) { this.grabbed = t; t.grab(this); this.faceToward(t.pos); }
        else { this.endAction(); return; }
      }
      if (this.devilStage === 1 && pr >= def.slamAt) {
        this.devilStage = 2;
        const e = this.grabbed;
        this.grabbed = null;
        if (e) {
          e.release();
          e.takeHit({ dmg: def.dmg, dir: this.facing().clone(), push: def.push, launch: def.launch, stun: 1.4 });
          this.lastHitTime = g.time;
          g.onHit(e, def, false, true);
          g.shake(0.4);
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
    this.pos.x += (x * c + z * sn) * s;
    this.pos.z += (-x * sn + z * c) * s;
  }

  physics(dt) {
    const def = this.def;
    const gy = this.game.world.groundAt(this.pos.x, this.pos.z, this.pos.y);
    if (gy !== null) this.groundY = gy;
    if (!this.onGround) {
      let grav = TUNING.gravity;
      if (def && def.air && !def.dive) grav *= 0.35;
      if (def && def.kind === 'gun') grav *= 0.5;
      if (this.grabbed) grav *= 0.25;
      this.vel.y -= grav * dt;
      this.pos.addScaledVector(this.vel, dt);
      if (this.pos.y <= this.groundY) { this.pos.y = this.groundY; this.land(); }
    } else if (this.pos.y > this.groundY + 0.35) {
      this.onGround = false; // walked off a ledge
    } else {
      this.pos.y = this.groundY; // follow floors, steps and ramps
    }
  }

  land() {
    const g = this.game, def = this.def;
    this.onGround = true;
    this.vel.set(0, 0, 0);
    if (def && def.dive) {
      for (const e of g.enemies) {
        if (!e.hittable || def.landHit === false) continue;
        _h.subVectors(e.pos, this.pos).setY(0);
        const d = _h.length();
        if (d > def.range || e.pos.y - this.pos.y > 3) continue; // wide landing blast: dives rarely land dead on
        e.takeHit({ dmg: def.dmg, dir: d > 0.01 ? _h.divideScalar(d).clone() : this.facing().clone(), push: def.push, launch: def.launch, stun: 1 });
        g.onHit(e, def, false);
      }
      // Djem So (Tomboy) is the exception (user): the landing sends a shockwave over the ground
      // that also hits everyone out to 5.5 m who the blade itself missed, and lifts them
      if (this.formDef.tomboy && g.moveset === 'nero') {
        g.fx.groundQuake(this.pos, 0xff8a30, 5.5);
        for (const e of g.enemies) {
          if (!e.hittable) continue;
          _h.subVectors(e.pos, this.pos).setY(0);
          const d = _h.length();
          if (d <= def.range || d > 5.5 || Math.abs(e.pos.y - this.pos.y) > 2) continue;
          e.takeHit({ dmg: def.dmg * 0.5 * this.dmgMul(def), dir: d > 0.01 ? _h.divideScalar(d).clone() : this.facing().clone(), push: 6, launch: 4, stun: 1 });
          g.onHit(e, { ...def, name: 'Tomboy Quake', tomboyFx: false }, false);
        }
        this.fig.tomboyFlare?.(1.5);
        g.audio.sfx('blastPower', 1, 0.5);
        g.hitstop = Math.max(g.hitstop || 0, 0.12);
        g.shake(0.6);
      } else g.shake(0.35); // (no shockwave ring for the other styles: removed on request)
      this.endAction();
      if (def.land) this.startAction(def.land); // DMC5 landing recovery clip
    } else if (def && (def.air || def.kind === 'gun')) {
      this.endAction();
    }
    this.loco = '';
  }

  hurt(dmg, dir) {
    const g = this.game;
    if (this.iframes > 0 || this.dead) return false;
    // Yamato sword shield up: blows mostly turned aside by the ring (still a hit, smaller)
    if (this.swordShield && this.swordShield.up) { dmg *= SHIELD_MELEE; this.swordShield.pulse(); }
    dmg = Math.round(dmg * this.formDef.taken);
    this.hp -= dmg;
    g.onPlayerHurt(dmg);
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
