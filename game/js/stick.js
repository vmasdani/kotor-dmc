// Placeholder visuals: a stick figure driven by Nero's DMC4 skeleton, and a procedural
// stick-figure "Sith trooper" holding a blaster. Both get replaced by KOTOR models later.
import * as THREE from 'three';
import { KModel, Retarget, KAnimator, makeProp, addSaberBlade, addTrailAnchor, stepTrail, NERO_TO_KOTOR, setNeroToKotorSides, K2G } from './kotor.js';

const G2K = K2G.clone().invert();
const _tq = new THREE.Quaternion(), _tx = new THREE.Vector3(1, 0, 0), _tp = new THREE.Vector3(), _tp2 = new THREE.Vector3();

const UP = new THREE.Vector3(0, 1, 0);
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _s = new THREE.Vector3();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _d = new THREE.Vector3();

// unit cylinder spanning y = 0..1
const SEG_GEO = new THREE.CylinderGeometry(1, 1, 1, 6).translate(0, 0.5, 0);
const BALL_GEO = new THREE.SphereGeometry(1, 12, 8);

function segMatrix(out, p, c, width) {
  _d.subVectors(c, p);
  const len = _d.length();
  if (len < 1e-6) { out.makeScale(0, 0, 0); return; }
  _q.setFromUnitVectors(UP, _d.divideScalar(len));
  out.compose(p, _q, _s.set(width, len, width));
}

// Bone chain 5-8 is Nero's RIGHT arm (Devil Bringer, Blue Rose), 32-35 his LEFT arm (Red Queen).
// swordMount / gunMount: animated weapon-mount joints at the wrists (ids 207 / 203): Red Queen
// (wp001, blade along mount +Z) and Blue Rose (wp000, barrel along mount +X).
// backMount: joint id152 on the upper back, where Red Queen is carried out of combat.
// gunMount: Blue Rose clips aim with the sword arm (32-35) and hold the gun on mount 55 too.
export const NERO_BONES = { hips: 0, spine: 2, neck: 3, head: 4, rHand: 8, lHand: 35, rForearm: 7, lForearm: 34, swordMount: 55, gunMount: 55, offMount: 28, backMount: 57, rClavicle: 5 };

// With the mirrored moveset the sides swap: 32-35 becomes the right arm (Red Queen), 5-8 the left.
// NERO_BONES keeps bone identities: rHand / rForearm / rClavicle always mean the Devil Bringer
// arm (5-8, also Blue Rose's arm), whichever side it ends up on. Call before creating figures.
export function setNeroHandedness(mirror) {
  setNeroToKotorSides(mirror);
}

export class StickFigure {
  constructor(lib, { scale = 0.01 } = {}) {
    this.lib = lib;
    this.group = new THREE.Group();            // character root, meters, rotation.y = yaw
    this.skel = new THREE.Group();
    this.skel.scale.setScalar(scale);           // skeleton space is centimeters
    this.group.add(this.skel);
    const nb = lib.nb;
    this.world = Array.from({ length: nb }, () => new THREE.Matrix4());
    this.order = this._order();

    const body = new THREE.MeshStandardMaterial({ color: 0xd8dde6, roughness: 0.6 });
    const coat = new THREE.MeshStandardMaterial({ color: 0x2a3d6e, roughness: 0.7 });
    this.devilMat = new THREE.MeshStandardMaterial({ color: 0x3fd0ff, emissive: 0x1a8fd0, emissiveIntensity: 1.2, roughness: 0.4 });
    this.segs = [];
    lib.bones.forEach((b, i) => {
      if (b.parent < 0 || b.id >= 150) return;          // ids >= 150: coat/twist helper joints
      const len = Math.hypot(...b.pos);
      if (len < 0.5) return;
      const finger = b.id >= 100 && b.id < 150;
      const rightArm = this._isUnder(i, NERO_BONES.rForearm) || i === NERO_BONES.rForearm || i === NERO_BONES.rHand;
      const mat = rightArm ? this.devilMat : (i <= 4 ? coat : body);
      const mesh = new THREE.Mesh(SEG_GEO, mat);
      mesh.matrixAutoUpdate = false;
      mesh.castShadow = true;
      this.skel.add(mesh);
      this.segs.push({ i, p: b.parent, mesh, w: finger ? 0.7 : (i <= 4 ? 4.5 : 2.8) });
    });
    this.head = new THREE.Mesh(BALL_GEO, body);
    this.head.scale.setScalar(10);
    this.head.castShadow = true;
    this.skel.add(this.head);

    this.sword = makeSword();
    this.gun = makeGun();
    this.skel.add(this.sword, this.gun);
    this.sword.matrixAutoUpdate = this.gun.matrixAutoUpdate = false;
    // grip offsets (hand-local, cm/degrees). Tunable in the clip browser.
    // stand-in geometry points along +Y, so rx 90 turns it to the mount's +Z (Red Queen),
    // rz -90 turns it to +X (Blue Rose). attachKotor() swaps in KOTOR-weapon defaults.
    this.swordGrip = { rx: 90, ry: 0, rz: 0, x: 0, y: 0, z: 0 };
    this.gunGrip = { rx: 0, ry: 0, rz: -90, x: 0, y: 0, z: 0 };
    this.k = null;
    // sheathed on the back: hilt over the shoulder, blade pointing down
    this.backGrip = { rx: 180, ry: 0, rz: 25, x: 0, y: 10, z: -6 };
    this.swordOnBack = false;
  }

  _order() {
    const bones = this.lib.bones, out = [], seen = new Set();
    const visit = (i) => { if (seen.has(i)) return; const p = bones[i].parent; if (p >= 0) visit(p); seen.add(i); out.push(i); };
    bones.forEach((_, i) => visit(i));
    return out;
  }

  _isUnder(i, ancestor) {
    let p = this.lib.bones[i].parent;
    while (p >= 0) { if (p === ancestor) return true; p = this.lib.bones[p].parent; }
    return false;
  }

  update(animator) {
    const P = animator.pos, R = animator.rot, bones = this.lib.bones;
    for (const i of this.order) {
      _a.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      _q.set(R[i * 4], R[i * 4 + 1], R[i * 4 + 2], R[i * 4 + 3]);
      _m.compose(_a, _q, _s.set(1, 1, 1));
      const p = bones[i].parent;
      if (p >= 0) this.world[i].multiplyMatrices(this.world[p], _m);
      else this.world[i].copy(_m);
    }
    for (const s of this.segs) {
      _a.setFromMatrixPosition(this.world[s.p]);
      _b.setFromMatrixPosition(this.world[s.i]);
      segMatrix(s.mesh.matrix, _a, _b, s.w);
    }
    _a.set(0, 9, 2).applyMatrix4(this.world[NERO_BONES.head]);
    this.head.position.copy(_a);
    if (this.k) { this._updateKotor(); return; }
    if (this.swordOnBack) attach(this.sword, this.world[NERO_BONES.backMount], this.backGrip);
    else attach(this.sword, this.world[NERO_BONES.swordMount], this.swordGrip);
    attach(this.gun, this.world[NERO_BONES.gunMount], this.gunGrip);
  }

  // Replace the stick visuals with KOTOR models driven by Nero's skeleton.
  // m: { body, head, sword, gun } converted model JSON
  attachKotor(m) {
    const lib = this.lib, order = this.order;
    const restQ = [], restP = [];
    for (const i of order) {
      const q = new THREE.Quaternion().fromArray(lib.bindRot, i * 4);
      const p = new THREE.Vector3().fromArray(lib.bindPos, i * 3);
      const pr = lib.bones[i].parent;
      if (pr >= 0) { p.applyQuaternion(restQ[pr]).add(restP[pr]); q.premultiply(restQ[pr]); }
      restQ[i] = q; restP[i] = p;
    }
    const world = this.world;
    const src = {
      restQ: (b, o) => o.copy(restQ[b]),
      restP: (b, o) => o.copy(restP[b]).multiplyScalar(0.01),
      q: (b, o) => o.setFromRotationMatrix(world[b]),
      p: (b, o) => o.setFromMatrixPosition(world[b]).multiplyScalar(0.01),
    };
    const model = new KModel(m.body, m.head);
    this.group.add(model.root);
    const sword = makeProp(m.sword), gun = makeProp(m.gun);
    if (m.saber) addSaberBlade(sword, m.sword, m.saber); // lightsaber: blade along the hilt's +Z
    else addTrailAnchor(sword);                          // vibroblade: pale white swing trail
    this.group.add(sword, gun);
    // Dante: Ebony & Ivory = a second blaster in the off hand while shooting
    // (always built: the style switch can bring Dante in mid-fight; dualGuns turns it on)
    const gun2 = makeProp(m.gun);
    this.dualGuns = !!m.dualGuns;
    if (gun2) { gun2.visible = false; this.group.add(gun2); }
    // Vergil's gun: Force Edge = blaster rifle (gunY), Yamato none (swapped in by setWeaponSet)
    const gunProp = (data) => { if (!data) return null; const p = makeProp(data); p.visible = false; this.group.add(p); return p; };
    const gunY = gunProp(m.gunY), gunFE = gunProp(m.gunFE);
    // Vergil's weapons, swapped in by setWeaponSet. Jedi (m.vSaber): Yamato = double-bladed saber,
    // Force Edge = red saber + shorter blue saber in the off hand. Soldier: Yamato = double
    // vibrosword, Force Edge = vibrosword + short sword. Non-sabers get pale white trails.
    const vprop = (data, color, len) => {
      if (!data) return null;
      const p = makeProp(data);
      if (m.vSaber) addSaberBlade(p, data, color, len); else addTrailAnchor(p);
      p.visible = false;
      this.group.add(p);
      return p;
    };
    const swordY = vprop(m.yamato, m.saber || 'blue');
    const sword2 = vprop(m.fe1, 'red');
    const sword3 = vprop(m.fe2, 'blue', 0.7); // shorter off-hand blade
    this.k = { model, rt: new Retarget(model, NERO_TO_KOTOR, src, { node: 'rootdummy', src: NERO_BONES.hips }),
      sword, gun, gun2, swordMain: sword, swordY, sword2, sword3, gunMain: gun, gunY, gunFE,
      // KOTOR hand hooks: weapon hand = arm 32-35 (mount 55: Red Queen, and Blue Rose when
      // shooting); off hand carries the blaster, and the vibroblade while shooting
      swordHook: model.node(this.lib.mirror ? 'rhand' : 'lhand'), gunHook: model.node(this.lib.mirror ? 'lhand' : 'rhand'),
      swordMats: sword.userData.kmodel.materials, swordW: 0 };
    this.swordActive = this.gunActive = false;
    // rest pose of the hand hooks (KOTOR's weapon-holding wrist), used by placeWeapon
    for (const h of [this.k.swordHook, this.k.gunHook]) if (h) h.userData.restNode = model.nodes.find((n) => n.obj === h) || null;
    // torso frame for the sheathed blade on the back (Nero / Dante out of combat)
    this.k.back = { lo: model.node('torso_g'), up: model.node('torsoupr_g') || model.node('torso_g'),
      top: model.node('headhook') || model.node('neck_g'), l: model.node('lbicep_g'), r: model.node('rbicep_g') };
    for (const s of this.segs) s.mesh.visible = false;
    this.head.visible = this.sword.visible = this.gun.visible = false;
    // KOTOR vibroblade: blade along +Z like Red Queen's mount; blaster barrel +Y -> Blue Rose's
    // barrel axis, mount +X (or -X when the moveset is mirrored)
    Object.assign(this.swordGrip, { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0 });
    // DMC4 Blue Rose on mount 55 (mirror image of the old mount-28 grip, rz -90 / +90)
    Object.assign(this.gunGrip, { rx: 0, ry: 0, rz: this.lib.mirror ? -90 : 90, x: 0, y: 0, z: 0 });
    if (this.lib.dmc5) {
      // DMC5 mount 55 is exactly L_WeaponHand; grips solved from the Red Queen / Blue Rose meshes
      // by tools/dmc5_grips.py. Mirrored banks see the mount reflected: reflected solution.
      const m = this.lib.mirror;
      Object.assign(this.swordGrip, m ? { rx: 146.4, ry: -87.5, rz: 56.4 } : { rx: 146.5, ry: 87.5, rz: -56.6 });
      Object.assign(this.gunGrip, m ? { rx: 0, ry: -83.7, rz: -90 } : { rx: 0, ry: 83.7, rz: 90 });
    }
  }

  // style -> weapons: Nero/Dante the chosen blade + blaster (Dante dual), Vergil Yamato = the
  // blade with iaido blade-on-draw and no blaster, Vergil Force Edge = the long red saber
  setWeaponSet(style, powers = true) {
    this.dualGuns = style === 'dante';
    // (user) Yamato with Force powers: no blaster, the gun button summons swords; Yamato without
    // powers and Force Edge: the blaster rifle (three-round burst)
    this.noGun = (style === 'yamato' && powers) || style === 'niman'; // V: the gun button calls Griffon
    // V (Niman): the Yamato hilt as his cane, blade never lit
    this.cane = style === 'niman';
    // Vergil's sabers (Yamato, Force Edge) are off by default and ignite only on the cut
    this.iaido = style === 'yamato' || style === 'forceedge';
    this.dualSabers = style === 'forceedge';
    const k = this.k;
    if (!k) return;
    const use = (style === 'forceedge' && k.sword2) || ((style === 'yamato' || style === 'niman') && k.swordY) || k.swordMain;
    if (k.sword !== use) {
      k.sword.visible = false;
      use.visible = true;
      k.sword = use;
      k.swordMats = use.userData.kmodel.materials;
    }
    // Force Edge carries the rifle (gunY) for its three-round burst
    const g = ((style === 'forceedge' || style === 'yamato') && (k.gunY || k.gunFE)) || k.gunMain;
    if (k.gun !== g) { k.gun.visible = false; k.gun = g; }
  }

  _updateKotor() {
    const k = this.k;
    k.rt.update();
    // weapons: held at Revan's hand hooks, oriented by DMC4's animated weapon-mount joints
    this.group.updateMatrixWorld(true);
    _gInv.copy(this.group.matrixWorld).invert();
    // DMC's mount joints are only meaningful while the weapon is in use (Nero carries Red Queen
    // on his back otherwise): blend between KOTOR's natural hand-hook grip and the DMC mount
    // shooting: blaster into the weapon hand on the DMC mount, vibroblade to the off hand
    // (KOTOR grip); otherwise vibroblade in the weapon hand, blaster carried in the off hand
    const shooting = this.gunActive;
    // Force Edge: vibrosword pair (soldier) or saber pair (Jedi)
    const feSaber = !!this.dualSabers && !!(k.sword.userData.blades && k.sword.userData.blades.length);
    const feBack = !!this.dualSabers && !feSaber && !!this.swordOnBack; // soldier pair crossed on the back
    k.swordW += ((this.swordActive && !shooting ? 1 : 0) - k.swordW) * 0.3;
    if (shooting) k.swordW = 0;
    if (this.offhandSword && !shooting) {
      // Yamato Combo A 1-2: DMC5 swings these with the scabbard hand: the lit saber sits in that
      // (off) hand on its DMC mount (28, reflected grip like Ivory), reversed = backhand grip
      const g = this.swordGrip;
      _g3.rx = g.rx; _g3.ry = -g.ry; _g3.rz = -g.rz; _g3.x = -g.x; _g3.y = g.y; _g3.z = g.z;
      placeWeapon(k.sword, k.gunHook, this.world[NERO_BONES.offMount], _g3, 1);
      k.sword.rotateX(Math.PI);
    } else if (this.yamatoRest && !shooting) {
      // Yamato outside a cut: in the iaido (scabbard) hand, same mount + reflected grip as A1-2,
      // carried level (below); the cut itself brings it to the sword hand
      const g = this.swordGrip;
      _g3.rx = g.rx; _g3.ry = -g.ry; _g3.rz = -g.rz; _g3.x = -g.x; _g3.y = g.y; _g3.z = g.z;
      placeWeapon(k.sword, k.gunHook, this.world[NERO_BONES.offMount], _g3, 1);
    } else if (this.swordOnBack && !shooting && (!this.iaido || feBack) && sheathOnBack(k.sword, k.back, k.swordHook, 1)) {
      // Nero / Dante out of combat: sheathed on the back. Force Edge soldier: crossed pair
    } else placeWeapon(k.sword, shooting ? k.gunHook : k.swordHook, this.world[NERO_BONES.swordMount], this.swordGrip, k.swordW);
    // walking / running, Vergil Yamato only (user: not Nero / Dante; Force Edge pointing back
    // looked backhanded): blade carried level, pointing back from the hand like a sheathed
    // Yamato. Blended in / out so attacks from a run don't snap.
    // (Yamato at rest in the iaido hand: level while standing too, like a sheath at the hip)
    const carry = (!!this.carry || !!this.yamatoRest) && this.iaido && !this.dualSabers && !shooting && !this.offhandSword;
    this._carryW = (this._carryW || 0) + ((carry ? 1 : 0) - (this._carryW || 0)) * 0.2;
    if (this._carryW > 0.01) levelBlade(k.sword, this._carryW);
    // Force Edge sabers outside a cut (idle / walk / run clips: KOTOR hand grip): the two hooks
    // splayed the blades out left and right. Held low instead: tips down and forward, a little out
    const low = feSaber && !this.swordActive && !shooting;
    this._lowW = (this._lowW || 0) + ((low ? 1 : 0) - (this._lowW || 0)) * 0.2;
    if (this._lowW > 0.01) levelBlade(k.sword, this._lowW, LOW_DIR);
    placeWeapon(k.gun, shooting ? k.swordHook : k.gunHook, this.world[NERO_BONES.gunMount], this.gunGrip, shooting ? 1 : 0);
    // Vergil: no blaster; Yamato's blade is lit only while slashing (the hilt is the sheath)
    // the blaster only shows while aiming / shooting (not carried while running or idle)
    k.gun.visible = !this.noGun && shooting;
    // (Yamato A1-2 are scabbard strikes: hilt only, blade off)
    if (k.sword3) {
      // Force Edge off-hand saber: on the off hand's DMC mount (28, reflected grip like Ivory)
      k.sword3.visible = !!this.dualSabers && !shooting;
      if (k.sword3.visible) {
        const g = this.swordGrip;
        _g3.rx = g.rx; _g3.ry = -g.ry; _g3.rz = -g.rz; _g3.x = -g.x; _g3.y = g.y; _g3.z = g.z;
        if (!(feBack && !shooting && sheathOnBack(k.sword3, k.back, k.swordHook, -1))) {
          placeWeapon(k.sword3, k.gunHook, this.world[NERO_BONES.offMount], _g3, k.swordW);
          if (this._lowW > 0.01) levelBlade(k.sword3, this._lowW, LOW_DIR);
        }
      }
    }
    // aiming / shooting: the blade is put away (no sword clipping into the gun)
    if (k.gun2 && !this.dualGuns) { k.gun2.visible = false; k.sword.visible = !shooting; }
    else if (k.gun2) {
      // dual guns: Ivory in the off hand on its own DMC mount (28, the mirror twin of 55, so the
      // grip is the reflected one); the blade is put away meanwhile
      k.gun2.visible = shooting;
      k.sword.visible = !shooting;
      if (shooting) {
        const g = this.gunGrip;
        _g2.rx = g.rx; _g2.ry = -g.ry; _g2.rz = -g.rz; _g2.x = -g.x; _g2.y = g.y; _g2.z = g.z;
        placeWeapon(k.gun2, k.gunHook, this.world[NERO_BONES.offMount], _g2, 1);
      }
    }
    // Shii-Cho saber throw: the blade is out of the hand (specials.js ThrownSaber draws it)
    if (this.swordThrown) { k.sword.visible = false; this._swHid = true; }
    else if (this._swHid) { this._swHid = false; if (!k.gun2) k.sword.visible = true; }
    this._updateBlades();
  }

  // Lightsaber blades: ignite / retract smoothly (scale along the blade) instead of popping, and
  // draw swing trails. Yamato's blade is lit only while slashing (no real sheath: it retracts),
  // and stays off for the A1-2 hilt strikes. Force Edge's sabers too (off until a cut). Vergil's
  // blades ignite with the full extension and retract slowly (~1 s) after the move.
  // Every saber is off by default: Nero / Dante blades ignite on the first sword move and stay lit
  // while in combat (COMBAT_HOLD s since the last sword move), then switch off quickly.
  _updateBlades() {
    const k = this.k;
    const COMBAT_HOLD = 5;
    if (this.swordActive) this._combatT = COMBAT_HOLD;
    else this._combatT = Math.max(0, (this._combatT || 0) - 1 / 60);
    const inCombat = this._combatT > 0;
    const on = this.cane ? false : this.iaido ? (this.swordActive && !this.offhandSword && !this.locoDrawn && !this.yamatoRest) : inCombat && !this.swordOnBack;
    const scene = this.group.parent;
    for (const p of [k.swordMain, k.swordY, k.sword2, k.sword3]) {
      const bl = p && p.userData.blades;
      if (!bl) continue;
      const lit = (p === k.sword || (this.dualSabers && p === k.sword3)) ? on : false;
      for (const b of bl) {
        // ignite: eased extension to full length; retract: Vergil's slow slide back in after a
        // cut during combat, otherwise a quick switch-off
        // Yamato A1-2 (hilt strikes, offhandSword): blade gone at once, never seen sliding in
        let s = lit ? b.scale.z + (1 - b.scale.z) * 0.3
          : this.offhandSword ? 0
          : (this.iaido && inCombat ? b.scale.z - 0.018 - b.scale.z * 0.01 : b.scale.z * 0.65);
        if (lit && s > 0.995) s = 1;
        b.scale.z = Math.max(s, 1e-4);
        b.visible = s >= 0.02;
        // Force Charge move: thicker, hotter blade + bright recoloured trail
        const th = this.forceMove ? 1.45 : 1;
        b.scale.x += (th - b.scale.x) * 0.3; b.scale.y += (th - b.scale.y) * 0.3;
        stepTrail(b, scene, p.visible && b.visible && this.swordActive && s > 0.6, this.forceMove ? (this.redCharge ? OVER_TRAIL : FORCE_TRAIL) : this.tomboy ? TOMBOY_TRAIL : null);
      }
    }
    // weapon-hand aura flares to full during a Force move, back to the charge level after
    if (this.forceMove !== this._fmPrev) { this._fmPrev = this.forceMove; this._handGlow('swordHook', this.redCharge ? 0xff4a2a : 0x6fb0ff, this.forceMove ? 1 : (this._exLv || 0) / 3); }
    this._stepRevPulse(1 / 60);
    this._stepTomboy(1 / 60);
    this._stepGlows(1 / 60);
    for (const p of [k.sword, this.dualSabers ? k.sword3 : null]) {
      for (const a of (p && p.userData.trailAnchors) || []) stepTrail(a, scene, p.visible && this.swordActive, this.forceMove ? (this.redCharge ? OVER_TRAIL : FORCE_TRAIL) : this.tomboy ? TOMBOY_TRAIL : null);
    }
  }

  // Tomboy (Djem So) blade: not a steady colour but a hot shell over the blade (or the vibroblade's
  // meshes) with rolling TV scanlines, a sweeping band and a fresnel rim, plus a soft wider bloom
  // shell. Faint and breathing at rest, blazing while swinging, flaring on every hit (tomboyFlare)
  _stepTomboy(dt) {
    const k = this.k;
    if (!k) return;
    this._tbT = (this._tbT || 0) + dt;
    this._tbFlare = Math.max(0, (this._tbFlare || 0) - dt * 3);
    const rest = 0.18 + 0.1 * Math.sin(this._tbT * 3.2);
    const want = this.tomboy ? Math.min(1.6, (this.swordActive ? 0.85 : rest) + this._tbFlare * 0.9) : 0;
    this._tbK = (this._tbK || 0) + (want - (this._tbK || 0)) * Math.min(1, dt * 14);
    // Overcharge (soldier: no Force powers, vibroblades): the same scanline / bloom shell, in red,
    // by charge level, blazing during a charged move and on each rev (user). Lightsabers keep their
    // own Force Charge look (no shell)
    const ocWant = this.redCharge ? (this.forceMove ? 1.3 : (this._exLv || 0) ? 0.3 + 0.2 * this._exLv : 0) + 1.2 * (this._revP || 0) : 0;
    this._ocK = (this._ocK || 0) + (ocWant - (this._ocK || 0)) * Math.min(1, dt * 14);
    const on = this._tbK > 0.01, ocOn = this._ocK > 0.01;
    for (const p of [k.swordMain, k.swordY, k.sword2, k.sword3]) {
      if (!p) continue;
      const saber = !!(p.userData.blades && p.userData.blades.length);
      const tb = on && !(ocOn && !saber && this._ocK > this._tbK); // Overcharge wins on a vibroblade while stronger
      const show = tb || (ocOn && !saber);
      if (show && !p.userData.tbShells) p.userData.tbShells = makeTomboyShells(p);
      for (const s of p.userData.tbShells || []) {
        s.visible = show;
        if (!show) continue;
        s.material.uniforms.time.value = this._tbT;
        s.material.uniforms.k.value = tb ? this._tbK : this._ocK;
        s.material.uniforms.color.value.setHex(tb ? 0xff7a1a : 0xff2a14);
      }
    }
    // hand aura follows it (only when no Force Charge glow owns the hand)
    if (!this.forceMove && !(this._exLv > 0) && !(this._revP > 0) && (on || this._tbHand)) {
      this._tbHand = on;
      this._handGlow('swordHook', 0xff7a20, on ? Math.min(1, 0.25 + 0.5 * this._tbK) : 0);
    }
  }

  // charge shot: the gun hand glows (0..1)
  // col: charge shot level colour (blue, purple, red; user)
  setGunGlow(k, col = 0x7fc8ff) { if (this.k) this._handGlow('gunHook', col, k); }
  handPos(which) {
    const h = this.k && this.k[which === 'gun' ? 'gunHook' : 'swordHook'];
    return h ? h.getWorldPosition(new THREE.Vector3()) : null;
  }
  // additive glow sprite + small light parented to a KOTOR hand node; k = 0 hides it
  _handGlow(hookName, color, k) {
    const hook = this.k[hookName];
    if (!hook) return;
    const key = '_glow_' + hookName;
    let gl = this[key];
    if (!gl) {
      if (!k) return;
      gl = this[key] = new THREE.Group();
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color, transparent: true,
        blending: THREE.AdditiveBlending, depthWrite: false }));
      const light = new THREE.PointLight(color, 0, 3);
      gl.add(sp, light);
      gl.userData = { sp, light, k: 0, t: 0 };
      hook.add(gl);
    }
    gl.userData.k = k;
    // colour follows the caller each time (charge shot: blue -> purple -> red)
    if (k) { gl.userData.sp.material.color.setHex(color); gl.userData.light.color.setHex(color); }
    gl.visible = k > 0.01;
    this._glows ??= new Set();
    this._glows.add(gl);
  }
  _stepGlows(dt) {
    for (const gl of this._glows || []) {
      const u = gl.userData;
      u.t += dt;
      const pulse = 1 + 0.18 * Math.sin(u.t * 14) + 0.08 * Math.sin(u.t * 37);
      const s = (0.18 + 0.32 * u.k) * pulse;
      const ws = gl.parent ? gl.parent.getWorldScale(_tb).x || 1 : 1;
      u.sp.scale.setScalar(s / ws);
      u.sp.material.opacity = Math.min(1, 0.35 + 0.65 * u.k);
      u.light.intensity = gl.visible ? 2.5 * u.k * pulse : 0;
    }
  }

  // world-space (meters) position of a bone, with an optional bone-local offset in cm
  bonePos(i, out, ox = 0, oy = 0, oz = 0) {
    this.group.updateMatrixWorld();
    return out.set(ox, oy, oz).applyMatrix4(this.world[i]).applyMatrix4(this.skel.matrixWorld);
  }

  // Force Charge: weapon (saber hilt / vibroblade) glows and the weapon hand gets a pulsing
  // Force aura, stronger per level (0-3)
  // one Exceed rev: weapon and hand flare up in the charge colour, then settle (_updateBlades)
  revPulse() { this._revP = 1; }
  _stepRevPulse(dt) {
    if (!(this._revP > 0) || !this.k) return;
    this._revP = Math.max(0, this._revP - dt * 2.5);
    const lv = this._exLv || 0, p = this._revP;
    const col = this.redCharge ? 0xff3a1a : 0x4a8cff;
    for (const w of [this.k.swordMain, this.k.swordY, this.k.sword2, this.k.sword3]) {
      if (this.redCharge && !(w && w.userData.blades && w.userData.blades.length)) continue; // vibroblade: shell flare instead
      for (const m of (w && w.userData.kmodel && w.userData.kmodel.materials) || []) {
        if (!m.emissive) continue;
        if (!lv) m.emissive.setHex(col);
        m.emissiveIntensity = (lv ? 0.6 + 0.4 * lv : 0) + 2.2 * p;
      }
    }
    this._handGlow('swordHook', this.redCharge ? 0xff4a2a : 0x6fb0ff, Math.max(this.forceMove ? 1 : lv / 3, p));
    if (p === 0) this.setExceed(lv); // back to the steady per-bar glow
  }
  // Tomboy on (Djem So form): see _stepTomboy
  setTomboy(on) { this.tomboy = !!on; }
  tomboyFlare(k = 1) { this._tbFlare = Math.max(this._tbFlare || 0, k); }
  setExceed(level) {
    const c = (this.redCharge ? [0x000000, 0xff2a10, 0xff4a20, 0xffb090] : [0x000000, 0x3a7dff, 0x5a9cff, 0xbfe0ff])[level] ?? 0;
    if (this.k) {
      for (const p of [this.k.swordMain, this.k.swordY, this.k.sword2, this.k.sword3]) {
        // Overcharge on a vibroblade: the red shell shows the level instead (_stepTomboy)
        const shell = this.redCharge && !(p && p.userData.blades && p.userData.blades.length);
        for (const m of (p && p.userData.kmodel && p.userData.kmodel.materials) || []) {
          if (m.emissive) { m.emissive.setHex(c); m.emissiveIntensity = level && !shell ? 0.6 + 0.4 * level : 0; }
        }
      }
      this._exLv = level;
      this._handGlow('swordHook', this.redCharge ? 0xff4a2a : 0x6fb0ff, this.forceMove ? 1 : level / 3);
      return;
    }
    this.sword.userData.blade.material.emissive.setHex(c);
    this.sword.userData.blade.material.emissiveIntensity = level ? 1.5 : 0;
  }
}

const _e = new THREE.Euler(), _om = new THREE.Matrix4();
const _g2 = { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0 };
const _g3 = { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0 };
const _tb = new THREE.Vector3(), _tt = new THREE.Vector3();
// Force Charge move trail: pale electric blue, much brighter than a normal swing
const FORCE_TRAIL = { color: new THREE.Color(0xa8d8ff), gain: 0.85 };
const OVER_TRAIL = { color: new THREE.Color(0xff7a5a), gain: 0.85 }; // soldier Overcharge: red
// Tomboy (Nero's Djem So form): the limiter is off, the blade runs white-hot orange
const TOMBOY_TRAIL = { color: new THREE.Color(0xffa040), gain: 0.95 };

// Tomboy shells (StickFigure._stepTomboy): for each lightsaber blade (or, with no blades, each mesh of the
// weapon) two additive overlays sharing its geometry: an inner shell 1.5x thicker with scanlines
// rolling along the blade + a sweeping band + fresnel rim, and an outer bloom shell 2.6x thicker,
// rim only and faint. `axis` = the mesh's longest box axis (the blade's length).
const TB_VERT = `varying vec3 vP; varying vec3 vN; varying vec3 vV;
  void main() { vP = position; vN = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const TB_FRAG = `uniform float time; uniform float k; uniform float outer; uniform vec3 color;
  uniform vec3 axis; uniform float zmin; uniform float zlen;
  varying vec3 vP; varying vec3 vN; varying vec3 vV;
  void main() {
    float z = (dot(vP, axis) - zmin) / zlen;
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
    float lines = 0.5 + 0.5 * sin(z * 95.0 - time * 16.0);
    float band = 1.0 - smoothstep(0.0, 0.07, abs(fract(z * 1.2 - time * 0.9) - 0.5) - 0.38);
    float flick = 0.85 + 0.15 * sin(time * 43.0) * sin(time * 7.0);
    float a = outer > 0.5 ? fres * 0.45 * k
      : ((0.12 + 0.4 * lines) * (0.55 + 0.6 * band) + fres * 0.9) * flick * k;
    gl_FragColor = vec4(mix(color, vec3(1.0, 0.95, 0.8), clamp(a - 0.9, 0.0, 0.5)) * a, 1.0);
  }`;
function makeTomboyShells(weapon) {
  const shells = [];
  // a saber blade is a group (two crossed planes), not a mesh: shell its meshes
  const targets = [];
  const take = (root) => root.traverse((o) => { if (o.isMesh && !o.userData.tbShell && o.geometry?.attributes?.position) targets.push(o); });
  const blades = weapon.userData.blades || [];
  if (blades.length) blades.forEach(take);
  if (!targets.length) take(weapon);
  for (const t of targets) {
    const geo = t.geometry;
    if (!geo.attributes.normal) geo.computeVertexNormals();
    geo.computeBoundingBox();
    const bb = geo.boundingBox, sz = bb.getSize(new THREE.Vector3());
    const ax = sz.x >= sz.y && sz.x >= sz.z ? 0 : sz.y >= sz.z ? 1 : 2;
    const axis = new THREE.Vector3().setComponent(ax, 1);
    const zmin = bb.min.getComponent(ax), zlen = Math.max(1e-4, sz.getComponent(ax));
    const ctr = bb.getCenter(new THREE.Vector3());
    for (const [outer, thick] of [[0, 1.5], [1, 2.6]]) {
      const mat = new THREE.ShaderMaterial({
        uniforms: { time: { value: 0 }, k: { value: 0 }, outer: { value: outer }, color: { value: new THREE.Color(0xff7a1a) },
          axis: { value: axis }, zmin: { value: zmin }, zlen: { value: zlen } },
        vertexShader: TB_VERT, fragmentShader: TB_FRAG,
        transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: outer ? THREE.BackSide : THREE.FrontSide,
      });
      const m = new THREE.Mesh(geo, mat);
      m.userData.tbShell = true;
      // thicker across the blade, same length: scale about the box centre
      const s = new THREE.Vector3(thick, thick, thick).setComponent(ax, 1.03);
      m.scale.copy(s);
      m.position.copy(ctr).multiply(new THREE.Vector3(1 - s.x, 1 - s.y, 1 - s.z));
      m.renderOrder = 3;
      m.frustumCulled = false;
      t.add(m);
      shells.push(m);
    }
  }
  return shells;
}
// soft round glow texture (shared): white core fading to transparent
let _glowTex = null;
function glowTexture() {
  if (_glowTex) return _glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.7)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(c);
  return _glowTex;
}
const _gInv = new THREE.Matrix4(), _hm = new THREE.Matrix4(), _wq = new THREE.Quaternion(), _gq = new THREE.Quaternion();

// weapon in character space, held at the KOTOR hand hook. Rotation: w = 0 -> the hook itself
// (KOTOR's own grip: weapon model axes = hook's KOTOR axes), w = 1 -> DMC mount joint * grip.
const _hq = new THREE.Quaternion(), _hs = new THREE.Vector3(), _hp = new THREE.Vector3();
const _sm = new THREE.Matrix4(), _one = new THREE.Vector3(1, 1, 1);
function placeWeapon(obj, hook, mountWorld, g, w) {
  // KOTOR grip (w < 1): the hook with its wrist at KOTOR's rest angle, carried by the forearm.
  // The live wrist comes from DMC5 clips, whose run / walk cycles bend and roll an empty hand
  // (Red Queen sits on Nero's back there): held at the real hand, the blade skewed off to the
  // side while running. The rest pose is KOTOR's own weapon-holding wrist.
  const rest = hook.userData.restNode;
  if (rest && hook.parent && w < 1) {
    _sm.compose(rest.restP, rest.restQ, _one);
    _hm.multiplyMatrices(hook.parent.matrixWorld, _sm).premultiply(_gInv);
  } else _hm.multiplyMatrices(_gInv, hook.matrixWorld);
  _hm.decompose(_hp, _hq, _hs);
  _hq.multiply(G2K);                                  // cancel makeProp's KOTOR->game conversion
  _wq.setFromRotationMatrix(mountWorld);
  _e.set(THREE.MathUtils.degToRad(g.rx), THREE.MathUtils.degToRad(g.ry), THREE.MathUtils.degToRad(g.rz));
  _gq.setFromEuler(_e);
  _wq.multiply(_gq);
  obj.quaternion.copy(_hq).slerp(_wq, w);
  obj.position.copy(_hp).add(_a.set(g.x, g.y, g.z).multiplyScalar(0.01 * w).applyQuaternion(_wq));
}
// blade direction in the prop's own space: a saber's blade mesh +Z (the hilt's +Z), otherwise
// the farthest end of the weapon's bounds from the grip (vibroblade tip). Cached per prop.
function bladeAxis(obj) {
  if (obj.userData.bladeAxis) return obj.userData.bladeAxis;
  obj.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), m = new THREE.Matrix4();
  const bl = obj.userData.blades;
  let ax;
  if (bl && bl.length) {
    ax = new THREE.Vector3(0, 0, 1).transformDirection(m.multiplyMatrices(inv, bl[0].matrixWorld));
  } else {
    const box = new THREE.Box3();
    obj.traverse((o) => {
      if (!o.isMesh) return;
      if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
      box.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)));
    });
    if (box.isEmpty()) return null;
    const ext = [box.max.x, -box.min.x, box.max.y, -box.min.y, box.max.z, -box.min.z];
    const i = ext.indexOf(Math.max(...ext));
    ax = new THREE.Vector3();
    ax.setComponent(i >> 1, i & 1 ? -1 : 1);
  }
  return (obj.userData.bladeAxis = ax);
}
// the weapon's flat side (thinnest bounds axis across the blade; any perpendicular for a hilt)
function flatAxis(obj, ax) {
  if (obj.userData.flatAxis) return obj.userData.flatAxis;
  const inv = new THREE.Matrix4().copy(obj.matrixWorld).invert(), m = new THREE.Matrix4(), box = new THREE.Box3();
  obj.traverse((o) => {
    if (!o.isMesh || (obj.userData.blades || []).includes(o)) return;
    if (!o.geometry.boundingBox) o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)));
  });
  const size = box.getSize(new THREE.Vector3());
  let best = -1, bs = Infinity;
  for (let i = 0; i < 3; i++) if (Math.abs(ax.getComponent(i)) < 0.5 && size.getComponent(i) < bs) { bs = size.getComponent(i); best = i; }
  const n = new THREE.Vector3();
  n.setComponent(best < 0 ? 0 : best, 1);
  return (obj.userData.flatAxis = n.sub(_fa.copy(ax).multiplyScalar(n.dot(ax))).normalize());
}
const _fa = new THREE.Vector3();
// sheathed on the back (character space): hilt up over the sword-hand shoulder, blade tip down
// toward the other hip, flat against the back. The frame comes from the KOTOR torso bones, so the
// blade follows the lean and twist of the run. Returns false when the bones are missing.
const _sU = new THREE.Vector3(), _sR = new THREE.Vector3(), _sB = new THREE.Vector3(), _sP = new THREE.Vector3(),
  _sQ = new THREE.Vector3(), _sD = new THREE.Vector3(), _sS = new THREE.Vector3(), _sM1 = new THREE.Matrix4(), _sM2 = new THREE.Matrix4();
// flip = -1: the mirror slant (hilt over the other shoulder), for a crossed pair
function sheathOnBack(obj, bk, hand, flip = 1) {
  if (!bk || !bk.lo || !bk.up || !bk.top || !bk.l || !bk.r) return false;
  const gp = (node, out) => node.getWorldPosition(out).applyMatrix4(_gInv);
  gp(bk.top, _sU); gp(bk.lo, _sP);
  _sU.sub(_sP).normalize();                                 // up the spine
  gp(bk.r, _sR); gp(bk.l, _sQ);
  _sR.sub(_sQ);                                             // across the shoulders (left -> right)
  _sR.addScaledVector(_sU, -_sR.dot(_sU)).normalize();
  _sB.crossVectors(_sU, _sR);                               // out of the back (character faces +Z)
  if (_sB.z > 0) _sB.negate();
  // sword-hand side: hilt over that shoulder (measured once: a swinging arm can cross the body)
  gp(bk.up, _sP);
  if (!bk.side) { gp(hand, _sQ); bk.side = Math.sign(_sQ.sub(_sP).dot(_sR)) || 1; }
  const side = bk.side * flip;
  // blade direction: down, slanting across the back toward the other hip
  _sD.copy(_sU).multiplyScalar(-1).addScaledVector(_sR, -side * 0.5).normalize();
  const flatN = _sQ.copy(_sB).addScaledVector(_sD, -_sB.dot(_sD)).normalize();
  // rotation taking the weapon's (blade, flat) axes onto (blade dir, out of the back)
  const ax = bladeAxis(obj);
  if (!ax) return false;
  const fn = flatAxis(obj, ax);
  _sM1.makeBasis(ax, fn, _fa.crossVectors(ax, fn));
  _sM2.makeBasis(_sD, flatN, _sS.crossVectors(_sD, flatN));
  obj.quaternion.setFromRotationMatrix(_sM2.multiply(_sM1.transpose()));
  // grip (the prop's origin) just above the sword-hand shoulder blade, a hand's width off the
  // back; the blade runs down and across from there
  obj.position.copy(_sP).addScaledVector(_sB, flip < 0 ? 0.19 : 0.16).addScaledVector(_sU, 0.22).addScaledVector(_sR, side * 0.14);
  return true;
}
// turn a held weapon (character space, facing +Z) so its blade lies level, pointing back and a
// little outward from the hand's side; w blends from the hand's own angle (0) to level (1)
const _bd = new THREE.Vector3(), _bt = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bI = new THREE.Quaternion();
// dir (optional): [out, up, forward] target instead of level-backward; "out" follows the hand's side
const LOW_DIR = [0.2, -0.75, 0.6]; // Force Edge sabers held low: tips down-forward, a little out
function levelBlade(obj, w, dir = null) {
  const ax = bladeAxis(obj);
  if (!ax) return;
  _bd.copy(ax).applyQuaternion(obj.quaternion);
  const sx = Math.sign(obj.position.x || 1);
  if (dir) _bt.set(sx * dir[0], dir[1], dir[2]).normalize();
  else _bt.set(sx * 0.3, 0, -1).normalize();
  _bq.setFromUnitVectors(_bd, _bt);
  obj.quaternion.premultiply(_bI.identity().slerp(_bq, w));
}
function attach(obj, handWorld, g) {
  _e.set(THREE.MathUtils.degToRad(g.rx), THREE.MathUtils.degToRad(g.ry), THREE.MathUtils.degToRad(g.rz));
  _om.makeRotationFromEuler(_e).setPosition(g.x, g.y, g.z);
  obj.matrix.multiplyMatrices(handWorld, _om);
}

// Red Queen stand-in (cm), proportions from wp001's bounds (-30..150 along its blade axis).
// Grip at the origin, blade along local +Y.
function makeSword() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: 0xb8bcc4, metalness: 0.8, roughness: 0.3, emissive: 0x000000 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x5a1414, roughness: 0.6 });
  const blade = new THREE.Mesh(new THREE.BoxGeometry(2.5, 125, 14), metal);
  blade.position.y = 87;
  const guard = new THREE.Mesh(new THREE.BoxGeometry(8, 14, 20), dark);
  guard.position.y = 18;
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(1.8, 1.8, 24, 8), dark);
  const engine = new THREE.Mesh(new THREE.BoxGeometry(6, 18, 9), dark);
  engine.position.y = -21;
  g.add(blade, guard, grip, engine);
  g.userData.blade = blade;
  return g;
}

// Blue Rose stand-in. Barrel points along local +Y.
function makeGun() {
  const g = new THREE.Group();
  const m = new THREE.MeshStandardMaterial({ color: 0x8a90a0, metalness: 0.7, roughness: 0.35 });
  const barrel = new THREE.Mesh(new THREE.BoxGeometry(3.5, 40, 6), m);
  barrel.position.set(0, 20, 2);
  const handle = new THREE.Mesh(new THREE.BoxGeometry(3, 4, 11), m);
  handle.position.set(0, 0, -3);
  g.add(barrel, handle);
  return g;
}

// ---------------------------------------------------------------------------
// Sith trooper dummy: procedural joint hierarchy in meters, faces +Z.
export class TrooperFigure {
  constructor() {
    this.group = new THREE.Group();
    const armor = new THREE.MeshStandardMaterial({ color: 0xc9ccd2, metalness: 0.35, roughness: 0.45 });
    const under = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: 0.8 });
    const visor = new THREE.MeshStandardMaterial({ color: 0x0a0a0a, emissive: 0x330000, roughness: 0.2 });
    this.mats = [armor, under];
    const J = (parent, x, y, z) => { const j = new THREE.Group(); j.position.set(x, y, z); parent.add(j); return j; };
    const S = (joint, len, w, mat, dir = -1) => {
      const m = new THREE.Mesh(SEG_GEO, mat);
      m.scale.set(w, len, w);
      if (dir < 0) m.rotation.x = Math.PI; // hang downward
      m.castShadow = true;
      joint.add(m);
      return m;
    };
    this.hips = J(this.group, 0, 0.98, 0);
    this.spine = J(this.hips, 0, 0.05, 0);
    S(this.spine, 0.55, 0.13, armor, 1);
    this.neck = J(this.spine, 0, 0.58, 0);
    this.head = new THREE.Mesh(BALL_GEO, armor);
    this.head.scale.set(0.12, 0.14, 0.13);
    this.head.position.y = 0.14;
    this.head.castShadow = true;
    this.neck.add(this.head);
    const v = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), visor);
    v.position.set(0, 0.16, 0.11);
    this.neck.add(v);
    const arm = (side) => {
      const sh = J(this.spine, 0.21 * side, 0.52, 0);
      S(sh, 0.3, 0.05, armor);
      const el = J(sh, 0, -0.3, 0);
      S(el, 0.28, 0.045, under);
      const hand = J(el, 0, -0.28, 0);
      return { sh, el, hand };
    };
    this.rArm = arm(-1);
    this.lArm = arm(1);
    const leg = (side) => {
      const hip = J(this.hips, 0.11 * side, 0, 0);
      S(hip, 0.46, 0.07, armor);
      const knee = J(hip, 0, -0.46, 0);
      S(knee, 0.46, 0.055, under);
      const foot = J(knee, 0, -0.46, 0);
      const f = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.22), under);
      f.position.set(0, -0.02, 0.06);
      foot.add(f);
      return { hip, knee, foot };
    };
    this.rLeg = leg(-1);
    this.lLeg = leg(1);
    // blaster rifle in right hand, barrel along +Z after aiming pose
    this.blaster = new THREE.Group();
    const bm = new THREE.MeshStandardMaterial({ color: 0x2b2d33, metalness: 0.6, roughness: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.1, 0.5), bm);
    body.position.z = 0.12;
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.3, 8), bm);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.z = 0.5;
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.12, 0.05), bm);
    grip.position.set(0, -0.08, 0);
    this.blaster.add(body, barrel, grip);
    this.rArm.hand.add(this.blaster);
    this.muzzle = new THREE.Object3D();
    this.muzzle.position.z = 0.66;
    this.blaster.add(this.muzzle);
    this.k = null;
  }

  // Replace the procedural visuals with the KOTOR Sith soldier, driven by this rig's joints.
  // m: { body, rifle } converted model JSON
  attachKotor(m) {
    const root = this.group;
    const procMeshes = [];
    root.traverse((o) => { if (o.isMesh) procMeshes.push(o); });
    const rel = (o, out) => {
      out.identity();
      for (let n = o; n && n !== root; n = n.parent) { n.updateMatrix(); out.premultiply(n.matrix); }
      return out;
    };
    const rest = new Map(), tm = new THREE.Matrix4();
    const J = [this.hips, this.spine, this.neck];
    for (const a of [this.rArm, this.lArm]) J.push(a.sh, a.el, a.hand);
    for (const l of [this.rLeg, this.lLeg]) J.push(l.hip, l.knee, l.foot);
    for (const j of J) { rel(j, tm); rest.set(j, { q: new THREE.Quaternion().setFromRotationMatrix(tm), p: new THREE.Vector3().setFromMatrixPosition(tm) }); }
    const src = {
      restQ: (j, o) => o.copy(rest.get(j).q),
      restP: (j, o) => o.copy(rest.get(j).p),
      q: (j, o) => o.setFromRotationMatrix(rel(j, tm)),
      p: (j, o) => o.setFromMatrixPosition(rel(j, tm)),
    };
    const map = [
      ['pelvis_g', this.hips],
      ['torso_g', this.spine, 'headhook', this.neck],
      ['neck_g', this.neck],
      ['rbicep_g', this.rArm.sh, 'rforearm_g', this.rArm.el], ['rforearm_g', this.rArm.el, 'rhand_g', this.rArm.hand], ['rhand_g', this.rArm.hand],
      ['lbicep_g', this.lArm.sh, 'lforearm_g', this.lArm.el], ['lforearm_g', this.lArm.el, 'lhand_g', this.lArm.hand], ['lhand_g', this.lArm.hand],
      ['rthigh_g', this.rLeg.hip, 'rshin_g', this.rLeg.knee], ['rshin_g', this.rLeg.knee, 'rfoot_g', this.rLeg.foot], ['rfoot_g', this.rLeg.foot],
      ['lthigh_g', this.lLeg.hip, 'lshin_g', this.lLeg.knee], ['lshin_g', this.lLeg.knee, 'lfoot_g', this.lLeg.foot], ['lfoot_g', this.lLeg.foot],
    ];
    const model = new KModel(m.body, m.head || null); // head: body + head models (Czerka officers)
    root.add(model.root);
    const rt = new Retarget(model, map, src, { node: 'rootdummy', src: this.hips });
    // rifle sits on the KOTOR right-hand hook in KOTOR axes (cancel makeProp's conversion)
    const rifle = makeProp(m.rifle);
    rifle.quaternion.copy(model.root.quaternion).invert();
    const hook = model.node('rhand');
    if (hook) hook.add(rifle);
    const bh = rifle.userData.kmodel.node('bullethook');
    if (bh) { this.muzzle.removeFromParent(); this.muzzle.position.set(0, 0, 0); bh.add(this.muzzle); }
    for (const o of procMeshes) o.visible = false;
    this.mats.push(...model.materials, ...rifle.userData.kmodel.materials);
    // KOTOR's own animations when available (rifle stance, fire, flinch, death, get-up);
    // otherwise the procedural rig drives the model through the retargeter
    const ka = m.anims ? new KAnimator(model, m.anims) : null;
    this.k = { model, rt, ka, rootQ: model.root.quaternion.clone(), prevHitT: 99, wasAiming: false, wasDown: false, getupT: 0 };
  }

  // pick a KOTOR clip from the AI state (pose() params)
  _kpose(p) {
    const k = this.k, A = k.ka;
    const hitNow = p.hitT < k.prevHitT;
    k.prevHitT = p.hitT;
    const down = p.downT > 0;
    if (k.wasDown && !down && !p.dead) k.getupT = 0.8;
    k.wasDown = down;
    k.getupT = Math.max(0, k.getupT - p.dt);
    if (p.dead && !p.air) A.play('die', { loop: false, speed: 1.6, blend: 0.15 });
    else if (p.air) A.play('g7d1', { loop: false, blend: 0.08, restart: hitNow });
    else if (down) A.play('die', { loop: false, speed: 2.6, blend: 0.1 });
    else if (k.getupT > 0) A.play('getupdead', { loop: false, speed: 3.8, blend: 0.1 });
    else if (p.hitT < 0.3) A.play('g7d1', { loop: false, blend: 0.05, restart: hitNow });
    else if (p.aiming) A.play('b7a1', { loop: false, blend: 0.15, restart: !k.wasAiming });
    else if (p.walk) A.play('walk', { loop: true, speed: 1.6, blend: 0.25 });
    else A.play('g7r1', { loop: true, blend: 0.25 });
    k.wasAiming = p.aiming;
    A.update(p.dt || 0);
    // launched / juggled: tumble the whole body around the hips
    const r = k.model.root;
    if (p.tumble) {
      _tq.setFromAxisAngle(_tx, -p.tumble);
      r.quaternion.copy(_tq).multiply(k.rootQ);
      r.position.copy(_tp.set(0, 1, 0)).sub(_tp2.set(0, 1, 0).applyQuaternion(_tq));
    } else { r.quaternion.copy(k.rootQ); r.position.set(0, 0, 0); }
  }

  // pose: { t (time), aim (0..1), flinch (0..1), tumble (radians), down (0..1), walk (phase speed) }
  pose(p) {
    if (this.k && this.k.ka) { this._kpose(p); return; }
    const t = p.t, aim = p.aim, walk = p.walk || 0;
    const sw = Math.sin(t * 9) * walk;
    this.hips.rotation.set(-p.tumble, 0, 0);
    this.hips.position.y = 0.98 - p.down * 0.85 + Math.sin(t * 2) * 0.008;
    this.spine.rotation.set(-0.5 * p.flinch - 1.35 * p.down, 0.15 * aim, 0);
    this.neck.rotation.set(0.25 * p.flinch, -0.1 * aim, 0);
    // rifle held at shoulder; aim raises both arms forward
    const raise = 0.9 + 0.65 * aim;
    this.rArm.sh.rotation.set(-raise, 0, -0.1);
    this.rArm.el.rotation.set(-0.7 + 0.5 * aim, 0, 0);
    // cancel shoulder+elbow pitch so the rifle stays level when aiming, droops when relaxed
    this.rArm.hand.rotation.set(raise + 0.7 - 0.5 * aim + (1 - aim) * 0.5, 0, 0);
    this.lArm.sh.rotation.set(-raise - 0.1, 0, 0.55);
    this.lArm.el.rotation.set(-1.0, 0, 0);
    this.rLeg.hip.rotation.set(sw * 0.6 - p.down * 1.4, 0, 0.04);
    this.lLeg.hip.rotation.set(-sw * 0.6 - p.down * 1.4, 0, -0.04);
    this.rLeg.knee.rotation.set(Math.max(0, -sw) * 0.8 + p.down * 0.2, 0, 0);
    this.lLeg.knee.rotation.set(Math.max(0, sw) * 0.8 + p.down * 0.2, 0, 0);
    if (this.k) this.k.rt.update();
  }

  setFlash(v) {
    for (const m of this.mats) m.emissive.setRGB(v, v, v);
  }

  setOpacity(o) {
    this.group.traverse((c) => {
      if (c.material) { c.material.transparent = o < 1; c.material.opacity = o; }
    });
  }
}
