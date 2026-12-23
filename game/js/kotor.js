// KOTOR models (converted by tools/kotor_mdl.ps1) in three.js, plus a retargeter that drives
// the KOTOR skeleton from another rig (Nero's DMC4 skeleton, or the procedural trooper rig).
import * as THREE from 'three';
import { skirtBones } from './robe.js';
import { fxSprite } from './kfx.js';

// KOTOR is Z-up, faces +Y, right side +X. The game is Y-up, faces +Z, right side -X.
// (x, y, z)_kotor -> (-x, z, y)_game is a proper rotation.
export const K2G = new THREE.Quaternion().setFromRotationMatrix(
  new THREE.Matrix4().set(-1, 0, 0, 0, 0, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 1));
const G2K = K2G.clone().invert();

const TEX_BASE = 'assets/kotor/tex/';
const texCache = new Map();
const texLoader = new THREE.TextureLoader();
// most textures missing = the build's texture step failed (a playtester got a black game with grey people): say so
const texStat = { ok: 0, miss: 0, told: false };
function texCount(ok) {
  texStat[ok ? 'ok' : 'miss']++;
  if (texStat.told || texStat.miss < 40 || texStat.miss < texStat.ok * 2) return;
  texStat.told = true;
  const d = document.createElement('div');
  d.textContent = 'Most game textures are missing, so areas look black. Run KotorDMC.exe and press "Build game files" again; '
    + 'if it reports "textures failed", the mod\'s folder path may contain [ or ]: move it (e.g. C:\\Games\\kotor-dmc) and build again.';
  d.style.cssText = 'position:fixed;left:50%;top:12px;transform:translateX(-50%);max-width:760px;z-index:99999;padding:10px 14px;'
    + 'background:#3a0d0d;color:#ffd6d6;border:1px solid #c44;border-radius:6px;font:14px sans-serif;cursor:pointer';
  d.onclick = () => d.remove();
  document.body.appendChild(d);
}
function texture(name) {
  if (!texCache.has(name)) {
    let done;
    const ready = new Promise((res) => { done = res; });
    const t = texLoader.load(TEX_BASE + name + '.png', () => { texCount(true); done(true); }, undefined, () => {
      texCount(false);
      // some rooms name pictures the games never shipped: plain grey, not the black three.js leaves
      const c = document.createElement('canvas'); c.width = c.height = 1;
      const x = c.getContext('2d'); x.fillStyle = '#6a6a6a'; x.fillRect(0, 0, 1, 1);
      t.image = c; t.needsUpdate = true;
      done(false);
    });
    t.name = name;
    t.userData.ready = ready;
    t.flipY = false;                       // rows are stored as the engine uploads them
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    texCache.set(name, t);
  }
  return texCache.get(name);
}

// Resolves true when a loaded texture has see-through texels (foliage cut-outs, light beams).
// Many KOTOR wall textures keep an environment-map mask in alpha instead, so callers only use
// this for meshes that have no lightmap.
export function textureHasAlpha(t) {
  if (!t?.userData?.ready) return Promise.resolve(false);
  return t.userData.ready.then((ok) => {
    if (!ok || !t.image) return false;
    if (t.userData.hasAlpha === undefined) {
      const img = t.image, c = document.createElement('canvas');
      c.width = Math.min(64, img.width); c.height = Math.min(64, img.height);
      const x = c.getContext('2d');
      x.drawImage(img, 0, 0, c.width, c.height);
      const d = x.getImageData(0, 0, c.width, c.height).data;
      let a = false;
      for (let i = 3; i < d.length; i += 4) if (d[i] < 128) { a = true; break; }
      t.userData.hasAlpha = a;
    }
    return t.userData.hasAlpha;
  });
}

// A busy machine can drop a connection: without another try one lost file left the whole game without
// models. Only a failed connection is tried again, an answer (404 too) is an answer
export async function fetchRetry(url, opt, tries = 4) {
  for (let i = 1; ; i++) {
    try { return await fetch(url, opt); } catch (e) {
      if (i >= tries) throw e;
      await new Promise((ok) => setTimeout(ok, 300 * i));
    }
  }
}

export async function fetchModels(names) {
  const out = {};
  await Promise.all(names.map(async (n) => {
    const r = await fetchRetry('assets/kotor/' + n + '.json');
    if (!r.ok) throw new Error('assets/kotor/' + n + '.json: HTTP ' + r.status);
    out[n] = skirtBones(await r.json());
  }));
  return out;
}

function geometry(m, skinMap) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(m.pos, 3));
  if (m.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(m.uv, 2));
  if (m.uv1) g.setAttribute('uv1', new THREE.Float32BufferAttribute(m.uv1, 2));
  g.setIndex(m.idx);
  if (m.nrm) g.setAttribute('normal', new THREE.Float32BufferAttribute(m.nrm, 3));
  else g.computeVertexNormals();
  if (m.skin) {
    const n = m.skin.bones.length, si = new Uint16Array(n), sw = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const b = m.skin.bones[i], idx = b >= 0 ? skinMap.get(b) : undefined;
      if (idx === undefined) { si[i] = 0; sw[i] = 0; } else { si[i] = idx; sw[i] = m.skin.w[i]; }
    }
    // renormalise (dropped influences)
    for (let v = 0; v < n; v += 4) {
      const s = sw[v] + sw[v + 1] + sw[v + 2] + sw[v + 3];
      if (s > 0) for (let k = 0; k < 4; k++) sw[v + k] /= s; else sw[v] = 1;
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(sw, 4));
  }
  return g;
}

// baked area lighting: MeshBasicMaterial scales the lightmap by 1/PI
export const LIGHTMAP_GAIN = 1.4;

// the Sith troopers' polished armour: KOTOR reflects a bare metal environment map on it (its TXI says
// CM_Baremetal). Without one the white plates went almost black in dim areas: a simple studio reflection
// instead, light from above and a little from below, only where the skin itself is light
function polished(mat) {
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>', `
      vec3 rfl = reflect(-normalize(vViewPosition), normalize(normal));
      outgoingLight += diffuseColor.rgb * (0.3 + 0.8 * smoothstep(-0.1, 0.85, rfl.y) + 0.2 * smoothstep(0.2, 0.9, -rfl.y));
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => 'polished';
}

function material(m, room) {
  const hasTex = m.tex && m.tex !== 'null';
  if (room && m.lm && m.uv1) {
    const lm = texture(m.lm);   // lightmaps are only ever used as lightmaps: uv set 1
    lm.channel = 1;
    return new THREE.MeshBasicMaterial({ map: hasTex ? texture(m.tex) : null, lightMap: lm, lightMapIntensity: Math.PI * LIGHTMAP_GAIN });
  }
  const mat = room ? new THREE.MeshLambertMaterial() : new THREE.MeshStandardMaterial({ roughness: 0.75, metalness: 0.05 });
  if (hasTex) mat.map = texture(m.tex);
  if (hasTex && !room && /n_sithsoldier/i.test(m.tex)) polished(mat);
  // KOTOR 2 bodies whose skin only comes from appearance.2da (TSF uniforms, Duros, Mandalorians): no
  // texture name in the model, but texture coordinates. retexture() dresses these
  else if (!room && m.uv) { mat.userData.noSkin = true; mat.color.setRGB(m.diffuse[0], m.diffuse[1], m.diffuse[2]); }
  // and no coordinates either: nothing the engine draws
  else if (!room && m.tex === 'null') mat.visible = false;
  // a room's textured mesh without a lightmap: KOTOR lights it, the diffuse colour only weighs those lights. As a
  // tint it turned Telos's snow pink (diffuse 0.72 0.58 0.58, user): its brightness only
  else if (room && hasTex) { const d = m.diffuse, y = 0.2126 * d[0] + 0.7152 * d[1] + 0.0722 * d[2]; mat.color.setRGB(y, y, y); }
  else mat.color.setRGB(m.diffuse[0], m.diffuse[1], m.diffuse[2]);
  return mat;
}

// models KOTOR's scripts hang on a body's named hook, put on whenever a body has that hook: Darth Revan's mask
// (v_revmask2_dur on n_darthrevanm's revmask2hook, user: "mask nonexistent"). main.js fills it once loaded
export const HOOKED = {};

// One character: a body model, optionally a head model hooked onto the body's "headhook".
export class KModel {
  constructor(body, head = null, opts = {}) {
    this.room = !!opts.room;
    this.root = new THREE.Group();          // lives in character space (meters, Y-up, faces +Z)
    this.root.quaternion.copy(K2G);
    this.nodes = [];                        // { obj, parent (index or -1), restQ, restP }
    this.byName = new Map();
    this.materials = [];
    this.skinned = [];
    this._add(body, this.root, -1);
    if (this.byName.has('rhand_g')) this._hooks();
    this.bodyMatCount = this.materials.length;
    if (head) {
      const hook = this.byName.get('headhook');
      this._add(head, hook ? this.nodes[hook].obj : this.root, hook ?? -1, /^f_/);
    }
    for (const [hn, data] of Object.entries(HOOKED)) {
      const h = this.byName.get(hn);
      if (h !== undefined && data) this._add(data, this.nodes[h].obj, h);
    }
    this.root.updateMatrixWorld(true);
    for (const s of this.skinned) {
      s.skeleton.calculateInverses();       // rest pose, now that world matrices exist
      s.mesh.bind(s.skeleton, s.mesh.matrixWorld);
    }
  }

  // own: names this model's nodes take over from ones already there. A head's face bones (f_jaw_g, ...) win over the
  // bare body's hidden ones of the same names, or the lip sync moved those (user: Atton, Mira, Bao-Dur's mouths still)
  _add(data, parentObj, parentIdx, own = null) {
    const base = this.nodes.length;
    const bones = data.nodes.map((n) => {
      const b = new THREE.Bone();
      b.name = n.name;
      b.position.fromArray(n.pos);
      b.quaternion.fromArray(n.rot);
      return b;
    });
    // skin weights count the bones in the model's own order. (Not its name table's: the two differ in a few
    // models, and Bastila's thighs moved with her feet)
    const skinMap = new Map();
    data.nodes.forEach((n, i) => {
      (n.parent >= 0 ? bones[n.parent] : parentObj).add(bones[i]);
      this.nodes.push({ obj: bones[i], parent: n.parent >= 0 ? base + n.parent : parentIdx,
        restQ: bones[i].quaternion.clone(), restP: bones[i].position.clone() });
      if (!this.byName.has(n.name) || own?.test(n.name)) this.byName.set(n.name, base + i);
      skinMap.set(i, i);
    });
    data.nodes.forEach((n, i) => {
      const m = n.mesh;
      if (!m || !m.render || !m.idx.length) return;
      // AABB nodes (flag 0x200) are a room's walkmesh: render flag set, texture "NULL", but the
      // engine never draws them (they showed as white floors / lavender blocks)
      if (n.type & 0x200) return;
      // a room mesh with no texture and a light colour is a light blocker (box19 in the Ebon Hawk's cockpit,
      // m44aa's 'lightblocker'): the engine draws none of them (user: a white bar in the cockpit). The dark
      // ones are drawn: black voids behind openings (Nar Shaddaa, Telos)
      if (this.room && (!m.tex || m.tex === 'null') && Math.max(...(m.diffuse || [1, 1, 1])) >= 0.2) return;
      const mat = material(m, this.room);
      this.materials.push(mat);
      let mesh;
      if (m.skin) {
        mesh = new THREE.SkinnedMesh(geometry(m, skinMap), mat);
        this.skinned.push({ mesh, skeleton: new THREE.Skeleton(bones) });
      } else mesh = new THREE.Mesh(geometry(m, null), mat);
      mesh.castShadow = !this.room;
      mesh.frustumCulled = this.room;
      bones[i].add(mesh);
    });
    // Bao-Dur's arm: KOTOR 2 lights the gap between his upper arm and the floating forearm with four particle
    // emitters (beamflame..03, node type 5). Emitters are not converted, so each gets a flickering blue glow
    data.nodes.forEach((n, i) => {
      if (n.type !== 5 || !n.name.startsWith('beamflame')) return;
      const glow = fxSprite('fx_flare01', 0x58b4ff, 0.2, 0.9), core = fxSprite('fx_flare01', 0xe6f4ff, 0.09, 0.9);
      const seed = i * 1.7;
      glow.onBeforeRender = () => {
        const t = performance.now() / 1000, k = 0.8 + 0.2 * Math.sin(t * 23 + seed) * Math.sin(t * 7.3 + seed * 2);
        glow.scale.setScalar(0.2 * k); glow.material.opacity = 0.9 * k;
      };
      bones[i].add(glow, core);
    });
  }

  // bodies without weapon / head hooks (KOTOR 2's space suit): the ones of the player bodies (pmbcm)
  _hooks() {
    for (const [name, on, pos, rot] of [['rhand', 'rhand_g', [-0.0314, -0.013, -0.0856], [-0.6728, 0.0091, -0.0264, 0.7393]],
      ['lhand', 'lhand_g', [0.0373, -0.0049, -0.0747], [-0.675, -0.0163, -0.0153, 0.7375]], ['headhook', 'torsoupr_g', [0, 0.0395, 0.2809], [0, 0, 0, 1]]]) {
      const parent = this.byName.get(on);
      if (this.byName.has(name) || parent === undefined) continue;
      const obj = new THREE.Bone();
      obj.name = name; obj.position.fromArray(pos); obj.quaternion.fromArray(rot);
      this.nodes[parent].obj.add(obj);
      this.byName.set(name, this.nodes.length);
      this.nodes.push({ obj, parent, restQ: obj.quaternion.clone(), restP: obj.position.clone() });
    }
  }

  node(name) { const i = this.byName.get(name); return i === undefined ? null : this.nodes[i].obj; }

  // another skin for the body (appearance.2da texture variants: the Sand People chieftain's
  // N_Tusken05, Gamorrean / commoner variations): swaps the body's main texture once the new
  // one has loaded (a missing PNG keeps the default)
  retexture(name) {
    if (!name) return;
    const all = this.materials.slice(0, this.bodyMatCount), body = all.filter((m) => m.map);
    const bare = all.filter((m) => m.userData.noSkin);
    if (bare.length) {
      const t = texture(name.toLowerCase());
      for (const m of bare) m.visible = false; // not white while it loads
      t.userData.ready.then((ok) => { for (const m of bare) { m.visible = true; if (ok) { m.map = t; m.color.setRGB(1, 1, 1); m.needsUpdate = true; } } });
      if (!body.length) return;
    }
    const count = new Map();
    for (const m of body) count.set(m.map.name, (count.get(m.map.name) || 0) + 1);
    const main = [...count].sort((a, b) => b[1] - a[1])[0]?.[0];
    if (!main || main === name.toLowerCase()) return;
    const t = texture(name.toLowerCase());
    t.userData.ready.then((ok) => { if (ok) for (const m of body) if (m.map?.name === main) { m.map = t; m.needsUpdate = true; } });
  }
}

// A static prop (weapon). Root converted to game axes; returns a Group.
export function makeProp(data) {
  const k = new KModel(data);
  const g = new THREE.Group();
  g.add(k.root);
  g.userData.kmodel = k;
  return g;
}

const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = new THREE.Vector3(), _w = new THREE.Vector3();

// Drives a KModel from a source rig. map entries: [kotorNode, srcBone, kotorChild?, srcChild?].
// Each mapped KOTOR bone takes the source bone's rotation since rest, after a one-off swing that
// lines up the two rest-pose bone directions. Everything else keeps its rest local rotation.
// src: { restQ(b, out), restP(b, out), q(b, out), p(b, out) } in character space (meters).
const COLLAR_CAP = 0.2; // rad (~11 degrees): Retarget.collarK's limit on a collar bone's upward slope from level
export class Retarget {
  constructor(model, map, src, hips) {
    this.model = model;
    this.src = src;
    const N = model.nodes.length;
    // rest world (character space)
    this.restWQ = []; this.restWP = [];
    for (let i = 0; i < N; i++) {
      const n = model.nodes[i];
      const pq = n.parent >= 0 ? this.restWQ[n.parent] : K2G;
      const pp = n.parent >= 0 ? this.restWP[n.parent] : new THREE.Vector3();
      this.restWQ.push(pq.clone().multiply(n.restQ));
      this.restWP.push(n.restP.clone().applyQuaternion(pq).add(pp));
    }
    this.mapped = new Array(N).fill(null);
    for (const [kn, sb, kc, sc] of map) {
      const i = model.byName.get(kn);
      if (i === undefined) continue;
      const off = new THREE.Quaternion();
      const ci = kc ? model.byName.get(kc) : undefined;
      if (ci !== undefined && sc !== undefined && sc !== null) {
        const dk = _v.subVectors(this.restWP[ci], this.restWP[i]).normalize();
        const a = new THREE.Vector3(), b = new THREE.Vector3();
        src.restP(sc, a); src.restP(sb, b);
        const ds = _w.subVectors(a, b).normalize();
        // the collar bones of KOTOR's women slope down 36 degrees (the men's 7, Nero's go up 9): lined up
        // with Nero's they pushed the shoulders up to the ears (user). They keep their own slope and only
        // move along with his
        if (!(/collar/.test(kn) && dk.angleTo(ds) > 0.45)) off.setFromUnitVectors(dk, ds);
      }
      const srcRestInv = new THREE.Quaternion(); src.restQ(sb, srcRestInv); srcRestInv.invert();
      this.mapped[i] = { sb, A: off.multiply(this.restWQ[i]), srcRestInv };
    }
    this.wq = Array.from({ length: N }, () => new THREE.Quaternion());
    // collarK (0..1): how much the collar cap (COLLAR_CAP) applies. DMC5's weapon-ready runs hunch the sword-side
    // shoulder ~40 degrees up (user: shoulder too high on Revan), the chest rolled ~22 degrees that way and the collar
    // raised on top: a collar may slope up at most COLLAR_CAP from level, so the hunched side comes down and the other
    // stays as it was (a cap on the whole turn counted the bone's twist too and pulled the other side down; one on the
    // rise from the chest missed the chest's roll). The upper arm keeps its own direction (mapped in world space), only
    // the shoulder joint moves
    this.collarK = 0;
    this.collars = new Map();
    for (const s of ['l', 'r']) {
      const i = model.byName.get(s + 'collar_g'), c = model.byName.get(s + 'bicep_g');
      if (i === undefined || c === undefined) continue;
      // collar -> upper arm, in the collar's own frame
      const d = new THREE.Vector3().subVectors(this.restWP[c], this.restWP[i]).applyQuaternion(this.restWQ[i].clone().invert()).normalize();
      this.collars.set(i, d);
    }
    // hips translation
    this.hips = null;
    if (hips) {
      const i = model.byName.get(hips.node);
      const rp = new THREE.Vector3(); src.restP(hips.src, rp);
      this.hips = { i, src: hips.src, srcRest: rp, ratio: hips.ratio ?? (this.restWP[i].y / Math.max(0.01, rp.y)) };
    }
  }

  update() {
    const m = this.model, src = this.src, N = m.nodes.length;
    for (let i = 0; i < N; i++) {
      const n = m.nodes[i], mp = this.mapped[i];
      const pq = n.parent >= 0 ? this.wq[n.parent] : K2G;
      if (mp) {
        src.q(mp.sb, _q);
        this.wq[i].copy(_q).multiply(mp.srcRestInv).multiply(mp.A);
        const cd = this.collarK > 0 && this.collars.get(i);
        if (cd) {
          const d = _v.copy(cd).applyQuaternion(this.wq[i]);                                // the collar now
          const r = Math.asin(Math.max(-1, Math.min(1, d.y))), over = r - COLLAR_CAP;
          if (over > 0) {
            const h = Math.hypot(d.x, d.z) || 1, y = Math.sin(r - over * this.collarK), k = Math.sqrt(1 - y * y) / h;
            _w.set(d.x * k, y, d.z * k);
            this.wq[i].premultiply(_q2.setFromUnitVectors(d, _w));
          }
        }
        n.obj.quaternion.copy(_q2.copy(pq).invert().multiply(this.wq[i]));
      } else {
        this.wq[i].copy(pq).multiply(n.obj.quaternion);
      }
    }
    if (this.hips) {
      const h = this.hips, n = m.nodes[h.i];
      src.p(h.src, _v).sub(h.srcRest).multiplyScalar(h.ratio).applyQuaternion(G2K);
      n.obj.position.copy(n.restP).add(_v);
    }
  }
}

// Plays KOTOR's own animations (tools/kotor_anim.ps1) on a KModel. Orientation keys are
// absolute local rotations; position keys are offsets from the node's rest position.
export class KAnimator {
  constructor(model, animSet) {
    this.model = model;
    this.clips = new Map();
    for (const a of animSet.anims) {
      const tracks = [];
      for (const [name, tr] of Object.entries(a.nodes)) {
        const i = model.byName.get(name);
        if (i === undefined) continue;
        // s / a: scale and mesh alpha (placeables: the Star Map's hologram grows and fades, tools/kotor_anim.ps1)
        tracks.push({ i, q: tr.q || null, p: tr.p || null, s: tr.s || null, a: tr.a || null });
      }
      this.clips.set(a.name, { name: a.name, length: a.length, tracks });
    }
    const N = model.nodes.length;
    this.fromQ = Array.from({ length: N }, () => new THREE.Quaternion());
    this.fromP = Array.from({ length: N }, () => new THREE.Vector3());
    this.clip = null; this.time = 0; this.speed = 1; this.loop = true;
    this.blend = 0; this.blendDur = 0;
  }

  // more clips for the same skeleton (a conversation's gestures)
  add(animSet) {
    const extra = new KAnimator(this.model, animSet);
    for (const [n, c] of extra.clips) if (!this.clips.has(n)) this.clips.set(n, c);
  }

  has(name) { return this.clips.has(name); }
  get finished() { return !!this.clip && !this.loop && this.time >= this.clip.length; }
  get progress() { return this.clip ? Math.min(1, this.time / this.clip.length) : 0; }

  play(name, { loop = true, speed = 1, blend = 0.2, restart = false, start = 0 } = {}) {
    const c = this.clips.get(name);
    if (!c) return false;
    this.speed = speed; this.loop = loop;
    if (c === this.clip && !restart) return true;
    const nodes = this.model.nodes;
    for (let i = 0; i < nodes.length; i++) { this.fromQ[i].copy(nodes[i].obj.quaternion); this.fromP[i].copy(nodes[i].obj.position); }
    this.clip = c; this.time = start * c.length;
    this.blend = 0; this.blendDur = blend;
    return true;
  }

  update(dt) {
    const c = this.clip;
    if (!c) return;
    this.time += dt * this.speed;
    if (this.loop) this.time %= c.length; else this.time = Math.min(this.time, c.length);
    this.blend += dt;
    const nodes = this.model.nodes;
    for (const n of nodes) { n.obj.quaternion.copy(n.restQ); n.obj.position.copy(n.restP); }
    const t = this.time;
    for (const tr of c.tracks) {
      const n = nodes[tr.i];
      if (tr.q) sampleQ(tr.q, t, n.obj.quaternion);
      if (tr.p) { sampleP(tr.p, t, _v); n.obj.position.add(_v); }
      if (tr.s) n.obj.scale.setScalar(Math.max(1e-4, sample1(tr.s, t)));
      if (tr.a) setNodeAlpha(n.obj, sample1(tr.a, t));
    }
    if (this.blendDur > 0 && this.blend < this.blendDur) {
      const w = this.blend / this.blendDur;
      for (let i = 0; i < nodes.length; i++) {
        const o = nodes[i].obj;
        o.quaternion.copy(_q.copy(this.fromQ[i]).slerp(o.quaternion, w));
        o.position.lerpVectors(this.fromP[i], o.position, w);
      }
    }
  }
}

function sample1(k, t) {
  const i = keyIndex(k, t), a = k[i];
  if (i + 1 >= k.length || t <= a[0]) return a[1];
  const b = k[i + 1];
  return a[1] + (b[1] - a[1]) * Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0]));
}
// a node's own meshes faded (KOTOR's alpha controller): see-through, and not drawn at all when gone
export function setNodeAlpha(obj, v) {
  for (const o of obj.children) {
    if (!o.isMesh) continue;
    o.visible = v > 0.01;
    if (o.material.opacity !== v) { o.material.transparent = true; o.material.opacity = v; }
  }
}

function keyIndex(k, t) {
  let lo = 0, hi = k.length - 1;
  if (t <= k[0][0]) return 0;
  if (t >= k[hi][0]) return hi;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (k[m][0] <= t) lo = m; else hi = m; }
  return lo;
}
const _qa = new THREE.Quaternion(), _qb = new THREE.Quaternion();
function sampleQ(k, t, out) {
  const i = keyIndex(k, t), a = k[i];
  _qa.set(a[1], a[2], a[3], a[4]);
  if (i + 1 >= k.length || t <= a[0]) { out.copy(_qa); return; }
  const b = k[i + 1], f = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
  _qb.set(b[1], b[2], b[3], b[4]);
  out.copy(_qa).slerp(_qb, Math.min(1, f));
}
function sampleP(k, t, out) {
  const i = keyIndex(k, t), a = k[i];
  if (i + 1 >= k.length || t <= a[0]) return out.set(a[1], a[2], a[3]);
  const b = k[i + 1], f = Math.min(1, (t - a[0]) / Math.max(1e-6, b[0] - a[0]));
  return out.set(a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f);
}

// KOTOR's lip sync. The supermodel's 'talk' clip (anim_lips.json) is not played: each of its 16 frames is one
// mouth shape, and a line's .lip file (kotor_dlg.py, a line's `l`) says which shape the face has at each
// moment of the recording. Only heads with the face bones (f_jaw_g ...) move: droids and helmets do not.
const _qc = new THREE.Quaternion(), _vc = new THREE.Vector3();
export class Lips {
  constructor(model, clip) {
    this.tracks = [];
    for (const [name, tr] of Object.entries(clip?.nodes || {})) {
      const i = model.byName.get(name);
      if (i !== undefined) this.tracks.push({ n: model.nodes[i], q: tr.q || null, p: tr.p || null });
    }
    this.step = clip ? clip.length / 15 : 0;
  }
  get ok() { return this.tracks.length > 0; }
  // the face f of the way from shape a to shape b (0..15)
  pose(a, b, f) {
    const ta = a * this.step, tb = b * this.step;
    for (const tr of this.tracks) {
      const o = tr.n.obj;
      if (tr.q) { sampleQ(tr.q, tb, _qc); sampleQ(tr.q, ta, o.quaternion); o.quaternion.slerp(_qc, f); }
      if (tr.p) { sampleP(tr.p, tb, _vc); sampleP(tr.p, ta, _v); o.position.copy(tr.n.restP).add(_v.lerp(_vc, f)); }
    }
  }
  rest() { for (const tr of this.tracks) { tr.n.obj.quaternion.copy(tr.n.restQ); tr.n.obj.position.copy(tr.n.restP); } }
}

// Lightsaber blade for a KOTOR saber prop: the blade nodes (flag 0x800, "saber" in the JSON) mark
// where it starts; the blade runs along the node's local +Z. White core + additive coloured glow.
export const SABER_COLORS = { blue: 0x3d8bff, green: 0x3dff6a, red: 0xff2a2a, yellow: 0xffd43d, purple: 0xb04dff };
export function addSaberBlade(prop, data, color = 'blue', length = 1.0) {
  const km = prop.userData.kmodel;
  // one blade per blade position: a lightsaber has one, a double-bladed one two (the second
  // node flipped, its +Z pointing out the other end). Each blade has two crossed planes.
  const seen = new Set();
  let first = null;
  for (const n of data.nodes) {
    if (!n.saber) continue;
    const key = (n.pos || [0, 0, 0]).map((v) => v.toFixed(2)).join(',');
    if (seen.has(key)) continue;
    seen.add(key);
    const b = makeBlade(km.node(n.name), color, length);
    (prop.userData.blades ||= []).push(b); // all blades (Vergil's Yamato lights them on the draw)
    first = first || b;
  }
  if (!first) return null;
  // KOTOR's own blade planes (blue blade texture on black, drawn additively by the engine) showed
  // as black bars here: hide them, the blades above replace them
  km.root.traverse((o) => { if (o.isMesh && o.material.map && /lsabre/.test(o.material.map.name || '')) o.visible = false; });
  return first;
}

export function makeBlade(anchor, color, length) {
  const c = new THREE.Color(SABER_COLORS[color] ?? color);
  const blade = new THREE.Group();
  const core = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.014, length, 10).rotateX(Math.PI / 2).translate(0, 0, length / 2),
    new THREE.MeshBasicMaterial({ color: 0xffffff }));
  blade.add(core);
  for (const [r, op] of [[0.03, 0.55], [0.055, 0.25]]) {
    const glow = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.8, r, length + r, 12).rotateX(Math.PI / 2).translate(0, 0, length / 2),
      new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false }));
    blade.add(glow);
  }
  const light = new THREE.PointLight(c, 1.2, 3, 2);
  light.position.z = length * 0.5;
  blade.add(light);
  blade.userData.len = length;   // swing trails / retract (stick.js)
  blade.userData.color = c;
  anchor.add(blade);
  return blade;
}

// Nero (DMC4, after anim.js) -> KOTOR humanoid. Nero chains: legs 59-62 / 67-70, arms 5-8 / 32-35
// (+ middle finger 15 / 42). Which chain is which side depends on the mirror setting.
export const NERO_TO_KOTOR = [];
export function setNeroToKotorSides(mirror) {
  // unmirrored: 67-70 and 32-35 are on +X = left; mirrored: they are on the right
  const L = mirror ? { leg: 59, arm: 5, fing: 15 } : { leg: 67, arm: 32, fing: 42 };
  const R = mirror ? { leg: 67, arm: 32, fing: 42 } : { leg: 59, arm: 5, fing: 15 };
  const side = (s, c) => [
    [s + 'thigh_g', c.leg, s + 'shin_g', c.leg + 1], [s + 'shin_g', c.leg + 1, s + 'foot_g', c.leg + 2], [s + 'foot_g', c.leg + 2, s + 'foott_g', c.leg + 3],
    [s + 'collar_g', c.arm, s + 'bicep_g', c.arm + 1], [s + 'bicep_g', c.arm + 1, s + 'forearm_g', c.arm + 2],
    [s + 'forearm_g', c.arm + 2, s + 'hand_g', c.arm + 3], [s + 'hand_g', c.arm + 3, s + 'cfngrb_g', c.fing],
  ];
  NERO_TO_KOTOR.length = 0;
  NERO_TO_KOTOR.push(
    ['pelvis_g', 0],
    ['torso_g', 1, 'torsoupr_g', 2],
    ['torsoupr_g', 2, 'headhook', 3],
    ['neck_g', 3, 'head_g', 4],
    ['head_g', 4],
    ...side('l', L), ...side('r', R));
}
setNeroToKotorSides(false);

// Lightsaber swing trail: a fading additive ribbon between the blade's base and tip over the last
// frames. Black = invisible with additive blending, so the fade is done in the vertex colours.
const TRAIL_N = 14;   // recorded frames
const TRAIL_SUB = 4;  // Catmull-Rom subdivisions between frames: smooth arcs, no polygon kinks
const TRAIL_V = (TRAIL_N - 1) * TRAIL_SUB + 1;
const TRAIL_GAIN = 0.3; // overall brightness (additive): lower = more transparent
const _cr = (p0, p1, p2, p3, s, out) => {
  const s2 = s * s, s3 = s2 * s;
  return out.set(
    0.5 * (2 * p1.x + (-p0.x + p2.x) * s + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * s2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * s3),
    0.5 * (2 * p1.y + (-p0.y + p2.y) * s + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * s2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * s3),
    0.5 * (2 * p1.z + (-p0.z + p2.z) * s + (2 * p0.z - 5 * p1.z + 4 * p2.z - p3.z) * s2 + (-p0.z + 3 * p1.z - 3 * p2.z + p3.z) * s3));
};
const _cb = new THREE.Vector3(), _ct = new THREE.Vector3(), _boostCol = new THREE.Color();
export class SaberTrail {
  constructor(scene, color) {
    this.color = color.clone();
    this.hist = [];   // newest first: { b, t, a }
    this.boost = null; // { color, gain }: Force Charge moves, brighter / recoloured trail
    const pos = new Float32Array(TRAIL_V * 2 * 3), col = new Float32Array(TRAIL_V * 2 * 3), idx = [];
    for (let i = 0; i < TRAIL_V - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 5;
    scene.add(this.mesh);
  }

  // base / tip: world positions this frame; active: draw a trail now (swinging, blade lit)
  update(base, tip, active) {
    const h = this.hist;
    const bo = this.boost;
    h.unshift({ b: base.clone(), t: tip.clone(), a: active ? 1 : 0, x: active && bo ? 1 : 0 });
    if (h.length > TRAIL_N) h.pop();
    const pos = this.mesh.geometry.attributes.position, col = this.mesh.geometry.attributes.color;
    const H = (i) => h[Math.max(0, Math.min(i, h.length - 1))];
    let any = false;
    for (let v = 0; v < TRAIL_V; v++) {
      const i = Math.floor(v / TRAIL_SUB), s = (v % TRAIL_SUB) / TRAIL_SUB;
      const p0 = H(i - 1), p1 = H(i), p2 = H(i + 1), p3 = H(i + 2);
      _cr(p0.b, p1.b, p2.b, p3.b, s, _cb);
      _cr(p0.t, p1.t, p2.t, p3.t, s, _ct);
      pos.setXYZ(v * 2, _cb.x, _cb.y, _cb.z);
      pos.setXYZ(v * 2 + 1, _ct.x, _ct.y, _ct.z);
      const u = v / (TRAIL_V - 1);
      const inHist = i < h.length - 1 || (i === h.length - 1 && s === 0);
      const a = p1.a + (p2.a - p1.a) * s, x = p1.x + (p2.x - p1.x) * s;
      // smooth fade along the trail, soft at the leading edge too (no hard line at the blade)
      const k = inHist ? a * Math.pow(1 - u, 2) * Math.min(1, u * 12 + 0.25) * (TRAIL_GAIN + x * ((bo ? bo.gain : 0.6) - TRAIL_GAIN)) : 0;
      if (k > 0.002) any = true;
      const c = x > 0 && bo ? _boostCol.copy(this.color).lerp(bo.color, x) : this.color;
      // base end dimmer than the tip: the trail reads as the swept arc of the blade
      col.setXYZ(v * 2, c.r * k * 0.2, c.g * k * 0.2, c.b * k * 0.2);
      col.setXYZ(v * 2 + 1, c.r * k, c.g * k, c.b * k);
    }
    pos.needsUpdate = col.needsUpdate = true;
    this.mesh.visible = any;
  }
}
// Swing trail for a non-saber melee weapon (vibroblade, staff, warblade): an invisible anchor at
// the prop's KOTOR origin, blade along its +Z (KOTOR weapons point up +Z), length from the mesh.
export function addTrailAnchor(prop, color = 0xe8eeff) {
  const km = prop.userData.kmodel;
  prop.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(prop.matrixWorld).invert();
  const box = new THREE.Box3();
  km.root.traverse((o) => {
    if (!o.isMesh) return;
    o.geometry.computeBoundingBox();
    box.union(o.geometry.boundingBox.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld)));
  });
  const len = box.isEmpty() ? 0.9 : box.max.y; // KOTOR +Z = prop +Y
  if (len < 0.3) return null;
  const a = new THREE.Object3D();
  a.userData = { len, base: len * 0.3, color: new THREE.Color(color) };
  km.root.add(a);
  (prop.userData.trailAnchors ||= []).push(a);
  return a;
}

// one trail step for a blade (saber, scaled by its ignition) or a trail anchor
const _ta = new THREE.Vector3(), _tb2 = new THREE.Vector3();
export function stepTrail(b, scene, active, boost = null) {
  if (!scene) return;
  const tr = b.userData.trail || (b.userData.trail = new SaberTrail(scene, b.userData.color));
  tr.boost = boost;
  const s = b.scale.z;
  _ta.set(0, 0, (b.userData.base || 0) * s); b.localToWorld(_ta);
  _tb2.set(0, 0, b.userData.len * s); b.localToWorld(_tb2);
  tr.update(_ta, _tb2, active);
}
// all trails of a prop (sabers' blades + anchors); remove() drops their meshes
export function stepPropTrails(prop, scene, active) {
  for (const b of prop.userData.blades || []) stepTrail(b, scene, active && b.visible);
  for (const a of prop.userData.trailAnchors || []) stepTrail(a, scene, active);
}
export function removePropTrails(prop) {
  for (const b of [...(prop.userData.blades || []), ...(prop.userData.trailAnchors || [])]) b.userData.trail?.mesh.removeFromParent();
}
