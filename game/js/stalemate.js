// Niman fights like DMC5's V (user): his attacks never kill. An enemy whose health they run out is stunned
// instead: frozen in place as KOTOR freezes a stunned body (its `paralyzed` pose is a single held frame),
// white, with the static of a dead screen running over it. The cane finishes it: Final Attack (lock-on + B),
// or Royal Fork for every stunned enemy at once (lock-on + back + B). Left alone it wakes with part of its
// health. Another style of the player's kills it as always; teammates leave it for the cane (in the first
// test they cut every stunned enemy down before V got to it, and nothing was left to finish).
import * as THREE from 'three';

const HOLD = 8, HOLD_BOSS = 5;        // s stunned (user: fine)
const WAKE = 0.2, WAKE_BOSS = 0.1;    // share of its health it wakes with
const LEAD = 0.25;                    // s of reeling from the blow before it freezes

const geo = new THREE.SphereGeometry(1, 20, 16);
function staticMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { time: { value: Math.random() * 9 }, left: { value: 1 } },
    vertexShader: `varying vec3 vP; varying float vF;
      void main() {
        vP = position;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vF = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz)));
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `uniform float time, left; varying vec3 vP; varying float vF;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      void main() {
        float frame = floor(time * 24.0);
        float row = hash(vec2(floor(vP.y * 46.0), frame));                   // which scanlines are lit this frame
        float grain = hash(floor(gl_FragCoord.xy * 0.5) + frame);            // the snow inside a line
        float roll = smoothstep(0.42, 0.5, abs(fract(vP.y * 0.7 - time * 0.9) - 0.5)); // a band rolling up, as on a bad signal
        float blink = left < 0.25 ? 0.5 + 0.5 * step(0.5, fract(time * 6.0)) : 1.0;    // about to wake
        float body = 1.0 - pow(vF, 3.0);                                     // fades towards the outline: no hard ball
        float a = (0.07 + step(0.5, row) * grain * 0.5 + roll * 0.16) * body * blink;
        gl_FragColor = vec4(vec3(a), 1.0);
      }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
  });
}

// every enemy gets the rule the first frame it is seen (whichever way it was spawned)
export function staleWatch(g) {
  for (const e of g.enemies) if (!e._staleOn && !e.cfg?.ally) install(g, e);
}

function install(g, e) {
  e._staleOn = true;
  const takeHit = e.takeHit.bind(e), update = e.update.bind(e), remove = e.remove?.bind(e);
  const boss = !!e.cfg?.boss;
  let field = null, lit = null;

  const freeze = () => {
    if (field) return;
    const tall = (e.cfg?.chest || 1.45) / 1.45, mid = Math.max(0.45, e.chestPos(new THREE.Vector3()).y - e.pos.y) * 0.72;
    field = new THREE.Mesh(geo, staticMaterial());
    field.scale.set(Math.max(0.6, (e.cfg?.radius || 0.4) + 0.25), Math.max(0.6, Math.min(1.1 * tall, mid + 0.55)), Math.max(0.6, (e.cfg?.radius || 0.4) + 0.25));
    field.position.set(e.pos.x, e.pos.y + mid, e.pos.z);
    field.renderOrder = 4;
    g.scene.add(field);
    // the body itself goes white
    lit = (e.mats || e.fig?.mats || []).filter((m) => m.emissive).map((m) => ({ m, hex: m.emissive.getHex(), k: m.emissiveIntensity }));
    for (const { m } of lit) { m.emissive.setHex(0xffffff); m.emissiveIntensity = 0.55; }
    g.audio.sfx('parryBlast', 0.5, 0.6);
  };
  const thaw = () => {
    e.stale = null;
    if (field) { g.scene.remove(field); field.material.dispose(); field = null; }
    for (const { m, hex, k } of lit || []) { m.emissive.setHex(hex); m.emissiveIntensity = k; }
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
  e.update = (dt, player) => {
    const s = e.stale;
    if (!s) return update(dt, player);
    if (e.dead || e.removed) { thaw(); return update(dt, player); }
    // still falling, or still reeling: it freezes where it comes to rest
    if (e.air || (s.lead -= dt) > 0) return update(dt, player);
    freeze();
    s.t -= dt;
    field.material.uniforms.time.value += dt;
    field.material.uniforms.left.value = s.t / s.max;
    if (s.t <= 0) {
      thaw();
      e.hp = Math.max(e.hp, (e.maxHp || 100) * (boss ? WAKE_BOSS : WAKE));
      g.fx.flash(e.chestPos(new THREE.Vector3()), 0xffffff, 0.8);
    }
  };
  if (remove) e.remove = (...a) => { thaw(); return remove(...a); };
}
