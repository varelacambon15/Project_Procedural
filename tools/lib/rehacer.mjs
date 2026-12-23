// Detalle para las piezas demasiado simples (E37): empuñaduras y cargadores que eran un bloque se vuelven a tallar por
// secciones siguiendo su propia silueta (así no se mueven ni las manos ni las uniones), las culatas de cajón se sustituyen
// por una de verdad del mismo tamaño, y a las lisas se les pone relieve pegado a su superficie: picado, estrías, tornillos.
import * as THREE from "three";
import { biselar } from "./biselar.mjs";
import { ICONO, variar } from "./variar.mjs";

const V = THREE.Vector3, lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.min(b, Math.max(a, x));
export const semilla = (s) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => ((h = Math.imul(h ^ (h >>> 15), 2246822507) + 0x9e3779b9) >>> 0) / 4294967296; };

/** Trozos sueltos de una sopa de triángulos. */
export function trozos(P) {
  const id = new Map(), par = [], f = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }, v = (o) => { const k = `${Math.round(P[o] * 2e4)},${Math.round(P[o + 1] * 2e4)},${Math.round(P[o + 2] * 2e4)}`; let i = id.get(k); if (i === undefined) { id.set(k, (i = par.length)); par.push(i); } return i; };
  const r = []; for (let o = 0; o < P.length; o += 9) { const a = v(o), b = v(o + 3), c = v(o + 6); par[f(a)] = f(b); par[f(b)] = f(c); r.push(a); }
  const m = new Map(); r.forEach((a, t) => { const k = f(a); let g = m.get(k); if (!g) m.set(k, (g = [])); for (let i = 0; i < 9; i++) g.push(P[t * 9 + i]); }); return [...m.values()];
}
export const caja = (P) => { const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < P.length; i++) { lo[i % 3] = Math.min(lo[i % 3], P[i]); hi[i % 3] = Math.max(hi[i % 3], P[i]); } return { lo, hi, s: hi.map((x, i) => x - lo[i]) }; };

/** Normales: suaves salvo en los cantos de más de `ang` grados. */
export function normales(P, ang = 40) {
  const cos = Math.cos((ang * Math.PI) / 180), F = [], m = new Map(), N = new Array(P.length), key = (o) => `${Math.round(P[o] * 1e5)},${Math.round(P[o + 1] * 1e5)},${Math.round(P[o + 2] * 1e5)}`;
  for (let o = 0; o < P.length; o += 9) { const a = new V(P[o], P[o + 1], P[o + 2]), n = new V(P[o + 3], P[o + 4], P[o + 5]).sub(a).cross(new V(P[o + 6], P[o + 7], P[o + 8]).sub(a)), l = n.length() || 1; F.push({ n: n.clone().divideScalar(l), w: n }); for (let k = 0; k < 3; k++) { const q = key(o + k * 3); (m.get(q) ?? m.set(q, []).get(q)).push(o / 9); } }
  for (let o = 0; o < P.length; o += 3) { const me = F[Math.floor(o / 9)], n = new V(); for (const j of m.get(key(o))) if (F[j].n.dot(me.n) > cos) n.add(F[j].w); if (n.lengthSq() < 1e-20) n.copy(me.n); n.normalize(); N[o] = n.x; N[o + 1] = n.y; N[o + 2] = n.z; }
  return N;
}

/** Tramos macizos [x0, x1, z] de la silueta lateral por la recta y = a + b·x: vale también para cáscaras huecas y abiertas. */
function tramos(S, b, zm, a, m) {
  const T = [], st = Math.max(0.0008, b.s[0] / 160); let l = null; for (let x = b.lo[0] + st * 0.4; x < b.hi[0]; x += st) { const y = a + m * x, p = S(x, y, 1), q = S(x, y, -1), z = Math.max(p ? p.z : 0, q ? -q.z : 0); if (z < zm * 0.38) continue; if (l && x - l[1] < 0.003) { l[1] = x; l[2] = Math.max(l[2], z); } else T.push((l = [x, x, z])); }
  for (const t of T) { t[0] -= st / 2; t[1] += st / 2; } return T;
}
/**
 * Mapa (t, u) → (x, y) de una pieza alargada hacia abajo (empuñadura o cargador): t de 0 arriba a 1 abajo, u de -1 atrás a
 * 1 delante. Los renglones se inclinan de la tapa de arriba a la de abajo. Null si no se puede seguir.
 */
export function mapa(P, { suave = 1, n = 28, recto = 0 } = {}) {
  const b = caja(P), S = lado(P), zm = Math.max(-b.lo[2], b.hi[2]), cut = (a, m) => tramos(S, b, zm, a, m); if (b.s[1] < 0.02) return null;
  // inclinación de la base: puntos más bajos por columnas
  const xs = []; { const L = cut(lerp(b.lo[1], b.hi[1], 0.3), 0); if (!L.length) return null; const t = L.sort((p, q) => q[1] - q[0] - p[1] + p[0])[0]; const c = 5; for (let i = 0; i < c; i++) xs.push(lerp(t[0], t[1], (i + 0.5) / c)); }
  const low = [], shift = 0; for (let i = 0; i < 9; i++) { const x = lerp(b.lo[0], b.hi[0], (i + 0.5) / 9); let y = 9; for (let o = 0; o < P.length; o += 9) for (let k = 0; k < 3; k++) { const p = o + k * 3, q = o + ((k + 1) % 3) * 3; if (P[p] < x !== P[q] < x) y = Math.min(y, lerp(P[p + 1], P[q + 1], (x - P[p]) / (P[q] - P[p]))); } if (y < b.lo[1] + b.s[1] * 0.3) low.push([x, y]); }
  let sb = 0; if (low.length > 2) { const mx = low.reduce((s, p) => s + p[0], 0) / low.length, my = low.reduce((s, p) => s + p[1], 0) / low.length; sb = clamp(low.reduce((s, p) => s + (p[0] - mx) * (p[1] - my), 0) / (low.reduce((s, p) => s + (p[0] - mx) ** 2, 0) || 1), -0.45, 0.45); }
  const line = (t, c) => { const s = sb * clamp((t - 0.12) / 0.4, 0, 1), y = lerp(b.hi[1], b.lo[1], t); return [y - s * c + shift, s]; };
  const lens = []; let c = null; const row = (t, cx) => { const [a, s] = line(t, cx), T = cut(a, s); if (!T.length) return null; T.sort((p, q) => Math.abs((p[0] + p[1]) / 2 - cx) - Math.abs((q[0] + q[1]) / 2 - cx)); const k = T.find((p) => p[1] - p[0] > 0.008) ?? T[0]; return { x0: k[0], x1: k[1], z: k[2], a, s }; };
  const c0 = (xs[0] + xs[4]) / 2, w0 = (xs[4] - xs[0]) * 1.25; lens.push(w0, w0, w0, w0); const R = [], i0 = Math.round(n * 0.7); c = c0; for (const i of [...Array.from({ length: i0 + 1 }, (_, q) => i0 - q), -1, ...Array.from({ length: n - i0 }, (_, q) => i0 + 1 + q)]) { if (i < 0) { c = R[i0] ? (R[i0].x0 + R[i0].x1) / 2 : c0; continue; } const t = clamp(i / n, 0.02, 0.96), r = row(t, c); R[i] = r && { ...r, t }; if (r && r.x1 - r.x0 < lens[lens.length >> 1] * 1.45) { lens.push(r.x1 - r.x0); lens.sort((p, q) => p - q); c = (r.x0 + r.x1) / 2; } }
  const ok = R.filter(Boolean); if (ok.length < n * 0.6) return null; const med = lens[lens.length >> 1] === w0 ? ok.map((r) => r.x1 - r.x0).sort((p, q) => p - q)[ok.length >> 1] : lens[lens.length >> 1];
  // renglones con algo pegado (guardamonte, cola): se interpolan los de al lado
  const good = R.map((r) => r && r.x1 - r.x0 < med * 1.32 && r.x1 - r.x0 > med * 0.55); if (good.filter(Boolean).length < n * 0.4) return null;
  for (let i = 0; i <= n; i++) if (!good[i]) { let p = i - 1, q = i + 1; while (p >= 0 && !good[p]) p--; while (q <= n && !good[q]) q++; const A = R[p], B = R[q], t = clamp(i / n, 0.02, 0.96), cc = A && B ? lerp((A.x0 + A.x1) / 2, (B.x0 + B.x1) / 2, (i - p) / (q - p)) : ((A ?? B).x0 + (A ?? B).x1) / 2; let x0, x1, z; if (A && B) { const f = (i - p) / (q - p); x0 = lerp(A.x0, B.x0, f); x1 = lerp(A.x1, B.x1, f); z = lerp(A.z, B.z, f); } else { const near = A ? p : q, far = clamp(near + (A ? -5 : 5), 0, n), N = R[near], O = good[far] ? R[far] : N, k = near === far ? 0 : (i - near) / (near - far); x0 = N.x0 + (N.x0 - O.x0) * k; x1 = N.x1 + (N.x1 - O.x1) * k; z = N.z; } const [a, s] = line(t, cc); R[i] = { x0, x1, z, a, s, t, fake: true }; }
  for (let pass = 0; pass < 3 * suave; pass++) for (const k of ["x0", "x1", "z"]) { const o = R.map((r) => r[k]); for (let i = 1; i < n; i++) R[i][k] = o[i] * 0.4 + (o[i - 1] + o[i + 1]) * 0.3; }
  if (recto) { const C = R.map((r) => (r.x0 + r.x1) / 2), a = C[0], b1 = C[n]; for (let i = 0; i <= n; i++) { const d = (lerp(a, b1, i / n) - C[i]) * recto; R[i].x0 += d; R[i].x1 += d; } }
  const at = (t) => { const f = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(f)), q = f - i, A = R[i], B = R[i + 1], o = {}; for (const k of ["x0", "x1", "z"]) o[k] = lerp(A[k], B[k], q); const [a, s] = line(clamp(t, 0, 1), (o.x0 + o.x1) / 2); o.a = a; o.s = s; return o; };
  return { at, xy: (t, u) => { const r = at(t), x = lerp(r.x0, r.x1, (u + 1) / 2); return [x, r.a + r.s * x]; }, alto: b.s[1], ancho: med, z: ok.map((r) => r.z).sort((p, q) => p - q)[ok.length >> 1], fake: (t) => R[Math.round(clamp(t, 0, 1) * n)].fake, b };
}

/** Superficie lateral: z más exterior (lado +1 o -1) y normal en (x, y). */
export function lado(P) {
  const cell = 0.004, G = new Map(), k = (i, j) => i * 4096 + j + 8388608; for (let o = 0; o < P.length; o += 9) { const X = [P[o], P[o + 3], P[o + 6]], Y = [P[o + 1], P[o + 4], P[o + 7]]; for (let i = Math.floor(Math.min(...X) / cell); i <= Math.floor(Math.max(...X) / cell); i++) for (let j = Math.floor(Math.min(...Y) / cell); j <= Math.floor(Math.max(...Y) / cell); j++) { const q = k(i, j); (G.get(q) ?? G.set(q, []).get(q)).push(o); } }
  return (x, y, s) => { let best = null; for (const o of G.get(k(Math.floor(x / cell), Math.floor(y / cell))) ?? []) { const ax = P[o], ay = P[o + 1], bx = P[o + 3] - ax, by = P[o + 4] - ay, cx = P[o + 6] - ax, cy = P[o + 7] - ay, d = bx * cy - by * cx; if (Math.abs(d) < 1e-13) continue; const u = ((x - ax) * cy - (y - ay) * cx) / d, v = (bx * (y - ay) - by * (x - ax)) / d; if (u < -1e-6 || v < -1e-6 || u + v > 1 + 1e-6) continue; const bz = P[o + 5] - P[o + 2], cz = P[o + 8] - P[o + 2], z = P[o + 2] + u * bz + v * cz; if (best && z * s <= best.z * s) continue; const nx = by * cz - bz * cy, ny = bz * cx - bx * cz, l = Math.hypot(nx, ny, d); best = { z, nz: Math.abs(d) / l }; } return best; };
}

const tri = (O, a, b, c) => O.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z), quad = (O, a, b, c, d) => { tri(O, a, b, c); tri(O, a, c, d); };
/** Cordón pegado a la superficie por una polilínea de (x, y): `an` ancho, `al` relieve. Se corta donde la superficie falta o cae. */
export function cordon(O, S, pts, s, an, al, { min = 3, paso = 0.006, nz = 0.72 } = {}) {
  const L = []; for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i], pts[i + 1]], l = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(l / paso)); for (let q = 0; q < n + (i + 2 === pts.length ? 1 : 0); q++) L.push([lerp(a[0], b[0], q / n), lerp(a[1], b[1], q / n)]); }
  let run = []; const flush = () => { if (run.length >= min) { const sec = run.map((p, i) => { const a = run[Math.max(0, i - 1)], b = run[Math.min(run.length - 1, i + 1)], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy) || 1, nx = -dy / l, ny = dx / l, e = i === 0 || i === run.length - 1 ? 0.25 : 1, g = al * e, q = (w, h) => new V(p.x + nx * w, p.y + ny * w, p.z + s * h); return [q(an / 2, -0.0004), q(an * 0.27, g), q(-an * 0.27, g), q(-an / 2, -0.0004)]; }); for (let i = 0; i + 1 < sec.length; i++) for (let k = 0; k < 3; k++) { const [a, b, c, d] = [sec[i][k], sec[i + 1][k], sec[i + 1][k + 1], sec[i][k + 1]]; if (s > 0) quad(O, d, c, b, a); else quad(O, a, b, c, d); } } run = []; };
  for (const [x, y] of L) { const h = S(x, y, s); if (!h || h.nz < nz || (run.length && Math.abs(h.z - run[run.length - 1].z) > 0.0022)) { flush(); if (!h || h.nz < nz) continue; } run.push({ x, y, z: h.z }); } flush();
}
/** Pirámide pequeña (picado de agarre). */
function pico(O, S, x, y, s, r, al, dx = 1, dy = 0) { const h = S(x, y, s); if (!h || h.nz < 0.7) return; const c = [[dx, dy], [-dy, dx], [-dx, -dy], [dy, -dx]].map(([a, b]) => { const q = S(x + a * r, y + b * r, s); return q && Math.abs(q.z - h.z) < 0.0015 ? new V(x + a * r, y + b * r, q.z - s * 0.0001) : null; }); if (c.some((q) => !q)) return; const t = new V(x, y, h.z + s * al); for (let k = 0; k < 4; k++) if (s > 0) tri(O, c[k], c[(k + 1) % 4], t); else tri(O, c[(k + 1) % 4], c[k], t); }
/** Tornillo avellanado: aro, cabeza hundida y hueco hexagonal. */
export function tornillo(O, S, x, y, s, r) { const h = S(x, y, s); if (!h || h.nz < 0.8) return; for (const a of [0, 1.57, 3.14, 4.71]) { const q = S(x + Math.cos(a) * r, y + Math.sin(a) * r, s); if (!q || Math.abs(q.z - h.z) > 0.001) return; }
  const z = h.z, R = [[1, -0.0006], [1, 0.0005], [0.86, 0.0009], [0.5, 0.0009], [0.44, 0.0001], [0, 0.0001]], n = 12, P = (k, i) => { const a = (k / n) * Math.PI * 2, hx = i >= 3 && i < 5 ? 1 / Math.cos((((k % 2) + 0) * Math.PI) / 6) * 0.93 : 1; return new V(x + Math.cos(a) * r * R[i][0] * hx, y + Math.sin(a) * r * R[i][0] * hx, z + s * R[i][1]); };
  for (let i = 0; i + 1 < R.length; i++) for (let k = 0; k < n; k++) { const a = P(k, i), b = P(k + 1, i), c = P(k + 1, i + 1), d = P(k, i + 1); if (s > 0) quad(O, a, b, c, d); else quad(O, d, c, b, a); } }

/** Tallado por secciones de una empuñadura o cargador siguiendo su mapa. */
export function tallar(M, { exp = 2.7, lados = 22, dedos = 0, estrias = false, base = 0.0014, k = 1, cintura = 0 }) {
  const H = M.alto, ts = new Set(); for (let i = 0; i <= 14; i++) ts.add(i / 14); const g0 = 0.24, g1 = 0.8, pitch = (0.0052 * k) / H;
  if (estrias) for (let t = g0; t < g1; t += pitch) for (const q of [0, 0.3, 0.5, 0.8]) ts.add(t + q * pitch); if (dedos) for (let i = 0; i <= 24; i++) ts.add(lerp(0.18, 0.85, i / 24));
  const e = (0.0065 * k) / H; for (const q of [1 - e, 1 - e - 0.001, 1 - e * 1.12, 1 - e * 1.25, 1 - e * 0.25]) ts.add(q);
  const T = [...ts].sort((a, b) => a - b).filter((t, i, A) => !i || t - A[i - 1] > 4e-4), O = [], rows = T.map((t) => {
    const r = M.at(t), out = [], inBase = t > 1 - e * 1.02, surco = t > 1 - e * 1.3 && !inBase, w = 1 - cintura * Math.sin(Math.PI * clamp(t * 1.05, 0, 1)); const bev = t > 1 - e * 0.2 ? 0.0012 * k : 0;
    for (let i = 0; i < lados; i++) { const a = (i / lados) * Math.PI * 2 + 1e-4, ca = Math.cos(a), sa = Math.sin(a), u = Math.sign(ca) * Math.abs(ca) ** (2 / exp), v = Math.sign(sa) * Math.abs(sa) ** (2 / exp); let grow = inBase ? base * k - bev : surco ? -0.0008 * k : 0;
      const canto = clamp((Math.abs(u) - 0.72) / 0.2, 0, 1); if (estrias && !inBase && t > g0 && t < g1) { const f = (((t - g0) / pitch) % 1 + 1) % 1; if (f > 0.4 && f < 0.75) grow -= 0.0008 * k * canto; }
      if (dedos && u > 0 && t > 0.18 && t < 0.85) grow -= 0.0019 * k * u * (0.5 + 0.5 * Math.cos(((t - 0.18) / 0.67) * dedos * 2 * Math.PI)) * (0.4 + 0.6 * canto);
      const x = lerp(r.x0 - grow, r.x1 + grow, (u + 1) / 2), z = (r.z * w + grow) * v; out.push(new V(x, r.a + r.s * x, z)); } return out; });
  for (let i = 0; i + 1 < rows.length; i++) for (let j = 0; j < lados; j++) { const q = (j + 1) % lados; quad(O, rows[i][j], rows[i][q], rows[i + 1][q], rows[i + 1][j]); }
  for (const [R, up] of [[rows[0], true], [rows[rows.length - 1], false]]) { const c = R.reduce((s, p) => s.add(p), new V()).divideScalar(R.length); for (let j = 0; j < lados; j++) { const a = R[j], b = R[(j + 1) % lados]; if (up) tri(O, c, b, a); else tri(O, c, a, b); } }
  // (sentido hacia fuera)
  let vol = 0; for (let o = 0; o < O.length; o += 9) vol += O[o] * (O[o + 4] * O[o + 8] - O[o + 5] * O[o + 7]) - O[o + 1] * (O[o + 3] * O[o + 8] - O[o + 5] * O[o + 6]) + O[o + 2] * (O[o + 3] * O[o + 7] - O[o + 4] * O[o + 6]); if (vol < 0) for (let o = 0; o < O.length; o += 9) for (let q = 0; q < 3; q++) [O[o + 3 + q], O[o + 6 + q]] = [O[o + 6 + q], O[o + 3 + q]];
  return O;
}

/** Lo que queda de la pieza original por delante de lo tallado (guardamonte, disparador), recortado por su silueta. */
function sobrante(P, M, k) {
  const H = M.alto, top = M.b.hi[1], at = (x, y) => { let t = (top - y) / H; for (let i = 0; i < 3; i++) { const r = M.at(clamp(t, 0, 1)); t += (r.a + r.s * x - y) / H; } return M.at(clamp(t, 0, 1)); }, O = [];
  const clip = (g) => { for (let o = 0; o < P.length; o += 9) { const v = [0, 3, 6].map((q) => [P[o + q], P[o + q + 1], P[o + q + 2]]), d = v.map((q) => g(q[0], q[1])); if (Math.max(...d) < 0.0022 * k) continue; const L = []; for (let i = 0; i < 3; i++) { const j = (i + 1) % 3; if (d[i] >= 0) L.push(v[i]); if (d[i] < 0 !== d[j] < 0) { const t = d[i] / (d[i] - d[j]); L.push(v[i].map((q, c) => lerp(q, v[j][c], t))); } } for (let i = 1; i + 1 < L.length; i++) O.push(...L[0], ...L[i], ...L[i + 1]); } };
  // solo lo que sobresale de verdad: los restos de la cara vieja, no
  const R = []; for (const g of [(x, y) => x - at(x, y).x1 - 0.0012 * k]) { O.length = 0; clip(g); for (const c of trozos(O)) { let m = 0, up = -9; for (let i = 0; i < c.length; i += 3) { m = Math.max(m, g(c[i], c[i + 1])); up = Math.max(up, c[i + 1]); } if (m > 0.011 * k && up > top - H * 0.62) for (const v of c) R.push(v); } } return R;
}

/** Relieve de agarre sobre una empuñadura: `picado`, `estrias`, `espiga` o `punteado`; con marco y tornillos si caben. */
export function agarre(P, M, estilo, k, { marco = false, tornillos = 0, u0 = -0.66, u1 = 0.6, t0 = 0.24, t1 = 0.84 } = {}) {
  const O = [], S = lado(P), H = M.alto, W = M.ancho; let a = t0, b = t1; while (a < b && M.fake(a)) a += 0.02;
  for (const s of [1, -1]) {
    const tor = tornillos ? [a + 0.03, b - 0.03].slice(0, tornillos).map((t) => M.xy(t, (u0 + u1) / 2)) : []; const libre = (x, y) => tor.every((q) => Math.hypot(q[0] - x, q[1] - y) > 0.0062 * k);
    if (estilo === "estrias" || estilo === "espiga") { const n = Math.floor(((b - a) * H) / (0.0046 * k)); for (let i = 0; i <= n; i++) { const t = lerp(a, b, i / n), d = estilo === "espiga" ? (0.007 * k) / H : 0; const pts = [M.xy(t + d, u0), M.xy(t - d * 0.6, (u0 + u1) / 2), M.xy(t + d, u1)]; if (pts.every(([x, y]) => libre(x, y))) cordon(O, S, pts, s, 0.0025 * k, 0.0008 * k); } }
    else { const area = (b - a) * H * ((u1 - u0) / 2) * W, p = Math.max((estilo === "picado" ? 0.0032 : 0.0044) * k, Math.sqrt(area / 0.62 / (estilo === "picado" ? 240 : 170))), nt = Math.floor(((b - a) * H) / (p * 0.62)), nu = Math.floor((((u1 - u0) / 2) * W) / p); for (let i = 0; i <= nt; i++) for (let j = 0; j <= nu; j++) { const [x, y] = M.xy(lerp(a, b, i / nt), lerp(u0, u1, (j + (i % 2) / 2) / (nu + 0.5))); if (libre(x, y)) pico(O, S, x, y, s, p * (estilo === "picado" ? 0.5 : 0.34), (estilo === "picado" ? 0.0008 : 0.0007) * k); } }
    if (marco) { const m = 0.055, L = []; for (let i = 0; i <= 12; i++) L.push(M.xy(lerp(a - m * 0.7, b + m * 0.7, i / 12), u0 - 0.13)); for (let i = 1; i < 6; i++) L.push(M.xy(b + m * 0.7, lerp(u0 - 0.13, u1 + 0.13, i / 6))); for (let i = 12; i >= 0; i--) L.push(M.xy(lerp(a - m * 0.7, b + m * 0.7, i / 12), u1 + 0.13)); for (let i = 5; i >= 0; i--) L.push(M.xy(a - m * 0.7, lerp(u0 - 0.13, u1 + 0.13, i / 6))); cordon(O, S, L, s, 0.0018 * k, 0.0007 * k); }
    for (const q of tor) tornillo(O, S, q[0], q[1], s, 0.0042 * k);
  }
  return O;
}
/** Nervios de un cargador: `verticales`, `horizontales` o `rejilla`, con talón y agujeros de testigo. */
export function nervios(P, M, estilo, k) {
  const O = [], S = lado(P), H = M.alto, W = M.ancho, v = (t0, t1, u) => Array.from({ length: 10 }, (_, i) => M.xy(lerp(t0, t1, i / 9), u)), h = (t, u0, u1) => [M.xy(t, u0), M.xy(t, u1)];
  for (const s of [1, -1]) {
    if (estilo === "verticales") { const n = W > 0.05 ? 4 : 3; for (let i = 0; i < n; i++) cordon(O, S, v(0.36, 0.87, lerp(-0.62, 0.62, i / (n - 1))), s, 0.0034 * k, 0.0011 * k); cordon(O, S, h(0.3, -0.74, 0.74), s, 0.0026 * k, 0.0009 * k); }
    else if (estilo === "horizontales") { const n = Math.max(4, Math.round((H * 0.5) / (0.0105 * k))); for (let i = 0; i <= n; i++) cordon(O, S, h(lerp(0.38, 0.88, i / n), -0.74, 0.74), s, 0.0042 * k, 0.0011 * k); cordon(O, S, v(0.08, 0.32, -0.45), s, 0.0026 * k, 0.0008 * k); }
    else { for (const u of [-0.72, 0, 0.72]) cordon(O, S, v(0.4, 0.86, u), s, 0.003 * k, 0.001 * k); for (const t of [0.4, 0.55, 0.7, 0.86]) cordon(O, S, h(t, -0.72, 0.72), s, 0.003 * k, 0.001 * k); }
  }
  return O;
}

// ── Culatas nuevas ──
export const prisma = (poly, holes, z) => { const sh = poly.map((p) => new THREE.Vector2(...p)), H = holes.map((h) => h.map((p) => new THREE.Vector2(...p))); if (THREE.ShapeUtils.isClockWise(sh)) sh.reverse(); for (const h of H) if (!THREE.ShapeUtils.isClockWise(h)) h.reverse(); const all = [...sh, ...H.flat()], F = THREE.ShapeUtils.triangulateShape(sh, H), O = [], p = (q, s) => new V(q.x, q.y, s * z); for (const [a, b, c] of F) { tri(O, p(all[a], 1), p(all[b], 1), p(all[c], 1)); tri(O, p(all[a], -1), p(all[c], -1), p(all[b], -1)); } for (const L of [sh, ...H]) L.forEach((a, i) => { const b = L[(i + 1) % L.length]; quad(O, p(a, -1), p(b, -1), p(b, 1), p(a, 1)); }); return O; };
const tubo = (x0, x1, y, r, n = 18, z = 1) => { const O = [], R = (x, a) => new V(x, y + Math.sin(a) * r, Math.cos(a) * r * z); for (let i = 0; i < n; i++) { const a = (i / n) * 6.28318530718, b = ((i + 1) / n) * 6.28318530718; quad(O, R(x0, a), R(x1, a), R(x1, b), R(x0, b)); tri(O, new V(x0, y, 0), R(x0, a), R(x0, b)); tri(O, new V(x1, y, 0), R(x1, b), R(x1, a)); } return O; };
export const redondo = (poly, r) => { const O = [], n = poly.length; for (let i = 0; i < n; i++) { const a = poly[(i + n - 1) % n], p = poly[i], b = poly[(i + 1) % n], la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), d = Math.min(r, la * 0.4, lb * 0.4), A = [p[0] + ((a[0] - p[0]) / la) * d, p[1] + ((a[1] - p[1]) / la) * d], B = [p[0] + ((b[0] - p[0]) / lb) * d, p[1] + ((b[1] - p[1]) / lb) * d]; for (const t of [0, 0.33, 0.67, 1]) O.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * p[0] + t * t * B[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * p[1] + t * t * B[1]]); } return O; };
/**
 * Cargador de cantos definidos con el sitio, el ancho y la curva del original: arco de ancho constante, costados planos con
 * relieve y base a escuadra con el eje. (Copiar su contorno tal cual lo dejaba torcido o en cuña.)
 */
export function cargadorRecto(P, estilo, { recto = 0 } = {}) {
  const b = caja(P), n = 16, ex = (y) => { let a = 9, c = -9; for (let o = 0; o < P.length; o += 9) for (let e = 0; e < 3; e++) { const p = o + e * 3, q = o + ((e + 1) % 3) * 3; if (P[p + 1] < y === P[q + 1] < y) continue; const x = lerp(P[p], P[q], (y - P[p + 1]) / (P[q + 1] - P[p + 1])); a = Math.min(a, x); c = Math.max(c, x); } return c > a ? [a, c] : null; };
  if (b.s[1] < 0.03) return null;
  // Eje: arco (parábola) ajustado a los centros de los renglones limpios, sin la peana ni lo que queda dentro del pozo. Así el
  // cargador es siempre recto o de una sola curva, de ancho constante, aunque el original venga torcido o con dientes.
  const N = 40, Rg = []; for (let i = 0; i <= N; i++) { const t = clamp(i / N, 0.01, 0.99), e = ex(lerp(b.hi[1], b.lo[1], t)); if (e) Rg.push({ t, c: (e[0] + e[1]) / 2, w: e[1] - e[0] }); }
  const med = Rg.filter((r) => r.t > 0.3 && r.t < 0.85).map((r) => r.w).sort((x, y) => x - y); if (med.length < 6) return null; const wh = med[med.length >> 1]; let G = Rg.filter((r) => r.t > 0.22 && r.t < 0.88 && Math.abs(r.w - wh) < wh * 0.16); if (G.length < 6) G = Rg.filter((r) => r.t > 0.22 && r.t < 0.88);
  const ajusta = (g) => { let q = [0, 0, 0], W = g.map(() => 1); for (let it = 0; it < 6; it++) { const M3 = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; g.forEach((r, i) => { const f = [1, r.t, r.t * r.t]; for (let a = 0; a < 3; a++) { for (let c = 0; c < 3; c++) M3[a][c] += W[i] * f[a] * f[c]; M3[a][3] += W[i] * f[a] * r.c; } }); M3[2][2] += 0.02; for (let a = 0; a < 3; a++) { const d = M3[a][a] || 1e-9; for (let c = a; c < 4; c++) M3[a][c] /= d; for (let k = 0; k < 3; k++) if (k !== a) { const m = M3[k][a]; for (let c = a; c < 4; c++) M3[k][c] -= m * M3[a][c]; } } q = M3.map((r) => r[3]); W = g.map((r) => 1 / (0.0008 + Math.abs(r.c - q[0] - q[1] * r.t - q[2] * r.t * r.t))); } return q; };
  const q = ajusta(G), H = b.s[1]; if (Math.abs(q[2]) < 0.035 * H) { q[1] += q[2]; q[2] = 0; } q[2] = clamp(q[2] * (1 - recto), -0.35 * H, 0.35 * H);
  const eje = (t) => { const u = Math.max(t, 0.12); return [q[0] + q[1] * u + q[2] * u * u + (q[1] + 2 * q[2] * u) * (t - u), lerp(b.hi[1] - 0.0006, b.lo[1], t)]; }, dir = (t) => { const u = Math.max(t, 0.12), sx = (q[1] + 2 * q[2] * u) / H, m = Math.hypot(sx, 1); return [sx / m, -1 / m]; };
  const w = wh * -dir(0.55)[1]; if (w < 0.008) return null; const A = [], B = [], fin1 = 1 - (Math.abs(dir(1)[0]) * w * 0.5) / H, techo = b.hi[1] - 0.0004;
  // (por arriba se corta a la altura del original: esa parte va dentro del pozo)
  for (let i = 0; i <= n; i++) { const t = (i / n) * fin1, p = eje(t), d = dir(t), k = Math.min(1, t / 0.2); for (const [L, s] of [[A, -1], [B, 1]]) { const nx = -d[1], ny = d[0] * k; L.push([p[0] + (s * nx * w) / 2, Math.min(techo, p[1] + (s * ny * w) / 2)]); } }
  const at = (L, f) => { const q = f * n, i = clamp(Math.floor(q), 0, n - 1), t = q - i; return [lerp(L[i][0], L[i + 1][0], t), lerp(L[i][1], L[i + 1][1], t)]; }, M = (f, u) => { const p = at(A, f), q = at(B, f); return [lerp(p[0], q[0], u), lerp(p[1], q[1], u)]; };
  const S = lado(P), Zs = []; for (let i = 3; i < 14; i++) for (const s of [1, -1]) { const h = S(...M(i / n, 0.5), s); if (h) Zs.push(Math.abs(h.z)); } if (!Zs.length) return null; const z = Zs.sort((x, y) => x - y)[Zs.length >> 1], k = clamp(w / 0.055, 0.5, 1.7), O = [], D = [];
  const an = Math.min(0.13, (0.0045 * k) / w), ring = [[0, 0.42 * z], [an, z], [1 - an, z], [1, 0.42 * z], [1, -0.42 * z], [1 - an, -z], [an, -z], [0, -0.42 * z]], fin = 0.95, pt = (i, j) => { const [u, q] = ring[j % 8]; return new V(...M((i / n) * fin, u), q); };
  for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) quad(O, pt(i, j), pt(i, j + 1), pt(i + 1, j + 1), pt(i + 1, j)); for (const [i, inv] of [[0, 1], [n, 0]]) for (let j = 1; j < 7; j++) (inv ? tri(O, pt(i, 0), pt(i, j + 1), pt(i, j)) : tri(O, pt(i, 0), pt(i, j), pt(i, j + 1)));
  // resalte de cantos matados que sigue la curva
  const pad = (f0, f1, u0, u1, h) => { const m = Math.max(1, Math.round((f1 - f0) * 14)), dy = Math.min(0.0009 * k, h) / Math.hypot(b.s[1], 0.001), du = (0.0009 * k) / w; for (const s of [1, -1]) { const lo = (i, u) => new V(...M(lerp(f0, f1, i / m), u), s * (z - 0.0004)), hi = (i, u) => new V(...M(lerp(f0 + dy, f1 - dy, i / m), u === u0 ? u0 + du : u1 - du), s * (z + h)), Q = (a, c, d, e) => (s > 0 ? quad(D, a, c, d, e) : quad(D, e, d, c, a)); for (let i = 0; i < m; i++) { Q(hi(i, u0), hi(i + 1, u0), hi(i + 1, u1), hi(i, u1)); Q(lo(i, u0), lo(i + 1, u0), hi(i + 1, u0), hi(i, u0)); Q(hi(i, u1), hi(i + 1, u1), lo(i + 1, u1), lo(i, u1)); } Q(lo(0, u0), hi(0, u0), hi(0, u1), lo(0, u1)); Q(hi(m, u0), lo(m, u0), lo(m, u1), hi(m, u1)); } };
  const h = 0.0011 * Math.min(1.2, k + 0.2), a0 = 0.4, a1 = 0.9; if (estilo === "horizontales") { const c = Math.max(4, Math.round(((a1 - a0) * b.s[1]) / (0.0125 * Math.max(0.7, k)))); for (let i = 0; i < c; i++) { const f = lerp(a0, a1, i / c); pad(f, f + ((a1 - a0) / c) * 0.52, 0.2, 0.8, h); } }
  else if (estilo === "rejilla") for (let i = 0; i < 4; i++) for (const [u0, u1] of [[0.18, 0.47], [0.53, 0.82]]) { const f = lerp(a0, a1, i / 4); pad(f, f + ((a1 - a0) / 4) * 0.84, u0, u1, h); }
  else for (const u of w < 0.03 ? [0.5] : [0.27, 0.5, 0.73]) pad(a0 - 0.05, a1, u - 0.065, u + 0.065, h);
  // como los de verdad: cantos estampados a lo largo, lomo delante y nervio detrás, testigos de munición y base en dos piezas
  if (w > 0.03) for (const [u0, u1] of [[0.075, 0.115], [0.885, 0.925]]) pad(0.3, 0.915, u0, u1, h * 0.7);
  const lomo = (u, d, zz, f0, f1) => { const m = 14, du = d / w, P4 = (i, k) => { const f = lerp(f0, f1, i / m), e = i === 0 || i === m ? 0.25 : 1; return [new V(...M(f, u), zz), new V(...M(f, u + du * e), zz * 0.72), new V(...M(f, u + du * e), -zz * 0.72), new V(...M(f, u), -zz)][k]; }; for (let i = 0; i < m; i++) for (let k = 0; k < 3; k++) (d > 0 ? quad(D, P4(i, k), P4(i, k + 1), P4(i + 1, k + 1), P4(i + 1, k)) : quad(D, P4(i + 1, k), P4(i + 1, k + 1), P4(i, k + 1), P4(i, k))); };
  lomo(1, 0.0016 * k, z * 0.4, 0.26, 0.93); lomo(0, -0.0014 * k, z * 0.3, 0.26, 0.93);
  if (w > 0.034 && estilo !== "rejilla") for (let i = 0; i < 4; i++) for (const s of [1, -1]) tornillo(D, () => ({ z: s * z, nz: 1 }), ...M(0.46 + i * 0.125, 0.152), s, 0.0021 * Math.min(1.1, k));
  { const f0 = 0.925 - 0.006 / H, f1 = 0.94, C = prisma(redondo([M(f0, -0.012), M(f0, 1.012), M(f1, 1.02), M(f1, -0.02)], 0.0008), [], z + 0.0007 * k); for (const v of C) D.push(v); }
  const hp = Math.min(0.012, H * 0.075) / H, vl = 0.0022 / w, pie = prisma(redondo([M(1 - hp, -vl), M(1 - hp, 1 + vl * 1.8), M(1 - hp * 0.35, 1 + vl * 2.4), M(1, 1 + vl * 1.4), M(1, -vl)], 0.0014), [], z + 0.0014 * k);
  return { O, D, pie, z };
}

/** Culata del tamaño de la original. `j` = hueco de la junta delantera [y0, y1, z]. */
export function culata(b, j, estilo) {
  const [x0, x1] = [b.lo[0], b.hi[0]], L = x1 - x0, y0 = b.lo[1], y1 = b.hi[1], H = y1 - y0, z = clamp(Math.max(Math.abs(b.lo[2]), b.hi[2]), 0.012, 0.03), k = clamp(H / 0.11, 0.7, 1.6), cj = (j[0] + j[1]) / 2, hj = Math.min((j[1] - j[0]) / 2, 0.024 * k), pad = Math.min(0.016 * k, L * 0.16), X = (f) => lerp(x0 + pad, x1, f), top = Math.min(y1 - 0.004 * k, cj + hj), solid = [], fino = [];
  const S = (P, max = 0.003) => solid.push([P, max]);
  // cantonera de goma: placa redondeada con estrías
  { const n = 26, O = [], prof = [[pad * 1.2, 0.8], [pad * 0.98, 0.94], [pad * 0.62, 0.94], [pad * 0.58, 0.86], [pad * 0.46, 0.86], [pad * 0.42, 1], [pad * 0.14, 0.99], [0, 0.9]], el = (f, a) => { const c = Math.cos(a), s = Math.sin(a), e = 2 / 3.4; return [(y0 + y1) / 2 + Math.sign(s) * Math.abs(s) ** e * (H / 2) * (1 - (1 - f) * 0.35), Math.sign(c) * Math.abs(c) ** e * z * 0.97 * f]; }; const R = prof.map(([x, f]) => Array.from({ length: n }, (_, i) => { const [y, zz] = el(f, (i / n) * 6.28318530718); return new V(x0 + x, y, zz); })); for (let i = 0; i + 1 < R.length; i++) for (let q = 0; q < n; q++) quad(O, R[i][q], R[i][(q + 1) % n], R[i + 1][(q + 1) % n], R[i + 1][q]); const e = R[R.length - 1], c = new V(x0, (y0 + y1) / 2, 0); for (let q = 0; q < n; q++) tri(O, c, e[q], e[(q + 1) % n]); const m = Math.floor(H / (0.0085 * k)); for (let i = 1; i < m; i++) { const y = lerp(y0, y1, i / m), w = z * 0.62 * Math.sqrt(Math.max(0.2, 1 - ((2 * i) / m - 1) ** 6)); O.push(...biselar(prisma([[x0 - 0.0012 * k, y - 0.0014 * k], [x0 + 0.003, y - 0.0014 * k], [x0 + 0.003, y + 0.0014 * k], [x0 - 0.0012 * k, y + 0.0014 * k]], [], w), { desb: false }).P); } fino.push([O, 45]); }
  if (estilo === "tubo" && L > H * 0.9) {
    const r = Math.min(hj, 0.017 * k), yt = Math.min(cj, y1 - r - 0.006 * k), xb = X(0.62);
    fino.push([[...tubo(X(0.1), x1, yt, r), ...tubo(xb, xb + 0.006 * k, yt, r * 1.16), ...tubo(x1 - 0.007 * k, x1, yt, r * 1.22), ...tubo(x1 - 0.014 * k, x1 - 0.01 * k, yt, r * 1.12)], 45]);
    const yb = yt - r * 0.75; S(prisma(redondo([[X(0), y1 - 0.002 * k], [X(0.1), y1], [X(0.55), y1 - 0.001 * k], [xb, yt + r * 0.9], [xb, yb - r * 0.5], [X(0.42), yb - r * 1.1], [X(0.16), y0 + H * 0.06], [X(0), y0 + 0.003 * k]], 0.005 * k), [redondo([[X(0.09), yb - r * 0.55], [X(0.4), yb - r * 0.55], [X(0.15), y0 + H * 0.24], [X(0.09), y0 + H * 0.24]], 0.004 * k)], z * 0.78));
    S(prisma(redondo([[X(0.02), y1 - H * 0.16], [X(0.52), y1 - H * 0.16], [X(0.56), yt], [X(0.52), yb + 0.001], [X(0.02), yb + 0.001]], 0.004 * k), [], z * 0.94), 0.0034);
    S(prisma([[X(0.36), yb - r * 0.4], [X(0.58), yb - r * 0.4], [X(0.55), yb - r * 1.5], [X(0.42), yb - r * 1.5]], [], z * 0.42));
  } else if (estilo === "esqueleto" && L > H * 0.75) {
    const h = Math.max(hj * 1.5, 0.016 * k), yt = Math.min(y1, cj + hj), yb = Math.max(y0, cj - hj); const g = Math.min(0.018 * k, H * 0.2);
    S(prisma(redondo([[X(0), y1], [X(0.3), y1], [X(0.62), yt], [x1, yt], [x1, yb], [X(0.7), yb], [X(0.3), y0 + 0.002], [X(0), y0]], 0.006 * k), [redondo([[X(0) + g * 0.8, y1 - g * 1.5], [X(0.3), y1 - g * 1.5], [X(0.6), yt - h * 0.8], [X(0.6), Math.max(yb + 0.003, yt - h * 1.3)], [X(0.28), y0 + g * 0.9], [X(0) + g * 0.8, y0 + g * 0.9]], 0.006 * k)], z * 0.72));
    S(prisma(redondo([[X(0.03), y1 + 0.001 * k], [X(0.06), y1 + 0.005 * k], [X(0.42), y1 + 0.005 * k], [X(0.5), y1 - H * 0.05], [X(0.46), y1 - g], [X(0.03), y1 - g]], 0.004 * k), [], z * 0.92), 0.004);
    fino.push([[...tubo(x1 - 0.008 * k, x1, cj, Math.min(hj * 1.02, (yt - yb) / 2 + 0.001), 20, clamp(j[2] / Math.max(hj, 0.004), 0.6, 1.3))], 45]);
  } else if (estilo === "hoja" && L > H * 0.75) {
    // hoja: viga en cuña con carrillera escalonada, tirante quebrado y dos ventanas inclinadas
    const g = Math.min(0.02 * k, H * 0.2), yt = Math.min(y1, cj + hj), yb = Math.max(y0, cj - hj);
    S(prisma(redondo([[X(0), y1], [X(0.52), y1 - H * 0.02], [X(0.6), yt], [x1, yt], [x1, yb], [X(0.8), yb - H * 0.02], [X(0.5), yb - H * 0.14], [X(0.36), y0 + H * 0.05], [X(0.12), y0], [X(0), y0]], 0.004 * k), [redondo([[X(0.12), y1 - g * 1.9], [X(0.34), y1 - g * 1.9], [X(0.25), y0 + g], [X(0.12), y0 + g]], 0.004 * k), redondo([[X(0.41), y1 - g * 1.9], [X(0.62), y1 - g * 1.9], [X(0.56), yb - H * 0.02], [X(0.37), y0 + H * 0.24]], 0.004 * k)], z * 0.74));
    S(prisma(redondo([[X(0.05), y1 + 0.003 * k], [X(0.36), y1 + 0.006 * k], [X(0.44), y1 - H * 0.03], [X(0.5), y1 - g * 1.2], [X(0.05), y1 - g * 1.2]], 0.003 * k), [], z * 0.96), 0.003);
    S(prisma([[X(0.62), Math.min(cj, yt - 0.004) + 0.003 * k], [X(0.94), Math.min(cj, yt - 0.004) + 0.003 * k], [X(0.9), Math.max(cj - 0.007 * k, yb + 0.002)], [X(0.66), Math.max(cj - 0.007 * k, yb + 0.002)]], [], z * 0.86), 0.0014);
  } else if (estilo === "cuna" && L > H * 0.75) {
    // cuna: agujero para el pulgar, lomo recto y panza facetada
    const yt = Math.min(y1, cj + hj), yb = Math.max(y0, cj - hj);
    S(prisma(redondo([[X(0), y1 - 0.001], [X(0.62), y1 - H * 0.02], [X(0.72), yt], [x1, yt], [x1, yb], [X(0.74), yb - H * 0.03], [X(0.62), y0 + H * 0.2], [X(0.4), y0 + H * 0.12], [X(0.22), y0], [X(0), y0]], 0.006 * k), [redondo([[X(0.46), cj + hj * 0.2], [X(0.66), cj + hj * 0.1], [X(0.68), cj - hj * 0.5], [X(0.58), y0 + H * 0.34], [X(0.44), y0 + H * 0.3]], 0.008 * k)], z * 0.8), 0.004);
    S(prisma(redondo([[X(0.08), y1 - H * 0.2], [X(0.38), y1 - H * 0.2], [X(0.34), y0 + H * 0.16], [X(0.2), y0 + H * 0.12], [X(0.08), y0 + H * 0.12]], 0.004 * k), [redondo([[X(0.14), y1 - H * 0.32], [X(0.31), y1 - H * 0.32], [X(0.28), y0 + H * 0.3], [X(0.14), y0 + H * 0.24]], 0.003 * k)], z * 0.8 + 0.002 * k), 0.0016);
    S(prisma(redondo([[X(0.05), y1 + 0.004 * k], [X(0.42), y1 + 0.004 * k], [X(0.47), y1 - H * 0.12], [X(0.05), y1 - H * 0.12]], 0.004 * k), [], z * 0.95), 0.004);
  } else {
    // maciza corta: cuerpo, carrillera y refuerzos
    const w = z * 0.9; S(prisma(redondo([[X(0), y1 - 0.002 * k], [X(0.35), y1], [X(0.8), Math.max(top, y1 - H * 0.2)], [x1, j[1]], [x1, j[0]], ...(j[0] < y0 + H * 0.2 ? [[X(0.4), y0 + H * 0.03]] : [[X(0.75), j[0] - H * 0.06], [X(0.34), y0 + H * 0.05]]), [X(0), y0]], 0.006 * k), [], w), 0.0045);
    S(prisma(redondo([[X(0.04), y1 + 0.002 * k], [X(0.1), y1 + 0.004 * k], [X(0.6), y1 + 0.002 * k], [X(0.68), y1 - H * 0.12], [X(0.62), y1 - H * 0.26], [X(0.04), y1 - H * 0.26]], 0.005 * k), [], z * 1.0), 0.004);
    S(prisma(redondo([[X(0.12), y0 + H * 0.16], [X(0.32), y0 + H * 0.16], [X(0.62), cj - H * 0.1], [X(0.62), cj + H * 0.04], [X(0.12), cj + H * 0.04]], 0.006 * k), [redondo([[X(0.2), y0 + H * 0.26], [X(0.31), y0 + H * 0.26], [X(0.5), cj - H * 0.08], [X(0.5), cj - H * 0.04], [X(0.2), cj - H * 0.04]], 0.004 * k)], w + 0.0022 * k), 0.0018);
  }
  const P = [], N = []; for (const [q, max] of solid) { const r = biselar(q, { max, desb: false }); for (const v of r.P) P.push(v); for (const v of r.N) N.push(v); } for (const [q, a] of fino) { const n = normales(q, a); for (const v of q) P.push(v); for (const v of n) N.push(v); }
  // tornillos y anilla de correa sobre el resultado
  const SL = lado(P), O = []; for (const s of [1, -1]) { tornillo(O, SL, X(0.5), cj, s, 0.004 * k); tornillo(O, SL, X(0.1), y1 - H * 0.12, s, 0.0046 * k); tornillo(O, SL, X(0.44), y1 - H * 0.12, s, 0.0032 * k); if (estilo !== "tubo") tornillo(O, SL, x1 - 0.013 * k, cj, s, 0.0036 * k); }
  for (const v of O) P.push(v); for (const v of normales(O, 35)) N.push(v); return { P, N };
}

/** Relieve en una culata que se queda: estrías en la trasera, panel hundido entre cordones y tornillos. */
function vestir(P, k, r) {
  const b = caja(P), O = [], S = lado(P), X = (f) => lerp(b.lo[0], b.hi[0], f), col = (x) => { let lo = 9, hi = -9; for (let i = 1; i < 60; i++) { const y = lerp(b.lo[1], b.hi[1], i / 60), h = S(x, y, 1); if (h && h.nz > 0.6) { lo = Math.min(lo, y); hi = Math.max(hi, y); } } return hi > lo ? [lo, hi] : null; };
  for (const s of [1, -1]) {
    const c0 = col(X(0.045)); if (c0) { const h = c0[1] - c0[0], n = Math.floor(h / (0.007 * k)); for (let i = 1; i < n; i++) { const y = lerp(c0[0], c0[1], i / n); cordon(O, S, [[X(0) + 0.0015, y], [X(0) + Math.min(0.012 * k, b.s[0] * 0.09), y]], s, 0.0026 * k, 0.0008 * k, { paso: 0.004, nz: 0.6 }); } }
    const E = [0.16, 0.24, 0.32, 0.4, 0.48, 0.56, 0.62].map((f) => [X(f), col(X(f))]).filter((e) => e[1] && e[1][1] - e[1][0] > 0.022 * k); if (E.length > 3) { const up = E.map(([x, c]) => [x, lerp(c[0], c[1], 0.76)]), dn = E.map(([x, c]) => [x, lerp(c[0], c[1], 0.24)]); cordon(O, S, [...up, ...dn.reverse(), up[0]], s, 0.0022 * k, 0.0008 * k, { nz: 0.6 }); if (r > 0.5) for (const f of [0.38, 0.5, 0.62]) cordon(O, S, E.slice(1, -1).map(([x, c]) => [x, lerp(c[0], c[1], f)]), s, 0.003 * k, 0.0008 * k, { nz: 0.6 }); }
    for (const f of [0.1, 0.8]) { const c = col(X(f)); if (c) tornillo(O, S, X(f), (c[0] + c[1]) / 2, s, 0.0042 * k); }
  }
  return O;
}

/** Parte de la superficie lateral que mira justo hacia arriba, abajo o a los lados: cerca de 1 en una barra cuadrada. */
const plano = (P) => { let a = 0, f = 0; for (let o = 0; o < P.length; o += 9) { const n = new V(P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]).cross(new V(P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2])), l = Math.hypot(n.y, n.z); a += l; if (Math.max(Math.abs(n.y), Math.abs(n.z)) > l * 0.995) f += l; } return a ? f / a : 0; };
/** Cañón cuadrado → torneado: misma longitud y mismos escalones, con ánima y unas ranuras en el tramo largo. */
function tornear(P, k = 1) {
  const b = caja(P), cy = (b.lo[1] + b.hi[1]) / 2, xs = [...new Set(P.filter((_, i) => i % 3 === 0).map((x) => Math.round(x * 2e3) / 2e3))].sort((p, q) => p - q), rad = (x) => { let m = 0, z = 0; for (let o = 0; o < P.length; o += 9) for (let e = 0; e < 3; e++) { const p = o + e * 3, q = o + ((e + 1) % 3) * 3; if (P[p] < x === P[q] < x) continue; const t = (x - P[p]) / (P[q] - P[p]); m = Math.max(m, Math.abs(lerp(P[p + 1], P[q + 1], t) - cy)); z = Math.max(z, Math.abs(lerp(P[p + 2], P[q + 2], t))); } return Math.min(m, z) || Math.max(m, z); };
  const largo = Math.max(...xs.slice(1).map((x, i) => x - xs[i])), R = [], put = (x, y) => { if (y > 0) R.push([x, y]); }, c = 0.0009 * k; for (let i = 0; i + 1 < xs.length; i++) { const l = xs[i + 1] - xs[i]; if (l < 0.0012) continue; const a = rad(xs[i] + l * 0.1), d = rad(xs[i + 1] - l * 0.1); put(xs[i], a - c); put(xs[i] + Math.min(c, l * 0.2), a); if (l > 0.03 && l === largo) for (let q = 0; q < 4; q++) { const x = xs[i + 1] - 0.007 - q * 0.0042, y = lerp(a, d, (x - xs[i]) / l); put(x - 0.0013, y); } const n = R.length; put(xs[i + 1] - Math.min(c, l * 0.2), d); put(xs[i + 1], d - c); if (l > 0.03 && l === largo) { const G = R.splice(n - 4, 4).sort((p, q) => p[0] - q[0]); const g = []; for (const [x, y] of G) g.push([x, y], [x + 0.0003, y - 0.0009 * k], [x + 0.0015, y - 0.0009 * k], [x + 0.0018, y]); R.splice(n - 4, 0, ...g); } }
  if (R.length < 2) return P; const e = R[R.length - 1]; R.push([e[0], e[1] * 0.62], [e[0] - 0.0012, e[1] * 0.52], [e[0] - 0.014, e[1] * 0.5]); R.unshift([R[0][0], 0]); R.push([e[0] - 0.014, 0]);
  const n = 20, O = [], V3 = ([x, y], i) => { const a = (i / n) * 6.28318530718; return new V(x, cy + Math.sin(a) * y, Math.cos(a) * y); }; for (let i = 0; i + 1 < R.length; i++) for (let j = 0; j < n; j++) { const [a, d, g, h] = [V3(R[i], j), V3(R[i + 1], j), V3(R[i + 1], j + 1), V3(R[i], j + 1)]; if (R[i + 1][1] > 0) tri(O, a, d, g); if (R[i][1] > 0) tri(O, a, g, h); } return O;
}

const juego = (s) => new Set(s.split(" "));
// Bloques: se tallan de nuevo
const MANGO = juego("x-k-mauler-b x-fusil-1 x-fusil-2 x-fusil-3 x-fusil-4 x-fusil-7 x-subfusil-1 x-subfusil-2 x-subfusil-3 x-subfusil-4 x-subfusil-5 x-subfusil-6 x-subfusil-8 x-subfusil-9 x-subfusil-10 x-sniper-0 x-sniper-2 x-pistol-4 x-pistol-5 x-pistol-6 x-p2-dv-762 x-p4-smg-s x-p5-lpm1 x-p5-lpm4 x-p2-ls-556 x-arx-160 x-lib-em-madera x-lib-em-recta x-lib-em-ergonomica x-k-harrow-60 x-shotgun-2");
// Ya tienen relieve propio o no son una empuñadura
const MANGO_NO = juego("x-fusil-6 x-rev-h x-ar70 x-lev-12 x-sniper-1 x-k-negev-b x-k-tidal-12 x-p4-vector w-uzi w-vector x-lib5-ep-kit-2 x-lib5-ep-kit-3 x-lib5-ep-kit-4 x-p6-gseries x-k-helvet-5 x-tar-21 x-shotgun-1 x-fusil-5 x-subfusil-7 x-smg-w x-p4-m2 w-l115 w-m60");
const CARGADOR = juego("x-tar-21 w-g36 w-vss w-ak47 w-xm8 w-f2000 w-famas w-m16a4 w-scarh w-mp5k w-vector w-uzi x-p4-smg-s x-fusil-2 x-p2-dv-762 x-p2-rd-556 x-p2-vk-45 x-p2-sg-226 x-smg-w x-subfusil-1 x-subfusil-5 x-subfusil-6 x-subfusil-9 x-pistol-1 x-pistol-2 x-pistol-3 x-pistol-5 x-pistol-6 x-ak12 x-arx-160 x-p4-vector x-mp9");
const CARGADOR_RELIEVE = juego("w-l115 w-barrett x-p4-m24 x-k-anvil-50 x-p6-fx05 x-p4-lvoa-c x-p4-evo3 x-k-albion-m x-p6-gseries x-p4-g36c x-k-helvet-5");
const CULATA = { "x-fusil-1": "tubo", "x-subfusil-1": "esqueleto", "x-subfusil-2": "tubo", "x-subfusil-4": "maciza", "x-subfusil-5": "tubo", "x-subfusil-6": "maciza", "x-subfusil-7": "maciza", "x-subfusil-8": "tubo", "x-subfusil-9": "maciza", "x-subfusil-10": "tubo", "x-shotgun-2": "maciza", "x-fusil-4": "maciza", "x-fusil-5": "maciza", "x-fusil-7": "maciza", "x-sniper-1": "maciza", "x-p5-lpm1": "tubo", "w-xm8": "tubo", "w-aa12": "maciza", "x-tar-21": "maciza", "x-subfusil-3": "esqueleto", "x-lib-cu-polimero-ajustable": "tubo", "x-lib-cu-plegable-gruesa": "esqueleto" };
const CANON = juego("x-fusil-3 x-subfusil-1 x-subfusil-2 x-subfusil-4 x-subfusil-6 x-subfusil-7 x-subfusil-8 x-subfusil-10 x-sniper-2");
const VESTIR = juego("x-lib-cu-maciza-recta x-lib-cu-maciza-a2 w-m16a4 x-p4-m249 x-p4-m2 x-p5-mg4hk x-p2-ls-556 x-p4-sr25 x-k-harrow-60 x-lib-cu-polimero-carrillera x-arx-160 x-k-krone-5f x-k-pioneer-4 x-k-laker-7 x-p2-rd-556 x-k-drava-76 x-shotgun-1 x-p4-m24 x-k-bastion-l x-ar70 w-ak47 x-p5-rpd x-p4-ssg69 x-lib-cu-madera-montecarlo x-lib-cu-madera-clasica x-lev-12 x-k-volkov-30 x-k-volkov-k x-k-valdern-12 x-k-ranger-21 x-p4-mosin");

/**
 * Pieza `role` del arma `w`: devuelve `{ base, hecho }`: `base` es lo que queda por biselar y `hecho` lo ya terminado {P, N}.
 */
export function rehacer(w, role, P, cargador) {
  const x = pieza(w, role, P), v = variar(w, role, P, cargador); if (v) { for (const q of v.P) x.hecho.P.push(q); for (const q of v.N) x.hecho.N.push(q); x.nota = `${x.nota ?? ""} +${v.nota}`; } return x;
}
function pieza(w, role, P) {
  const id = w.id, r = semilla(id + role), hecho = { P: [], N: [] }, add = (Q, a = 35) => { for (const v of Q) hecho.P.push(v); for (const v of normales(Q, a)) hecho.N.push(v); };
  if (id === "x-k-valdern-s" && role === "front") P = trozos(P).filter((c) => c.length > 9).flat(); // (triángulo suelto de 18 cm)
  if (id === "x-p4-m200" && role === "receiver") add([...tubo(-0.475, -0.39, 0.066, 0.021, 20), ...tubo(-0.418, -0.408, 0.066, 0.025, 20)], 45); // tubo de la culata: había un hueco
  if (role === "grip" && !MANGO_NO.has(id)) {
    const C = trozos(P).map((p) => ({ p, b: caja(p) })), B = caja(P); C.sort((a, b) => b.b.s[1] * b.b.s[0] * b.b.s[2] - a.b.s[1] * a.b.s[0] * a.b.s[2]); const h = C.find((c) => c.b.s[1] > B.s[1] * 0.55 && c.b.s[2] > B.s[2] * 0.4) ?? C[0]; const M = mapa(h.p, { suave: MANGO.has(id) ? 2 : 1 }); if (!M) return { base: P, hecho, nota: "sin mapa" };
    const k = clamp(M.ancho / 0.042, 0.75, 2.2), pistola = /pistol|revolver/.test(w.type ?? ""), e = ["picado", "estrias", "punteado", "espiga"][Math.floor(r() * (pistola ? 3 : 4))];
    if (MANGO.has(id)) { const Q = tallar(M, { exp: 2.6 + r() * 0.5, dedos: r() < 0.55 ? 3 : 0, estrias: r() < 0.6, k, cintura: 0.06 }); add(Q, 42); add(agarre(Q, M, e, k, { marco: r() < 0.5, tornillos: r() < 0.6 ? 2 : 1, u0: -0.6, u1: 0.55 })); const resto = C.filter((c) => c !== h && !(c.b.hi[0] < h.b.hi[0] + 0.006 && c.b.hi[1] < h.b.hi[1] - M.alto * 0.12)); return { base: resto.flatMap((c) => c.p).concat(sobrante(h.p, M, k)), hecho, nota: "tallada" }; }
    add(agarre(P, M, e, k, { marco: pistola && r() < 0.6, tornillos: 1 + Math.floor(r() * 2) })); return { base: P, hecho, nota: "relieve " + e };
  }
  const carg = ICONO[id]?.cargador; if (role === "magazine" && (carg || CARGADOR.has(id) || CARGADOR_RELIEVE.has(id))) {
    const C = trozos(P).map((p) => ({ p, b: caja(p) })).sort((a, b) => b.b.s[1] * b.b.s[0] - a.b.s[1] * a.b.s[0]), h = C[0], M = mapa(h.p, { suave: 1, recto: carg ? 0.45 : 0 }); if (!M) return { base: P, hecho, nota: "sin mapa" }; const k = clamp(M.ancho / 0.05, 0.6, 1.8), chico = M.ancho < 0.034, e = carg ?? (chico ? "verticales" : ["verticales", "horizontales", "rejilla"][Math.floor(r() * 3)]);
    if (carg || CARGADOR.has(id)) {
      const K = cargadorRecto(h.p, e, { recto: carg ? 0.3 : 0 }); if (!K) return { base: P, hecho, nota: "sin silueta" };
      for (const [q, max] of [[K.O, 0.001], [K.pie, 0.0013]]) { const g = biselar(q, { max, desb: false, min: 0.002 }); for (const v of g.P) hecho.P.push(v); for (const v of g.N) hecho.N.push(v); } add(K.D, 25);
      const resto = C.slice(1).filter((c) => !(c.b.hi[1] < h.b.lo[1] + M.alto * 0.4 && c.b.s[1] < M.alto * 0.25)); return { base: resto.flatMap((c) => c.p), hecho, nota: "cargador " + e };
    }
    add(nervios(P, M, e, k)); return { base: P, hecho, nota: "nervios " + e };
  }
  if (role === "front" && CANON.has(id)) {
    const [, my] = w.sockets.muzzle.pos, base = []; let n = 0; for (const c of trozos(P)) { const b = caja(c); if (Math.abs((b.lo[1] + b.hi[1]) / 2 - my) < 0.006 && b.s[0] > 0.02 && Math.max(b.s[1], b.s[2]) < 0.05 && b.s[1] / b.s[2] > 0.6 && b.s[1] / b.s[2] < 1.6 && b.s[0] > b.s[1] * 0.9 && plano(c) > 0.55) { add(tornear(c), 38); n++; } else for (const v of c) base.push(v); }
    return { base, hecho, nota: `torneado ${n}` };
  }
  if (role === "stock") { // astillas sueltas, lejos de todo
    const roza = (a, b) => { const st = Math.max(3, Math.ceil(b.length / 6000) * 3); for (let i = 0; i < a.length; i += 9) for (let j = 0; j < b.length; j += st) if (Math.abs(a[i] - b[j]) < 0.012 && Math.abs(a[i + 1] - b[j + 1]) < 0.012 && Math.abs(a[i + 2] - b[j + 2]) < 0.012) return true; return false; };
    const C = trozos(P).map((p) => ({ p, b: caja(p) })), far = (a, b) => Math.hypot(...[0, 1, 2].map((i) => Math.max(0, a.lo[i] - b.hi[i], b.lo[i] - a.hi[i]))), big = Math.max(...C.map((c) => c.b.s[0] * c.b.s[1])); const K = C.filter((c) => c.b.s[0] * c.b.s[1] > big * 0.2 || C.some((q) => q !== c && q.b.s[0] * q.b.s[1] > big * 0.02 && far(c.b, q.b) < 0.006 && roza(c.p, q.p))); if (K.length < C.length) P = K.flatMap((c) => c.p);
  }
  const cul = ICONO[id]?.culata ?? CULATA[id]; if (role === "stock" && cul) {
    const b = caja(P), cut = b.hi[0] - Math.min(0.012, b.s[0] * 0.08); let lo = 9, hi = -9, z = 0; for (let o = 0; o < P.length; o += 9) for (let e = 0; e < 3; e++) { const p = o + e * 3, q = o + ((e + 1) % 3) * 3; if (P[p] < cut === P[q] < cut) continue; const t = (cut - P[p]) / (P[q] - P[p]), y = lerp(P[p + 1], P[q + 1], t); lo = Math.min(lo, y); hi = Math.max(hi, y); z = Math.max(z, Math.abs(lerp(P[p + 2], P[q + 2], t))); }
    if (hi < lo) return { base: P, hecho, nota: "sin junta" }; const q = culata(b, [lo, hi, z], cul); return { base: [], hecho: q, nota: "culata " + cul };
  }
  if (role === "stock" && VESTIR.has(id)) { const b = caja(P); add(vestir(P, clamp(b.s[1] / 0.11, 0.75, 1.8), r())); return { base: P, hecho, nota: "vestida" }; }
  return { base: P, hecho };
}
