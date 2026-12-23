// Sith trooper dummy: keeps distance, telegraphs with a laser sight, fires blaster bolts.
// Takes hits, gets launched and juggled, knocked down, pulled by Snatch, grabbed by Buster.
import * as THREE from 'three';
import { makeBoltVisual, tintBolt } from './kfx.js';
import { TrooperFigure, NERO_BONES } from './stick.js';
import { TUNING, gunStagger, dmc5Hp } from './moves.js';
import { voiceFor } from './audio.js';

const _v = new THREE.Vector3(), _c = new THREE.Vector3(), _m = new THREE.Vector3();
const _losA = new THREE.Vector3(), _losB = new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

const laserMat = new THREE.MeshBasicMaterial({ color: 0xff2020, transparent: true, opacity: 0.6, blending: THREE.AdditiveBlending, depthWrite: false });
const laserGeo = new THREE.CylinderGeometry(0.008, 0.008, 1, 4).translate(0, 0.5, 0);
const barBg = new THREE.SpriteMaterial({ color: 0x000000, opacity: 0.55, transparent: true, depthTest: false });

export class Trooper {
  // kind (stages): { body, gun, hp } model names; default = Sith trooper with a blaster rifle
  constructor(game, x, z, kind = {}) {
    this.game = game;
    this.name = kind.name || null; // a named one (Davik): a scene's speaker by that name (campaign _speakerEnt)
    this.fig = new TrooperFigure();
    const K = game.kotor;
    if (K) this.fig.attachKotor({ body: K[kind.body || 'n_sithsoldier'] || K.n_sithsoldier, head: kind.head ? K[kind.head] : null, tex: kind.tex, rifle: K[kind.gun || 'w_blstrrfl_001'] || K.w_blstrrfl_001, anims: K.anim_trooper });
    this.pos = this.fig.group.position;
    this.pos.set(x, 0, z);
    this.yaw = Math.atan2(-x, -z);
    this.vel = new THREE.Vector3();
    this.prev = new THREE.Vector3();
    this.groundY = 0;
    this.hitT = 0;             // time since the last hit (drives the KOTOR flinch clip)
    this.maxHp = dmc5Hp(kind.hp || 100, kind.boss) * (game.hpMul || 1); // DMC5's scale (moves.js), then the difficulty (main.js DIFFICULTIES)
    this.hp = this.maxHp;
    this.voice = voiceFor(kind.body || 'n_sithsoldier'); // KOTOR combat shouts
    this.shotsFired = 0;
    game.audio.preloadBarks?.([this.voice]);
    this.stun = 0;
    this.flash = 0;
    this.flinch = 0;
    this.tumble = 0;
    this.down = 0;
    this.downT = 0;
    this.air = false;
    this.dead = false;
    this.deadT = 0;
    this.removed = false;
    this.cool = 1.5 + Math.random() * 2.5;
    this.aimT = 0;
    this.state = 'move';
    this.strafeDir = Math.random() < 0.5 ? -1 : 1;
    this.t = Math.random() * 10;
    this.walk = 0;
    this.grabbedBy = null;
    this.pull = null;
    this.hasToken = false;

    this.laser = makeLaser(game.scene);

    this.barBg = new THREE.Sprite(barBg);
    this.barFg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xe03030, depthTest: false }));
    for (const s of [this.barBg, this.barFg]) { s.center.set(0, 0.5); s.renderOrder = 10; s.visible = false; game.scene.add(s); } // hidden until update() sizes it: a talk right after the spawn showed a 1 m red square (user)
  }

  // dormant (campaign.js): placed at its spot before its objective starts, standing at ease; not a
  // target, not hittable, no AI until the step wakes it
  get targetable() { return !this.dead && !this.removed && !this.dormant; }
  get hittable() { return !this.removed && !this.dormant && (!this.dead || this.air); }
  get stunned() { return this.stun > 0; }

  chestPos(out) { return out.set(this.pos.x, this.pos.y + 1.3 - this.down * 1.0, this.pos.z); }

  takeHit(h) {
    if (!this.hittable) return;
    this.hp -= h.dmg;
    // training dummies (free play, DMC5 Void style): never die, health refills
    if (this.game.dummies && this.hp <= 0) this.hp = this.maxHp || 100;
    if (this.hp > 0 && h.dmg > 0) this.game.audio.bark?.(this.voice, 'hit', 0.18, this);
    this.flash = 1;
    if (h.gun && !h.heavy && !this.air && this.hp > 0 && !gunStagger(this, this.game.time)) return;
    this.hitT = 0;
    this.flinch = 1;
    this.stun = Math.max(this.stun, h.stun ?? 0.5);
    if (h.bounce) this.bounce = h.bounce; // bounces off the floor when it lands (update)
    this.dropAim();
    this.yaw = Math.atan2(-h.dir.x, -h.dir.z);
    this.vel.x = h.dir.x * (h.push || 0);
    this.vel.z = h.dir.z * (h.push || 0);
    if (h.launch) {
      this.vel.y = h.launch;
      this.air = true;
    } else if (this.air) {
      if (h.juggle !== undefined) this.vel.y = h.juggle >= 0 ? Math.max(this.vel.y, h.juggle) : h.juggle;
      else this.vel.y = Math.max(this.vel.y, 2.2);
    }
    if (this.hp <= 0 && !this.dead) {
      this.hp = 0;
      this.dead = true;
      if (!this.air) { this.vel.y = 4.5; this.air = true; }
      this.game.audio.bark?.(this.voice, 'dead', 0.7, this);
      this.game.onKill(this);
    }
  }

  pullTo(p) {
    this.dropAim();
    this.pull = { from: this.pos.clone(), to: p.clone(), t: 0, dur: 0.2 };
    this.stun = Math.max(this.stun, 1.1);
    this.vel.set(0, 0, 0);
    this.down = 0;
    this.downT = 0;
  }

  grab(by) {
    this.dropAim();
    this.grabbedBy = by;
    this.pull = null;
    this.stun = 3;
  }

  release() {
    this.grabbedBy = null;
    this.air = true;
  }

  // Overture's current (player.js holdZapped): kept stunned until game time `until`
  shock(until) { this.stun = Math.max(this.stun, until - this.game.time); }

  dropAim() {
    if (this.hasToken) { this.game.releaseToken(this); this.hasToken = false; }
    if (this.state === 'aim') this.state = 'move';
    this.laser.visible = false;
  }

  // dialogue: standing at ease (no AI, no shots), still breathing
  idle(dt) {
    if (this.dead || this.removed) return;
    this.t += dt;
    this.fig.group.rotation.y = this.yaw;
    this.fig.pose({ t: this.t, dt, aim: 0.35, flinch: 0, tumble: 0, down: 0, walk: 0, hitT: 9, dead: false, air: false, aiming: false, aimT: 0, downT: 0 });
  }

  update(dt, player) {
    const g = this.game;
    this.t += dt;
    this.hitT += dt;
    this.prev.copy(this.pos);
    const gy = g.world.floorAt(this.pos.x, this.pos.z, this.pos.y);
    if (gy !== null) this.groundY = gy;
    else if (!this._floored) this.groundY = this.pos.y; // placed off the walkmesh: the height it was put at, not 0
    this._floored = true;
    this.flash = Math.max(0, this.flash - dt * 6);
    this.flinch = Math.max(0, this.flinch - dt * 3);
    this.stun = Math.max(0, this.stun - dt);
    this.walk = 0;
    let aim = 0.35;
    if (this.dormant) {
      this.pos.y = this.groundY;
      this.fig.group.rotation.y = this.yaw;
      this.fig.pose({ t: this.t, dt, aim: 0, flinch: 0, tumble: 0, down: 0, walk: 0, hitT: this.hitT, dead: false, air: false, aiming: false, aimT: 0, downT: 0 });
      this.barBg.visible = this.barFg.visible = false;
      return;
    }

    if (this.grabbedBy && this.grabbedBy.grabbed !== this) this.release(); // the player was knocked out of it
    if (this.grabbedBy) {
      const hand = this.grabbedBy.fig.bonePos(NERO_BONES.rHand, _v); // Nero's right (Devil Bringer) hand
      this.pos.set(hand.x, Math.max(this.groundY, hand.y - 1.1), hand.z);
      this.yaw = this.grabbedBy.yaw + Math.PI;
      this.tumble = 0.3;
    } else if (this.pull) {
      const p = this.pull;
      p.t += dt;
      const k = Math.min(1, p.t / p.dur);
      this.pos.lerpVectors(p.from, p.to, 1 - (1 - k) * (1 - k));
      if (k >= 1) { this.pull = null; this.air = this.pos.y > this.groundY + 0.05; this.vel.set(0, this.air ? 1.5 : 0, 0); }
    } else if (this.air || this.pos.y > this.groundY + 0.35) {
      this.vel.y -= TUNING.gravity * (this.dead ? 1 : 0.8) * dt;
      const y0 = this.pos.y;
      this.pos.addScaledVector(this.vel, dt);
      g.world.underCeiling(this.pos, this.vel, this.groundY, y0, dt); // as for the player
      this.tumble = Math.min(this.tumble + dt * (this.vel.y > 0 ? 4 : 2), this.dead ? 1.5 : 1.2);
      if (this.pos.y <= this.groundY && this.vel.y <= 0) {
        this.pos.y = this.groundY;
        if (this.bounce && !this.dead) { // ground bounce (h.bounce: Djem So's slams, user): up off the floor again, still open to hits
          this.vel.set(0, this.bounce, 0);
          this.bounce = 0;
          this.stun = Math.max(this.stun, 1);
          g.fx.sparks?.(this.pos.clone().setY(this.pos.y + 0.2), 0x8a7a6a, 12, 4, 0.2, 0.5);
        } else {
          this.air = false;
          this.vel.set(0, 0, 0);
          if (this.tumble > 0.5 || this.dead) { this.downT = 1.3; this.stun = Math.max(this.stun, 1.3); }
          this.tumble = 0;
        }
      }
    } else {
      const fr = Math.exp(-7 * dt);
      this.vel.x *= fr; this.vel.z *= fr;
      this.pos.x += this.vel.x * dt; this.pos.z += this.vel.z * dt;
      this.pos.y = this.groundY;
    }

    // knockdown / get up
    if (this.downT > 0) { this.downT -= dt; this.down = Math.min(1, this.down + dt * 8); }
    else if (!this.dead) this.down = Math.max(0, this.down - dt * 2.5);
    if (this.dead && !this.air && !this.grabbedBy) {
      this.down = 1;
      this.deadT += dt;
      if (this.deadT > 1.5) this.fig.setOpacity(Math.max(0, 1 - (this.deadT - 1.5) / 1.2));
      if (this.deadT > 2.7) this.remove();
    }

    // AI
    const canAct = !this.dead && !this.air && !this.pull && !this.grabbedBy && this.stun <= 0 && this.down < 0.05 && !player.dead
      && !g.dummies; // training dummies (free play option): stand still, no attacks
    if (canAct) {
      _v.subVectors(player.pos, this.pos).setY(0);
      const dist = _v.length();
      const want = Math.atan2(_v.x, _v.z);
      this.yaw += Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw)) * Math.min(1, dt * 6);
      _v.normalize();
      if (this.state === 'aim') {
        aim = 1;
        this.aimT -= dt;
        this.fig.group.updateMatrixWorld(true);
        this.fig.muzzle.getWorldPosition(_m);
        player.fig.bonePos(2, _c);
        setLaser(this.laser, _m, _c, g.world);
        this.laser.visible = Math.floor(this.aimT * 20) % 2 === 0 || this.aimT > 0.3;
        if (this.aimT <= 0) {
          g.fireBolt(_m, _c, this);
    g.audio.bark?.(this.voice, this.shotsFired++ ? 'atk' : 'bat', this.shotsFired > 1 ? 0.1 : 0.5, this);
          this.dropAim();
          this.cool = 1.6 + Math.random() * 2.4;
        }
      } else {
        this.cool -= dt;
        this.blindT = Math.max(0, (this.blindT || 0) - dt);
        this.holdT = Math.max(0, (this.holdT || 0) - dt);
        let mv = 0, side = 0;
        // walls between: follow the walkmesh path (nav.js) toward the player, no strafing
        const wp = g.world.steer(this.pos, player.pos, this.navSt ||= {}, g.time);
        if (wp !== player.pos) {
          _v.set(wp.x - this.pos.x, 0, wp.z - this.pos.z);
          const l = _v.length();
          if (l > 1e-4) _v.divideScalar(l);
          mv = 1;
          // face where he walks (the turn above aimed at the player): undo it toward the path
          const w2 = Math.atan2(_v.x, _v.z);
          this.yaw += Math.atan2(Math.sin(w2 - this.yaw), Math.cos(w2 - this.yaw)) * Math.min(1, dt * 8);
        } else if (this.blindT > 0 || dist > 11) mv = 1; // no clear shot: close in until there is one
        else if (dist < 5 && this.holdT <= 0) {
          // too close: back off, but only in short bursts (then stand and shoot), and not into walls
          mv = -0.8;
          this.backT = (this.backT || 0) + dt;
          if (this.backT > 1.2) { this.backT = 0; this.holdT = 2.5; }
        } else side = this.strafeDir;
        if (mv >= 0) this.backT = Math.max(0, (this.backT || 0) - dt * 0.5);
        if (Math.random() < dt * 0.4) this.strafeDir *= -1;
        const sp = 2.6;
        const bx = this.pos.x, bz = this.pos.z;
        this.pos.x += (_v.x * mv + _v.z * side * 0.6) * sp * dt;
        this.pos.z += (_v.z * mv - _v.x * side * 0.6) * sp * dt;
        if (mv < 0) {
          // backing into a wall (walkmesh edge or closed door): stop retreating, hold ground
          _m.set(this.pos.x, this.pos.y, this.pos.z);
          g.world.constrain(_m, _c.set(bx, this.pos.y, bz));
          if (Math.hypot(_m.x - bx, _m.z - bz) < sp * dt * 0.8 * 0.3) { this.backT = 0; this.holdT = 2.5; }
        }
        this.walk = mv || side ? 1 : 0;
        // only aim with line of sight (no shooting through walls): token first (cheap), then one ray
        if (g.enemyFire && this.cool <= 0 && dist < 22 && g.tokenFree('gun') && this._canSee(player) && g.requestToken(this, 'gun')) {
          this.hasToken = true;
          this.state = 'aim';
          this.aimT = 0.8;
        }
      }
    } else if (this.state === 'aim' && !canAct) this.dropAim();

    // separation from other troopers
    for (const o of g.enemies) {
      if (o === this || o.removed || o.grabbedBy || this.grabbedBy) continue;
      _v.subVectors(this.pos, o.pos).setY(0);
      const d = _v.length();
      if (d < 1.1 && d > 1e-4) this.pos.addScaledVector(_v, (1.1 - d) / d * 0.5);
    }
    if (!this.grabbedBy) g.world.constrain(this.pos, this.prev);

    this.fig.group.rotation.y = this.yaw;
    this.fig.pose({ t: this.t, dt, aim, flinch: this.flinch, tumble: this.tumble * Math.PI * (this.dead ? 1 : 0.8), down: this.down, walk: this.walk,
      hitT: this.hitT, dead: this.dead, air: this.air || !!this.grabbedBy || !!this.pull, aiming: this.state === 'aim', aimT: this.aimT, downT: this.downT });
    // no hit-flash overlay on the body (user: removed)
    this.updateBar();
  }

  // line of sight from chest height to the player's chest; when blocked, wait 0.4 s before
  // checking again (keeps it to a few rays a second)
  _canSee(player) {
    _losA.set(this.pos.x, this.pos.y + 1.4, this.pos.z);
    _losB.set(player.pos.x, player.pos.y + 1.2, player.pos.z);
    if (this.game.world.clearLine(_losA, _losB)) { this.blindT = 0; return true; }
    this.cool = 0.4;
    this.blindT = 1.5; // walk in for a clear shot instead of strafing behind cover
    return false;
  }

  updateBar() {
    const cam = this.game.camera;
    const show = !this.dead && !this.removed;
    this.barBg.visible = this.barFg.visible = show;
    if (!show) return;
    _c.setFromMatrixColumn(cam.matrixWorld, 0); // camera right
    const w = 0.9, f = Math.max(0, this.hp / this.maxHp);
    _m.set(this.pos.x, this.pos.y + 2.15 - this.down, this.pos.z).addScaledVector(_c, -w / 2);
    this.barBg.position.copy(_m);
    this.barBg.scale.set(w, 0.07, 1);
    this.barFg.position.copy(_m);
    this.barFg.scale.set(w * f + 1e-4, 0.05, 1);
  }

  remove() {
    this.removed = true;
    this.dropAim();
    this.game.scene.remove(this.fig.group, this.laser, this.barBg, this.barFg);
  }
}

// the red aiming line before a shot (troopers here, the ranged fighters in boss.js)
export function makeLaser(scene) {
  const m = new THREE.Mesh(laserGeo, laserMat);
  m.visible = false;
  m.matrixAutoUpdate = false;
  scene.add(m);
  return m;
}
// `world`: the line stops at the first wall or shut door, by the same test that stops the bolts (world.wallDist).
// It used to run on through walls into the next room when the player stepped out of sight (user)
export function setLaser(mesh, a, b, world) {
  _v.subVectors(b, a);
  let len = _v.length();
  const q = new THREE.Quaternion().setFromUnitVectors(UP, _v.divideScalar(len || 1));
  if (world?.wallDist && len > 0.01) len = Math.min(len, world.wallDist(a, _v, len));
  mesh.matrix.compose(a, q, new THREE.Vector3(1, len, 1));
}

// Red blaster bolt: KOTOR's w_laserfire_r look (fx_laser_01 sprite, kfx.js); deflected = blue
const BOLT_RED = 0xff3020, BOLT_REFLECT = 0x7cc0ff;

export class Bolt {
  constructor(scene, from, to, world = null) {
    this.mesh = makeBoltVisual(BOLT_RED, 1.0, 0.24);
    this.mesh.position.copy(from);
    this.dir = new THREE.Vector3().subVectors(to, from).normalize();
    // slight inaccuracy
    this.dir.x += (Math.random() - 0.5) * 0.04;
    this.dir.y += (Math.random() - 0.5) * 0.02;
    this.dir.normalize();
    this.mesh.lookAt(from.clone().add(this.dir));
    this.speed = 14; // was 24: slower, easier to read and deflect (user: 22 made the mining droids too hard)
    this.life = 3;
    this.dead = false;
    scene.add(this.mesh);
    this.scene = scene;
    this.world = world;
    this._aimWall();
  }

  // distance left until the bolt hits a wall (rooms only); recomputed when it changes direction
  _aimWall() {
    this.wallLeft = this.world ? this.world.wallDist(this.mesh.position, this.dir, this.speed * this.life + 1) : Infinity;
  }

  update(dt, player) {
    this.life -= dt;
    const g = player.game;
    const step = this.speed * dt;
    // wall in the way: stop there with a spark instead of flying through the room
    if (step >= this.wallLeft) {
      this.mesh.position.addScaledVector(this.dir, this.wallLeft);
      g.fx.impact?.(this.mesh.position.clone(), this.reflected ? BOLT_REFLECT : BOLT_RED); // KOTOR v_blaster_imp look
      this.kill();
      return;
    }
    this.wallLeft -= step;
    this.mesh.position.addScaledVector(this.dir, step);
    if (this.reflected) {
      // deflected by the shield: now hurts troopers
      for (const e of g.enemies) {
        if (!e.hittable) continue;
        _c.copy(e.pos); _c.y += 1.2;
        if (this.mesh.position.distanceTo(_c) < 0.7) {
          e.takeHit({ dmg: 10 * (this.power || 1), dir: this.dir.clone().setY(0).normalize(), push: 2, stun: 0.6 });
          g.fx.impact?.(this.mesh.position.clone(), BOLT_REFLECT);
          g.addStyle(15, 'Reflect');
          this.kill();
          return;
        }
      }
    } else if (!player.dead) {
      player.fig.bonePos(2, _c);
      const d = this.mesh.position.distanceTo(_c);
      const bl = d < 0.9 ? player.blocks(this.dir, this.mesh.position) : false;
      if (bl === 'absorb') {
        // Shii-Cho without a lightsaber: stopped by the guard droid, not sent back
        g.fx.impact?.(this.mesh.position.clone(), BOLT_RED);
        g.audio.sfx('parryBlast', 0.6, 1.3);
        this.kill();
        return;
      }
      if (bl) {
        // send it back where it came from
        g.fx.flash(this.mesh.position, 0x6ab8ff, 0.18);
        g.audio.sfx('parryBlast', 0.8);
        this.dir.negate();
        // Shien: aimed back at the nearest shooter in front, double damage
        if (player.form === 'shien') {
          this.power = 2;
          const t = g.pickTarget(player.pos, player.facing(), 30, 0.3);
          if (t) { t.chestPos(_c); this.dir.subVectors(_c, this.mesh.position).normalize(); }
        }
        this.reflected = true;
        this.life = 2;
        this._aimWall();
        this.mesh.lookAt(this.mesh.position.clone().add(this.dir));
        tintBolt(this.mesh, BOLT_REFLECT);
        return;
      }
      if (d < 0.55) {
        if (player.hurt(12, this.dir, true)) { g.audio.sfx('hitBlastFlesh', 0.7); g.audio.say('hurt', 0.7); g.fx.impact?.(this.mesh.position.clone(), BOLT_RED); this.kill(); }
        else if (player.iframes > 0) { /* dodged through it */ }
      }
    }
    // arena floor is y 0; KOTOR rooms can sit below the spawn floor, where the wall ray stops bolts
    const floorY = this.world?.colliders?.length ? -200 : 0;
    if (this.life <= 0 || this.mesh.position.y < floorY) this.kill();
  }

  kill() {
    if (this.dead) return;
    this.dead = true;
    this.scene.remove(this.mesh);
    this.mesh.traverse((o) => { if (!o.isSprite) o.geometry?.dispose(); o.material?.dispose(); });
  }
}
