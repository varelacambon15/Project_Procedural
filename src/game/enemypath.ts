// Rodeo de obstáculos de los enemigos: camino corto en una rejilla local (A*) con las mismas cajas con las que choca el
// jugador. Lógica pura, sin escena. Solo se busca cuando la línea recta está tapada; si va libre, el enemigo sigue
// yendo derecho como siempre.
import type { P2 } from "./enemyai";

export interface PathBox { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } }
/** Lado de la celda (m), margen alrededor de los dos puntos y tope de lado de la rejilla (con más, solo se mira la parte cercana). */
const CELL = 0.5, PAD = 11, MAX_SIDE = 48;

/** Cajas que estorban a un cuerpo de alto `top` con los pies en `y` (mismo criterio que `unstickPoint`), ya engordadas en `r`. */
function solids(boxes: readonly PathBox[], y: number, top: number, r: number, x0: number, x1: number, z0: number, z1: number): number[] {
  const out: number[] = [];
  for (const b of boxes) {
    if (b.max.y <= y + 0.6 || b.min.y >= y + top) continue;
    if (b.max.x + r < x0 || b.min.x - r > x1 || b.max.z + r < z0 || b.min.z - r > z1) continue;
    out.push(b.min.x - r, b.max.x + r, b.min.z - r, b.max.z + r);
  }
  return out;
}
/** ¿Se puede ir en línea recta de `a` a `b` sin entrar en ninguna caja (ya engordada)? */
function clear(ax: number, az: number, bx: number, bz: number, s: readonly number[]): boolean {
  const dx = bx - ax, dz = bz - az;
  for (let i = 0; i < s.length; i += 4) {
    let t0 = 0, t1 = 1;
    if (Math.abs(dx) < 1e-9) { if (ax <= s[i] || ax >= s[i + 1]) continue; }
    else { const p = (s[i] - ax) / dx, q = (s[i + 1] - ax) / dx; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
    if (Math.abs(dz) < 1e-9) { if (az <= s[i + 2] || az >= s[i + 3]) continue; }
    else { const p = (s[i + 2] - az) / dz, q = (s[i + 3] - az) / dz; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); }
    if (t0 < t1 - 1e-6) return false;
  }
  return true;
}

/**
 * Siguiente punto al que ir para llegar de `from` a `to` rodeando las cajas, o `null` si se puede ir derecho (o si no
 * hay nada mejor que ir derecho). Si el destino está tapado o no se alcanza, lleva al punto alcanzable más cercano.
 */
export function detour(from: P2, to: P2, boxes: readonly PathBox[], r: number, y = 0, top = 1.5): P2 | null {
  const d = Math.hypot(to.x - from.x, to.z - from.z);
  if (d < 0.4) return null;
  const k = Math.min(1, (MAX_SIDE - 2 * PAD) / d), tx = from.x + (to.x - from.x) * k, tz = from.z + (to.z - from.z) * k;
  const x0 = Math.min(from.x, tx) - PAD, z0 = Math.min(from.z, tz) - PAD, x1 = Math.max(from.x, tx) + PAD, z1 = Math.max(from.z, tz) + PAD;
  const s = solids(boxes, y, top, r - 0.02, x0, x1, z0, z1);
  if (!s.length || clear(from.x, from.z, tx, tz, s)) return null;
  // (rejilla centrada en el enemigo: su celda cae justo donde está y no en el borde de una caja)
  const W = Math.ceil((x1 - x0) / CELL) + 2, H = Math.ceil((z1 - z0) / CELL) + 2;
  const ox = from.x - Math.ceil((from.x - x0) / CELL) * CELL, oz = from.z - Math.ceil((from.z - z0) / CELL) * CELL;
  const wall = new Uint8Array(W * H);
  for (let i = 0; i < s.length; i += 4) {
    const a = Math.max(0, Math.floor((s[i] - ox) / CELL) + 1), b = Math.min(W - 1, Math.ceil((s[i + 1] - ox) / CELL) - 1);
    const c = Math.max(0, Math.floor((s[i + 2] - oz) / CELL) + 1), e = Math.min(H - 1, Math.ceil((s[i + 3] - oz) / CELL) - 1);
    for (let j = c; j <= e; j++) wall.fill(1, j * W + a, j * W + b + 1);
  }
  const at = (x: number, o: number, n: number) => Math.max(0, Math.min(n - 1, Math.round((x - o) / CELL)));
  const start = at(from.z, oz, H) * W + at(from.x, ox, W), gi = at(tx, ox, W), gj = at(tz, oz, H), goal = gj * W + gi;
  wall[start] = 0;
  const h = (n: number) => { const a = Math.abs((n % W) - gi), b = Math.abs(Math.floor(n / W) - gj); return a > b ? a + 0.414 * b : b + 0.414 * a; };
  const g = new Float32Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), done = new Uint8Array(W * H);
  const heap: number[] = [start], key: number[] = [h(start)]; g[start] = 0;
  const swap = (a: number, b: number) => { const n = heap[a]; heap[a] = heap[b]; heap[b] = n; const q = key[a]; key[a] = key[b]; key[b] = q; };
  let best = start, bestH = h(start);
  while (heap.length) {
    const n = heap[0], last = heap.length - 1; swap(0, last); heap.pop(); key.pop();
    for (let i = 0; i < last;) { const l = 2 * i + 1, q = l + 1; let m = i; if (l < last && key[l] < key[m]) m = l; if (q < last && key[q] < key[m]) m = q; if (m === i) break; swap(i, m); i = m; }
    if (done[n]) continue; done[n] = 1;
    const hn = h(n); if (hn < bestH) { bestH = hn; best = n; }
    if (n === goal) { best = n; break; }
    const i = n % W, j = (n - i) / W;
    for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) {
      if ((!di && !dj) || i + di < 0 || j + dj < 0 || i + di >= W || j + dj >= H) continue;
      const m = n + dj * W + di;
      if (wall[m] || done[m] || (di && dj && (wall[n + di] || wall[n + dj * W]))) continue; // (en diagonal no se cortan esquinas)
      const c = g[n] + (di && dj ? 1.414 : 1);
      if (c >= g[m]) continue;
      g[m] = c; prev[m] = n; heap.push(m); key.push(c + h(m));
      for (let q = heap.length - 1; q > 0;) { const p = (q - 1) >> 1; if (key[p] <= key[q]) break; swap(p, q); q = p; }
    }
  }
  if (best === start) return null;
  // Del destino hacia atrás: el punto más lejano del camino al que ya se puede ir derecho
  for (let n = best; n >= 0 && n !== start; n = prev[n]) {
    const x = ox + (n % W) * CELL, z = oz + Math.floor(n / W) * CELL;
    if (prev[n] === start || clear(from.x, from.z, x, z, s)) return { x, z };
  }
  return null;
}
