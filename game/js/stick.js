// Placeholder visuals: a stick figure driven by Nero's DMC4 skeleton, and a procedural
// stick-figure "Sith trooper" holding a blaster. Both get replaced by KOTOR models later.
import * as THREE from 'three';
import { KModel, Retarget, KAnimator, makeProp, addSaberBlade, addTrailAnchor, stepTrail, makeBlade, SaberTrail, SABER_COLORS, NERO_TO_KOTOR, setNeroToKotorSides, K2G } from './kotor.js';
import { Animator } from './anim.js';
import { makeForceBlade } from './specials.js'; // (specials imports NERO_BONES from here: both used only at run time)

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
const DRAWN_COLLAR = 1; // _updateKotor: the weapon-ready run's collar cap (kotor.js COLLAR_CAP), fully on
export const NERO_BONES = { hips: 0, spine: 2, neck: 3, head: 4, rHand: 8, lHand: 35, rForearm: 7, lForearm: 34, swordMount: 55, gunMount: 55, offMount: 28, backMount: 57, rClavicle: 5 };

// With the mirrored moveset the sides swap: 32-35 becomes the right arm (Red Queen), 5-8 the left.
// NERO_BONES keeps bone identities: rHand / rForearm / rClavicle always mean the Devil Bringer
// arm (5-8, also Blue Rose's arm), whichever side it ends up on. Call before creating figures.
export function setNeroHandedness(mirror) {
  setNeroToKotorSides(mirror);
}

// V's finisher blade as a Jedi (user: a spectral saber, exactly like the summoned swords): the summoned sword's
// see-through glowing blade and hilt (specials.js makeForceBlade) on the lightsaber's blade node, the KOTOR hilt
// hidden. Its group is the prop's one "blade": _updateBlades extends and retracts it like a lightsaber's
const SPECTRAL_FIN = 0x6fa8ff; // the summoned swords' colour
function spectralFin(prop, data) {
  const km = prop.userData.kmodel, n = data.nodes.find((x) => x.saber);
  const anchor = (n && km.node(n.name)) || km.root;
  km.root.traverse((o) => { if (o.isMesh) o.visible = false; });
  const g = new THREE.Group(), b = makeForceBlade(SPECTRAL_FIN);
  b.rotation.y = -Math.PI / 2; // its length runs along +X: along the node's +Z, out of the emitter
  b.position.z = 0.525;        // the blade from the emitter out; its own hilt (0.62 back) in the hand
  g.add(b);
  g.userData = { spectral: true, base: 0, len: 1.05, color: new THREE.Color(SPECTRAL_FIN) };
  anchor.add(g);
  prop.userData.blades = [g];
  return g;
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
    this._aimArms();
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

  // the drawn gun points at the enemy (user), above, below or a little to the side: the aim clips all aim level and straight
  // ahead, so the gun arm (both for Ebony & Ivory) turns about its shoulder by what is missing. aimAt: world point,
  // aimW: 0-1 (player.js updateGunAim)
  _aimArms() {
    if (!(this.aimW > 0.01) || !this.aimAt) return;
    const g = this.group, ry = g.rotation.y, cy = Math.cos(ry), sy = Math.sin(ry);
    for (const root of this.aimBoth ? [5, 32] : [32]) {
      const S = _aimS.setFromMatrixPosition(this.world[root]);           // cm, character space
      const dx = this.aimAt.x - g.position.x, dz = this.aimAt.z - g.position.z;
      const x = (dx * cy - dz * sy) * 100 - S.x, z = (dx * sy + dz * cy) * 100 - S.z, y = (this.aimAt.y - g.position.y) * 100 - S.y;
      const yaw = Math.max(-AIM_YAW, Math.min(AIM_YAW, Math.atan2(x, z))) * this.aimW;
      const pitch = Math.max(-AIM_PITCH, Math.min(AIM_PITCH, Math.atan2(y, Math.hypot(x, z)))) * this.aimW;
      _aimM.makeRotationFromEuler(_aimE.set(-pitch, yaw, 0, 'YXZ'));
      _aimM.setPosition(_aimP.copy(S).applyMatrix4(_aimM).negate().add(S)); // about the shoulder
      for (let i = root; i < root + 24; i++) if (this.world[i]) this.world[i].premultiply(_aimM);
    }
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
    this._rtSrc = src; // setBody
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
    const gunY = gunProp(m.gunY), gunFE = gunProp(m.gunFE); // gunFE: Ataru's Kalina Ann (setWeaponSet)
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
    // soldier Yamato = the quarterstaff (user): collapsed to a hilt, extended by the cut (_updateStaff)
    if (swordY && !m.vSaber) swordY.userData.staff = true;
    // Niman's Final Attack (user: a single blade, held backhanded): a spectral saber takes the cane's place for the
    // stab (caneLit, player.js); the soldier's is the vibroblade, carried on the back the rest of the time (user)
    // A Jedi without her saber gets the spectral blade too (user); only the soldier keeps the vibroblade.
    // Both are built when there is no saber, as the story can turn the Force on mid-part (setWeaponSet picks)
    let swordFin = null, finSteel = null, finSpectral = null;
    if (m.finSaber) {
      const mk = (data, steel) => {
        const f = makeProp(data);
        if (steel) addTrailAnchor(f); else spectralFin(f, data).userData.noTrail = true; // the stab leaves no trail
        f.userData.steel = steel;
        f.visible = false;
        this.group.add(f);
        return f;
      };
      if (m.finSteel) finSteel = mk(m.finSaber, true);
      const sd = m.finSteel ? m.finSpectral : m.finSaber;
      if (sd) finSpectral = mk(sd, false);
      swordFin = finSteel || finSpectral;
    }
    // soldier Djem So (Tomboy, user): KOTOR's long sword in place of the vibroblade
    let swordLong = null;
    if (m.longSword) { swordLong = makeProp(m.longSword); addTrailAnchor(swordLong); swordLong.visible = false; this.group.add(swordLong); }
    // Echani (Balrog): the flare-up's glow and the swing trail of each bare fist (_placeFists)
    const gaunt = [makeFist(), makeFist()];
    for (const gt of gaunt) { gt.visible = false; this.group.add(gt); }
    // one colour per hand (main.js Options: right purple, left blue by default). The main blade sits
    // in the sword hook: the left hand, or the right one when the moveset is mirrored
    const feR = m.feRight || 'purple', feL = m.feLeft || 'blue';
    const sword2 = vprop(m.fe1, this.lib.mirror ? feR : feL);
    const sword3 = vprop(m.fe2, this.lib.mirror ? feL : feR, 0.7); // shorter off-hand blade
    // a Jedi's Force Edge without a lightsaber (user): the main blade is a spectral saber like the summoned swords, summoned for the
    // cut and gone between them; the off hand keeps its real blade (saber, or the short sword without one)
    let sword2S = null;
    if (m.feSpectral) { sword2S = makeProp(m.feSpectral); spectralFin(sword2S, m.feSpectral); sword2S.visible = false; this.group.add(sword2S); }
    this.k = { model, rt: new Retarget(model, NERO_TO_KOTOR, src, { node: 'rootdummy', src: NERO_BONES.hips }),
      sword, gun, gun2, swordMain: sword, swordY, sword2, sword2S, sword3, swordLong, swordFin, finSteel, finSpectral, gunMain: gun, gunY, gunFE, gaunt,
      // KOTOR hand hooks: weapon hand = arm 32-35 (mount 55: Red Queen, and Blue Rose when
      // shooting); off hand carries the blaster, and the vibroblade while shooting
      swordHook: model.node(this.lib.mirror ? 'rhand' : 'lhand'), gunHook: model.node(this.lib.mirror ? 'lhand' : 'rhand'),
      swordMats: sword.userData.kmodel.materials, swordW: 0,
      legs: this._legRefs(model) };
    this.swordActive = this.gunActive = false;
    this._bodyRefs();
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

  // what the weapons need from the body model
  _bodyRefs() {
    const k = this.k, model = k.model;
    // rest pose of the hand hooks (KOTOR's weapon-holding wrist), used by placeWeapon
    for (const h of [k.swordHook, k.gunHook]) if (h) h.userData.restNode = model.nodes.find((n) => n.obj === h) || null;
    // torso frame for the sheathed blade on the back (Nero / Dante out of combat)
    k.back = { lo: model.node('torso_g'), up: model.node('torsoupr_g') || model.node('torso_g'),
      top: model.node('headhook') || model.node('neck_g'), l: model.node('lbicep_g'), r: model.node('rbicep_g') };
  }
  // Echani kick trails (user): shin, foot, toe tip of each leg
  _legRefs(model) {
    return [['lshin_g', 'lfoot_g', 'lfoott_g'], ['rshin_g', 'rfoot_g', 'rfoott_g']].map((ns) => ns.map((n) => model.node(n)))
      .filter((l) => l.every(Boolean)).map((l) => ({ shin: l[0], foot: l[1], toe: l[2], trail: null }));
  }

  // another outfit in the middle of a level (story loadout): new body, same weapons
  setBody(body, head, tex = null) {
    const k = this.k;
    if (!k || !body) return;
    const model = new KModel(body, head);
    model.retexture(tex);
    // hand glows hang on the old body's hands: built again when next needed
    for (const key of Object.keys(this)) if (key.startsWith('_glow_')) delete this[key];
    for (const l of k.legs) l.trail?.mesh.removeFromParent();
    k.model.root.removeFromParent();
    this.group.add(model.root);
    k.model = model;
    k.rt = new Retarget(model, NERO_TO_KOTOR, this._rtSrc, { node: 'rootdummy', src: NERO_BONES.hips });
    k.swordHook = model.node(this.lib.mirror ? 'rhand' : 'lhand');
    k.gunHook = model.node(this.lib.mirror ? 'lhand' : 'rhand');
    k.legs = this._legRefs(model);
    this._bodyRefs();
  }

  // style -> weapons: Nero/Dante the chosen blade + blaster (Dante dual), Vergil Yamato = the
  // blade with iaido blade-on-draw and no blaster, Vergil Force Edge = the long red saber
  setWeaponSet(style, powers = true) {
    this._style = style; this._powers = powers;
    const kk = this.k;
    if (kk?.finSpectral || kk?.finSteel) { // Niman's finisher: the spectral blade with the Force, the vibroblade without
      const want = (powers && kk.finSpectral) || kk.finSteel || kk.finSpectral;
      if (kk.swordFin !== want) { kk.swordFin.visible = false; kk.swordFin = want; }
    }
    const tk = style === 'balrog' || style === 'balrogKick'; // Echani: bare hands, no weapon of any kind (user)
    this.fists = tk;
    this.dualGuns = style === 'staff'; // (user) Ataru carries Kalina Ann instead of Ebony & Ivory
    // (user) Yamato with Force powers: no blaster, the gun button summons swords; Yamato without
    // powers and Force Edge: the blaster rifle (three-round burst)
    this.noGun = ((style === 'yamato' || style === 'niman') && powers) || tk; // V with powers: the gun button casts lightning; soldier V shoots the blaster
    // V (Niman): the Yamato hilt as his cane, blade never lit (the Final Attack swaps in swordFin)
    this.cane = style === 'niman';
    // soldier V (user): no sword at all, only the blaster
    this.noSword = (style === 'niman' && (!powers || this.nimanNero)) || tk; // (nor Meetra: she casts with her hands)
    // Vergil's sabers (Yamato, Force Edge) are off by default and ignite only on the cut
    this.iaido = style === 'yamato' || style === 'forceedge';
    this.dualSabers = style === 'forceedge';
    const k = this.k;
    if (!k) return;
    // Nero's Djem So as a soldier: the long sword (setTomboy re-runs this)
    const main = this.tomboy && style === 'nero' && k.swordLong ? k.swordLong : k.swordMain;
    const use = (style === 'forceedge' && ((powers && k.sword2S) || k.sword2)) || ((style === 'yamato' || style === 'niman' || (style === 'staff' && this.staffClips) /* Shii-Cho: the double blade */) && k.swordY) || main;
    if (k.sword !== use) {
      k.sword.visible = false;
      use.visible = true;
      k.sword = use;
      k.swordMats = use.userData.kmodel.materials;
    }
    // Force Edge carries the rifle (gunY) for its three-round burst; Ataru's Kalina Ann is KOTOR's heavy repeating blaster
    // (gunFE: the bulkiest long gun there is, the launcher's stand-in)
    const g = ((style === 'forceedge' || style === 'yamato') && (k.gunY || k.gunFE)) || (style === 'dante' && (k.gunFE || k.gunY)) || k.gunMain;
    if (k.gun !== g) { k.gun.visible = false; k.gun = g; }
  }

  // a KOTOR clip over the DMC-driven body, for dialogue gestures (KOTOR 2's 'horror': the Exile doubled over her hand
  // while Sion cuts Kreia's off). animSet: the human clips for this body; extra: more clip sets (the talk gestures).
  // clip null: back to the DMC body
  kGesture(clip, loop, animSet, extra) {
    const k = this.k;
    if (!clip || !k) { this._kg = null; return !clip; }
    if (!animSet) return false;
    if (!this._ka || this._kaSet !== animSet) { this._ka = new KAnimator(k.model, animSet); this._kaSet = animSet; this._kaX = null; }
    if (extra && this._kaX !== extra) { for (const e of extra) this._ka.add(e); this._kaX = extra; }
    if (!this._ka.has(clip)) return false;
    this._ka.play(clip, { loop, blend: 0.25, restart: true });
    this._kg = { t: performance.now() };
    return true;
  }

  _updateKotor() {
    const k = this.k;
    // weapon-ready walk / run (locoDrawn, player.js): the hunched sword shoulder comes down (kotor.js collarK, a cap on
    // the collar's turn), eased in and out with the clip change
    const now = performance.now(), dt = Math.min(0.1, (now - (this._ckT ?? now)) / 1000);
    this._ckT = now;
    const ck = this.locoDrawn ? DRAWN_COLLAR : 0;
    k.rt.collarK += (ck - k.rt.collarK) * Math.min(1, dt * 8);
    k.rt.update();
    if (this._kg) { const now = performance.now(); this._ka.update(Math.min(0.1, (now - this._kg.t) / 1000)); this._kg.t = now; }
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
    // the off-hand blade alone on the back out of combat: the soldier's pair, and a Jedi's short sword beside the
    // spectral main blade (user: no saber, so nothing to switch off)
    const offBack = !!this.dualSabers && !!this.swordOnBack && !(k.sword3?.userData.blades?.length);
    // the spectral main blade (a Jedi's Force Edge) rests on the back out of combat, lit (user)
    const specBack = !!this.dualSabers && !!this.swordOnBack && !!k.sword.userData.blades?.[0]?.userData.spectral;
    this._specBack = specBack;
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
    } else if (this.swordOnBack && !shooting && (!this.iaido || feBack || specBack) && sheathOnBack(k.sword, k.back, k.swordHook, 1, specBack ? 0.22 : 0)) {
      // Nero / Dante out of combat: sheathed on the back. Force Edge soldier: crossed pair
    } else placeWeapon(k.sword, shooting ? k.gunHook : k.swordHook, this.world[NERO_BONES.swordMount], this.swordGrip, k.swordW);
    // walking / running, Vergil Yamato only (user: not Nero / Dante; Force Edge pointing back
    // looked backhanded): blade carried level, pointing back from the hand like a sheathed
    // Yamato. Blended in / out so attacks from a run don't snap.
    // (Yamato at rest in the iaido hand: level while standing too, like a sheath at the hip)
    const carry = (!!this.carry || !!this.yamatoRest) && this.iaido && !this.dualSabers && !shooting && !this.offhandSword;
    this._carryW = (this._carryW || 0) + ((carry ? 1 : 0) - (this._carryW || 0)) * 0.2;
    // which side the blade points to: the side of the hand holding it (game local: left = +X;
    // the sword hook is the right hand when mirrored). It used to be read from the hand's x every
    // frame, and the run's arm swing crosses the body: the blade flipped left / right (user)
    const swSide = this.lib.mirror ? -1 : 1;
    if (this._carryW > 0.01) levelBlade(k.sword, this._carryW, null, swSide);
    // Force Edge sabers outside a cut (idle / walk / run clips: KOTOR hand grip): the two hooks
    // splayed the blades out left and right. Held low instead: tips down and forward, a little out
    const low = feSaber && !this.swordActive && !shooting;
    this._lowW = (this._lowW || 0) + ((low ? 1 : 0) - (this._lowW || 0)) * 0.2;
    if (this._lowW > 0.01 && !specBack) levelBlade(k.sword, this._lowW, LOW_DIR, swSide); // (on the back: as sheathed)
    // Vergil's guard turning a bolt (player.js parry): the blade whirls once in front of him, round the grip
    if (this.guardSpin > 0 && !shooting) k.sword.quaternion.premultiply(_gsQ.setFromAxisAngle(_gsZ, this.guardSpin * swSide));
    const aimed = shooting && !this.gunLoose ? 1 : 0; // gunLoose (a dodge, lock-on held): in the hand's own grip
    placeWeapon(k.gun, shooting ? k.swordHook : k.gunHook, this.world[NERO_BONES.gunMount], this.gunGrip, aimed);
    // Vergil: no blaster; Yamato's blade is lit only while slashing (the hilt is the sheath)
    // the blaster only shows while aiming / shooting (not carried while running or idle)
    k.gun.visible = !this.noGun && shooting;
    // (Yamato A1-2 are scabbard strikes: hilt only, blade off)
    if (k.sword3) {
      // Force Edge off-hand saber: on the off hand's DMC mount (28, reflected grip like Ivory)
      k.sword3.visible = !!this.dualSabers && !shooting && !this.bare;
      if (k.sword3.visible) {
        const g = this.swordGrip;
        _g3.rx = g.rx; _g3.ry = -g.ry; _g3.rz = -g.rz; _g3.x = -g.x; _g3.y = g.y; _g3.z = g.z;
        if (!(offBack && !shooting && sheathOnBack(k.sword3, k.back, k.swordHook, -1))) {
          placeWeapon(k.sword3, k.gunHook, this.world[NERO_BONES.offMount], _g3, k.swordW);
          if (this._lowW > 0.01) levelBlade(k.sword3, this._lowW, LOW_DIR, -swSide);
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
        placeWeapon(k.gun2, k.gunHook, this.world[NERO_BONES.offMount], _g2, aimed);
      }
    }
    // Shii-Cho saber throw: the blade is out of the hand (specials.js ThrownSaber draws it)
    // (bare: unarmed until the story hands over the gear)
    // (noSword: Niman's Exile and the soldier, except in a Force user's Final Attack, caneLit)
    if (this.swordThrown || (this.noSword && !this.caneLit) || this.bare) { k.sword.visible = false; this._swHid = true; }
    else if (this._swHid) { this._swHid = false; if (!k.gun2) k.sword.visible = true; }
    if (k.swordLong && k.swordLong !== k.sword) k.swordLong.visible = false;
    // the finisher's blade in the cane's place, as the hilt sits: that is the backhand grip (user: turned the other
    // way, its blade came out of the thumb side). Between stabs the vibroblade rides on the back
    if (k.swordFin) {
      const f = k.swordFin, fb = f.userData.blades?.[0];
      const inHand = this.cane && (this.caneLit || (fb && fb.scale.z > 0.02));
      if (inHand) {
        f.position.copy(k.sword.position); f.quaternion.copy(k.sword.quaternion); f.scale.copy(k.sword.scale);
        k.sword.visible = false; this._swHid = true;
      }
      f.visible = !!inHand || (this.cane && f.userData.steel && !this.bare && sheathOnBack(f, k.back, k.swordHook, 1));
    }
    this._placeFists();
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
    if (this.combatOff && !this.iaido) this._combatT = 0; // out of combat (player.js): off now
    else if (this.swordActive) this._combatT = COMBAT_HOLD;
    else this._combatT = Math.max(0, (this._combatT || 0) - 1 / 60);
    const inCombat = this._combatT > 0;
    const on = this.cane ? false : this.iaido ? (this.swordActive && !this.offhandSword && !this.locoDrawn && !this.yamatoRest) : inCombat && !this.swordOnBack;
    const scene = this.group.parent;
    for (const p of [k.swordMain, k.swordY, k.sword2, k.sword2S, k.sword3, k.swordFin]) {
      const bl = p && p.userData.blades;
      if (!bl) continue;
      const fin = p === k.swordFin;
      const lit = fin ? !!(this.cane && this.caneLit) : (p === k.sword || (this.dualSabers && p === k.sword3)) ? on || (p === k.sword && this._specBack) : false;
      for (const b of bl) {
        // ignite: eased extension to full length; retract: Vergil's slow slide back in after a
        // cut during combat, otherwise a quick switch-off
        // Yamato A1-2 (hilt strikes, offhandSword): blade gone at once, never seen sliding in
        const s = this._extStep(b.scale.z, lit, inCombat, p === k.sword);
        b.scale.z = Math.max(s, 1e-4);
        b.visible = s >= 0.02;
        // Force Charge move: a bright recoloured trail; the blade keeps its size (user: no glowing blade, only the hand)
        const th = 1;
        b.scale.x += (th - b.scale.x) * 0.3; b.scale.y += (th - b.scale.y) * 0.3;
        // noOffTrail (Force Edge's Combo A, user): only Force Edge swings, so no trail off the Yamato hand
        const offQuiet = this.noOffTrail && this.dualSabers && p === k.sword3;
        if (!b.userData.noTrail) stepTrail(b, scene, p.visible && b.visible && this.swordActive && s > 0.6 && !offQuiet && this.sheathK == null && !this.guardStill, this.forceMove ? (this.redCharge ? OVER_TRAIL : FORCE_TRAIL) : null);
      }
    }
    this._updateQuillons(on);
    this._updateStaff(on, inCombat);
    this._stepFists(scene);
    // weapon-hand aura flares to full during a Force move, back to the charge level after
    if (this.forceMove !== this._fmPrev) { this._fmPrev = this.forceMove; this._handGlow('swordHook', this.redCharge ? 0xff4a2a : 0x6fb0ff, this.forceMove ? 1 : (this._exLv || 0) / 3); }
    this._stepRevPulse(1 / 60);
    this._stepTomboy(1 / 60);
    this._stepGlows(1 / 60);
    // every weapon's trail keeps stepping, the ones not in use as inactive: a style switch swaps
    // k.sword (and drops the Force Edge off-hand), and a trail no longer stepped froze in the air
    // where the last swing left it (user: trails sometimes get left)
    for (const p of [k.swordMain, k.swordY, k.sword2, k.sword3, k.swordLong]) {
      if (!p) continue;
      const inUse = p === k.sword || (this.dualSabers && p === k.sword3);
      const offQuiet = this.noOffTrail && this.dualSabers && p === k.sword3;
      for (const a of p.userData.trailAnchors || []) stepTrail(a, scene, inUse && p.visible && this.swordActive && !offQuiet && this.sheathK == null && !this.guardStill, this.forceMove ? (this.redCharge ? OVER_TRAIL : FORCE_TRAIL) : null);
    }
  }

  // Djem So (Tomboy) as a Jedi (user): a cross-guard saber, two short vents out of the emitter at
  // right angles, lit with the main blade. Built on first use
  _updateQuillons(on) {
    const p = this.k.swordMain, b = p && p.userData.blades && p.userData.blades[0];
    if (!b) return;
    const want = this.tomboy && p === this.k.sword && on;
    if (want && !p.userData.quillons) {
      p.userData.quillons = [-1, 1].map((s) => {
        const a = new THREE.Object3D();
        a.position.copy(b.position); a.position.z += 0.035;
        a.rotation.y = s * Math.PI / 2;
        b.parent.add(a);
        const q = makeBlade(a, b.userData.color, 0.13);
        for (const c of [...q.children]) if (c.isLight) q.remove(c); // the main blade lights it
        q.scale.z = 1e-4; q.visible = false;
        return q;
      });
    }
    for (const q of p.userData.quillons || []) {
      q.scale.z = want ? Math.min(1, Math.max(b.scale.z, 1e-4)) : Math.max(1e-4, q.scale.z * 0.6);
      q.visible = q.scale.z >= 0.05;
    }
  }
  // soldier Yamato quarterstaff (user: it's expandable, so the iaido "hilt" works): collapsed to a
  // short hilt, telescopes out on the cut (same moments the saber would ignite), slides back after
  // KOTOR's staff model already rests telescoped: its segment nodes sit stacked on the grip (a short
  // hilt). Extended = the segments slid out to their own places (node offsets to 0): the full staff
  // one step of a blade's extension (0..1), shared by the sabers and the soldier Yamato's
  // telescoping staff (user: same speed both ways)
  _extStep(x, lit, inCombat, main) {
    let s = lit ? x + (1 - x) * 0.3
      : this.offhandSword ? 0
      : (this.iaido && inCombat ? x - 0.018 - x * 0.01 : x * 0.65);
    if (lit && s > 0.995) s = 1;
    // Yamato's sheathing tail (player.js def.sheath): the blade slides in with the scabbard hand
    if (this.iaido && this.sheathK != null && main) s = Math.min(s, 1 - this.sheathK);
    return Math.max(0, s);
  }

  _updateStaff(on, inCombat) {
    const p = this.k.swordY;
    if (!p || !p.userData.staff) return;
    const km = p.userData.kmodel;
    if (!p.userData.segs) p.userData.segs = km.nodes.filter((n, i) => i > 1 && n.parent >= 1);
    const lit = p === this.k.sword && on;
    let e = this._extStep(p.userData.ext ?? 0, lit, inCombat, p === this.k.sword);
    if (e < 0.01) e = 0;
    p.userData.ext = e;
    for (const n of p.userData.segs) n.obj.position.copy(n.restP).multiplyScalar(1 - e);
    for (const a of p.userData.trailAnchors || []) a.userData.len = 0.4 + 0.85 * e; // swing trail out to the tip
  }
  // Echani: on both fists, +Z along the forearm
  _placeFists() {
    const k = this.k, on = !!this.fists && !!k.gaunt;
    for (const gt of k.gaunt || []) gt.visible = on;
    if (!on) return;
    this.group.getWorldQuaternion(_gaQ).invert();
    ['r', 'l'].forEach((s, i) => {
      const fa = k.model.node(s + 'forearm_g'), h = k.model.node(s + 'hand_g'), gt = k.gaunt[i];
      if (!fa || !h) { gt.visible = false; return; }
      fa.getWorldPosition(_gaA); h.getWorldPosition(_gaB);
      _gaD.subVectors(_gaB, _gaA).normalize();
      gt.position.copy(_gaB).addScaledVector(_gaD, 0.03).applyMatrix4(_gInv);
      gt.quaternion.setFromUnitVectors(_gaZ, _gaD).premultiply(_gaQ);
    });
  }
  _stepFists(scene) {
    const hot = this._glowK > 0.05 ? { color: (this._fistCol ||= new THREE.Color()).setHex(this._glowCol), gain: 0.85 } : null;
    for (const gt of this.k.gaunt || []) stepTrail(gt.userData.anchor, scene, gt.visible && this._style === 'balrog' && (this.swordActive || this.strikeActive), hot);
    // Kick mode (user): a swing trail off each leg, from mid-shin out past the toes, while a kick
    // is in its hit window. Pale gold, the flare colour while flared up
    const kick = this._style === 'balrogKick';
    if (!scene) return;
    for (const l of this.k.legs || []) {
      if (!kick && !l.trail) continue;
      if (!l.trail) l.trail = new SaberTrail(scene, new THREE.Color(0xffe2a8));
      l.trail.color.setHex(this._glowK > 0.05 ? this._glowCol : 0xffe2a8);
      l.shin.getWorldPosition(_lk); l.foot.getWorldPosition(_lf); l.toe.getWorldPosition(_lt);
      _lb.lerpVectors(_lk, _lf, 0.45);
      _lt.addScaledVector(_lt.clone().sub(_lf), 0.6); // a little past the toes
      l.trail.update(_lb, _lt, kick && this.strikeActive);
    }
  }
  // flare-up (player.updateTkFlare): k 0..1, soldier red / Jedi blue
  setFistGlow(k, color) {
    this._glowK = k; this._glowCol = color; // the trails take the flare colour
    for (const gt of this.k?.gaunt || []) {
      const u = gt.userData;
      u.light.color.setHex(color); u.light.intensity = 5 * k;
      u.halo.material.color.setHex(color); u.halo.material.opacity = 0.7 * k; u.halo.visible = k > 0.02;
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
    // (user) Djem So is no longer a glaring orange blade: a Jedi's saber grows a cross-guard
    // (_updateQuillons), a soldier carries the long sword. Only Overcharge keeps the shell
    const want = 0 * rest;
    this._tbK = (this._tbK || 0) + (want - (this._tbK || 0)) * Math.min(1, dt * 14);
    // Overcharge (soldier: no Force powers, vibroblades): the same scanline / bloom shell, in red,
    // by charge level, blazing during a charged move and on each rev (user). Lightsabers keep their
    // own Force Charge look (no shell)
    // (user, later) no more: the charge shows on the hand only (setExceed), so the shell stays off
    const ocWant = 0;
    this._ocK = (this._ocK || 0) + (ocWant - (this._ocK || 0)) * Math.min(1, dt * 14);
    const on = this._tbK > 0.01, ocOn = this._ocK > 0.01;
    for (const p of [k.swordMain, k.swordY, k.sword2, k.sword3, k.swordLong]) {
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

  // Force Charge / Overcharge: the weapon hand gets a pulsing aura, stronger per level (0-3). (user: the
  // weapon itself no longer glows, only the hand)
  // one Exceed rev: the hand flares up in the charge colour, then settles (_updateBlades)
  revPulse() { this._revP = 1; }
  _stepRevPulse(dt) {
    if (!(this._revP > 0) || !this.k) return;
    this._revP = Math.max(0, this._revP - dt * 2.5);
    const lv = this._exLv || 0, p = this._revP;
    this._handGlow('swordHook', this.redCharge ? 0xff4a2a : 0x6fb0ff, Math.max(this.forceMove ? 1 : lv / 3, p));
    if (p === 0) this.setExceed(lv); // back to the steady per-bar glow
  }
  // Tomboy on (Djem So form): see _stepTomboy
  // Vergil in Focus (player.js updateFocus; user: a slight glow on the character, blue, a soldier's red): his outline lights
  // up softly, more at the second level, easing in and out. One pair of uniforms for all of the body's materials
  stepFocus(on, lv, red, dt) {
    const F = this._focusGlow || (this._focusGlow = { k: 0, t: 0, u: { value: new THREE.Color(0, 0, 0) } });
    F.t += dt;
    const model = this.k?.model;
    if (on && model && F.model !== model) { // a new body too (setBody). Done as he takes up the style, not at the level-up: it recompiles
      F.model = model;
      for (const m of model.materials) {
        if (m.userData.focusGlow || !m.isMeshStandardMaterial) continue;
        m.userData.focusGlow = true;
        const before = m.onBeforeCompile, key = m.customProgramCacheKey();
        m.onBeforeCompile = (sh, r) => {
          before.call(m, sh, r);
          sh.uniforms.focusGlow = F.u;
          sh.fragmentShader = 'uniform vec3 focusGlow;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', `
            outgoingLight += focusGlow * (0.012 + 0.45 * pow(1.0 - abs(dot(normalize(vViewPosition), normalize(normal))), 3.0));
            #include <opaque_fragment>`);
        };
        m.customProgramCacheKey = () => key + '|focus';
        m.needsUpdate = true;
      }
    }
    F.k += ((on ? [0, 0.45, 0.8][lv] || 0 : 0) - F.k) * Math.min(1, dt * 5);
    if (F.k < 0.004) F.k = 0;
    F.u.value.setHex(red ? 0xff3a20 : 0x3f9bff).multiplyScalar(F.k * (1 + 0.12 * Math.sin(F.t * 5)));
  }
  setTomboy(on) {
    const was = !!this.tomboy;
    this.tomboy = !!on;
    if (was !== this.tomboy && this._style) this.setWeaponSet(this._style, this._powers);
  }
  tomboyFlare(k = 1) { this._tbFlare = Math.max(this._tbFlare || 0, k); }
  setExceed(level) {
    if (this.k) {
      // (user) the hand alone shows the charge: the weapon's own glow (emissive, Overcharge's red shell) is gone
      this._exLv = level;
      this._handGlow('swordHook', this.redCharge ? 0xff4a2a : 0x6fb0ff, this.forceMove ? 1 : level / 3);
      return;
    }
    this._exLv = level; // the stand-in stick sword: no glow either
  }
}

const _e = new THREE.Euler(), _om = new THREE.Matrix4();
const _g2 = { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0 };
const _gaA = new THREE.Vector3(), _gaB = new THREE.Vector3(), _gaD = new THREE.Vector3(), _gaZ = new THREE.Vector3(0, 0, 1), _gaQ = new THREE.Quaternion();
// Echani: what goes with each bare fist (+Z = along the forearm, out past it). Nothing to see at rest: the line
// its swing trail follows, and a halo + light for the flare-up
function makeFist() {
  const g = new THREE.Group();
  const anchor = new THREE.Object3D();
  anchor.userData = { len: 0.14, base: -0.1, color: new THREE.Color(0xffe2a8) };
  const light = new THREE.PointLight(0xff3020, 0, 2.5);
  light.position.z = 0.05;
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff3020, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false }));
  halo.scale.setScalar(0.6); halo.position.z = 0.05; halo.visible = false;
  g.add(anchor, light, halo);
  g.userData = { anchor, light, halo };
  return g;
}
const _g3 = { rx: 0, ry: 0, rz: 0, x: 0, y: 0, z: 0 };
const _tb = new THREE.Vector3(), _tt = new THREE.Vector3();
// Force Charge move trail: pale electric blue, much brighter than a normal swing
const FORCE_TRAIL = { color: new THREE.Color(0xa8d8ff), gain: 0.85 };
const OVER_TRAIL = { color: new THREE.Color(0xff7a5a), gain: 0.85 }; // soldier Overcharge: red
// Tomboy (Nero's Djem So form): the limiter is off, the blade runs white-hot orange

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
const _aimS = new THREE.Vector3(), _aimP = new THREE.Vector3(), _aimM = new THREE.Matrix4(), _aimE = new THREE.Euler(), AIM_YAW = 0.9, AIM_PITCH = 1.25; // rad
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
const _lk = new THREE.Vector3(), _lf = new THREE.Vector3(), _lt = new THREE.Vector3(), _lb = new THREE.Vector3(); // kick trails
const _fa = new THREE.Vector3();
// sheathed on the back (character space): hilt up over the sword-hand shoulder, blade tip down
// toward the other hip, flat against the back. The frame comes from the KOTOR torso bones, so the
// blade follows the lean and twist of the run. Returns false when the bones are missing.
const _sU = new THREE.Vector3(), _sR = new THREE.Vector3(), _sB = new THREE.Vector3(), _sP = new THREE.Vector3(),
  _sQ = new THREE.Vector3(), _sD = new THREE.Vector3(), _sS = new THREE.Vector3(), _sM1 = new THREE.Matrix4(), _sM2 = new THREE.Matrix4();
// flip = -1: the mirror slant (hilt over the other shoulder), for a crossed pair
// tilt: the tip swung out from the back by that much (the long spectral blade cleared a robe's skirt only so, user)
function sheathOnBack(obj, bk, hand, flip = 1, tilt = 0) {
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
  if (tilt) _sD.addScaledVector(_sB, tilt).normalize();
  const flatN = _sQ.copy(_sB).addScaledVector(_sD, -_sB.dot(_sD)).normalize();
  // the blade's edge side (the vibroblade's hooked edge, KOTOR -Y) faces up and out over the
  // shoulder on either side: the frame below alone always put it toward the character's right,
  // so with the hilt over the right shoulder the edge faced down (user: mirror for the right hand)
  if (side > 0) flatN.negate();
  // rotation taking the weapon's (blade, flat) axes onto (blade dir, out of the back)
  const ax = bladeAxis(obj);
  if (!ax) return false;
  const fn = flatAxis(obj, ax);
  _sM1.makeBasis(ax, fn, _fa.crossVectors(ax, fn));
  _sM2.makeBasis(_sD, flatN, _sS.crossVectors(_sD, flatN));
  obj.quaternion.setFromRotationMatrix(_sM2.multiply(_sM1.transpose()));
  // grip (the prop's origin) just above the sword-hand shoulder blade, a hand's width off the
  // back; the blade runs down and across from there
  obj.position.copy(_sP).addScaledVector(_sB, (flip < 0 ? 0.19 : 0.16) + tilt * 0.12).addScaledVector(_sU, 0.22).addScaledVector(_sR, side * 0.14);
  return true;
}
// turn a held weapon (character space, facing +Z) so its blade lies level, pointing back and a
// little outward from the hand's side; w blends from the hand's own angle (0) to level (1)
const _bd = new THREE.Vector3(), _bt = new THREE.Vector3(), _bq = new THREE.Quaternion(), _bI = new THREE.Quaternion();
// dir (optional): [out, up, forward] target instead of level-backward; "out" follows the hand's side
const LOW_DIR = [0.2, -0.75, 0.6]; // Force Edge sabers held low: tips down-forward, a little out
const _gsQ = new THREE.Quaternion(), _gsZ = new THREE.Vector3(0, 0, 1);
function levelBlade(obj, w, dir = null, side = 0) {
  const ax = bladeAxis(obj);
  if (!ax) return;
  _bd.copy(ax).applyQuaternion(obj.quaternion);
  const sx = side || Math.sign(obj.position.x || 1);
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
    model.retexture(m.tex); // skin variant (Sith patrol leader's red armour, Gamorrean / commoner variations)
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

// A KOTOR body moved by DMC5 clips through the player's own retarget: the bosses fight with DMC5's basic moves,
// the lesser enemies keep KOTOR's swings (user, starting with Malak). Its own Animator over the player's AnimLib
// (the same banks and handedness, so the same NERO_TO_KOTOR sides). Between its moves the body goes back to its
// KOTOR clips: play() eases in from whatever pose KOTOR left, the KOTOR animator eases out by itself.
export class DmcPuppet {
  constructor(lib, model, group) {
    this.lib = lib; this.model = model; this.group = group;
    this.anim = new Animator(lib);
    const nb = lib.nb, bones = lib.bones;
    this.world = Array.from({ length: nb }, () => new THREE.Matrix4());
    const order = [], seen = new Set();
    const visit = (i) => { if (seen.has(i)) return; if (bones[i].parent >= 0) visit(bones[i].parent); seen.add(i); order.push(i); };
    bones.forEach((_, i) => visit(i));
    this.order = order;
    const restQ = [], restP = [];
    for (const i of order) {
      const q = new THREE.Quaternion().fromArray(lib.bindRot, i * 4), p = new THREE.Vector3().fromArray(lib.bindPos, i * 3);
      const pr = bones[i].parent;
      if (pr >= 0) { p.applyQuaternion(restQ[pr]).add(restP[pr]); q.premultiply(restQ[pr]); }
      restQ[i] = q; restP[i] = p;
    }
    const world = this.world;
    this.rt = new Retarget(model, NERO_TO_KOTOR, {
      restQ: (b, o) => o.copy(restQ[b]),
      restP: (b, o) => o.copy(restP[b]).multiplyScalar(0.01),
      q: (b, o) => o.setFromRotationMatrix(world[b]),
      p: (b, o) => o.setFromMatrixPosition(world[b]).multiplyScalar(0.01),
    }, { node: 'rootdummy', src: NERO_BONES.hips });
    // the weapon hand the DMC clips swing with (the player's rule: KOTOR's left hand unless mirrored), and the
    // DMC5 grip on its mount (StickFigure.attachKotor)
    this.hook = model.node(lib.mirror ? 'rhand' : 'lhand');
    this.grip = lib.mirror ? { rx: 146.4, ry: -87.5, rz: 56.4, x: 0, y: 0, z: 0 } : { rx: 146.5, ry: 87.5, rz: -56.6, x: 0, y: 0, z: 0 };
    this.on = false; this.w = 0;
    this._fromQ = model.nodes.map(() => new THREE.Quaternion());
    this._fromP = new THREE.Vector3();
    this.prop = null;
  }

  // a move starts: the KOTOR pose of the moment is where it eases in from; the weapon goes on the DMC mount
  play(clip, { speed = 1, blend = 0.12, prop = null } = {}) {
    if (!clip) return false;
    if (!this.on) {
      this.model.nodes.forEach((n, i) => this._fromQ[i].copy(n.obj.quaternion));
      const h = this.rt.hips && this.model.nodes[this.rt.hips.i];
      if (h) this._fromP.copy(h.obj.position);
      this.w = 0;
      this.blendDur = blend;
    }
    this.on = true;
    this.anim.play(clip, { loop: false, blend: 0.08, speed });
    if (prop && this.prop !== prop) {
      this.prop = prop;
      this._home = { parent: prop.parent, q: prop.quaternion.clone(), p: prop.position.clone() };
      this.group.add(prop);
    }
    return true;
  }
  // back to the KOTOR clips: the weapon goes back to the hand hook it came from
  stop() {
    this.on = false;
    const p = this.prop, h = this._home;
    if (p && h) { h.parent?.add(p); p.quaternion.copy(h.q); p.position.copy(h.p); }
    this.prop = null;
  }

  update(dt) {
    if (!this.on) return;
    const A = this.anim;
    A.update(dt);
    const P = A.pos, R = A.rot, bones = this.lib.bones;
    for (const i of this.order) {
      _a.set(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
      _q.set(R[i * 4], R[i * 4 + 1], R[i * 4 + 2], R[i * 4 + 3]);
      _m.compose(_a, _q, _s.set(1, 1, 1));
      const pr = bones[i].parent;
      if (pr >= 0) this.world[i].multiplyMatrices(this.world[pr], _m); else this.world[i].copy(_m);
    }
    this.rt.update();
    if (this.blendDur > 0 && this.w < 1) {
      this.w = Math.min(1, this.w + dt / this.blendDur);
      const nodes = this.model.nodes, w = this.w;
      for (let i = 0; i < nodes.length; i++) nodes[i].obj.quaternion.copy(_tq.copy(this._fromQ[i]).slerp(nodes[i].obj.quaternion, w));
      const h = this.rt.hips && nodes[this.rt.hips.i];
      if (h) h.obj.position.lerpVectors(this._fromP, h.obj.position, w);
    }
    if (this.prop && this.hook) {
      this.group.updateMatrixWorld(true);
      _gInv.copy(this.group.matrixWorld).invert();
      placeWeapon(this.prop, this.hook, this.world[NERO_BONES.swordMount], this.grip, 1);
    }
  }
}
