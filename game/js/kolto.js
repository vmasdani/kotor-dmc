// The big kolto tank in the Harbinger's medical bay (KOTOR 2, room 152har36). The room model holds the
// whole tank and its broken state at once: clear glass (glas_no), broken glass (glas_brk), twenty shards
// and the water; its own clips say which shows (tools/kotor_anim.ps1 -> k2/ranim_152har36.json):
// scriptloop01 = the water drains, the glass bursts at BURST s; scriptloop03 = broken for good.
import * as THREE from 'three';
import { KAnimator } from './kotor.js';
import { fetchSome } from './life.js';

const ROOM = 'k2/152har36', CLIPS = 'k2/ranim_152har36', BURST = 2.95;

export class KoltoTank {
  constructor(g) {
    this.g = g;
    this.state = 'whole';
    this.model = g.world.roomModels?.get(ROOM) || null;
    if (!this.model) return;
    this.model.root.traverse((o) => {
      if (!o.isMesh) return;
      const n = (o.parent?.name || '').toLowerCase();
      if (n === 'water') {
        o.material = new THREE.MeshBasicMaterial({ map: o.material.map, color: 0x8fdcd0, transparent: true, opacity: 0.35, depthWrite: false, side: THREE.DoubleSide });
        o.renderOrder = 1;
        this.water = o;
      } else if (n === 'glas_no') this.whole = o;
      else if (n === 'glas_brk') this.broken = o;
      else if (/^glass\d\d$/.test(n)) (this.shards ||= []).push(o);
      else return;
      const i = g.world.colliders.indexOf(o); // glass and water: the camera sees through them
      if (i >= 0) g.world.colliders.splice(i, 1);
    });
    const at = this.water || this.whole;
    this.at = at ? at.getWorldPosition(new THREE.Vector3()) : new THREE.Vector3();
    this._show();
    this.ready = fetchSome([CLIPS]).then((r) => {
      if (!r[CLIPS]) return; // assets built before this scene: the states switch without the clip
      this.anim = new KAnimator(this.model, r[CLIPS]);
      if (this.state === 'broken') { this.anim.play('scriptloop03', { loop: false, blend: 0 }); this.anim.update(0); this._show(); } // now with the shards
    });
  }
  _show() {
    const b = this.state === 'broken';
    if (this.whole) this.whole.visible = !b;
    if (this.broken) this.broken.visible = b;
    for (const s of this.shards || []) s.visible = b && !!this.anim;
    if (this.water && b && !this.anim) this.water.visible = false;
  }
  // the water runs out, then the glass goes
  start() {
    if (this.state !== 'whole') return;
    this.state = 'draining'; this.t = 0;
    this.anim?.play('scriptloop01', { loop: false, blend: 0, restart: true });
    this.g.audio.sfx('slam', 0.35, 0.5);
  }
  // whole and full again: the security recording shows how it was
  reset() {
    this.state = 'whole'; this.t = 0;
    if (this.anim) { this.anim.play('scriptloop01', { loop: false, blend: 0, restart: true }); this.anim.update(0); }
    this._show();
  }
  // broken at once (a checkpoint after the scene, the scene skipped)
  break() {
    if (this.state === 'broken' && !this.t) return;
    this.state = 'broken'; this.t = 0;
    if (this.anim) { this.anim.play('scriptloop03', { loop: false, blend: 0, restart: true }); this.anim.update(0); }
    this._show();
  }
  update(dt) {
    if (!this.t && this.state !== 'draining') return;
    this.t += dt;
    this.anim?.update(dt);
    if (this.state === 'draining' && this.t >= BURST) {
      const g = this.g;
      this.state = 'broken';
      this._show();
      const p = this.at.clone();
      g.fx.sparks?.(p, 0xd8f4ff, 40, 6, 0.1, 0.6);
      g.fx.sparks?.(p, 0x9fe8dc, 30, 4, 0.16, 0.7);
      g.audio.sfx('slam', 0.9, 1.9);
      g.audio.sfx('blastPower', 0.5, 0.6);
      g.shake?.(0.35);
    }
    if (this.state === 'broken' && this.t > 5.4) this.t = 0; // the shards lie still
  }
}
