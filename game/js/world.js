// Play space: either the empty test arena, or a KOTOR area (room models + walkmesh).
// Both answer groundAt() (floor height or null = not walkable) and constrain() (keep a moving
// position on walkable ground, sliding along walls).
import * as THREE from 'three';
import { TUNING } from './moves.js';
import { KModel, K2G, textureHasAlpha, LIGHTMAP_GAIN } from './kotor.js';

// texture flags from their TXI (tools/kotor_txi.py, built by setup): alpha = mask, additive
let _txi = null;
export function txiFlags() {
  return (_txi ||= fetch('assets/kotor/tex/_txi.json').then((r) => r.json())
    .then((j) => ({ loaded: true, mask: new Set(j.mask), additive: new Set(j.additive), cycle: j.cycle || {} }))
    .catch(() => ({ loaded: false, mask: new Set(), additive: new Set(), cycle: {} })));
}
// Flipbook textures (TXI "proceduretype cycle": force fields, monitors, warning lights): the picture is a
// grid of frames shown one after the other, not one big picture. cyc: [columns, rows, frames per second]
const clock = { get value() { return performance.now() / 1000; } };
export function flipbook(mat, cyc) {
  if (!cyc || mat.userData.cycle) return;
  mat.userData.cycle = true;
  const before = mat.onBeforeCompile, key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    before.call(mat, sh, r);
    sh.uniforms.cycT = clock;
    sh.uniforms.cyc = { value: new THREE.Vector3(...cyc) };
    sh.fragmentShader = 'uniform float cycT;\nuniform vec3 cyc;\n' + sh.fragmentShader.replace('#include <map_fragment>', `
      float cycF = floor( mod( cycT * cyc.z, cyc.x * cyc.y ) );
      vec2 cycUv = ( clamp( fract( vMapUv ), 0.01, 0.99 ) + vec2( mod( cycF, cyc.x ), floor( cycF / cyc.x ) ) ) / cyc.xy;
      diffuseColor *= textureGrad( map, cycUv, dFdx( vMapUv ) / cyc.xy, dFdy( vMapUv ) / cyc.xy );`);
  };
  mat.customProgramCacheKey = () => key + '|flipbook';
  mat.needsUpdate = true;
}
import { NavGrid } from './nav.js';

// Extra lightmap brightness for areas whose baked lighting is very dark (mean lightmap
// brightness measured from the staged PNGs, about 30 for Kashyyyk, 21 for Hrakert, 32-54 for
// the Star Forge, 30 for the Lehon temple main floor, against 90-120 for most areas; Taris
// sewers 24 / 33, Undercity 48, Korriban academy 48 and tomb 43; user: the sewers were too dark.
// Also the swoop platform 35, the Sand People enclave 44, the Leviathan 47-54, the Star Forge
// command centre 37)
const LM_GAIN = { m12aa: 1.3, 'k2/003ebo': 1.3, '003ebo': 1.3, m24aa: 2.1, m25aa: 1.8, m28aa: 2.6, m45aa: 2.1, m45ab: 1.9, m45ad: 2, m44aa: 2.1,
  m05aa: 3, m05ab: 2.3, m04aa: 1.5, m35aa: 1.5, m39aa: 1.6, m03af: 2, m20aa: 1.6, m40aa: 1.3, m40ab: 1.5, m40ad: 1.4,
  'k2/231tel': 2, 'k2/233tel': 2, 'k2/102per': 1.5,
  // (user: the caves were too dark) caves and tombs, measured on screen against the sewers above
  m14ae: 3, 'k2/604dan': 3.5, m34aa: 2.8, 'k2/710kor': 2.6, 'k2/711kor': 1.9, m37aa: 2, m38aa: 2.3, m38ab: 2.9, m15aa: 2.2,
  'k2/305nar': 3, 'k2/411dxn': 3.5, 'k2/903mal': 1.8, 'k2/901mal': 1.5, m44ab: 2.6, 'k2/851nih': 3.5, 'k2/852nih': 3, m28ab: 3, m28ac: 2, m40ac: 3 };
// Even light added to the baked lighting, for areas with corners baked fully black, where no gain helps
// (share of the texture's own brightness)
// (user: the Ebon Hawk was too bright: 0.35 washed it flat grey) 0.1, with the dark corners lifted (LM_LIFT)
const LM_FILL = { m12aa: 0.1, 'k2/003ebo': 0.1, '003ebo': 0.1, m14ae: 0.1, 'k2/604dan': 0.14, 'k2/411dxn': 0.05, 'k2/851nih': 0.07, 'k2/852nih': 0.06, m28ab: 0.06 };
// Dark parts of the baked lighting raised, bright ones left alone: for areas that are black in one corner and
// well lit in the next (user: Jekk'Jekk Tarr, the Taris sewers, the enclave sublevel, the Shadowlands and Malachor V were too dark). How many times
// brighter the darkest parts get, on top of the gain
const LM_LIFT = { m12aa: 1, 'k2/003ebo': 1, '003ebo': 1, 'k2/610dan': 2.6, 'k2/605dan': 0.6, m15aa: 0.5, m05aa: 1.6, m05ab: 1.6, 'k2/304nar': 2.5, 'k2/305nar': 0.8, m24aa: 1.6, m25aa: 2.5, 'k2/901mal': 2, 'k2/902mal': 2.8, 'k2/903mal': 0.6, 'k2/904mal': 0.8, 'k2/906mal': 1 };
// (user: the Refugee Sector and the Docks were too dark: on screen 10-22 against the Ebon Hawk's 51) about 50 now
Object.assign(LM_GAIN, { 'k2/301nar': 2.2, 'k2/302nar': 3, 'k2/303nar': 3 });
Object.assign(LM_LIFT, { 'k2/301nar': 2, 'k2/302nar': 2.5, 'k2/303nar': 2.5 });
Object.assign(LM_FILL, { 'k2/301nar': 0.05, 'k2/302nar': 0.08, 'k2/303nar': 0.08 });
// (user: Dxun was too dark) on screen the deep jungle 7, the tomb's outside 11, the landing 18, the camp 33
// against Nar Shaddaa's 51. Its textures are nearly black themselves (the cliffs 16 of 255), so it takes a lot
Object.assign(LM_GAIN, { 'k2/401dxn': 6, 'k2/402dxn': 20, 'k2/403dxn': 1.6, 'k2/410dxn': 9 });
Object.assign(LM_LIFT, { 'k2/401dxn': 2, 'k2/402dxn': 1.5, 'k2/403dxn': 1, 'k2/410dxn': 2.5 });
Object.assign(LM_FILL, { 'k2/401dxn': 0.2, 'k2/402dxn': 0.45, 'k2/403dxn': 0.04, 'k2/410dxn': 0.25 });
// the room meshes without baked lighting (Dxun's plants, branches and some of its ground): times brighter
const PLAIN_GAIN = { 'k2/401dxn': 4.5, 'k2/402dxn': 6, 'k2/403dxn': 1.6, 'k2/410dxn': 4 };
// (user: the Ravager and the enclave sublevel were still dark) on screen 21-36 and 36-39, about 45 now
Object.assign(LM_GAIN, { 'k2/851nih': 5.5, 'k2/852nih': 5.5, 'k2/610dan': 1.6 });
Object.assign(LM_LIFT, { 'k2/851nih': 1.5, 'k2/852nih': 2 });
Object.assign(LM_FILL, { 'k2/851nih': 0.12, 'k2/852nih': 0.14, 'k2/610dan': 0.09 });
// the krayt dragon's cave at the east end of the Dune Sea: black inside, the desert outside bright
Object.assign(LM_LIFT, { m18ac: 3.5 }); Object.assign(LM_FILL, { m18ac: 0.05 });
Object.assign(LM_FILL, { m05aa: 0.05, m05ab: 0.05, 'k2/304nar': 0.05, m24aa: 0.04, m25aa: 0.07, 'k2/901mal': 0.07, 'k2/902mal': 0.06, 'k2/906mal': 0.04 });

function fillLight(mat, fill, lift) {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.lmFill = { value: fill };
    sh.uniforms.lmLift = { value: lift };
    sh.fragmentShader = 'uniform float lmFill, lmLift;\n' + sh.fragmentShader.replace('reflectedLight.indirectDiffuse *= diffuseColor.rgb;',
      'reflectedLight.indirectDiffuse *= 1.0 + lmLift * exp( -3.0 * max( max( reflectedLight.indirectDiffuse.r, reflectedLight.indirectDiffuse.g ), reflectedLight.indirectDiffuse.b ) );\nreflectedLight.indirectDiffuse += vec3( lmFill );\nreflectedLight.indirectDiffuse *= diffuseColor.rgb;');
  };
  mat.customProgramCacheKey = () => 'lmFill';
}

// lightmap texels on the CPU (World.lightAt): each picture drawn once, its brightness read back as linear light
const _lr = new THREE.Raycaster(), _lo = new THREE.Vector3(), _ld = new THREE.Vector3(), _lmPix = new Map();
async function lmTexel(t, u, v) {
  if (!(await t.userData?.ready) || !t.image) return null;
  let px = _lmPix.get(t);
  if (!px) {
    const img = t.image, c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d', { willReadFrequently: true });
    x.drawImage(img, 0, 0);
    px = { w: c.width, h: c.height, d: x.getImageData(0, 0, c.width, c.height).data };
    _lmPix.set(t, px);
  }
  const fu = u - Math.floor(u), fv = v - Math.floor(v); // repeat wrap; flipY off: v runs down the rows as stored
  const i = 4 * (Math.min(px.h - 1, Math.floor(fv * px.h)) * px.w + Math.min(px.w - 1, Math.floor(fu * px.w)));
  const lin = (b) => Math.pow(b / 255, 2.2);
  return 0.2126 * lin(px.d[i]) + 0.7152 * lin(px.d[i + 1]) + 0.0722 * lin(px.d[i + 2]);
}

const STEP = 0.7; // highest step a character walks up, meters
const DROP = 1;   // deepest step down, meters; KOTOR has no falls: a floor edge over a lower floor is a wall
const _wr = new THREE.Raycaster(), _wd = new THREE.Vector3();
const _wr2 = new THREE.Raycaster(), _wo = new THREE.Vector3();

export class ArenaWorld {
  constructor(scene, radius) {
    this.radius = radius;
    this.colliders = [];
    const floor = new THREE.Mesh(new THREE.CircleGeometry(radius, 64).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({ color: 0x1a1d27, roughness: 0.95 }));
    floor.receiveShadow = true;
    const grid = new THREE.GridHelper(radius * 2, 60, 0x3a4060, 0x262a3a);
    grid.position.y = 0.002;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.06, 6, 96).rotateX(Math.PI / 2),
      new THREE.MeshBasicMaterial({ color: 0x4b7bff }));
    this.group = new THREE.Group();
    this.group.add(floor, grid, ring);
    scene.add(this.group);
  }
  floorAt(x, z) { return this.groundAt(x, z); }
  groundAt(x, z) { return Math.hypot(x, z) <= this.radius - 0.5 ? 0 : null; }
  wallDist() { return Infinity; } // open arena: no walls
  airCap() { return TUNING.airCap ?? 7; }
  underCeiling(p, vel, floor) {
    const cap = floor + this.airCap();
    if (p.y > cap) { p.y = cap; if (vel.y > 0) vel.y = 0; }
  }
  clearLine() { return true; }
  steer(from, to) { return to; }  // open arena: straight at it
  constrain(p) {
    const r = Math.hypot(p.x, p.z), R = this.radius - 0.5;
    if (r > R) { p.x *= R / r; p.z *= R / r; }
  }
  randomPoint(cx, cz, rmin, rmax) {
    const a = Math.random() * Math.PI * 2, d = rmin + Math.random() * (rmax - rmin);
    const p = new THREE.Vector3(cx + Math.sin(a) * d, 0, cz + Math.cos(a) * d);
    this.constrain(p);
    return p;
  }
}

export class KotorWorld {
  // KOTOR area coordinates (e.g. a creature from the module's .git) -> game coordinates
  toGame(kx, ky, kz, out = new THREE.Vector3()) {
    const [sx, sy, sz] = this.shift;
    return out.set(-kx - sx, kz - sy, ky - sz);
  }

  // map: kotor_map.ps1 output; rooms: { name: room model json }; spawn: [x, y] in KOTOR coords
  constructor(scene, map, rooms, spawn) {
    this.group = new THREE.Group();
    this.group.quaternion.copy(K2G);
    this.colliders = [];
    this.blockers = [];
    // walkmesh -> game coords; move the area so the spawn point is the origin at floor level
    const wv = map.walk.v, wt = map.walk.t;
    const V = new Float32Array(wv.length);
    for (let i = 0; i < wv.length; i += 3) { V[i] = -wv[i]; V[i + 1] = wv[i + 2]; V[i + 2] = wv[i + 1]; }
    this.V = V; this.T = wt;
    this._buildGrid();
    const sx = -spawn[0], sz = spawn[1];
    const sy = this._groundRaw(sx, sz, 1e6) ?? 0; // (Telos: the ground is 111 m up)
    for (let i = 0; i < V.length; i += 3) { V[i] -= sx; V[i + 1] -= sy; V[i + 2] -= sz; }
    this.shift = [sx, sy, sz];
    this._buildGrid();
    this.group.position.set(-sx, -sy, -sz);
    this.nav = new NavGrid(this); // pathfinding grid (nav.js)

    const lmGain = LM_GAIN[map.module] ?? 1, lmFill = LM_FILL[map.module] || 0, lmLift = LM_LIFT[map.module] || 0;
    // (what props and doors follow, lightBoost. Dxun's gain makes up for its own dark textures, not theirs: a part of it)
    this.lm = PLAIN_GAIN[map.module] ? { gain: Math.min(lmGain, 2), fill: Math.min(lmFill, 0.05), lift: 0 } : { gain: lmGain, fill: lmFill, lift: lmLift };
    for (const r of map.rooms) {
      const data = rooms[r.name];
      if (!data) continue;
      const m = new KModel(data, null, { room: true });
      m.root.quaternion.identity();
      m.root.position.fromArray(r.pos);
      this.group.add(m.root);
      (this.roomModels ||= new Map()).set(r.name, m); // rooms with a scene of their own (kolto.js)
      m.root.traverse((o) => {
        if (!o.isMesh) return;
        o.castShadow = false;
        o.geometry.computeBoundingSphere();
        // sky dome: by texture name (sky / stars / space / nebula) or a huge far backdrop. Size
        // alone misjudged big real floors (Dune Sea sand 275 m, Star Forge walls ~200 m) as sky:
        // drawn first without depth, everything painted over them and the dunes "vanished"
        const tn = o.material.map?.name || '';
        if (/sky|star|space|nebula/i.test(tn) || o.geometry.boundingSphere.radius > 600) {
          // unlit, no fog, never blocks the camera
          o.material = new THREE.MeshBasicMaterial({ map: o.material.map, fog: false, depthWrite: false });
          o.renderOrder = -1;
          return;
        }
        // light shafts (Kashyyyk's lka_lightbeams): drawn as glow, not solid pale slabs, and
        // they never block the camera
        if (/lightbeam/i.test(tn)) {
          o.material = new THREE.MeshBasicMaterial({ map: o.material.map, transparent: true, opacity: 0.45,
            blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
          o.renderOrder = 2;
          return;
        }
        if (o.material.lightMap) { o.material.lightMapIntensity *= lmGain; if (lmFill || lmLift) fillLight(o.material, lmFill, lmLift); }
        else if (PLAIN_GAIN[map.module]) o.material.color.multiplyScalar(PLAIN_GAIN[map.module]);
        // see-through texels (KOTOR: a texture's alpha is transparency unless its TXI gives it an
        // environment / bump map, tools/kotor_txi.py): alpha cut-out. Lightmapped meshes too: the
        // Endar Spire's scorch-mark decals showed as black squares (user). Unlit ones without the
        // manifest: as before (foliage cards)
        if (o.material.map) {
          const mat = o.material, tn2 = mat.map.name;
          Promise.all([txiFlags(), textureHasAlpha(mat.map)]).then(([f, a]) => {
            flipbook(mat, f.cycle[tn2]);
            if (f.additive.has(tn2)) {
              mat.transparent = true; mat.blending = THREE.AdditiveBlending; mat.depthWrite = false; mat.needsUpdate = true;
              return;
            }
            if (!a || f.mask.has(tn2) || (mat.lightMap && !f.loaded)) return;
            mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; mat.needsUpdate = true;
          });
        }
        o.receiveShadow = true;
        this.colliders.push(o);
      });
    }
    scene.add(this.group);
    this.group.updateMatrixWorld(true);
  }

  // How bright the baked room lighting is around a spot (world space), before the area's knob: the floor's lightmap
  // sampled at five points round it (null: no lightmapped floor there)
  // n (a door's normal, game space): the floor 1.5 m in front of it and 1.5 m behind instead (under a door is the
  // doorway's own baked shadow), the brighter side
  async lightAt(p, spread = 1, n = null) {
    const meshes = [];
    for (const m of this.roomModels?.values() || []) m.root.traverse((o) => { if (o.isMesh && o.material?.lightMap) meshes.push(o); });
    if (!meshes.length) return null;
    const sample = async (pts) => {
      const vals = [];
      for (const [x, y, z, dx, dy, dz, far] of pts) {
        _lr.set(_lo.set(x, y, z), _ld.set(dx, dy, dz));
        _lr.far = far;
        const hit = _lr.intersectObjects(meshes, false)[0];
        const uv = hit && (hit.uv1 || hit.uv2);
        if (!uv) continue;
        const v = await lmTexel(hit.object.material.lightMap, uv.x, uv.y);
        if (v != null) vals.push(v);
      }
      return vals;
    };
    const down = (x, z) => [x, p.y + 1.2, z, 0, -1, 0, 3];
    let vals;
    if (n) {
      const sides = [];
      for (const sg of [1, -1]) {
        const cx = p.x + n.x * 1.5 * sg, cz = p.z + n.z * 1.5 * sg;
        const v = await sample([down(cx, cz), down(cx - n.z * 0.8, cz + n.x * 0.8), down(cx + n.z * 0.8, cz - n.x * 0.8)]);
        if (v.length) sides.push(v);
      }
      if (!sides.length) return null;
      const mean = (a) => a.reduce((x, y) => x + y, 0) / a.length;
      vals = sides.reduce((a, b) => (mean(b) > mean(a) ? b : a));
    } else vals = await sample([[0, 0], [spread, 0], [-spread, 0], [0, spread], [0, -spread]].map(([dx, dz]) => down(p.x + dx, p.z + dz)));
    if (!vals.length) return null;
    return (vals.reduce((a, b) => a + b, 0) / vals.length) * LIGHTMAP_GAIN;
  }
  // How much this area's light knob (LM_GAIN, LM_LIFT, LM_FILL) raises the rooms around a spot: times the light, plus
  // light added (null: the knob is untouched here). Doors and props follow it (life.js _relight; user: in the areas
  // made brighter the doors stayed dark). The lift depends on how dark the baked light is there (lightAt)
  async lightBoost(p, n = null) {
    const { gain, lift, fill } = this.lm || {};
    if (!this.lm || (gain === 1 && !lift && !fill)) return null;
    let mul = gain;
    if (lift) { const raw = await this.lightAt(p, 1, n); mul *= 1 + lift * Math.exp(-3 * (raw ?? 0.3) * gain); }
    return { mul, add: fill };
  }

  _buildGrid() {
    const V = this.V, T = this.T, C = 2;
    this.cell = C;
    this.grid = new Map();
    for (let t = 0; t < T.length; t += 3) {
      let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
      for (let k = 0; k < 3; k++) {
        const i = T[t + k] * 3;
        x0 = Math.min(x0, V[i]); x1 = Math.max(x1, V[i]); z0 = Math.min(z0, V[i + 2]); z1 = Math.max(z1, V[i + 2]);
      }
      for (let cx = Math.floor(x0 / C); cx <= Math.floor(x1 / C); cx++)
        for (let cz = Math.floor(z0 / C); cz <= Math.floor(z1 / C); cz++) {
          const key = cx * 100003 + cz;
          let l = this.grid.get(key);
          if (!l) this.grid.set(key, (l = []));
          l.push(t);
        }
    }
  }

  // highest floor under (x, z) that is at most STEP above y; null if none
  _groundRaw(x, z, y) {
    const l = this.grid.get(Math.floor(x / this.cell) * 100003 + Math.floor(z / this.cell));
    if (!l) return null;
    const V = this.V, T = this.T;
    let best = null;
    for (const t of l) {
      const a = T[t] * 3, b = T[t + 1] * 3, c = T[t + 2] * 3;
      const ax = V[a], az = V[a + 2], bx = V[b], bz = V[b + 2], cx = V[c], cz = V[c + 2];
      const d = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / d;
      const v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / d;
      const w = 1 - u - v;
      if (u < -1e-4 || v < -1e-4 || w < -1e-4) continue;
      const h = u * V[a + 1] + v * V[b + 1] + w * V[c + 1];
      if (h <= y + STEP && (best === null || h > best)) best = h;
    }
    return best;
  }

  groundAt(x, z, y = 1e6) { return this._groundRaw(x, z, y); }
  // the same for somebody standing there: no floor at their height or below, but one up to 6 m over them =
  // they slipped under it, and belong on top (user: under the Ravager's command deck, with no way back up)
  floorAt(x, z, y) {
    let h = this._groundRaw(x, z, y);
    for (let up = 0.7; h === null && up <= 6; up += 0.7) h = this._groundRaw(x, z, y + up);
    return h;
  }

  // how high above the floor at (x, floor, z) a character's feet may go: up to the room's ceiling, at
  // most TUNING.airCap (user: launches and air combos went through the roof). Kept per 1 m cell; the
  // middle one of three rays, so that a pipe or a gap doesn't count as the ceiling
  airCap(x, z, floor) {
    const max = TUNING.airCap ?? 7;
    if (!this.colliders.length) return max;
    const cx = Math.floor(x), cz = Math.floor(z), key = cx + ',' + cz + ',' + Math.round(floor);
    this._caps ||= new Map();
    let cap = this._caps.get(key);
    if (cap === undefined) {
      const h = [[0.5, 0.15], [0.15, 0.8], [0.85, 0.8]].map(([a, b]) => this._ceiling(cx + a, floor, cz + b)).sort((a, b) => a - b)[1];
      cap = Math.min(max, Math.max(0.9, h - 2)); // 2 m: the character's height
      this._caps.set(key, cap);
    }
    return cap;
  }

  // height of the first solid surface over the floor; Infinity under the open sky. Anything lower
  // than 2.3 m is furniture (people walk under the real ceilings), glow and leaves aren't solid
  _ceiling(x, floor, z) {
    _wr.set(_wo.set(x, floor + 0.5, z), _wd.set(0, 1, 0));
    _wr.near = 1.8; _wr.far = 12;
    const hit = _wr.intersectObjects(this.colliders, false).find((h) => !(h.object.material.alphaTest > 0) && h.object.material.blending !== THREE.AdditiveBlending);
    _wr.near = 0;
    return hit ? hit.distance + 0.5 : Infinity;
  }

  // keep someone in the air under the ceiling. y0: height before this step. At the ceiling the
  // upward speed runs out by itself, so a launch lasts as long as it would in a high room; moving in
  // under a lower ceiling (a doorway) brings them down quickly instead of in one jump
  underCeiling(p, vel, floor, y0, dt) {
    const cap = floor + this.airCap(p.x, p.z, floor);
    if (p.y <= cap) return;
    p.y = Math.max(cap, Math.min(p.y, y0 - 20 * dt));
    if (cap - floor >= (TUNING.airCap ?? 7) && vel.y > 0) vel.y = 0;
  }

  // distance along a unit dir from `from` to the first room surface (wall, floor, ceiling), up
  // to far; Infinity if nothing. Used so blaster bolts stop at walls instead of passing through.
  wallDist(from, dir, far = 60) {
    // closed doors (life.js blockers, also stamped in the nav grid): KOTOR's door models aren't
    // room meshes, so without this a shut door stopped walking but not shots or line of sight
    let best = this._blockerDist(from, dir, far);
    if (!this.colliders.length) return best;
    _wr.set(from, dir);
    _wr.far = Math.min(far, best);
    // the colliders are every drawn room mesh: walls, but also railings, consoles, light cones,
    // hanging pipes. A hit with walkable floor running straight on past it (walkmesh line, nav.js)
    // is decoration standing in the room, not a wall: shots and line of sight go through it.
    // Real walls (and force fields, stamped in the nav grid) have no floor behind them on that line.
    // A wall thinner than a nav cell (Davik's estate: rooms back to back) also has floor on both
    // sides, so a hit is a wall too when the same line 0.9 m higher and 0.6 m lower hits it as well:
    // railings and consoles are low, pipes and light cones high, a wall is both
    for (const hit of _wr.intersectObjects(this.colliders, false)) {
      const px = hit.point.x + dir.x * 0.6, pz = hit.point.z + dir.z * 0.6;
      if (this.nav && this.nav.line(from.x, from.z, px, pz) && !this._tall(from, dir, hit.distance)) continue;
      return hit.distance;
    }
    return best;
  }

  _tall(from, dir, d) {
    const near = (dy) => {
      _wr2.set(_wo.set(from.x, from.y + dy, from.z), dir);
      _wr2.near = Math.max(0, d - 0.8); _wr2.far = d + 0.8;
      return _wr2.intersectObjects(this.colliders, false).length > 0;
    };
    return near(0.9) && near(-0.6);
  }

  // distance along dir (floor plane) to the nearest blocker segment, up to far
  _blockerDist(from, dir, far) {
    let best = Infinity;
    const h = Math.hypot(dir.x, dir.z);
    if (!this.blockers.length || h < 1e-4) return best;
    for (const b of this.blockers) {
      const den = dir.x * b.dz - dir.z * b.dx;
      if (Math.abs(den) < 1e-6) continue;
      const wx = b.ax - from.x, wz = b.az - from.z;
      const t = (wx * b.dz - wz * b.dx) / den, sg = (wx * dir.z - wz * dir.x) / den;
      if (t > 0.05 && t < far && t < best && sg >= -0.2 && sg <= b.len + 0.2) best = t;
    }
    return best;
  }

  // true if nothing solid sits between a and b (line of sight)
  clearLine(a, b) {
    _wd.subVectors(b, a);
    const len = _wd.length();
    if (len < 1e-3) return true;
    return this.wallDist(a, _wd.divideScalar(len), len) >= len - 0.05;
  }

  constrain(p, prev) {
    if (!prev) return;
    this._walk(p, prev);
    if (this.blockers.length) this._block(p, prev);
  }

  _walk(p, prev) {
    const h0 = this._groundRaw(prev.x, prev.z, prev.y), y = Math.max(p.y, prev.y);
    // floor there, and not a storey below the one under `prev` (Citadel Station's galleries: stepping
    // over the edge dropped the player to the level underneath). Long steps may follow a slope down
    const ok = (x, z) => {
      const h = this._groundRaw(x, z, y);
      return h !== null && (h0 === null || h0 - h <= DROP + 1.2 * Math.hypot(x - prev.x, z - prev.z));
    };
    if (ok(p.x, p.z)) return;
    // already off the walkmesh (spawned or pushed there): let it move rather than freeze
    if (h0 === null) return;
    if (ok(p.x, prev.z)) { p.z = prev.z; return; }
    if (ok(prev.x, p.z)) { p.x = prev.x; return; }
    p.x = prev.x; p.z = prev.z;
  }

  // closed doors (campaign force fields): wall segments a -> b on the floor plane. Movement keeps
  // its part along the segment; the part across it stops R short of it (no crossing, no tunnelling).
  addBlocker(ax, az, bx, bz) {
    const len = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / len, dz = (bz - az) / len;
    const b = { ax, az, dx, dz, len, nx: -dz, nz: dx };
    this.blockers.push(b);
    this.nav.stampBlocker(b, 1);
    this._navChanged();
    return b;
  }
  removeBlocker(b) {
    if (!b) return;
    this.blockers = this.blockers.filter((o) => o !== b);
    this.nav.stampBlocker(b, -1);
    this._navChanged();
  }
  // a door opened or closed: paths planned before are stale
  _navChanged() { this.navVersion = (this.navVersion || 0) + 1; }

  // where an agent at `from` should walk to reach `to` this frame (pathfinding, nav.js).
  // st: the agent's own nav state object; frame: any per-frame value (game time)
  steer(from, to, st, frame) {
    if (st.v !== this.navVersion) { st.v = this.navVersion; st.path = null; st.direct = undefined; }
    return this.nav.steer(from, to, st, frame);
  }

  _block(p, prev) {
    const R = 0.45;
    for (const b of this.blockers) {
      const s0 = (prev.x - b.ax) * b.nx + (prev.z - b.az) * b.nz;
      const s1 = (p.x - b.ax) * b.nx + (p.z - b.az) * b.nz;
      const t = (p.x - b.ax) * b.dx + (p.z - b.az) * b.dz;
      if (t < -R || t > b.len + R) continue;
      const crossed = (s0 >= 0) !== (s1 >= 0);
      if (!crossed && !(Math.abs(s1) < R && Math.abs(s1) < Math.abs(s0))) continue;
      const side = Math.abs(s0) > 1e-6 ? Math.sign(s0) : 1;
      const want = side * Math.min(R, Math.abs(s0)); // already closer than R (respawned there): stay put
      p.x += (want - s1) * b.nx; p.z += (want - s1) * b.nz;
    }
  }

  // cy: the floor it has to be on (a storey up, the floor below is no good: enemies brought back to the
  // player in the Peragus hangar ended up under the deck)
  randomPoint(cx, cz, rmin, rmax, cy = 0) {
    for (let i = 0; i < 60; i++) {
      const a = Math.random() * Math.PI * 2, d = rmin + Math.random() * (rmax - rmin);
      const x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d;
      const y = this._groundRaw(x, z, cy + 2);
      if (y !== null && Math.abs(y - cy) < 2.5) return new THREE.Vector3(x, y, z);
    }
    return new THREE.Vector3(cx, cy, cz);
  }
}
