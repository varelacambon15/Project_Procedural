// Superficies por distancia (SDF) para modelar formas orgánicas sin Blender: primitivas, uniones suaves y mallado por
// «surface nets» con las normales del campo. Lo usa `tools/brazos-fp.mjs` (guante y protecciones de los brazos).
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), suave = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Unión suave (radio `k` en metros). */
export const une = (a, b, k) => { if (k <= 0) return Math.min(a, b); const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * h * k / 6; };
/** Recorte suave: `a` sin lo que cubre `b` (con b < 0 dentro). */
export const quita = (a, b, k) => -une(-a, b, k);
/** Cono redondeado entre dos puntos con un radio en cada uno. */
export function cono(a, b, r1, r2) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz, rr = r1 - r2, a2 = l2 - rr * rr, il2 = 1 / l2;
  return (x, y, z) => {
    const px = x - a[0], py = y - a[1], pz = z - a[2], yy = px * bx + py * by + pz * bz, zz = yy - l2, qx = px * l2 - bx * yy, qy = py * l2 - by * yy, qz = pz * l2 - bz * yy, x2 = qx * qx + qy * qy + qz * qz, y2 = yy * yy * l2, z2 = zz * zz * l2, k = Math.sign(rr) * rr * rr * x2;
    if (Math.sign(zz) * a2 * z2 > k) return Math.sqrt(x2 + z2) * il2 - r2;
    if (Math.sign(yy) * a2 * y2 < k) return Math.sqrt(x2 + y2) * il2 - r1;
    return (Math.sqrt(x2 * a2 * il2) + yy * rr) * il2 - r1;
  };
}
export const bola = (c, r) => (x, y, z) => Math.hypot(x - c[0], y - c[1], z - c[2]) - r;
/** Elipsoide (distancia aproximada, buena cerca de la superficie). */
export const elipse = (c, r) => (x, y, z) => { const a = (x - c[0]) / r[0], b = (y - c[1]) / r[1], d = (z - c[2]) / r[2], k0 = Math.hypot(a, b, d), k1 = Math.hypot(a / r[0], b / r[1], d / r[2]); return k1 > 0 ? k0 * (k0 - 1) / k1 : -Math.min(...r); };
/** Caja redondeada con medias medidas `h` y radio `r`, en ejes `X, Y, Z` (unitarios) sobre `c`. */
export const caja = (c, h, r, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]) => (x, y, z) => { const p = [x - c[0], y - c[1], z - c[2]], u = [X, Y, Z].map((e, i) => Math.abs(p[0] * e[0] + p[1] * e[1] + p[2] * e[2]) - h[i] + r); return Math.hypot(Math.max(u[0], 0), Math.max(u[1], 0), Math.max(u[2], 0)) + Math.min(Math.max(u[0], u[1], u[2]), 0) - r; };
export const gradiente = (f, x, y, z, e = 2e-4) => { const g = [f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)], l = Math.hypot(...g) || 1; return g.map((q) => q / l); };
/** Malla de `f = 0` en la caja [lo, hi] con celdas de `c` metros: `{ P, T }`. Los vértices se ajustan a la superficie. */
export function mallar(f, lo, hi, c) {
  const n = lo.map((l, i) => Math.ceil((hi[i] - l) / c) + 1), [nx, ny, nz] = n, V = new Float32Array(nx * ny * nz), at = (i, j, k) => (i * ny + j) * nz + k;
  for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) for (let k = 0; k < nz; k++) V[at(i, j, k)] = f(lo[0] + i * c, lo[1] + j * c, lo[2] + k * c);
  const id = new Int32Array(V.length).fill(-1), P = [], T = [];
  for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) for (let k = 0; k < nz - 1; k++) {
    let s = 0, m = 0, X = 0, Y = 0, Z = 0; const v = []; for (let q = 0; q < 8; q++) { v[q] = V[at(i + (q & 1), j + ((q >> 1) & 1), k + (q >> 2))]; if (v[q] < 0) s++; } if (!s || s === 8) continue;
    for (let a = 0; a < 8; a++) for (const b of [a ^ 1, a ^ 2, a ^ 4]) if (b > a && (v[a] < 0) !== (v[b] < 0)) { const t = v[a] / (v[a] - v[b]); X += (a & 1) + ((b & 1) - (a & 1)) * t; Y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; Z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
    let p = [lo[0] + (i + X / m) * c, lo[1] + (j + Y / m) * c, lo[2] + (k + Z / m) * c]; for (let r = 0; r < 2; r++) { const d = f(...p); if (Math.abs(d) > c) break; const g = gradiente(f, ...p); p = p.map((q, w) => q - g[w] * d); }
    id[at(i, j, k)] = P.length / 3; P.push(...p);
  }
  const quad = (a, b, d, e, inv) => { if (a < 0 || b < 0 || d < 0 || e < 0) return; const D = (p, q) => (P[p * 3] - P[q * 3]) ** 2 + (P[p * 3 + 1] - P[q * 3 + 1]) ** 2 + (P[p * 3 + 2] - P[q * 3 + 2]) ** 2; const t = D(a, d) <= D(b, e) ? [a, b, d, a, d, e] : [a, b, e, b, d, e]; if (inv) t.reverse(); T.push(...t); };
  for (let i = 1; i < nx - 1; i++) for (let j = 1; j < ny - 1; j++) for (let k = 1; k < nz - 1; k++) {
    const a = V[at(i, j, k)] < 0; if (a !== V[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !a);
    if (a !== V[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !a);
    if (a !== V[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !a);
  }
  return { P: Float64Array.from(P), T: Int32Array.from(T) };
}
