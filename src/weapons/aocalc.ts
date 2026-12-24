// Cálculo puro de la oclusión de contacto (24/12): solo números, sin Three, para poder hacerlo en otro hilo (`ao.worker.ts`).
// Mismo resultado que cuando se hacía en el hilo del juego.

/** Una malla ya en el espacio del arma: vértices, normales (null = no se oscurece) y triángulos. */
export interface AoMalla { parte: number; pos: Float64Array; nor: Float64Array | null; tri: Uint32Array }
export interface AoDatos { mallas: AoMalla[]; maxDist: number; rays: number; strength: number }

/** Giro que lleva +Z a la dirección dada (como `Quaternion.setFromUnitVectors`). */
function giroZ(x: number, y: number, z: number, q: Float64Array) {
  let r = z + 1, a: number, b: number, c: number;
  if (r < Number.EPSILON) { r = 0; a = 0; b = -1; c = 0; } else { a = -y; b = x; c = 0; }
  const l = Math.sqrt(a * a + b * b + c * c + r * r);
  if (l === 0) { q[0] = 0; q[1] = 0; q[2] = 0; q[3] = 1; } else { const i = 1 / l; q[0] = a * i; q[1] = b * i; q[2] = c * i; q[3] = r * i; }
}

/** Por malla, por cuánto se multiplica el color de cada vértice (null = no cambia). Generador: cede cada 64 vértices. */
export function* pasosAO(datos: AoDatos): Generator<void, (Float32Array | null)[], void> {
  const { mallas, maxDist: C, rays, strength } = datos;
  let T = 0; for (const m of mallas) T += Math.floor(m.tri.length / 3);
  const tri = new Float64Array(T * 9), owner = new Int32Array(T); let w = 0;
  for (const m of mallas) for (let t = 0; t + 2 < m.tri.length; t += 3) { owner[w] = m.parte; for (let k = 0; k < 3; k++) { const v = m.tri[t + k] * 3; tri[w * 9 + k * 3] = m.pos[v]; tri[w * 9 + k * 3 + 1] = m.pos[v + 1]; tri[w * 9 + k * 3 + 2] = m.pos[v + 2]; } w++; }
  // Rejilla con clave numérica y caja de cada triángulo para descartar los que quedan más lejos que el alcance del rayo
  const cells = new Map<number, number[]>(), key = (x: number, y: number, z: number) => ((x + 512) * 1024 + (y + 512)) * 1024 + (z + 512), box = new Float32Array(T * 6);
  for (let t = 0; t < T; t++) {
    const o = t * 9;
    for (let a = 0; a < 3; a++) { box[t * 6 + a] = Math.min(tri[o + a], tri[o + 3 + a], tri[o + 6 + a]); box[t * 6 + 3 + a] = Math.max(tri[o + a], tri[o + 3 + a], tri[o + 6 + a]); }
    const lx = Math.floor(box[t * 6] / C), ly = Math.floor(box[t * 6 + 1] / C), lz = Math.floor(box[t * 6 + 2] / C), hx = Math.floor(box[t * 6 + 3] / C), hy = Math.floor(box[t * 6 + 4] / C), hz = Math.floor(box[t * 6 + 5] / C);
    if ((hx - lx + 1) * (hy - ly + 1) * (hz - lz + 1) > 4000) continue; // triángulos enormes: se ignoran
    for (let x = lx; x <= hx; x++) for (let y = ly; y <= hy; y++) for (let z = lz; z <= hz; z++) { const k = key(x, y, z); let c = cells.get(k); if (!c) cells.set(k, (c = [])); c.push(t); }
  }
  const hitTri = (ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, o: number) => {
    const e1x = tri[o + 3] - tri[o], e1y = tri[o + 4] - tri[o + 1], e1z = tri[o + 5] - tri[o + 2], e2x = tri[o + 6] - tri[o], e2y = tri[o + 7] - tri[o + 1], e2z = tri[o + 8] - tri[o + 2];
    const px = dy * e2z - dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y - dy * e2x, det = e1x * px + e1y * py + e1z * pz; if (Math.abs(det) < 1e-12) return -1;
    const inv2 = 1 / det, tx = ox - tri[o], ty = oy - tri[o + 1], tz = oz - tri[o + 2], u = (tx * px + ty * py + tz * pz) * inv2; if (u < 0 || u > 1) return -1;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x, v = (dx * qx + dy * qy + dz * qz) * inv2; if (v < 0 || u + v > 1) return -1;
    const d = (e2x * qx + e2y * qy + e2z * qz) * inv2; return d > 0.0003 ? d : -1;
  };
  const dirs = new Float64Array(rays * 3); for (let i = 0; i < rays; i++) { const z = 1 - (i + 0.5) / rays, r = Math.sqrt(1 - z * z), a = i * 2.39996; dirs[i * 3] = Math.cos(a) * r; dirs[i * 3 + 1] = Math.sin(a) * r; dirs[i * 3 + 2] = z; }
  const q = new Float64Array(4), seen = new Int32Array(T).fill(-1), cand: number[] = [], sale: (Float32Array | null)[] = []; let stamp = 0, parte = -1, memo = new Map<number, number[]>();
  for (const { parte: pi, pos, nor } of mallas) {
    // Vértices repetidos (misma posición y normal en la pieza): se calculan una vez
    if (pi !== parte) { parte = pi; memo = new Map(); }
    let f: Float32Array | null = null; const n = pos.length / 3; if (!nor) { sale.push(null); continue; }
    for (let i = 0; i < n; i++) {
      if ((i & 63) === 63) yield;
      const x0 = pos[i * 3], y0 = pos[i * 3 + 1], z0 = pos[i * 3 + 2], nx = nor[i * 3], ny = nor[i * 3 + 1], nz = nor[i * 3 + 2];
      const mk = Math.round(x0 * 1e5) * 73856093 ^ Math.round(y0 * 1e5) * 19349663 ^ Math.round(z0 * 1e5) * 83492791 ^ Math.round(nx * 100 + ny * 1e4 + nz * 1e6);
      let b = memo.get(mk), hit = -1;
      if (b) for (let k = 0; k < b.length; k += 7) if (b[k] === x0 && b[k + 1] === y0 && b[k + 2] === z0 && b[k + 3] === nx && b[k + 4] === ny && b[k + 5] === nz) { hit = b[k + 6]; break; }
      if (hit < 0) {
        hit = 0; const ox = x0 + nx * 0.0005, oy = y0 + ny * 0.0005, oz = z0 + nz * 0.0005, cx = Math.floor(ox / C), cy = Math.floor(oy / C), cz = Math.floor(oz / C);
        stamp++; cand.length = 0;
        for (let x = cx - 1; x <= cx + 1; x++) for (let y = cy - 1; y <= cy + 1; y++) for (let z = cz - 1; z <= cz + 1; z++) {
          const c = cells.get(key(x, y, z)); if (!c) continue;
          for (const t of c) {
            if (seen[t] === stamp || owner[t] === pi) continue;
            seen[t] = stamp; const k = t * 6, ex = Math.max(box[k] - ox, 0, ox - box[k + 3]), ey = Math.max(box[k + 1] - oy, 0, oy - box[k + 4]), ez = Math.max(box[k + 2] - oz, 0, oz - box[k + 5]);
            if (ex * ex + ey * ey + ez * ez <= C * C) cand.push(t);
          }
        }
        if (cand.length) {
          giroZ(nx, ny, nz, q); const [qx, qy, qz, qw] = q;
          for (let r = 0; r < rays; r++) {
            const vx = dirs[r * 3], vy = dirs[r * 3 + 1], vz = dirs[r * 3 + 2], tx = 2 * (qy * vz - qz * vy), ty = 2 * (qz * vx - qx * vz), tz = 2 * (qx * vy - qy * vx);
            const dx = vx + qw * tx + qy * tz - qz * ty, dy = vy + qw * ty + qz * tx - qx * tz, dz = vz + qw * tz + qx * ty - qy * tx; let best = Infinity;
            for (let k = 0; k < cand.length; k++) { const h = hitTri(ox, oy, oz, dx, dy, dz, cand[k] * 9); if (h > 0 && h < best) best = h; }
            if (best <= C) hit += 1 - (best / C) * 0.5;
          }
        }
        if (!b) memo.set(mk, (b = [])); b.push(x0, y0, z0, nx, ny, nz, hit);
      }
      if (!hit) continue;
      if (!f) f = new Float32Array(n).fill(1);
      f[i] = 1 - strength * Math.min(1, (hit / rays) * 1.6);
    }
    sale.push(f);
  }
  return sale;
}
