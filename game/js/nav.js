// Walkmesh pathfinding for enemies and teammates.
// The KOTOR walkmesh is baked into a 2.5D grid at load (one floor height per cell, highest floor
// wins, so stacked floors are not supported). A* runs over the grid (8 neighbours, no corner
// cutting, step limit between cells, extra cost next to walls so paths keep off them), then the
// path is pulled tight: each waypoint jumps to the farthest later one that is walkable in a
// straight line. Closed doors (campaign force fields) are stamped in as walls.
//
// steer(from, to, state): the point to walk toward this frame. `to` itself when the straight line
// is walkable (open rooms: nothing changes), otherwise the next waypoint. state = a per-agent
// object the grid keeps its path in.

const STEP = 0.7;            // highest step between cells (matches world.js)
const MAX_CELLS = 320000;    // big outdoor maps get coarser cells
const MAX_EXPAND = 30000;    // A* expansions per search
const SEARCHES_PER_FRAME = 3;
const SQ2 = Math.SQRT2;

export class NavGrid {
  constructor(world) {
    this.world = world;
    const V = world.V;
    let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    for (let i = 0; i < V.length; i += 3) {
      x0 = Math.min(x0, V[i]); x1 = Math.max(x1, V[i]); z0 = Math.min(z0, V[i + 2]); z1 = Math.max(z1, V[i + 2]);
    }
    let c = 0.5;
    while (((x1 - x0) / c + 1) * ((z1 - z0) / c + 1) > MAX_CELLS) c *= 1.25;
    this.c = c; this.x0 = x0; this.z0 = z0;
    const W = this.W = Math.ceil((x1 - x0) / c) + 1, H = this.H = Math.ceil((z1 - z0) / c) + 1;
    const N = W * H;
    this.h = new Float32Array(N).fill(NaN);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const y = world._groundRaw(x0 + (i + 0.5) * c, z0 + (j + 0.5) * c, 1e6);
      if (y !== null) this.h[j * W + i] = y;
    }
    this.mask = new Uint8Array(N);         // closed doors (counted, several may overlap)
    // cells touching an unwalkable neighbour cost more: paths keep off the walls
    this.edge = new Uint8Array(N);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const k = j * W + i;
      if (Number.isNaN(this.h[k])) continue;
      for (let dj = -1; dj <= 1 && !this.edge[k]; dj++) for (let di = -1; di <= 1; di++) {
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= W || jj >= H || Number.isNaN(this.h[jj * W + ii])) { this.edge[k] = 1; break; }
      }
    }
    // A* scratch
    this.g = new Float32Array(N);
    this.from = new Int32Array(N);
    this.seen = new Uint32Array(N);   // search stamp: this cell's g/from belong to search #stamp
    this.shut = new Uint32Array(N);
    this.stamp = 0;
    this.heap = new Int32Array(N); this.heapF = new Float32Array(N);
    this.frame = -1; this.budget = 0;
  }

  cell(x, z) {
    const i = Math.floor((x - this.x0) / this.c), j = Math.floor((z - this.z0) / this.c);
    return i < 0 || j < 0 || i >= this.W || j >= this.H ? -1 : j * this.W + i;
  }
  open(k) { return k >= 0 && !Number.isNaN(this.h[k]) && !this.mask[k]; }

  // closed door: every cell within half a metre of the segment becomes a wall (sign -1 removes it)
  stampBlocker(b, sign) {
    const r = 0.5, c = this.c;
    for (let t = -r; t <= b.len + r; t += c * 0.5) {
      const px = b.ax + b.dx * t, pz = b.az + b.dz * t;
      for (let s = -r; s <= r; s += c * 0.5) {
        const k = this.cell(px + b.nx * s, pz + b.nz * s);
        if (k < 0) continue;
        if (!b.cells) b.cells = new Set();
        if (sign > 0 && !b.cells.has(k)) { b.cells.add(k); this.mask[k]++; }
      }
    }
    if (sign < 0 && b.cells) { for (const k of b.cells) this.mask[k] = Math.max(0, this.mask[k] - 1); b.cells = null; }
  }

  // straight walk a -> b: open cells all the way, no step taller than STEP. `wide` also checks
  // two lines 0.3 m to each side (a body's width), so smoothed paths don't clip corners
  line(ax, az, bx, bz, wide = false) {
    if (wide) {
      const dx = bx - ax, dz = bz - az, l = Math.hypot(dx, dz) || 1, ox = -dz / l * 0.3, oz = dx / l * 0.3;
      if (!this.line(ax + ox, az + oz, bx + ox, bz + oz) || !this.line(ax - ox, az - oz, bx - ox, bz - oz)) return false;
    }
    const d = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(d / (this.c * 0.5)));
    let prev = NaN;
    for (let s = 0; s <= n; s++) {
      const k = this.cell(ax + (bx - ax) * s / n, az + (bz - az) * s / n);
      if (!this.open(k)) {
        if (s === 0) continue; // the agent itself stands a hair off the grid: judge the rest
        return false;
      }
      const h = this.h[k];
      if (!Number.isNaN(prev) && Math.abs(h - prev) > STEP) return false;
      prev = h;
    }
    return true;
  }

  // nearest open cell to (x, z), within r cells
  _near(x, z, r = 3) {
    const k = this.cell(x, z);
    if (this.open(k)) return k;
    const i0 = Math.floor((x - this.x0) / this.c), j0 = Math.floor((z - this.z0) / this.c);
    let best = -1, bd = Infinity;
    for (let dj = -r; dj <= r; dj++) for (let di = -r; di <= r; di++) {
      const i = i0 + di, j = j0 + dj;
      if (i < 0 || j < 0 || i >= this.W || j >= this.H) continue;
      const kk = j * this.W + i, d = di * di + dj * dj;
      if (d < bd && this.open(kk)) { bd = d; best = kk; }
    }
    return best;
  }

  // A*: list of [x, z] cell centres from start to goal, or null
  search(sx, sz, tx, tz) {
    const s = this._near(sx, sz), t = this._near(tx, tz, 5);
    if (s < 0 || t < 0) return null;
    const W = this.W, h = this.h, g = this.g, from = this.from, seen = this.seen, shut = this.shut;
    const heap = this.heap, hf = this.heapF;
    const id = ++this.stamp;
    const ti = t % W, tj = (t / W) | 0;
    const heur = (k) => { const dx = Math.abs(k % W - ti), dz = Math.abs(((k / W) | 0) - tj); return (dx + dz + (SQ2 - 2) * Math.min(dx, dz)); };
    let n = 0;
    const push = (k, f) => {
      let i = n++;
      while (i > 0) { const p = (i - 1) >> 1; if (hf[p] <= f) break; heap[i] = heap[p]; hf[i] = hf[p]; i = p; }
      heap[i] = k; hf[i] = f;
    };
    const pop = () => {
      const top = heap[0], lk = heap[--n], lf = hf[n];
      let i = 0;
      for (;;) {
        let c = 2 * i + 1;
        if (c >= n) break;
        if (c + 1 < n && hf[c + 1] < hf[c]) c++;
        if (hf[c] >= lf) break;
        heap[i] = heap[c]; hf[i] = hf[c]; i = c;
      }
      heap[i] = lk; hf[i] = lf;
      return top;
    };
    seen[s] = id; g[s] = 0; from[s] = -1;
    push(s, heur(s));
    let found = false, expand = 0;
    while (n > 0) {
      const k = pop();
      if (shut[k] === id) continue;
      shut[k] = id;
      if (k === t) { found = true; break; }
      if (++expand > MAX_EXPAND) break;
      const i = k % W, j = (k / W) | 0, hk = h[k];
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ii = i + di, jj = j + dj;
        if (ii < 0 || jj < 0 || ii >= W || jj >= this.H) continue;
        const nk = jj * W + ii;
        if (!this.open(nk) || shut[nk] === id || Math.abs(h[nk] - hk) > STEP) continue;
        if (di && dj && (!this.open(j * W + ii) || !this.open(jj * W + i))) continue; // no corner cutting
        const cost = (di && dj ? SQ2 : 1) * (this.edge[nk] ? 3 : 1);
        const ng = g[k] + cost;
        if (seen[nk] === id && ng >= g[nk]) continue;
        seen[nk] = id; g[nk] = ng; from[nk] = k;
        push(nk, ng + heur(nk));
      }
    }
    if (!found) return null;
    const cells = [];
    for (let k = t; k !== -1; k = from[k]) cells.push(k);
    cells.reverse();
    const c = this.c, pts = cells.map((k) => [this.x0 + (k % W + 0.5) * c, this.z0 + (((k / W) | 0) + 0.5) * c]);
    // pull tight: from each kept point, jump to the farthest point still in a straight (wide) line
    const out = [];
    let a = 0;
    while (a < pts.length - 1) {
      let b = Math.min(pts.length - 1, a + 60);
      while (b > a + 1 && !this.line(pts[a][0], pts[a][1], pts[b][0], pts[b][1], true)) b--;
      out.push(pts[b]);
      a = b;
    }
    return out;
  }

  // a way for the player (minimap, campaign): through doors that are shut now if there is none round them
  route(sx, sz, tx, tz) {
    const p = this.search(sx, sz, tx, tz);
    if (p) return p;
    const doors = this.mask;
    this.mask = this._noDoors ||= new Uint8Array(doors.length);
    const q = this.search(sx, sz, tx, tz);
    this.mask = doors;
    return q;
  }

  steer(from, to, st, frame) {
    if (Math.hypot(to.x - from.x, to.z - from.z) < 2.5) return to; // close: just go
    // straight line walkable (checked a few times a second): head straight for it
    st.t = (st.t || 0) - 1;
    if (st.t <= 0 || st.direct === undefined) {
      st.t = 8 + ((Math.random() * 4) | 0); // frames until the next check (staggered between agents)
      st.direct = this.line(from.x, from.z, to.x, to.z, true);
      if (st.direct) st.path = null;
    }
    if (st.direct) return to;
    // (re)plan when there is no path or the goal moved; a few searches per frame at most
    if (frame !== this.frame) { this.frame = frame; this.budget = SEARCHES_PER_FRAME; }
    const moved = !st.path || Math.hypot(to.x - st.gx, to.z - st.gz) > 1.5;
    if (moved && (st.replan = (st.replan || 0) - 1) <= 0 && this.budget > 0) {
      this.budget--;
      st.replan = 20;
      st.path = this.search(from.x, from.z, to.x, to.z);
      st.i = 0; st.gx = to.x; st.gz = to.z;
    }
    const p = st.path;
    if (!p || !p.length) return to; // no way found: old behaviour (walk at it, slide on walls)
    while (st.i < p.length - 1 && Math.hypot(p[st.i][0] - from.x, p[st.i][1] - from.z) < 0.6) st.i++;
    // shortcut: next waypoint already in a clear line
    if (st.i < p.length - 1 && this.line(from.x, from.z, p[st.i + 1][0], p[st.i + 1][1], true)) st.i++;
    const w = p[st.i];
    if (st.i === p.length - 1 && Math.hypot(w[0] - from.x, w[1] - from.z) < 0.6) return to;
    st.wp = st.wp || { x: 0, y: 0, z: 0 };
    st.wp.x = w[0]; st.wp.z = w[1]; st.wp.y = from.y;
    return st.wp;
  }
}
