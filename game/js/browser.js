// In-game clip browser: preview every loaded clip on the stick figure, bind clips to game
// actions, tune weapon grips. Tab / Back toggles. [ ] or D-pad left/right = prev/next clip,
// - = or D-pad up/down = prev/next bank.
import * as THREE from 'three';
import { DEFAULT_BINDINGS } from './moves.js';

const $ = (id) => document.getElementById(id);

export class ClipBrowser {
  constructor(game) {
    this.game = game;
    this.open = false;
    this.el = $('browser');
    this.banks = game.lib.bankNames();
    this.bank = this.banks.includes('dmc5_rq') ? 'dmc5_rq' : this.banks[0];
    this.idx = 0;
    this.playing = true;
    this.speed = 1;
    this.rootMotion = false;
    this.saved = null;

    const bankSel = $('bBank');
    for (const b of this.banks) bankSel.add(new Option(b, b));
    bankSel.value = this.bank;
    bankSel.onchange = () => { this.bank = bankSel.value; this.idx = this.firstClip(this.bank); this.load(); };
    $('bPrev').onclick = () => this.step(-1);
    $('bNext').onclick = () => this.step(1);
    $('bIdx').onchange = () => { const v = parseInt($('bIdx').value, 10); if (this.clip(this.bank, v)) { this.idx = v; this.load(); } };
    $('bPlay').onclick = () => { this.playing = !this.playing; $('bPlay').textContent = this.playing ? 'Pause' : 'Play'; };
    $('bSpeed').oninput = () => { this.speed = parseFloat($('bSpeed').value); $('bSpeedV').textContent = this.speed.toFixed(2) + 'x'; };
    $('bRoot').onchange = () => { this.rootMotion = $('bRoot').checked; this.game.player.pos.set(0, 0, 0); };
    $('bFrame').oninput = () => { const a = this.game.player.anim; a.time = parseFloat($('bFrame').value); a.evaluate(); this.playing = false; $('bPlay').textContent = 'Play'; };

    const actSel = $('bAction');
    for (const k of Object.keys(DEFAULT_BINDINGS)) actSel.add(new Option(k, k));
    $('bBind').onclick = () => {
      const k = actSel.value, old = this.game.bindings[k] || {};
      this.game.bindings[k] = { ...old, bank: this.bank, clip: this.idx };
      this.game.saveBindings();
      this.renderBindings();
    };
    $('bExport').onclick = () => {
      const txt = JSON.stringify(this.game.bindings, null, 1);
      navigator.clipboard?.writeText(txt);
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([txt], { type: 'application/json' }));
      a.download = 'nero_bindings.json';
      a.click();
    };
    $('bReset').onclick = () => {
      if (!confirm('Reset all clip bindings to defaults?')) return;
      this.game.bindings = structuredClone(DEFAULT_BINDINGS);
      this.game.saveBindings();
      this.renderBindings();
    };

    // weapon grip sliders
    for (const w of ['sword', 'gun']) {
      for (const k of ['rx', 'ry', 'rz', 'x', 'y', 'z']) {
        const id = `g_${w}_${k}`, inp = $(id);
        if (!inp) continue;
        const grip = w === 'sword' ? game.player.fig.swordGrip : game.player.fig.gunGrip;
        inp.value = grip[k];
        inp.oninput = () => { grip[k] = parseFloat(inp.value); this.game.saveGrips(); };
      }
    }
    this.renderBindings();
  }

  clip(bank, i) { return this.game.lib.get(bank, i); }
  firstClip(bank) { const arr = this.game.lib.banks[bank]; return arr.findIndex((c) => c); }

  step(d) {
    const arr = this.game.lib.banks[this.bank];
    let i = this.idx;
    for (let n = 0; n < arr.length; n++) {
      i = (i + d + arr.length) % arr.length;
      if (arr[i]) break;
    }
    this.idx = i;
    this.load();
  }

  stepBank(d) {
    const i = (this.banks.indexOf(this.bank) + d + this.banks.length) % this.banks.length;
    this.bank = this.banks[i];
    $('bBank').value = this.bank;
    this.idx = this.firstClip(this.bank);
    this.load();
  }

  toggle() {
    this.open = !this.open;
    this.el.classList.toggle('hidden', !this.open);
    const g = this.game, p = g.player;
    document.exitPointerLock?.();
    if (this.open) {
      this.saved = { pos: p.pos.clone(), yaw: p.yaw };
      p.endAction();
      for (const e of g.enemies) e.fig.group.visible = false;
      p.pos.set(0, 0, 0);
      p.yaw = 0;
      this.load();
    } else {
      for (const e of g.enemies) e.fig.group.visible = true;
      p.pos.copy(this.saved.pos);
      p.yaw = this.saved.yaw;
      p.loco = '';
      p.onGround = true;
      p.vel.set(0, 0, 0);
    }
  }

  load() {
    const c = this.clip(this.bank, this.idx);
    if (!c) return;
    const p = this.game.player;
    p.anim.play(c, { loop: true, blend: 0 });
    p.pos.set(0, 0, 0);
    $('bIdx').value = this.idx;
    $('bFrame').max = c.last;
    const root = c._p.rootPos;
    let disp = 'none';
    if (root) {
      const a = root[0], z = root[root.length - 1];
      disp = `x ${(z[1] - a[1]).toFixed(0)}  y ${(z[2] - a[2]).toFixed(0)}  z ${(z[3] - a[3]).toFixed(0)} cm`;
    }
    const boundTo = Object.entries(this.game.bindings).filter(([, b]) => b && b.bank === this.bank && b.clip === this.idx).map(([k]) => k);
    $('bInfo').innerHTML = `<b>${this.bank} #${this.idx}</b>${c.name ? ' ' + c.name.replace(/^pl0000_/, '') : ''} · ${c.frames} frames (${(c.frames / 60).toFixed(2)} s) · loop ${c.loop}<br>root motion: ${disp}<br>bound to: ${boundTo.join(', ') || '—'}`;
  }

  renderBindings() {
    const ul = $('bList');
    ul.innerHTML = '';
    for (const [k, b] of Object.entries(this.game.bindings)) {
      if (!b) continue;
      const li = document.createElement('li');
      const changed = JSON.stringify(b) !== JSON.stringify(DEFAULT_BINDINGS[k]);
      li.innerHTML = `<span>${k}</span><span class="${changed ? 'chg' : ''}">${b.bank} #${b.clip}</span>`;
      li.onclick = () => { this.bank = b.bank; $('bBank').value = b.bank; this.idx = b.clip; $('bAction').value = k; this.load(); };
      ul.appendChild(li);
    }
  }

  update(dt, input) {
    if (input.uiPressed('prev')) this.step(-1);
    if (input.uiPressed('next')) this.step(1);
    if (input.uiPressed('bankPrev')) this.stepBank(-1);
    if (input.uiPressed('bankNext')) this.stepBank(1);
    const p = this.game.player;
    if (this.playing) {
      p.anim.update(dt * this.speed);
      if (this.rootMotion) {
        const [x, , z] = p.anim.rootDelta;
        p.pos.x += x * 0.01; p.pos.z += z * 0.01;
        if (Math.hypot(p.pos.x, p.pos.z) > 12) p.pos.set(0, 0, 0);
      }
      $('bFrame').value = p.anim.time;
    }
    $('bFrameV').textContent = p.anim.time.toFixed(0);
    p.fig.group.rotation.y = p.yaw;
    p.fig.update(p.anim);
    p.fig.setExceed(0);
  }
}
