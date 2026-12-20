// Unified keyboard + mouse + gamepad input. Call update() once per frame, then read
// move/look vectors and down(name) / pressed(name) / released(name).
//
// Gamepad (standard mapping, DMC4-style layout):
//   Left stick move, Right stick camera, A jump, Y melee (Red Queen), X gun (Blue Rose; LB in layout B),
//   LB (layout A) / X (layout B) Nero's gadget switch,
//   B Devil Bringer (Overture / Snatch: Soresu only), RB lock-on, Back clip browser,
//   RT Buster (Nero: grab + slam), Start photo mode, D-pad: clip browser navigation. (LT / E rev removed with the Exceed system.)
// Keyboard/mouse:
//   WASD move, mouse (click to capture) or arrow keys camera, Space jump, J / left click melee,
//   K / right click gun, L devil bringer, Shift lock-on, Tab clip browser, H help, P photo mode.

const KEYMAP = {
  jump: ['Space'],
  melee: ['KeyJ', 'Mouse0'],
  gun: ['KeyK', 'Mouse2'],
  devil: ['KeyL', 'KeyI'],
  lock: ['ShiftLeft', 'ShiftRight'],
  rev: ['KeyE'], // Force Charge (the Exceed rev, renamed)
  buster: ['KeyU'], // Nero's Buster (RT on the pad)
  browser: ['Tab'],
  help: ['KeyH'],
  photo: ['KeyP'], // photo mode (main.js PhotoMode); in it: Space / Ctrl or C fly up / down, H hide the HUD
  photoDown: ['KeyC', 'ControlLeft'],
  toggleFire: ['KeyF'],
  gadget: ['KeyR'], // Nero's next gadget (Overture / Punch Line / Gerbera)
  prev: ['BracketLeft'],
  next: ['BracketRight'],
  bankPrev: ['Minus'],
  bankNext: ['Equal'],
  // style switch: 1 Nero (Soresu, twice: Djem So), 2 Dante (Ataru, twice: Shii-Cho)
  formLeft: ['Digit1'], formRight: ['Digit2'], formUp: ['Digit3'], formDown: ['Digit4'], // 3 Vergil Yamato (twice: V / Niman), 4 Vergil Force Edge
};

// D-pad (12 up, 13 down, 14 left, 15 right): lightsaber forms in play, clip / bank stepping in
// the clip browser (gameplay input is disabled while it is open)
// Controller layouts (Options > Controller layout, saved): A = gun on X, Nero's gadget switch on LB
// (DMC style); B = gun on LB, X takes the gadget switch (user: "change between devil breakers with X"). The
// enemy-fire toggle (free play only) left the pad for it: F on the keyboard, or Options. Pad buttons: 0 A, 1 B, 2 X, 3 Y, 4 LB, 5 RB,
// 6 LT, 7 RT, 8 Back, 9 Start, 12-15 D-pad
const PADMAP_BASE = {
  jump: [0], devil: [1], melee: [3], lock: [5], rev: [6], buster: [7],
  browser: [8], photo: [9], photoDown: [6], prev: [14], next: [15], bankPrev: [12], bankNext: [13],
  formLeft: [14], formRight: [15], formUp: [12], formDown: [13],
};
export const PAD_LAYOUTS = {
  A: { ...PADMAP_BASE, gun: [2], gadget: [4] },
  B: { ...PADMAP_BASE, gun: [4], gadget: [2] },
};
export const LAYOUT_KEY = 'kotordmc.padLayout.v1';
let PADMAP = PAD_LAYOUTS.A;

const DEADZONE = 0.2;

function dz(v) {
  const a = Math.abs(v);
  if (a < DEADZONE) return 0;
  return Math.sign(v) * (a - DEADZONE) / (1 - DEADZONE);
}

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.move = { x: 0, y: 0 };   // y > 0 = forward
    this.look = { x: 0, y: 0 };   // radians-ish per frame from mouse, per second from stick
    this.lookIsRate = false;
    this.cur = {};
    this.prev = {};
    this.padName = null;
    this.enabled = true;
    this.setLayout(localStorage.getItem(LAYOUT_KEY) || 'A');

    addEventListener('keydown', (e) => {
      if (e.code === 'Tab' || e.code === 'Space') e.preventDefault();
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) return;
      this.keys.add(e.code);
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());
    canvas.addEventListener('mousedown', (e) => {
      if (document.pointerLockElement !== canvas) { canvas.requestPointerLock?.()?.catch?.(() => {}); return; }
      this.keys.add('Mouse' + e.button);
    });
    addEventListener('mouseup', (e) => this.keys.delete('Mouse' + e.button));
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
    addEventListener('mousemove', (e) => {
      if (document.pointerLockElement === canvas) { this.mouseDX += e.movementX; this.mouseDY += e.movementY; }
    });
  }

  update() {
    this.prev = this.cur;
    const cur = {};
    const pad = [...(navigator.getGamepads?.() || [])].find((p) => p && p.connected);
    this.padName = pad ? pad.id : null;

    for (const name in KEYMAP) cur[name] = KEYMAP[name].some((k) => this.keys.has(k));
    if (pad) {
      for (const name in PADMAP) {
        if (PADMAP[name].some((i) => pad.buttons[i] && (pad.buttons[i].pressed || pad.buttons[i].value > 0.4))) cur[name] = true;
      }
    }
    this.cur = cur;

    let mx = 0, my = 0;
    if (this.keys.has('KeyA')) mx -= 1;
    if (this.keys.has('KeyD')) mx += 1;
    if (this.keys.has('KeyW')) my += 1;
    if (this.keys.has('KeyS')) my -= 1;
    let lx = 0, ly = 0;
    if (this.keys.has('ArrowLeft')) lx -= 1;
    if (this.keys.has('ArrowRight')) lx += 1;
    if (this.keys.has('ArrowUp')) ly -= 1;
    if (this.keys.has('ArrowDown')) ly += 1;
    if (pad) {
      const ax = dz(pad.axes[0] || 0), ay = dz(pad.axes[1] || 0);
      if (Math.abs(ax) + Math.abs(ay) > 0) { mx = ax; my = -ay; }
      lx += dz(pad.axes[2] || 0);
      ly += dz(pad.axes[3] || 0);
    }
    const ml = Math.hypot(mx, my);
    if (ml > 1) { mx /= ml; my /= ml; }
    this.move.x = mx; this.move.y = my;
    // stick/arrow look is a rate (rad/s); mouse is an absolute delta for this frame
    this.lookRate = { x: lx * 2.6, y: ly * 1.8 };
    this.mouseLook = { x: this.mouseDX * 0.0028, y: this.mouseDY * 0.0022 };
    this.mouseDX = this.mouseDY = 0;
  }

  setLayout(l) {
    this.layout = PAD_LAYOUTS[l] ? l : 'A';
    PADMAP = PAD_LAYOUTS[this.layout];
    localStorage.setItem(LAYOUT_KEY, this.layout);
  }

  down(n) { return this.enabled && !!this.cur[n]; }
  pressed(n) { return this.enabled && !!this.cur[n] && !this.prev[n]; }
  released(n) { return this.enabled && !this.cur[n] && !!this.prev[n]; }
  // UI keys work even when gameplay input is disabled
  uiPressed(n) { return !!this.cur[n] && !this.prev[n]; }
}
