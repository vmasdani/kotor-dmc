// Keyframe sampling + animator for clips converted by tools/mt_convert.ps1.
// Clip format: { frames, loop, tracks: [{ b: boneIndex|-1, u: usage, k: [[frame, ...values]] }] }
// usage 0 = local rotation (quat xyzw), 1 = local translation (cm), 4 = root translation (cm).
// Rotations are absolute local rotations (the bind pose has identity rotations).

export const FPS = 60; // DMC4 motions are authored at 60 frames per second

let _lo = 0, _hi = 0, _t = 0;
function seg(keys, f) {
  const n = keys.length;
  if (n === 1 || f <= keys[0][0]) { _lo = 0; _hi = 0; _t = 0; return; }
  if (f >= keys[n - 1][0]) { _lo = n - 1; _hi = n - 1; _t = 0; return; }
  let lo = 0, hi = n - 1;
  while (hi - lo > 1) { const m = (lo + hi) >> 1; if (keys[m][0] <= f) lo = m; else hi = m; }
  _lo = lo; _hi = hi; _t = (f - keys[lo][0]) / (keys[hi][0] - keys[lo][0]);
}

export function sampleVec3(keys, f, out, o) {
  seg(keys, f);
  const a = keys[_lo], b = keys[_hi];
  out[o] = a[1] + (b[1] - a[1]) * _t;
  out[o + 1] = a[2] + (b[2] - a[2]) * _t;
  out[o + 2] = a[3] + (b[3] - a[3]) * _t;
}

// out[o..o+3] = a * b (quats xyzw)
function qmulInto(out, o, ax, ay, az, aw, bx, by, bz, bw) {
  out[o] = aw * bx + ax * bw + ay * bz - az * by;
  out[o + 1] = aw * by - ax * bz + ay * bw + az * bx;
  out[o + 2] = aw * bz + ax * by - ay * bx + az * bw;
  out[o + 3] = aw * bw - ax * bx - ay * by - az * bz;
}
const _p0 = new Float32Array(4), _p1 = new Float32Array(4);

function nlerpInto(out, o, ax, ay, az, aw, bx, by, bz, bw, t) {
  if (ax * bx + ay * by + az * bz + aw * bw < 0) { bx = -bx; by = -by; bz = -bz; bw = -bw; }
  let x = ax + (bx - ax) * t, y = ay + (by - ay) * t, z = az + (bz - az) * t, w = aw + (bw - aw) * t;
  const l = Math.hypot(x, y, z, w) || 1;
  out[o] = x / l; out[o + 1] = y / l; out[o + 2] = z / l; out[o + 3] = w / l;
}

export function sampleQuat(keys, f, out, o) {
  seg(keys, f);
  const a = keys[_lo], b = keys[_hi];
  nlerpInto(out, o, a[1], a[2], a[3], a[4], b[1], b[2], b[3], b[4], _t);
}

// Blue Rose bank (see AnimLib constructor)
// Empty now: gun clips play as authored (aiming with the sword arm) and the vibroblade switches
// to the other hand while shooting (stick.js). Kept for banks that need their sides swapped.
const SWAPPED_BANKS = new Set();

export class AnimLib {
  // mirror = false: data as-is, character faces +Z, +X is the LEFT side (bones 32-35 = left
  //   arm with Red Queen's mount, 5-8 = right arm with Blue Rose's mount).
  // mirror = true: everything reflected across X, so Red Queen is in the right hand and Blue
  //   Rose in the left (positions (-x, y, z), quaternions (x, -y, -z, w)).
  constructor(data, { mirror = false } = {}) {
    this.bones = data.bones;
    this.banks = data.banks;
    this.nb = data.bones.length;
    this.parents = data.bones.map((b) => b.parent ?? -1);
    this.mirror = mirror;
    this.bindPos = new Float32Array(this.nb * 3);
    this.bindRot = new Float32Array(this.nb * 4);
    data.bones.forEach((b, i) => {
      this.bindPos.set(mirror ? [-b.pos[0], b.pos[1], b.pos[2]] : b.pos, i * 3);
      this.bindRot.set(mirror ? [b.rot[0], -b.rot[1], -b.rot[2], b.rot[3]] : b.rot, i * 4);
    });
    // DMC4 aims Blue Rose with the same arm that swings Red Queen. Gun clips get their sides
    // swapped (track of bone b moves to its mirror bone, motion reflected) so the gun fires
    // from the other hand. Net effect per bank: reflect iff (mirror XOR swapped).
    const pair = AnimLib.sidePairs(this.nb);
    for (const [name, bank] of Object.entries(data.banks)) {
      const swap = SWAPPED_BANKS.has(name);
      const reflect = mirror !== swap;
      if (!swap && !reflect) continue;
      for (const clip of bank) {
        if (!clip) continue;
        for (const t of clip.tracks) {
          if (swap && t.b >= 0) t.b = pair[t.b];
          if (!reflect) continue;
          for (const k of t.k) {
            if (k.length === 5) { k[2] = -k[2]; k[3] = -k[3]; } // quaternion
            else k[1] = -k[1];                                  // vector
          }
        }
      }
    }
  }

  // Nero's skeleton is symmetric (bind poses mirror exactly) for arms 5-28 <-> 32-55 (clavicle,
  // arm, fingers, weapon mount 28 <-> 55) and legs 59-66 <-> 67-74. Other bones map to themselves.
  static sidePairs(nb) {
    const p = Array.from({ length: nb }, (_, i) => i);
    const link = (a, b) => { if (b < nb) { p[a] = b; p[b] = a; } };
    for (let i = 5; i <= 28; i++) link(i, i + 27);
    for (let i = 59; i <= 66; i++) link(i, i + 8);
    return p;
  }

  bankNames() { return Object.keys(this.banks); }

  get(bank, idx) {
    const b = this.banks[bank];
    if (!b) return null;
    const c = b[idx];
    if (!c) return null;
    if (!c._p) this._prepare(c);
    return c;
  }

  _prepare(c) {
    const rot = new Array(this.nb).fill(null), pos = new Array(this.nb).fill(null);
    let rootPos = null;
    for (const t of c.tracks) {
      if (t.b === -1) { if (t.u === 4) rootPos = t.k; }
      else if (t.b >= 0) {
        if (t.u === 0) rot[t.b] = t.k;
        else if (t.u === 1) pos[t.b] = t.k;
      }
    }
    c._p = { rot, pos, rootPos };
    c.last = Math.max(1, c.frames - 1);
  }
}

const _pv = new Float32Array(4);
const _ra = new Float32Array(3), _rb = new Float32Array(3);

// spine, neck and head (bones 1-4) of an overlay pulled toward the first frame of another clip, by k
const _tk = new Float32Array(4);
function trunkTo(t, i, q) {
  const r = i >= 1 && i <= 4 && t.clip._p.rot[i];
  if (!r) return;
  sampleQuat(r, 0, _tk, 0);
  nlerpInto(q, 0, q[0], q[1], q[2], q[3], _tk[0], _tk[1], _tk[2], _tk[3], t.k);
}

export class Animator {
  constructor(lib) {
    this.lib = lib;
    const nb = lib.nb;
    this.pos = new Float32Array(lib.bindPos);
    this.rot = new Float32Array(lib.bindRot);
    this.fromPos = new Float32Array(nb * 3);
    this.fromRot = new Float32Array(nb * 4);
    this.clip = null;
    this.time = 0;
    this.speed = 1;
    this.loop = false;
    this.loopStart = 0;
    this.blend = 0;
    this.blendDur = 0;
    this.finished = false;
    this.rootDelta = [0, 0, 0]; // cm, character-local, accumulated by the last update()
    // base layer: supplies bones the main clip doesn't animate (DMC4's lower-body-only
    // strafes etc.), so they don't fall back to the T-pose
    this.base = null;
    this.baseTime = 0;
    // overlay layer: rotations for a bone mask (e.g. shooting arm while running)
    this.ov = null;
    this._tmp = new Float32Array(4);
  }

  setBase(clip) { this.base = clip; this.baseTime = 0; }

  // hold: loop the overlay until it is replaced or released (e.g. the lock-on aim pose)
  // hipPos: the overlay also supplies the hips position (lower-body overlays, e.g. planted legs)
  playOverlay(clip, mask, fade = 0.08, hold = false, hipPos = false) {
    if (!clip) return false;
    this.ov = { clip, mask, time: 0, w: this.ov ? this.ov.w : 0, fade, ending: false, hold, hipPos };
    return true;
  }
  // the same, but easing over from the running overlay's pose instead of jumping to the new clip
  // (the saber guard and its parries, player.js updateGuard)
  crossOverlay(clip, mask, fade, hold) {
    const was = this.ov;
    if (!this.playOverlay(clip, mask, fade, hold)) return false;
    if (was && was.w > 0.3) { this.ov.prev = { clip: was.clip, time: was.time, trunk: was.trunk }; this.ov.x = 0; }
    return true;
  }
  releaseOverlay() { if (this.ov) { this.ov.hold = false; this.ov.ending = true; } }

  get overlayProgress() { return this.ov ? this.ov.time / this.ov.clip.last : 1; }

  play(clip, { loop = false, blend = 0.1, speed = 1, start = 0 } = {}) {
    if (!clip) return false;
    this.fromPos.set(this.pos);
    this.fromRot.set(this.rot);
    this.blendDur = this.clip ? blend : 0;
    this.blend = 0;
    this.clip = clip;
    this.time = Math.min(start, clip.last);
    this.loop = loop;
    this.loopStart = clip.loop >= 0 && clip.loop < clip.last ? clip.loop : 0;
    this.speed = speed;
    this.finished = false;
    return true;
  }

  get progress() { return this.clip ? this.time / this.clip.last : 0; }

  _root(f, out) { sampleVec3(this.clip._p.rootPos, f, out, 0); }

  _addRoot(fa, fb) {
    this._root(fa, _ra); this._root(fb, _rb);
    for (let i = 0; i < 3; i++) this.rootDelta[i] += _rb[i] - _ra[i];
  }

  update(dt) {
    this.rootDelta[0] = this.rootDelta[1] = this.rootDelta[2] = 0;
    if (this.base) this.baseTime = (this.baseTime + dt * FPS) % this.base.last;
    const ov = this.ov;
    if (ov) {
      // ov.sway: a held pose breathing slowly to and fro in the first frames of its clip, instead of looping it
      if (ov.hold && ov.sway) { ov.t = (ov.t || 0) + dt; ov.time = ov.sway * (0.5 - 0.5 * Math.cos(ov.t * 1.8)); }
      else if (ov.hold) ov.time = (ov.time + dt * FPS) % Math.max(1, ov.clip.last);
      else {
        // ov.endAt (frame): stop early (V's gestures: only the pointing part); ov.speed: playback rate
        const lim = Math.min(ov.clip.last, ov.endAt ?? ov.clip.last);
        ov.time = Math.min(lim, ov.time + dt * FPS * (ov.speed || 1));
        if (ov.time >= lim) { if (ov.stay) ov.done = true; else ov.ending = true; } // stay: keeps its last pose until replaced or released
      }
      if (ov.prev && (ov.x += dt / ov.fade) >= 1) ov.prev = null;
      ov.w = ov.ending ? ov.w - dt / ov.fade : Math.min(1, ov.w + dt / ov.fade);
      if (ov.ending && ov.w <= 0) this.ov = null;
    }
    const c = this.clip;
    if (!c) return;
    const last = c.last, hasRoot = !!c._p.rootPos;
    const t0 = this.time;
    let t1 = t0 + dt * FPS * this.speed;
    if (t1 >= last) {
      if (this.loop) {
        const span = Math.max(1, last - this.loopStart);
        if (hasRoot) this._addRoot(t0, last);
        t1 = this.loopStart + ((t1 - last) % span);
        if (hasRoot) this._addRoot(this.loopStart, t1);
      } else {
        if (hasRoot) this._addRoot(t0, last);
        t1 = last;
        this.finished = true;
      }
    } else if (t1 < 0) {
      // speed < 0: played backwards (Djem So's bounce spins back the way it came), wrapping or stopping at frame 0
      t1 = this.loop ? last + (t1 % last) : 0;
      if (!this.loop) this.finished = true;
    } else if (hasRoot) {
      this._addRoot(t0, t1);
    }
    this.time = t1;
    if (this.blendDur > 0) this.blend = Math.min(this.blendDur, this.blend + dt);
    this.evaluate();
  }

  // an overlay arm that has to keep pointing the same way (the drawn blaster): the strafes twist the hips
  // and the spine, and the arm swung along with them (user). Each arm's first bone (the one whose parent
  // isn't in the mask) gets the model-space rotation it has in the aim pose itself, standing
  _steady(ov, w) {
    const par = this.lib.parents, R = this.rot;
    if (!ov.ref) {
      const op = ov.clip._p, B = this.base?._p, br = this.lib.bindRot, q = new Float32Array(4), has = new Set(ov.mask);
      ov.ref = ov.mask.filter((i) => par[i] >= 0 && !has.has(par[i])).map((i) => {
        const m = new Float32Array([0, 0, 0, 1]), chain = [];
        for (let k = i; k >= 0; k = par[k]) chain.unshift(k);
        for (const k of chain) {
          const t = op.rot[k] || B?.rot[k];
          if (t) sampleQuat(t, 0, q, 0); else q.set(br.subarray(k * 4, k * 4 + 4));
          qmulInto(m, 0, m[0], m[1], m[2], m[3], q[0], q[1], q[2], q[3]);
        }
        return { i, m, up: chain.slice(0, -1) };
      });
    }
    for (const { i, m, up } of ov.ref) {
      const p = _p1; p[0] = p[1] = p[2] = 0; p[3] = 1;
      for (const k of up) qmulInto(p, 0, p[0], p[1], p[2], p[3], R[k * 4], R[k * 4 + 1], R[k * 4 + 2], R[k * 4 + 3]);
      qmulInto(p, 0, -p[0], -p[1], -p[2], p[3], m[0], m[1], m[2], m[3]);
      const o = i * 4;
      nlerpInto(R, o, R[o], R[o + 1], R[o + 2], R[o + 3], p[0], p[1], p[2], p[3], w);
    }
  }

  evaluate() {
    const c = this.clip;
    if (!c) return;
    const p = c._p, f = this.time, nb = this.lib.nb;
    const bp = this.lib.bindPos, br = this.lib.bindRot;
    const B = this.base && this.base !== c ? this.base._p : null, bf = this.baseTime;
    for (let i = 0; i < nb; i++) {
      if (p.pos[i]) sampleVec3(p.pos[i], f, this.pos, i * 3);
      else if (B && B.pos[i] && i !== 0) sampleVec3(B.pos[i], bf, this.pos, i * 3);
      else { this.pos[i * 3] = bp[i * 3]; this.pos[i * 3 + 1] = bp[i * 3 + 1]; this.pos[i * 3 + 2] = bp[i * 3 + 2]; }
      if (p.rot[i]) sampleQuat(p.rot[i], f, this.rot, i * 4);
      else if (B && B.rot[i]) sampleQuat(B.rot[i], bf, this.rot, i * 4);
      else this.rot.set(br.subarray(i * 4, i * 4 + 4), i * 4);
    }
    if (this.blendDur > 0 && this.blend < this.blendDur) {
      const w = this.blend / this.blendDur;
      const P = this.pos, R = this.rot, FP = this.fromPos, FR = this.fromRot;
      for (let i = 0; i < nb * 3; i++) P[i] = FP[i] + (P[i] - FP[i]) * w;
      for (let i = 0; i < nb; i++) {
        const o = i * 4;
        nlerpInto(R, o, FR[o], FR[o + 1], FR[o + 2], FR[o + 3], R[o], R[o + 1], R[o + 2], R[o + 3], w);
      }
    }
    const ov = this.ov;
    if (ov && ov.w > 0) {
      const op = ov.clip._p, R = this.rot, T = this._tmp, w = Math.min(1, ov.w);
      // hipPos overlays that also take the pelvis (bone 0): keep the base pose's upper body
      // where it was by counter-rotating the spine (bone 1): R1' = inv(R0') * R0 * R1
      const P0 = ov.hipPos && ov.mask.includes(0) ? _p0.set(R.subarray(0, 4)) : null;
      for (const i of ov.mask) {
        if (!op.rot[i]) continue;
        sampleQuat(op.rot[i], ov.time, T, 0);
        if (ov.trunk) trunkTo(ov.trunk, i, T);
        if (ov.prev && ov.prev.clip._p.rot[i]) {
          sampleQuat(ov.prev.clip._p.rot[i], ov.prev.time, _pv, 0);
          if (ov.prev.trunk) trunkTo(ov.prev.trunk, i, _pv);
          nlerpInto(T, 0, _pv[0], _pv[1], _pv[2], _pv[3], T[0], T[1], T[2], T[3], ov.x);
        }
        const o = i * 4;
        nlerpInto(R, o, R[o], R[o + 1], R[o + 2], R[o + 3], T[0], T[1], T[2], T[3], w);
      }
      if (ov.steady) this._steady(ov, w);
      if (ov.hipPos && op.pos[0]) {
        sampleVec3(op.pos[0], ov.time, T, 0);
        for (let i = 0; i < 3; i++) this.pos[i] += (T[i] - this.pos[i]) * w;
      }
      if (P0) {
        // inv(R0') * R0 (unit quats: inverse = conjugate)
        qmulInto(_p1, 0, -R[0], -R[1], -R[2], R[3], P0[0], P0[1], P0[2], P0[3]);
        qmulInto(R, 4, _p1[0], _p1[1], _p1[2], _p1[3], R[4], R[5], R[6], R[7]);
      }
    }
  }
}
