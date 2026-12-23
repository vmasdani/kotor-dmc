// Ambient life of a KOTOR area: the module's own props (placeables: crates, terminals, benches,
// the Star Map) and its non-hostile people (commoners, droids, Sith patrols that walk past).
// Built from assets/kotor/mod/<map>.json (tools/kotor_module.py: the module's .git + templates
// resolved to model / head / texture). Missing digest or models: the area is just empty.
//
// NPCs are not targets: no HP, enemies and allies ignore them. Campaign scenes (campaign.js)
// drive them by resref / tag: walk somewhere, shoot or strike another NPC, die, turn hostile.
import * as THREE from 'three';
import { KModel, KAnimator, setNodeAlpha, fetchModels, makeProp, addSaberBlade, fetchRetry } from './kotor.js';
import { txiFlags, flipbook } from './world.js';

// about the light the scene gives a door's upright face, on the rooms' lightmap scale: the hemisphere light (0.9) reaches a
// standard material as colour / PI, about 0.2
const BASE_LIT = 0.2;

const _v = new THREE.Vector3();
const NEAR = 55;          // m: NPCs further than this from the player skip animation updates
const MAX_NPCS = 40;
const SKIP_PROPS = new Set(['plc_invis', 'k2/plc_invis']);
// props that play their own clips (tools: panim_<model>, with scale and alpha keys): the Star Map, closed until used,
// then KOTOR's opening (off2on), the full map of the stars once (animloop06: the galaxy, the routes, the zoom on the
// sun) and the turning star dome after it (animloop01; animloop06 fades it all out at its end)
const PROP_ANIM = { plc_starmap: 'panim_plc_starmap' };
// a door model's open / close clips: danim_<model>, in the same folder (k2/dor_per01 -> k2/danim_dor_per01)
const doorAnim = (m) => m.replace(/[^/]*$/, 'danim_$&');
// party members appear in their own outfit in KOTOR, not the bare body + clothes texture the
// module templates give (Canderous at the Undercity salvage site)
const PARTY_BODY = { p_candba: ['p_candbb', 'p_candbb01'] };
// the same for party members on a shared bare body, told apart by their head (KOTOR 2: Atton's ribbed jacket)
const PARTY_BODY_BY_HEAD = { 'k2/p_attonh': ['k2/p_attonbb'] };
const partyBody = (r) => PARTY_BODY[r.model] || PARTY_BODY_BY_HEAD[r.head];
// creatures with their own rigs (setup's creature animation loop)
const CREATURE_ANIM = { c_drdwar: 'anim_drdwar', c_drdassassin: 'anim_drdassassin', c_khounda: 'anim_khound', c_drdmkfour: 'anim_drdmkfour',
  c_kataarn: 'anim_kataarn', c_kinrath: 'anim_kinrath', c_terantanak: 'anim_terantanak', c_tukata: 'anim_tukata', c_rancor: 'anim_rancor',
  c_rakghoul: 'anim_rakghoul', c_gammorean: 'anim_gammorean', c_drdprobe: 'anim_drdprobe',
  c_drdprot: 'anim_drdprot', c_ithorian: 'anim_ithorian', c_drdmktwo: 'anim_drdmktwo', // protocol droids, Ithorians, Mark II droids
  c_tach: 'anim_tach', // Kashyyyk tach (user: they T-posed with no clips); the same for the rest:
  // Selkath: no creatures in KOTOR's tables, but their own rig: human clips slumped them over (user: the Sith base
  // apprentices looked asleep), as the Selkath fighters were (boss.js anim_selkath)
  n_selkath: 'anim_selkath',
  c_jawa: 'anim_jawa', c_ronto: 'anim_ronto', c_dewback: 'anim_dewback', c_kraytdragon: 'anim_kraytdragon', c_bantha: 'anim_bantha',
  // KOTOR 2: its rigs' own clips (T3-M4 and the HK-50s are no creatures there, but have their own rigs too)
  'k2/c_mk1_drd': 'k2/anim_mk1_drd', 'k2/c_mk2_drd': 'k2/anim_mk2_drd', 'k2/c_drdmkone': 'k2/anim_drdmkone', 'k2/c_drdsentry': 'k2/anim_drdsentry',
  'k2/c_cannok': 'k2/anim_cannok', 'k2/c_tankdroid': 'k2/anim_tankdroid', 'k2/c_gammorean': 'k2/anim_gammorean', 'k2/c_drdwar': 'k2/anim_drdwar',
  'k2/c_ithorian': 'k2/anim_ithorian', 'k2/c_drdprot': 'k2/anim_drdprot', 'k2/c_drdprobe': 'k2/anim_drdprobe',
  'k2/c_khounda': 'k2/anim_khounda', 'k2/c_khoundb': 'k2/anim_khoundb', 'k2/c_hutt': 'k2/anim_hutt', 'k2/c_toydarian': 'k2/anim_toydarian', 'k2/c_condrdm': 'k2/anim_condrdm', 'k2/p_g0t0': 'k2/anim_g0t0',
  'k2/p_t3m4': 'k2/anim_t3m4', 'k2/p_hk47': 'k2/anim_hk50',
  'k2/c_kinrath': 'k2/anim_kinrath', 'k2/c_laigrek': 'k2/anim_laigrek', 'k2/c_tukata': 'k2/anim_tukata', 'k2/c_verkaal': 'k2/anim_verkaal', 'k2/c_hssiss': 'k2/anim_hssiss',
  'k2/c_drexl': 'k2/anim_drexl', 'k2/c_malbeast': 'k2/anim_malbeast', 'k2/c_malbeastl': 'k2/anim_malbeastl', 'k2/c_maalrass': 'k2/anim_maalrass', 'k2/c_bomabeast': 'k2/anim_bomabeast',
  'k2/c_bomabeastv': 'k2/anim_bomabeastv', 'k2/c_zakkeg': 'k2/anim_zakkeg', 'k2/c_drdassassin': 'k2/anim_drdassassin',
  c_drdmkone: 'anim_drdmkone', c_gizka: 'anim_gizka', c_drdspyder: 'anim_drdspyder', c_twohead: 'anim_twohead',
  c_drdastro: 'anim_drdastro', p_t3m3: 'anim_drdastro' }; // astromechs share T3-M3's clips

// KOTOR facing vector [x, y] -> game yaw
export const faceYaw = (f) => Math.atan2(-f[0], f[1]);

const DOOR_MAX = 1.2; // seconds a door may take to open (user: Hrakert's 4.1 s clip was too long to wait for)

export class Npc {
  constructor(life, rec) {
    const g = life.game, K = life.K;
    this.life = life;
    this.rec = rec;
    this.game = g;
    this.group = new THREE.Group();
    this.model = new KModel(K[rec.model], rec.head ? K[rec.head] : undefined);
    this.model.retexture(rec.tex);
    this.group.add(this.model.root);
    // people (every non-creature model chains to the s_male / s_female supermodels) share the
    // merged human clips; creatures use their own rig's clips, or stand still without them
    const animName = rec.anim || CREATURE_ANIM[rec.model] || (rec.model === 'c_holorakata' ? 'anim_male' : null) || // the Star Map hologram: a man's rig, stays put
      (rec.creature ? null : rec.female ? 'anim_female' : 'anim_male');
    this.anim = animName && K[animName] ? new KAnimator(this.model, K[animName]) : null;
    this.pos = this.group.position;
    // gamePos: an actor made on the spot (a teammate handed to a scene) stands exactly there
    const p = rec.gamePos ? rec.gamePos.clone() : g.world.toGame(rec.pos[0], rec.pos[1], rec.pos[2] || 0);
    if (!rec.gamePos) { const gy = g.world.groundAt(p.x, p.z, rec.pos[2] === undefined ? undefined : p.y + 1); p.y = gy ?? p.y; } // no height given: the floor there
    this.pos.copy(p);
    this.home = p.clone();
    this.yaw = faceYaw(rec.face || [0, 1]);
    this.mode = rec.mode || 'idle';     // idle | wander | patrol | scripted | dead
    this.goal = null;
    this.speed = 1.3;
    this.wait = Math.random() * 4;
    this.dead = false;
    this.removed = false;
    this.navSt = {};
    this._clip = null;
    this.play('pause1', true);
    g.scene.add(this.group);
  }

  play(clip, loop = true, speed = 1, restart = false) {
    if (!this.anim) return;
    const c = this.anim.has(clip) ? clip : this.anim.has('pause1') ? 'pause1' : null;
    if (!c || (c === this._clip && !restart)) return;
    this._clip = c;
    this.anim.play(c, { loop, blend: 0.25, speed, restart });
  }

  // weapon in the right hand (scenes: a duel, a trooper's rifle)
  arm(name, saber) {
    const W = this.life.K[name];
    if (!W) return;
    const prop = makeProp(W);
    prop.quaternion.copy(this.model.root.quaternion).invert();
    if (saber) addSaberBlade(prop, W, saber);
    this.model.node('rhand')?.add(prop);
    this.prop = prop;
  }

  walkTo(p, speed = 1.4) { this.goal = p.clone(); this.speed = speed; this.mode = 'scripted'; }
  arrived() { return !this.goal; }
  face(p) { this.yaw = Math.atan2(p.x - this.pos.x, p.z - this.pos.z); }

  die() {
    if (this.dead) return;
    this.dead = true; this.mode = 'dead'; this.goal = null;
    if (this.anim?.has('die')) { this._clip = 'die'; this.anim.play('die', { loop: false, blend: 0.15, speed: 1 }); }
    else this.group.rotation.z = Math.PI / 2;
  }

  remove() {
    if (this.removed) return;
    this.removed = true;
    this.game.scene.remove(this.group);
  }

  update(dt, player) {
    if (this.removed) return;
    const g = this.game;
    const far = this.mode !== 'scripted' // scene actors always move: a scene may play far from the player (they stood in the bind pose)
      && Math.hypot(player.pos.x - this.pos.x, player.pos.z - this.pos.z) > NEAR
      && g.camera.position.distanceTo(this.pos) > NEAR; // nor anyone a cutscene's camera looks at
    if (!this.dead) {
      // pick a new spot now and then (wanderers stay near home, patrols walk further)
      if (!this.goal && (this.mode === 'wander' || this.mode === 'patrol')) {
        this.wait -= dt;
        if (this.wait <= 0) {
          const r = this.mode === 'patrol' ? [6, 14] : [1.5, 5];
          const q = g.world.randomPoint(this.home.x, this.home.z, r[0], r[1], this.home.y);
          if (q && Math.abs(q.y - this.home.y) < 1.5) { this.goal = q; this.speed = this.mode === 'patrol' ? 1.5 : 1.1 + Math.random() * 0.4; }
          this.wait = 3 + Math.random() * 6;
        }
      }
      if (this.goal) {
        const wp = g.world.steer(this.pos, this.goal, this.navSt, g.time);
        _v.set(wp.x - this.pos.x, 0, wp.z - this.pos.z);
        const d = _v.length();
        const gd = Math.hypot(this.goal.x - this.pos.x, this.goal.z - this.pos.z);
        // stuck (user: a scene hung while someone ran on the spot against a wall): no nearer for 1.5 s, or well past the
        // time the walk should take. A scene actor is put on the spot so the scene goes on; anyone else gives up
        const W = this._walk?.goal === this.goal ? this._walk : (this._walk = { goal: this.goal, t: 0, stall: 0, best: gd, cap: gd / Math.max(0.5, this.speed) * 1.6 + 2 });
        W.t += dt;
        if (gd < W.best - 0.25) { W.best = gd; W.stall = 0; } else W.stall += dt;
        if (gd >= 0.4 && (W.stall > 1.5 || W.t > W.cap)) {
          if (this.mode === 'scripted') {
            this.pos.set(this.goal.x, g.world.groundAt(this.goal.x, this.goal.z, this.goal.y + 0.8) ?? this.goal.y, this.goal.z);
          }
          this.goal = null; this.play('pause1');
        } else if (gd < 0.4) { this.goal = null; this.play('pause1'); }
        else {
          const want = Math.atan2(_v.x, _v.z);
          this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * 5);
          const step = Math.min(d, this.speed * dt);
          const prev = this.pos.clone();
          if (d > 1e-4) { this.pos.x += (_v.x / d) * step; this.pos.z += (_v.z / d) * step; }
          g.world.constrain(this.pos, prev);
          const gy = g.world.groundAt(this.pos.x, this.pos.z, this.pos.y + 0.8);
          if (gy !== null) this.pos.y = gy;
          const run = this.speed > 2.6;
          this.play(run ? 'run' : 'walk', true, run ? this.speed / 4 : this.speed / 1.5);
        }
      } else if (this.mode !== 'scripted' && this._clip !== 'pause1' && this.anim?.finished) this.play('pause1');
      // soft body: the player slides around people instead of through them
      _v.subVectors(player.pos, this.pos).setY(0);
      const pd = _v.length(), rad = this.rec.creature ? 0.6 : 0.5;
      if (pd < rad && pd > 1e-4 && Math.abs(player.pos.y - this.pos.y) < 1.8) player.pos.addScaledVector(_v, (rad - pd) / pd);
    }
    this.group.rotation.y = this.yaw;
    if (!far && this.anim) this.anim.update(dt);
  }
}

export class Life {
  // opts: { skip: resrefs / tags not placed at the start (scene actors, enemies, party members),
  //         people: place the neutral NPCs (default false: props only), props (default true) }
  constructor(game, digest, K, opts = {}) {
    this.game = game;
    this.digest = digest;
    this.K = K;
    this.npcs = [];
    this.props = [];
    const skip = new Set((opts.skip || []).map((s) => s.toLowerCase()));
    this.skip = skip;
    // scene actors placed at the start stand where KOTOR put them (no wandering off)
    this.hold = new Set((opts.hold || []).map((s) => s.toLowerCase()));
    if (opts.props !== false) this._props(opts.hideProps || []);
    this.doors = [];
    this.pass = new Set((opts.pass || []).map((t) => t.toLowerCase()));
    this._doors();
    // people: neutral (5) and friendly (2, 4) creatures; hostiles are the campaign's job
    // people: true = all of them, or a list of resrefs / tags (only those)
    const only = Array.isArray(opts.people) ? new Set(opts.people.map((s) => s.toLowerCase())) : null;
    for (const rec of opts.people ? digest.creatures : []) {
      if (this.npcs.length >= MAX_NPCS) break;
      if (rec.fac === 1 || rec.fac === 3) continue;
      if (/^(k2\/)?c_turret/.test(rec.model)) continue; // gun emplacements (the swoop track's), not people
      if (only && !only.has(rec.resref) && !only.has(rec.tag)) continue;
      if (skip.has(rec.resref) || skip.has(rec.tag)) continue;
      this.spawn(rec);
    }
  }

  _props(hide) {
    const w = this.game.world, K = this.K;
    for (const p of this.digest.placeables) {
      if (SKIP_PROPS.has(p.model) || !K[p.model] || hide.includes(p.tag) || hide.includes(p.resref)) continue;
      const m = new KModel(K[p.model]);
      // placeables live in KOTOR space inside the world group (like the room models)
      m.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), p.bearing);
      m.root.position.set(p.pos[0], p.pos[1], p.pos[2]);
      w.group.add(m.root);
      this.props.push({ rec: p, model: m });
      this._relight(m);
      if (p.model.startsWith('k2/') || /fccage/.test(p.model)) this._glow(m); // (KOTOR 1: the Leviathan's torture cages)
      this._solid(this.props[this.props.length - 1]);
      if (K[PROP_ANIM[p.model]]) this._animProp(this.props[this.props.length - 1], K[PROP_ANIM[p.model]]);
    }
  }

  // the hologram's parts (every node a clip fades) glow instead of standing solid: additive, so the star dome's black
  // is see-through (it stood as a grey ball, user). They start as the opening starts them: the closed shell shown, the
  // rest gone (KOTOR keeps that in the model's own fixed alpha, which isn't converted)
  _animProp(p, set) {
    const m = p.model, open = set.anims.find((a) => a.name === 'off2on'), first = new Map();
    for (const a of set.anims) for (const [n, tr] of Object.entries(a.nodes)) if (tr.a && !first.has(n)) first.set(n, 0);
    for (const [n, tr] of Object.entries(open?.nodes || {})) if (tr.a) first.set(n, tr.a[0][1]);
    for (const [n, a0] of first) {
      const o = m.node(n);
      if (!o) continue;
      if (a0 < 0.99) for (const c of o.children) {
        if (!c.isMesh) continue;
        const old = c.material;
        // a light colour over a texture, brighter than white (the star dome's diffuse is black, which drew nothing at all added on; at
        // white it was faint against the cave; this bright it went snow white, so a hologram blue)
        c.material = new THREE.MeshBasicMaterial({ map: old.map || null, color: old.map ? new THREE.Color(0.75, 1.0, 1.45) : old.color?.clone() || 0xffffff, transparent: true,
          blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
        c.castShadow = false;
      }
      setNodeAlpha(o, a0);
    }
    p.anim = new KAnimator(m, set);
    p.anim.play('off', { loop: true, blend: 0 });
  }
  // the Star Map nearest a spot (KOTOR coordinates) opens
  openStarMap(kx, ky) {
    let best = null, bd = 10;
    for (const p of this.props) {
      if (!p.anim || p.rec.model !== 'plc_starmap' || p.opened) continue;
      const d = Math.hypot(p.rec.pos[0] - kx, p.rec.pos[1] - ky);
      if (d < bd) { bd = d; best = p; }
    }
    if (!best) return false;
    best.opened = true;
    best.anim.play('off2on', { loop: false, speed: 1.5, blend: 0 });
    best.next = ['animloop06', 'animloop01'];
    return true;
  }

  // a big prop standing on the floor (Telos's parked shuttle, 232tel) is solid: walls round its footprint, or
  // fighters walked through it (user). KOTOR blocks it with the prop's own walkmesh, which isn't read here.
  // Small things (chairs, barrels, crates) stay walk-through, as before
  _solid(p) {
    const root = p.model.root, q = root.quaternion.clone(), pos = root.position.clone();
    root.quaternion.identity(); root.position.set(0, 0, 0); root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(root);
    root.quaternion.copy(q); root.position.copy(pos); root.updateMatrixWorld(true);
    if (box.isEmpty()) return;
    const sx = box.max.x - box.min.x, sy = box.max.y - box.min.y;
    if (Math.max(sx, sy) < 6 || Math.max(sx, sy) > 40 || box.min.z > 1 || box.max.z - box.min.z < 1.5) return;
    // 85 %: a box round wings and fins would stop people well short of the body
    const w = this.game.world, cx = (box.min.x + box.max.x) / 2, cy = (box.min.y + box.max.y) / 2, hx = sx * 0.425, hy = sy * 0.425;
    const c = Math.cos(p.rec.bearing), s = Math.sin(p.rec.bearing), [px, py, pz] = p.rec.pos;
    const pt = (x, y) => w.toGame(px + c * (cx + x) - s * (cy + y), py + s * (cx + x) + c * (cy + y), pz);
    const k = [pt(-hx, -hy), pt(hx, -hy), pt(hx, hy), pt(-hx, hy)];
    p.walls = k.map((a, i) => w.addBlocker(a.x, a.z, k[(i + 1) % 4].x, k[(i + 1) % 4].z));
  }

  // force cages: with the field up nobody walks in or out, with it down the frame stays (user)
  cageOn(tag) {
    for (const p of this.props) {
      if (p.rec.tag !== tag || p.walls) continue;
      const w = this.game.world, c = w.toGame(...p.rec.pos), h = 0.85;
      p.walls = [[-h, -h, h, -h], [h, -h, h, h], [h, h, -h, h], [-h, h, -h, -h]].map(([a, b, d, e]) => w.addBlocker(c.x + a, c.z + b, c.x + d, c.z + e));
    }
  }
  // a prop switched off: a cage loses its field, anything else goes away
  propOff(tag) {
    let n = 0;
    for (const p of this.props) {
      if (p.rec.tag !== tag) continue;
      for (const b of p.walls || []) this.game.world.removeBlocker(b);
      p.walls = null;
      const field = [];
      p.model.root.traverse((o) => { if (o.isMesh && /frcdist/.test(o.material?.map?.name || '')) field.push(o); });
      if (field.length) { n++; for (const o of field) o.visible = false; } else p.model.root.visible = false;
    }
    return n;
  }

  // KOTOR 2 props with energy fields (Peragus force cages) and the force field doors of both games: those
  // panels are glow, not solid sheets. Their pictures are flipbooks
  // doors and props carry no baked light, so the area's light knob (world.js LM_GAIN / LM_LIFT / LM_FILL) passed them
  // by: in the areas made brighter they stayed dark against the walls (user). The same rise for them (World.lightBoost),
  // as light of their own (emissive, their own texture) on top of what the scene lights give them (BASE_LIT)
  async _relight(m, n = null) {
    const w = this.game.world;
    if (!w?.lightBoost) return;
    m.root.updateMatrixWorld(true);
    const b = await w.lightBoost(m.root.getWorldPosition(new THREE.Vector3()), n);
    if (!b) return;
    const k = Math.min(2.5, BASE_LIT * (b.mul - 1) + b.add);
    if (k <= 0.02) return;
    m.root.traverse((o) => {
      const mt = o.isMesh && o.material;
      if (!mt?.map || mt.isMeshBasicMaterial || !mt.emissive) return;
      mt.emissive.setRGB(1, 1, 1); mt.emissiveMap = mt.map; mt.emissiveIntensity = k; mt.needsUpdate = true;
    });
  }
  _glow(m, opacity = 0.28) {
    txiFlags().then((f) => m.root.traverse((o) => {
      const t = o.isMesh && o.material?.map?.name;
      if (t) flipbook(o.material, f.cycle[t]);
      if (!t || !(f.additive.has(t) || /frcdist/.test(t))) return;
      o.material = new THREE.MeshBasicMaterial({ map: o.material.map, transparent: true, opacity,
        blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
      flipbook(o.material, f.cycle[t]);
      o.castShadow = false;
    }));
  }

  // one NPC from a digest record (or a record built by a scene)
  spawn(rec, mode) {
    const pb = partyBody(rec);
    if (pb && this.K[pb[0]]) rec = { ...rec, model: pb[0], tex: pb[1] };
    if (!this.K[rec.model]) return null;
    if (rec.head && !this.K[rec.head]) rec = { ...rec, head: undefined };
    const sith = /sith/.test(rec.tag) || rec.model === 'n_sithsoldier';
    if (!mode && (this.hold.has(rec.resref) || this.hold.has(rec.tag))) mode = 'idle';
    // a creature rig with no animation set (astromechs, ...) stands still instead of gliding about
    const still = rec.creature && !CREATURE_ANIM[rec.model];
    const r = { ...rec, mode: mode || rec.mode || (sith ? 'patrol' : still ? 'idle' : rec.creature ? (Math.random() < 0.5 ? 'wander' : 'idle') : (Math.random() < 0.4 ? 'wander' : 'idle')) };
    try {
      const n = new Npc(this, r);
      this.npcs.push(n);
      return n;
    } catch (err) { console.warn('NPC not built:', rec.resref, err); return null; }
  }

  // a digest record by resref or tag (scene actors that were skipped at the start)
  // k: the k-th creature with that resref / tag (several share one: a pair of door guards)
  record(id, k = 0) {
    id = id.toLowerCase();
    return this.digest.creatures.filter((c) => c.resref === id || c.tag === id)[k] || null;
  }

  // KOTOR's doors (user: doorways opened onto the sky box). A door to another area stays shut and
  // blocks the way, like the game's area transitions; the doors inside an area slide open (the
  // model's own opening1 / closing1 clips, tools danim_<model>) when anyone comes near
  _doors() {
    const w = this.game.world, K = this.K;
    for (const d of this.digest.doors || []) {
      if (!d.model || !K[d.model]) continue;
      const m = new KModel(K[d.model]);
      m.root.quaternion.setFromAxisAngle(new THREE.Vector3(0, 0, 1), d.bearing);
      m.root.position.set(d.pos[0], d.pos[1], d.pos[2]);
      // the untextured 'trans' plane is KOTOR's area-transition marker, never drawn in the game
      m.root.traverse((o) => { if (o.isMesh && !o.material?.map) o.visible = false; });
      // a door the part walks through (opts.pass: the sewer force field) isn't drawn at all:
      // it's no barrier here, and its shimmer read as a cloud in the doorway (user)
      if (this.pass.has(d.tag)) m.root.visible = false;
      w.group.add(m.root);
      this._glow(m, 0.14);
      this._relight(m, { x: -Math.sin(d.bearing), z: -Math.cos(d.bearing) }); // the door's normal (its plane: ax, az below)
      // KOTOR 2's force field doors: their clips push the field metres away through the walls while it
      // fades out; here it just switches off
      const A = /(dor_per0[46]|mydoor2)$/.test(d.model) ? null : K[doorAnim(d.model)];
      const at = w.toGame(d.pos[0], d.pos[1], d.pos[2]);
      // the door plane: KOTOR local X turned by the bearing, flipped into game space
      const ax = -Math.cos(d.bearing), az = Math.sin(d.bearing), half = 1.6;
      const door = { rec: d, model: m, anim: A ? new KAnimator(m, A) : null, open: false, at, blocker: null,
        seg: [at.x - ax * half, at.z - az * half, at.x + ax * half, at.z + az * half],
        // state: 'shut' (closed, blocks), 'auto' (opens as anyone comes near), 'open' (held open).
        // A door to another area stays shut (behind it is only the sky box) unless the part
        // passes through it (opts.pass: the sewer force field)
        state: d.to && !this.pass.has(d.tag) ? 'shut' : 'auto' };
      this.doors.push(door);
      this.setDoor(door, door.state);
    }
  }
  // force fields (user: no walking through them). Locked ones stay up until the part drops them by
  // their tag, the way KOTOR's own consoles do (campaign.js `drops`), and then stay down. `by`: a
  // teammate who takes them down as the party walks up (Bao-Dur's arm on Telos)
  fieldDoors() { return this.doors.filter((d) => d.rec.locked && !d.rec.to && !this.pass.has(d.rec.tag) && isField(d.rec)); }
  raiseFields(by) {
    for (const d of this.fieldDoors()) { if (by) d.by = by; this.setDoor(d, 'shut'); }
  }
  dropField(tag) {
    let n = 0;
    for (const d of this.fieldDoors()) if (d.rec.tag === tag && d.state === 'shut') { this.setDoor(d, 'open'); n++; }
    return n;
  }
  _fieldBreaker(dt) {
    const g = this.game, p = g.player.pos;
    for (const d of this.doors) {
      if (!d.by || d.state !== 'shut') continue;
      const near = Math.hypot(p.x - d.at.x, p.z - d.at.z) < 4 && Math.abs(p.y - d.at.y) < 3 && g.allies.some((a) => a.cfg.name === d.by);
      d.byT = near ? (d.byT || 0) + dt : 0;
      if (d.byT < 0.9) continue;
      this.setDoor(d, 'open');
      g.audio.sfx('blastPower', 0.5, 1.5);
      g.fx.flash(new THREE.Vector3(d.at.x, d.at.y + 1.3, d.at.z), 0xb98aff, 1.6);
    }
  }
  setDoor(d, state) {
    const w = this.game.world;
    if (d.rec.to && state !== 'shut' && !this.pass.has(d.rec.tag)) state = 'shut'; // never onto the sky box
    d.state = state;
    // a door blocks while shut, and also while closed or still swinging open (user: not walkable
    // until the opening animation is done; _updateDoors lifts the blocker then). Pass-through
    // doors (the sewer force field) never block unless shut
    const block = state === 'shut' || (!this.pass.has(d.rec.tag) && (!d.open || !d.fullyOpen));
    if (block && !d.blocker) d.blocker = w.addBlocker?.(...d.seg) || null;
    if (!block && d.blocker) { w.removeBlocker?.(d.blocker); d.blocker = null; }
  }
  // the door nearest a game position, within r (campaign door keys, exits)
  doorNear(p, r, shutOnly = false) {
    let best = null, bd = r;
    for (const d of this.doors) {
      if (shutOnly && d.state !== 'shut') continue;
      const dd = Math.hypot(d.at.x - p.x, d.at.z - p.z);
      if (dd < bd) { bd = dd; best = d; }
    }
    return best;
  }
  // the shut area-transition door within r of a game position (campaign exits walk up to it)
  shutDoorNear(p, r) {
    const d = this.doorNear(p, r, true);
    return d && d.rec.to ? d : null;
  }
  _updateDoors(dt) {
    this._fieldBreaker(dt);
    const g = this.game, who = [g.player, ...g.allies, ...g.enemies.filter((e) => !e.dead), ...this.npcs.filter((n) => !n.dead)];
    for (const d of this.doors) {
      const want = d.state === 'open' ? true : d.state === 'shut' ? false
        : who.some((c) => c && c.pos && Math.hypot(c.pos.x - d.at.x, c.pos.z - d.at.z) < 3.2 && Math.abs(c.pos.y - d.at.y) < 3);
      if (want !== d.open) {
        d.open = want;
        d.fullyOpen = false;
        d.openAt = g.time + (/(dor_per0[46]|mydoor2)$/.test(d.rec.model) ? 0.2 : 1.2); // no clips: blocks this long after it starts opening
        if (d.anim) {
          const n = want ? 'opening1' : 'closing1', len = d.anim.clips.get(n)?.length || 0;
          d.anim.play(n, { loop: false, blend: 0, speed: Math.max(1, len / DOOR_MAX) });
        }
        else if (!this.pass.has(d.rec.tag)) d.model.root.visible = !want; // no clips: just out of the way
        this.setDoor(d, d.state); // closing: blocks again at once
      }
      d.anim?.update(dt);
      // walkable once the opening animation has played out
      if (d.open && !d.fullyOpen && (d.anim ? d.anim.finished || !d.anim.clip : g.time >= d.openAt)) {
        d.fullyOpen = true;
        this.setDoor(d, d.state);
      }
    }
  }

  // the live NPC for a resref / tag; spawns it from the digest if it was skipped
  get(id, spawn = true) {
    id = id.toLowerCase();
    const n = this.npcs.find((c) => !c.removed && (c.rec.resref === id || c.rec.tag === id));
    if (n || !spawn) return n || null;
    const rec = this.record(id);
    return rec ? this.spawn(rec, 'scripted') : null;
  }

  update(dt) {
    const p = this.game.player;
    for (const n of this.npcs) n.update(dt, p);
    this._updateDoors(dt);
    for (const p of this.props) {
      if (!p.anim) continue;
      if (p.next?.length && p.anim.finished) { const n = p.next.shift(); p.anim.play(n, { loop: !p.next.length, blend: 0 }); }
      p.anim.update(dt);
    }
    if (this.npcs.some((n) => n.removed)) this.npcs = this.npcs.filter((n) => !n.removed);
  }
}

// the model names a digest needs (bodies, heads, props) plus the human animation sets
// (people: false = props only, but scene actors named in `actors` still load)
export function lifeModels(digest, opts = {}) {
  const skipProps = opts.props === false;
  const s = new Set(), actors = new Set((opts.actors || []).map((a) => a.toLowerCase()));
  const only = Array.isArray(opts.people) ? new Set(opts.people.map((x) => x.toLowerCase())) : null;
  for (const c of digest.creatures) {
    const person = opts.people && c.fac !== 1 && c.fac !== 3 && !/^(k2\/)?c_turret/.test(c.model) && (!only || only.has(c.resref) || only.has(c.tag));
    if (!person && !actors.has(c.resref) && !actors.has(c.tag)) continue;
    s.add(c.model); if (c.head) s.add(c.head);
    if (partyBody(c)) s.add(partyBody(c)[0]);
    if (c.anim) s.add(c.anim); // a cast member's own clips (HK-47, Malak)
    if (CREATURE_ANIM[c.model]) s.add(CREATURE_ANIM[c.model]);
  }
  if (!skipProps) for (const p of digest.placeables) if (!SKIP_PROPS.has(p.model)) { s.add(p.model); if (PROP_ANIM[p.model]) s.add(PROP_ANIM[p.model]); }
  for (const d of digest.doors || []) if (d.model) { s.add(d.model); s.add(doorAnim(d.model)); }
  s.add('anim_male'); s.add('anim_female');
  return [...s];
}

// load the digest + whatever of its models are staged (one missing model never stops the rest)
export async function loadLife(mapId) {
  try {
    const r = await fetchRetry('assets/kotor/mod/' + mapId + '.json');
    if (!r.ok) return null;
    return await r.json();
  } catch { return null; }
}

const isField = (r) => /(dor_per0[46]|mydoor2)$/.test(r.model) || /^ff(ield)?_/.test(r.tag);

export async function fetchSome(names) {
  const out = {};
  await Promise.all(names.map(async (n) => {
    try { Object.assign(out, await fetchModels([n])); } catch { /* not staged */ }
  }));
  return out;
}
