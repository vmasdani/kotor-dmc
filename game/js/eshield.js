// Energy shields on some enemies (user): a second, light blue bar over the health bar and KOTOR's force
// field round the body. While it holds, no hit hurts or launches, and only
// Djem So and Nero's Overture stagger. Every hit wears it down;
// Djem So, the form that batters through a guard, is the answer to it: two hits break a soldier's (user: the best
// choice by far), where every other style's shield breaker takes three to five, and anything else some forty (user).
// When it breaks, the enemy reels and is open to everything.
import * as THREE from 'three';

const BLUE = 0x7fd4ff;
// a shield's strength is counted in Djem So hits, whatever the enemy's health: any Djem So hit counts as one at least
const HITS = 2, HEAVY = 3, BOSS = 5;     // HEAVY: from HEAVY_HP health up (user: two hits; was 5, 7, 11)
const HEAVY_HP = 220;
const SOLID = 34;                         // the damage of one solid Djem So hit (its own x2.4 included)
const OTHER = 0.088;                      // the other styles, against Djem So (some forty light hits on a soldier, as before)
// every other style's breakers (below, SAP, EX, the Charge Shot) against Djem So: ~4 uses on a soldier, ~6 on a heavy
// one, ~10 on a boss (user: 3 to 5 hits; they took about two before, as many as Djem So)
const BRK = 0.2;
const GUN_MUL = 0.5;                      // blasters and teammates are poorer still

// Nero's Overture wears a shield down, in either of his forms, as the other breakers do (user: Djem So is the best
// choice; it used to burn one out in two taps). The numbers in the old scale, times BRK: the tap's strike and its two
// jolts, the held one's grab, kick and blast by charge level.
// (user, later: two of them to break a shield, the same as Djem So) the tap's strike and jolts now come to one Djem So hit
export const SAP = { strike: 0.85, jolt: 0.1, grab: 0.5 * BRK, kick: 1 * BRK, blast: [4, 7, 11].map((v) => v * BRK) };

// Shield breakers (user): besides Djem So, every style has one or two committed moves of its own that take a
// shield down as Djem So's blows do (the fist icon in the move lists, main.js FORM_CARDS). By the move's
// name, per hit that lands, in the old scale (a soldier's shield 5, a heavy one 7, a boss's 11), times BRK below.
// Soresu has Overture (SAP), its Force (EX) moves and the level 3 Charge Shot; Niman the level 3 charged X (Griffon
// Thunder's great bolt; the soldier's charged shot)
export const BREAKERS = {
  ataru: { 'Helm Breaker': 2.6, 'Over Drive': 1.4 },                    // Over Drive: two cuts and their waves
  shiicho: { 'Whirlwind Finisher': 1.5, 'Revolver Finisher': 2.6 },     // the Whirlwind's finisher lands twice
  makashi: { 'Void Slash': 3, 'Helm Splitter': 2.6 },
  juyo: { 'Over Drive': 2.2, 'Helm Breaker': 2.6 },
  tkPunch: { 'Real Impact': 1.8 },                                      // three blows on the way up
  tkKick: { 'Heat Up': 0.7 },                                           // every kick of the dance
};
// THUNDER_SAP: Niman's level 3 charged X on its target, as a heavy breaker (user: Djem So the best). It was the level 3
// Force Storm's slam until the storm was removed (user)
export const EX_SAP = 1.2 * BRK, SHOT_SAP = 2.6 * BRK, THUNDER_SAP = 2.6 * BRK;
export function breakerSap(form, def) {
  if (!def || form === 'djemso') return undefined;                      // Djem So: every blow already counts in full
  const v = BREAKERS[form]?.[def.name];
  return v ? v * BRK : form === 'soresu' && def.exceed ? EX_SAP : undefined;
}

// how much of a shield one hit takes (h.sap: an Overture hit, as above): no single blow breaks it, and weak ones still count
function wear(g, h) {
  if (h.sap) return h.sap;
  const c = THREE.MathUtils.clamp(h.dmg / SOLID, 0.4, 1.4);
  // h.djem: a blow of the Tomboy moves themselves (player.js). Not whatever lands while the form is on (user: changing to
  // Djem So broke shields): the Seeker Remote still out, or the Soresu swing the change came in the middle of
  if (h.djem) return Math.max(1, c); // two hits, light or heavy (user)
  return c * OTHER * (h.gun || h.ally ? GUN_MUL : 1);
}

// who can carry one: soldiers with kit and the heavier droids, not beasts, thugs or Force users
const CARRIERS = new Set(['trooper', 'trooperLead', 'sithPatrolOfc', 'mando', 'mandoBlade', 'warDroid', 'assassinDroid', 'mkFour',
  'spyderDroid', 'bountyHunter', 'sithTrooper2', 'sithGren', 'sithElite', 'sithCommando', 'sithCommandoM', 'merc', 'mercB', 'mercF',
  'mercScout', 'mercHeavy', 'mercBlade', 'mandoNar', 'mandoNarGun', 'hk50', 'ubese', 'ubeseBlade', 'vakluTroop', 'vakluBlade', 'izizHunter',
  'caveMerc', 'mercBladeM', 'warbot', 'sentryDroid', 'milDroid',
  'miningDroidL', 'excavator', 'excavatorB', 'excavatorC']); // Peragus (user: none showed up there)
const BOSSES = new Set(['shieldDroid', 'mandoCommander', 'bralor', 'azkul', 'vakluBoss']);
const NONE_IN = new Set(['endar', 'peragus']); // the first chapter of each game

const geo = new THREE.SphereGeometry(1, 28, 20);
function fieldMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: Math.random() * 9 }, color: { value: new THREE.Color(BLUE) }, pulse: { value: 0 }, left: { value: 1 }, hit: { value: new THREE.Vector3(0, 0, 1) } },
    vertexShader: `varying vec3 vP; varying float vF;
      void main() {
        vP = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vF = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float time, pulse, left; uniform vec3 color, hit; varying vec3 vP; varying float vF;
      void main() {
        float lines = 0.5 + 0.5 * sin(vP.y * 60.0 - time * 8.0);            // the scanlines of the wrist shield
        float band = smoothstep(0.42, 0.5, abs(fract(vP.y * 0.8 - time * 0.5) - 0.5));
        float near = max(0.0, dot(normalize(vP), hit));
        float ring = pulse * smoothstep(0.25, 0.0, abs(near - pulse));      // a ripple from where the blow landed
        float weak = left < 0.35 ? 0.55 + 0.45 * sin(time * 30.0) : 1.0;    // flickers when nearly gone
        float a = (pow(vF, 2.5) * 0.75 + 0.05 + 0.07 * lines + 0.14 * band) * weak + ring * 0.9 + pulse * 0.2;
        gl_FragColor = vec4(color * a, 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
}

const _r = new THREE.Vector3();

// puts a shield on one enemy (Trooper or Fighter): wraps its takeHit, update and remove
export function giveShield(g, e, max) {
  if (e.shieldMax) return e;
  e.shield = e.shieldMax = max;
  const cfg = e.cfg || {}, tall = (cfg.chest || 1.45) / 1.45;
  const size = new THREE.Vector3(Math.max(0.8, (cfg.radius || 0.4) + 0.4), 1.12 * tall, 0);
  size.z = size.x;
  let mid = 0.98 * tall;
  // droids and other odd shapes: the field takes the measure of the model (its nodes, standing)
  const fit = () => {
    e.group.updateMatrixWorld(true);
    let top = 0, wide = 0;
    e.group.traverse((o) => {
      const m = o.matrixWorld.elements;
      top = Math.max(top, m[13] - e.pos.y);
      wide = Math.max(wide, Math.hypot(m[12] - e.pos.x, m[14] - e.pos.z));
    });
    if (!(top > 0.5)) return;
    size.set(THREE.MathUtils.clamp(wide + 0.25, size.x, 1.7), Math.min(top, 3.2) * 0.5 + 0.22, 0);
    size.z = size.x;
    mid = Math.min(top, 3.2) * 0.5 + 0.04;
    field.scale.copy(size);
  };
  let fitted = !(e.group && cfg.armor && cfg.chest);
  const field = new THREE.Mesh(geo, fieldMaterial());
  field.scale.copy(size);
  field.visible = false; // until the first update, like the health bars
  field.renderOrder = 3;
  g.scene.add(field);
  // the second bar: over the head, or for a boss under the bar at the bottom of the screen
  let bg = null, fg = null, track = null;
  if (e.bar) {
    track = document.createElement('div');
    track.style.cssText = 'height:5px;margin-top:3px;background:rgba(0,0,0,0.6);border:1px solid #2a5f78';
    track.innerHTML = '<b style="display:block;height:100%;background:linear-gradient(#b8ecff,#4aa8d8);transition:width 0.15s"></b>';
    e.bar.appendChild(track);
  } else {
    const mk = (color, opacity) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ color, opacity, transparent: true, depthTest: false }));
      s.center.set(0, 0.5); s.renderOrder = 11; s.visible = false; g.scene.add(s);
      return s;
    };
    bg = mk(0x000000, 0.55); fg = mk(BLUE, 1);
  }
  const U = field.material.uniforms;
  const hide = () => {
    field.visible = false;
    if (bg) bg.visible = fg.visible = false;
    track?.remove();
  };

  const takeHit = e.takeHit.bind(e), update = e.update.bind(e), remove = e.remove.bind(e);
  e.takeHit = (h) => {
    if (!(e.shield > 0) || !(h.dmg > 0) || !e.hittable) return takeHit(h); // a Snatch's pull (no damage) still works
    const djem = !!h.sap || !!h.djem; // (Overture too)
    e.shield -= wear(g, h);
    if (h.dir) U.hit.value.set(-h.dir.x, 0.15, -h.dir.z).normalize();
    U.pulse.value = 1;
    const at = e.chestPos(new THREE.Vector3());
    g.fx.sparks?.(at, BLUE, djem ? 12 : 5, djem ? 5 : 3, 0.1);
    if (e.shield > 0) {
      g.audio.sfx('parryBlast', 0.35, 1.35);
      // Djem So and Overture shake whoever is behind the field: they reel, even out of an armoured swing (user)
      if (djem) takeHit({ dmg: 0, dir: h.dir || g.player.facing().clone().setY(0), push: 1, stun: e.state === 'attack' ? 1.2 : 0.9 });
      return;
    }
    // broken: the field bursts outwards and the enemy reels
    e.shield = 0;
    hide();
    const burst = new THREE.Mesh(geo.clone(), fieldMaterial()); // fx disposes what it removes
    burst.position.copy(field.position);
    burst.material.uniforms.pulse.value = 1;
    g.fx.add(burst, 0.28, (it, k) => {
      burst.scale.copy(size).multiplyScalar(1 + k * 0.9);
      burst.material.uniforms.color.value.setHex(BLUE).multiplyScalar(1 - k);
    });
    g.fx.flash(at, BLUE, 1.3);
    g.fx.sparks?.(at, 0xd8f4ff, 26, 7, 0.14, 0.4);
    g.audio.sfx('blastPower', 0.7, 1.4);
    g.shake(0.3);
    g.addStyle(djem ? 70 : 40, 'Shield Break');
    takeHit({ dmg: 0, dir: h.dir, push: 3, stun: 2 });
  };
  e.update = (dt, player) => {
    update(dt, player);
    if (!(e.shield > 0)) return;
    if (e.dead || e.removed) { e.shield = 0; hide(); return; } // a scripted end
    const seen = !e.dormant && (e.cloakT === undefined || e.cloakT >= 1);
    field.visible = seen;
    if (!fitted && seen) { fitted = true; fit(); }
    field.position.set(e.pos.x, e.pos.y + mid, e.pos.z);
    U.time.value += dt;
    U.pulse.value = Math.max(0, U.pulse.value - dt * 3.5);
    U.left.value = e.shield / e.shieldMax;
    if (track) { track.firstChild.style.width = (100 * U.left.value).toFixed(1) + '%'; return; }
    bg.visible = fg.visible = seen;
    _r.setFromMatrixColumn(g.camera.matrixWorld, 0); // camera right
    const w = 0.9;
    bg.position.set(e.pos.x, e.pos.y + 2.36, e.pos.z).addScaledVector(_r, -w / 2);
    fg.position.copy(bg.position);
    bg.scale.set(w, 0.08, 1);
    fg.scale.set(w * U.left.value + 1e-4, 0.06, 1);
  };
  e.remove = () => {
    remove();
    e.shield = 0;
    hide();
    g.scene.remove(field);
    field.material.dispose();
    if (bg) { g.scene.remove(bg, fg); bg.material.dispose(); fg.material.dispose(); }
  };
  return e;
}

// none while the story has Djem So locked: nothing else is a fair answer to them (user)
// as an enemy spawns: the second carrier of each stage part has a shield, then every third
export function maybeShield(g, e, kind) {
  if (!CARRIERS.has(kind) || NONE_IN.has(g.campaignId) || g.dummies || !g.hasStyle('djemso')) return e;
  const part = g.campaignId + ':' + g.campaign?.partIdx;
  if (g._carrierPart !== part) { g._carrierPart = part; g._carriers = 0; }
  const n = ++g._carriers;
  if (n % 3 !== 2) return e;
  return giveShield(g, e, e.maxHp / (g.hpMul || 1) >= HEAVY_HP ? HEAVY : HITS); // the enemy's own health, before the difficulty
}
export function bossShield(g, e, kind) {
  return BOSSES.has(kind) && g.hasStyle('djemso') ? giveShield(g, e, BOSS) : e;
}
