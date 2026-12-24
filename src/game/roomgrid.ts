// Suelo transitable de una sala (puro, sin three): rejilla de 0,5 m con las mismas cajas con las que choca el jugador, la
// zona a la que se llega andando desde las puertas, distancias reales de camino y rutas sin cortar esquinas. La usan los
// objetivos de sala (roomtask.ts): lo que hay que tocar se pone SIEMPRE donde se puede llegar, y lo que se mueve va por
// suelo libre en vez de en línea recta.

export interface GridBox { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }
export interface GridRect { x0: number; x1: number; z0: number; z1: number }
export interface Pt { x: number; z: number }
export interface GridOpts {
  /** Radio del cuerpo que anda (las cajas se engordan esto). */ radius?: number;
  /** Suelos que no se pisan (foso, impulsores). */ avoid?: readonly GridRect[];
  /** Escalón que se considera llano (m). */ step?: number;
}
const CELL = 0.5, HEAD = 1.85;

export class RoomGrid {
  readonly W: number; readonly H: number;
  private readonly ox: number; private readonly oz: number;
  private readonly wall: Uint8Array;
  /** 1 = se llega andando desde las semillas. */ readonly reach: Uint8Array;
  /** Holgura (m) hasta lo más cercano que estorba, contando ya el radio. */ private readonly room: Float32Array;
  private readonly solid: number[] = [];
  /** Celdas alcanzables. */ area = 0;

  constructor(readonly rect: GridRect, boxes: readonly GridBox[], seeds: readonly Pt[], opts: GridOpts = {}) {
    const r = opts.radius ?? 0.45, step = opts.step ?? 0.12;
    this.W = Math.max(2, Math.floor((rect.x1 - rect.x0) / CELL) + 1); this.H = Math.max(2, Math.floor((rect.z1 - rect.z0) / CELL) + 1);
    this.ox = (rect.x0 + rect.x1) / 2 - ((this.W - 1) * CELL) / 2; this.oz = (rect.z0 + rect.z1) / 2 - ((this.H - 1) * CELL) / 2;
    for (const b of boxes) {
      if (b.max.y <= step || b.min.y >= HEAD) continue;
      if (b.max.x + r < rect.x0 || b.min.x - r > rect.x1 || b.max.z + r < rect.z0 || b.min.z - r > rect.z1) continue;
      this.solid.push(b.min.x - r, b.max.x + r, b.min.z - r, b.max.z + r);
    }
    for (const a of opts.avoid ?? []) this.solid.push(a.x0 - r, a.x1 + r, a.z0 - r, a.z1 + r);
    this.wall = new Uint8Array(this.W * this.H); this.reach = new Uint8Array(this.W * this.H); this.room = new Float32Array(this.W * this.H);
    const s = this.solid;
    for (let i = 0; i < s.length; i += 4) {
      const a = Math.max(0, Math.ceil((s[i] - this.ox) / CELL + 1e-6)), b = Math.min(this.W - 1, Math.floor((s[i + 1] - this.ox) / CELL - 1e-6));
      const c = Math.max(0, Math.ceil((s[i + 2] - this.oz) / CELL + 1e-6)), d = Math.min(this.H - 1, Math.floor((s[i + 3] - this.oz) / CELL - 1e-6));
      for (let j = c; j <= d; j++) if (b >= a) this.wall.fill(1, j * this.W + a, j * this.W + b + 1);
    }
    this.clearance(); this.flood(seeds);
  }

  x(n: number) { return this.ox + (n % this.W) * CELL; }
  z(n: number) { return this.oz + Math.floor(n / this.W) * CELL; }
  private near(p: Pt) {
    const i = Math.max(0, Math.min(this.W - 1, Math.round((p.x - this.ox) / CELL))), j = Math.max(0, Math.min(this.H - 1, Math.round((p.z - this.oz) / CELL)));
    return j * this.W + i;
  }
  /** Celda alcanzable más cercana a un punto (−1 si no hay ninguna). */
  cell(p: Pt): number {
    const n = this.near(p); if (this.reach[n]) return n;
    let best = -1, bd = Infinity;
    for (let k = 0; k < this.reach.length; k++) if (this.reach[k]) { const d = (this.x(k) - p.x) ** 2 + (this.z(k) - p.z) ** 2; if (d < bd) { bd = d; best = k; } }
    return best;
  }
  /** ¿Se llega andando a este punto (o a menos de una celda)? */
  reachable(x: number, z: number): boolean {
    if (x < this.rect.x0 || x > this.rect.x1 || z < this.rect.z0 || z > this.rect.z1) return false;
    return this.reach[this.near({ x, z })] === 1;
  }
  clear(n: number) { return this.room[n]; }

  /** Transformada de distancia (dos pasadas): el borde de la sala también cuenta como pared. */
  private clearance() {
    const { W, H, wall, room } = this, D = CELL * Math.SQRT2;
    for (let n = 0; n < wall.length; n++) { const i = n % W, j = (n - i) / W; room[n] = wall[n] ? 0 : Math.min(i, j, W - 1 - i, H - 1 - j) * CELL + CELL / 2; }
    const relax = (n: number, m: number, c: number) => { if (room[m] + c < room[n]) room[n] = room[m] + c; };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const n = j * W + i; if (i) relax(n, n - 1, CELL); if (j) { relax(n, n - W, CELL); if (i) relax(n, n - W - 1, D); if (i < W - 1) relax(n, n - W + 1, D); } }
    for (let j = H - 1; j >= 0; j--) for (let i = W - 1; i >= 0; i--) { const n = j * W + i; if (i < W - 1) relax(n, n + 1, CELL); if (j < H - 1) { relax(n, n + W, CELL); if (i < W - 1) relax(n, n + W + 1, D); if (i) relax(n, n + W - 1, D); } }
  }
  /** Marca la zona conectada a las semillas. Si caen en trozos distintos, se queda la mayor de esas zonas. */
  private flood(seeds: readonly Pt[]) {
    const { W, H, wall } = this, label = new Int32Array(W * H).fill(-1); let bestL = -1, bestN = 0, L = 0;
    const start = (p: Pt) => { // (la celda libre más cercana a la semilla)
      const n = this.near(p); if (!wall[n]) return n; let b = -1, bd = 36;
      for (let k = 0; k < wall.length; k++) if (!wall[k]) { const d = (this.x(k) - p.x) ** 2 + (this.z(k) - p.z) ** 2; if (d < bd) { bd = d; b = k; } }
      return b;
    };
    for (const p of seeds) {
      const s = start(p); if (s < 0 || label[s] >= 0) continue;
      const q = [s]; label[s] = L; let head = 0;
      while (head < q.length) {
        const n = q[head++], i = n % W, j = (n - i) / W;
        if (i && !wall[n - 1] && label[n - 1] < 0) { label[n - 1] = L; q.push(n - 1); } if (i < W - 1 && !wall[n + 1] && label[n + 1] < 0) { label[n + 1] = L; q.push(n + 1); }
        if (j && !wall[n - W] && label[n - W] < 0) { label[n - W] = L; q.push(n - W); } if (j < H - 1 && !wall[n + W] && label[n + W] < 0) { label[n + W] = L; q.push(n + W); }
      }
      if (q.length > bestN) { bestN = q.length; bestL = L; } L++;
    }
    this.area = bestN;
    for (let n = 0; n < label.length; n++) this.reach[n] = bestL >= 0 && label[n] === bestL ? 1 : 0;
  }

  private prev: Int32Array | null = null;
  /** Distancia andando desde un punto a cada celda alcanzable (Infinity donde no se llega). */
  field(from: Pt): Float32Array {
    const { W, H, reach } = this, g = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
    const s = this.cell(from); this.prev = prev; if (s < 0) return g;
    const heap = [s]; g[s] = 0;
    const less = (a: number, b: number) => g[heap[a]] < g[heap[b]], swap = (a: number, b: number) => { const t = heap[a]; heap[a] = heap[b]; heap[b] = t; };
    while (heap.length) {
      const n = heap[0], last = heap.pop()!; if (heap.length) { heap[0] = last; for (let i = 0; i < heap.length;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && less(l, m)) m = l; if (r < heap.length && less(r, m)) m = r; if (m === i) break; swap(i, m); i = m; } }
      if (done[n]) continue; done[n] = 1;
      const i = n % W, j = (n - i) / W;
      for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
        if ((!di && !dj) || i + di < 0 || j + dj < 0 || i + di >= W || j + dj >= H) continue;
        const m = n + dj * W + di; if (!reach[m] || done[m] || (di && dj && (!reach[n + di] || !reach[n + dj * W]))) continue; // (en diagonal no se cortan esquinas)
        const c = g[n] + (di && dj ? CELL * Math.SQRT2 : CELL); if (c >= g[m]) continue;
        g[m] = c; prev[m] = n; heap.push(m); for (let q = heap.length - 1; q > 0;) { const p = (q - 1) >> 1; if (!less(q, p)) break; swap(p, q); q = p; }
      }
    }
    return g;
  }
  /** ¿Se puede ir en línea recta entre dos puntos sin entrar en nada (ya engordado)? */
  straight(a: Pt, b: Pt): boolean {
    const dx = b.x - a.x, dz = b.z - a.z, s = this.solid;
    for (let i = 0; i < s.length; i += 4) {
      let t0 = 0, t1 = 1;
      if (Math.abs(dx) < 1e-9) { if (a.x <= s[i] || a.x >= s[i + 1]) continue; } else { const p = (s[i] - a.x) / dx, q = (s[i + 1] - a.x) / dx; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (Math.abs(dz) < 1e-9) { if (a.z <= s[i + 2] || a.z >= s[i + 3]) continue; } else { const p = (s[i + 2] - a.z) / dz, q = (s[i + 3] - a.z) / dz; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
      if (t0 < t1 - 1e-6) return false;
    }
    return true;
  }
  /** Camino de `a` a `b` por suelo libre (puntos de giro, con los extremos en celdas alcanzables); [] si no hay. */
  path(a: Pt, b: Pt): Pt[] {
    const s = this.cell(a), e = this.cell(b); if (s < 0 || e < 0) return [];
    this.field(a); const raw: Pt[] = []; for (let n = e; n >= 0; n = this.prev![n]) raw.push({ x: this.x(n), z: this.z(n) });
    raw.reverse(); const out = [raw[0]];
    for (let i = 0; i < raw.length - 1;) { let k = raw.length - 1; while (k > i + 1 && !this.straight(raw[i], raw[k])) k--; out.push(raw[k]); i = k; }
    return out;
  }
  /** Metros de camino entre dos puntos. */
  walk(a: Pt, b: Pt): number { const e = this.cell(b); return e < 0 ? Infinity : this.field(a)[e]; }
  /**
   * Mejor celda alcanzable: la de menor `cost` entre las que tienen `clear` m libres alrededor. Si ninguna los tiene se
   * va aflojando (y `clear` devuelto dice con cuánto quedó). Null solo si no hay suelo alcanzable o `cost` las descarta todas.
   */
  pick(clear: number, cost: (x: number, z: number, n: number) => number): (Pt & { clear: number }) | null {
    for (const c of [clear, clear * 0.75, clear * 0.5, 0]) {
      let best = -1, bc = Infinity;
      for (let n = 0; n < this.reach.length; n++) { if (!this.reach[n] || this.room[n] < c) continue; const k = cost(this.x(n), this.z(n), n); if (k < bc) { bc = k; best = n; } }
      if (best >= 0) return { x: this.x(best), z: this.z(best), clear: this.room[best] };
    }
    return null;
  }
}

/** Largo de una ruta y punto (con rumbo) a `s` metros del principio. */
export const routeLen = (p: readonly Pt[]) => p.reduce((a, q, i) => (i ? a + Math.hypot(q.x - p[i - 1].x, q.z - p[i - 1].z) : 0), 0);
export function routeAt(p: readonly Pt[], s: number): Pt & { yaw: number } {
  let left = Math.max(0, s);
  for (let i = 1; i < p.length; i++) {
    const dx = p[i].x - p[i - 1].x, dz = p[i].z - p[i - 1].z, l = Math.hypot(dx, dz); if (l < 1e-6) continue;
    if (left <= l || i === p.length - 1) { const k = Math.min(1, left / l); return { x: p[i - 1].x + dx * k, z: p[i - 1].z + dz * k, yaw: Math.atan2(dx, dz) }; }
    left -= l;
  }
  return { x: p[0]?.x ?? 0, z: p[0]?.z ?? 0, yaw: 0 };
}
/**
 * Ruta de escolta de unos `want` metros desde `from`: va al punto alcanzable cuya distancia cuadra con lo que falta; si la
 * sala no da de sí, primero al más lejano y desde ahí sigue (como mucho seis tramos).
 */
export function escortRoute(g: RoomGrid, from: Pt, want: number): Pt[] {
  const out: Pt[] = []; let at = from, left = want;
  for (let leg = 0; leg < 6 && left > 4; leg++) {
    const f = g.field(at); let far = 0; for (let n = 0; n < f.length; n++) if (f[n] < Infinity && f[n] > far) far = f[n];
    const goal = Math.min(left, far), end = g.pick(leg && left > far ? 0 : 0.4, (_x, _z, n) => (f[n] === Infinity ? Infinity : Math.abs(f[n] - goal)));
    if (!end || far < 3) break;
    const p = g.path(at, end); if (p.length < 2) break;
    out.push(...(out.length ? p.slice(1) : p)); left -= routeLen(p); at = end;
  }
  return out;
}
