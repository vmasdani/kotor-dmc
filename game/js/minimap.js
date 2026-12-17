// Campaign minimap (bottom right; the style rank sits top right): the area's walkable floor seen from above, turned with the camera
// (up on the map = where the camera looks), the route to the current objective (nav.js A*), the
// objective, enemies and teammates. Replaces the red force fields as the way to find the path.
//
// The floor image is baked once from the nav grid (world.nav: one floor height per cell, highest
// floor wins): brighter = higher, walls (cells next to nothing) drawn as a light outline.

const SIZE = 190;          // px
const SCALE = 2.6;         // px per metre (about 36 m from the centre to the rim)
const ROUTE_EVERY = 0.6;   // s between route searches

export class Minimap {
  constructor(game) {
    this.g = game;
    this.nav = game.world.nav;
    this.cv = document.createElement('canvas');
    this.cv.id = 'minimap';
    this.cv.width = this.cv.height = SIZE * (devicePixelRatio > 1 ? 2 : 1);
    this.dpr = this.cv.width / SIZE;
    (document.getElementById('hud') || document.body).appendChild(this.cv);
    this.ctx = this.cv.getContext('2d');
    this._bake();
    this.route = null; this.routeT = 0; this.routeGoal = null;
  }

  _bake() {
    const n = this.nav, W = n.W, H = n.H;
    let lo = Infinity, hi = -Infinity;
    for (const y of n.h) if (!Number.isNaN(y)) { lo = Math.min(lo, y); hi = Math.max(hi, y); }
    const span = Math.max(1, hi - lo);
    const img = new ImageData(W, H);
    for (let k = 0; k < W * H; k++) {
      const y = n.h[k];
      if (Number.isNaN(y)) continue;
      const o = k * 4;
      if (n.edge[k]) { img.data[o] = 200; img.data[o + 1] = 210; img.data[o + 2] = 225; img.data[o + 3] = 255; continue; }
      const v = 55 + 90 * (y - lo) / span;
      img.data[o] = v; img.data[o + 1] = v + 6; img.data[o + 2] = v + 16; img.data[o + 3] = 230;
    }
    this.floor = document.createElement('canvas');
    this.floor.width = W; this.floor.height = H;
    this.floor.getContext('2d').putImageData(img, 0, 0);
  }

  hide() { this.cv.style.display = 'none'; }

  update(dt, goal) {
    const g = this.g, n = this.nav, x = this.ctx, d = this.dpr, R = SIZE / 2;
    const pp = g.player.pos;
    // camera forward on the ground plane -> map up
    const cam = g.camera;
    let fx = pp.x - cam.position.x, fz = pp.z - cam.position.z;
    const fl = Math.hypot(fx, fz) || 1; fx /= fl; fz /= fl;
    // world offset (dx, dz) -> map (sx, sy) around the centre; right = (-fz, fx)
    const toMap = (wx, wz) => {
      const dx = wx - pp.x, dz = wz - pp.z;
      return [R + SCALE * (dx * -fz + dz * fx), R - SCALE * (dx * fx + dz * fz)];
    };

    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, SIZE, SIZE);
    x.save();
    x.beginPath(); x.arc(R, R, R - 1, 0, Math.PI * 2); x.closePath();
    x.fillStyle = 'rgba(6,8,14,0.72)'; x.fill();
    x.clip();

    // floor: grid cell (i, j) sits at world (x0 + i c, z0 + j c)
    const c = n.c, s = SCALE * c;
    const [ex, ey] = toMap(n.x0, n.z0);
    x.setTransform(d * s * -fz, d * -s * fx, d * s * fx, d * -s * fz, d * ex, d * ey);
    x.imageSmoothingEnabled = false;
    x.drawImage(this.floor, 0, 0);
    x.setTransform(d, 0, 0, d, 0, 0);

    // route to the objective (re-planned a few times a second, or when the goal moves)
    if (goal) {
      this.routeT -= dt;
      const moved = !this.routeGoal || Math.hypot(goal.x - this.routeGoal.x, goal.z - this.routeGoal.z) > 0.5;
      if (this.routeT <= 0 || moved) {
        this.routeT = ROUTE_EVERY;
        this.routeGoal = { x: goal.x, z: goal.z };
        this.route = n.route(pp.x, pp.z, goal.x, goal.z);
      }
      if (this.route?.length) {
        x.beginPath();
        x.moveTo(R, R);
        for (const [wx, wz] of this.route) { const [mx, my] = toMap(wx, wz); x.lineTo(mx, my); }
        x.strokeStyle = 'rgba(255,210,58,0.85)'; x.lineWidth = 2.5; x.setLineDash([5, 4]);
        x.lineDashOffset = -g.time * 12;
        x.stroke(); x.setLineDash([]);
      }
    } else this.route = null;

    const dot = (wx, wz, col, r) => {
      const [mx, my] = toMap(wx, wz);
      if (Math.hypot(mx - R, my - R) > R - 3) return;
      x.beginPath(); x.arc(mx, my, r, 0, Math.PI * 2); x.fillStyle = col; x.fill();
    };
    for (const e of g.enemies) if (!e.dead && !e.removed && e.pos && !(e.dormant && (e.cfg?.cloak || e.waitStep !== g.campaign?.stepIdx))) dot(e.pos.x, e.pos.z, '#ff4a3a', e === g.boss ? 4.5 : 3);
    for (const a of g.allies || []) if (!a.dead && !a.removed && a.pos) dot(a.pos.x, a.pos.z, '#5cff7a', 3);
    x.restore();

    // objective diamond: pinned to the rim when out of range
    if (goal) {
      let [mx, my] = toMap(goal.x, goal.z);
      const ox = mx - R, oy = my - R, ol = Math.hypot(ox, oy), lim = R - 8;
      if (ol > lim) { mx = R + ox / ol * lim; my = R + oy / ol * lim; }
      x.save(); x.translate(mx, my); x.rotate(Math.PI / 4);
      x.fillStyle = '#ffd23a'; x.strokeStyle = '#000'; x.lineWidth = 1.5;
      x.fillRect(-4.5, -4.5, 9, 9); x.strokeRect(-4.5, -4.5, 9, 9);
      x.restore();
    }

    // player arrow (facing relative to the camera)
    const yaw = g.player.yaw, px = Math.sin(yaw), pz = Math.cos(yaw);
    const ang = Math.atan2(px * -fz + pz * fx, px * fx + pz * fz);
    x.save(); x.translate(R, R); x.rotate(ang);
    x.beginPath(); x.moveTo(0, -7); x.lineTo(5, 5); x.lineTo(0, 2.5); x.lineTo(-5, 5); x.closePath();
    x.fillStyle = '#fff'; x.fill(); x.strokeStyle = '#000'; x.lineWidth = 1; x.stroke();
    x.restore();

    // rim
    x.beginPath(); x.arc(R, R, R - 1, 0, Math.PI * 2);
    x.strokeStyle = 'rgba(255,210,120,0.55)'; x.lineWidth = 1.5; x.stroke();
  }
}
