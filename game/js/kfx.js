// KOTOR's own effect sprites (TexturePacks swpc_tex_tpa: fx_laser_01 blaster bolt, fx_flare02 /
// fx_flare08 flares, fx_muzflash, spark, fx_lensring shock ring, fx_star sparkle; built by
// setup.ps1 -> stage_assets.ps1 -Textures). They are white-on-black additive glows, tinted per
// use like the engine does. Missing files (setup not run) just draw nothing.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();
const cache = new Map();
export function fxTex(name) {
  if (!cache.has(name)) {
    const t = loader.load('assets/kotor/tex/' + name + '.png', undefined, undefined, () => {});
    t.colorSpace = THREE.SRGBColorSpace;
    cache.set(name, t);
  }
  return cache.get(name);
}

export function fxMat(name, color, opacity = 1) {
  return new THREE.MeshBasicMaterial({ map: fxTex(name), color, transparent: true, opacity, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, fog: false });
}
export function fxSprite(name, color, size, opacity = 1) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: fxTex(name), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  s.scale.setScalar(size);
  return s;
}

// a blaster bolt like KOTOR's w_laserfire: fx_laser_01 (a soft capsule) on two crossed planes
// along local +Z, a hot white core, and an fx_flare01 glow at the head
const _plane = (w, len) => new THREE.PlaneGeometry(w, len).rotateX(-Math.PI / 2); // length along Z
export function makeBoltVisual(color = 0xff3020, len = 0.9, width = 0.2) {
  const g = new THREE.Group();
  const outer = fxMat('fx_laser_01', color), core = fxMat('fx_laser_01', 0xffffff, 0.9);
  const a = new THREE.Mesh(_plane(width, len), outer), b = new THREE.Mesh(_plane(width, len), outer);
  b.rotation.z = Math.PI / 2;
  const c = new THREE.Mesh(_plane(width * 0.4, len * 0.85), core), d = new THREE.Mesh(_plane(width * 0.4, len * 0.85), core);
  d.rotation.z = Math.PI / 2;
  const head = fxSprite('fx_flare01', color, width * 2.6);
  head.position.z = len * 0.4;
  g.add(a, b, c, d, head);
  g.userData.mats = [outer, head.material];
  return g;
}
export function tintBolt(g, color) { for (const m of g.userData.mats) m.color.setHex(color); }
