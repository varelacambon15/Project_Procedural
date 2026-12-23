// Herrajes de un cajón (ventana de expulsión con su cerrojo, palanca de montar, selector, pasadores, botones y rejillas),
// apoyados en la superficie real del modelo: cada pieza se asienta en el plano que tiene debajo. Metros, +X boca, +Z derecha.
import * as THREE from "three";
import { tri } from "./empunadura.mjs";

/** Superficie lateral de una pieza: (x, y, lado) → { z, dx, dy } del plano exterior, o null si ahí no hay nada. */
export function flanco(p) {
  const V = (i) => new THREE.Vector3(p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2]), T = []; for (let t = 0; t < p.idx.length; t += 3) T.push([V(p.idx[t]), V(p.idx[t + 1]), V(p.idx[t + 2])]);
  const ray = new THREE.Ray(), h = new THREE.Vector3(), uno = (x, y, s) => { ray.origin.set(x, y, s); ray.direction.set(0, 0, -s); let z = null; for (const [a, b, c] of T) if (x >= Math.min(a.x, b.x, c.x) - 1e-6 && x <= Math.max(a.x, b.x, c.x) + 1e-6 && y >= Math.min(a.y, b.y, c.y) - 1e-6 && y <= Math.max(a.y, b.y, c.y) + 1e-6 && ray.intersectTriangle(a, b, c, false, h) && (z === null || h.z * s > z * s)) z = h.z; return z; };
  // (el plano se ajusta por mínimos cuadrados a una rejilla de 5 × 5 y se sube hasta no enterrar ningún punto)
  return (x0, x1, y0, y1, s) => { const M = []; for (let i = 0; i < 5; i++) for (let j = 0; j < 5; j++) { const x = x0 + ((x1 - x0) * i) / 4, y = y0 + ((y1 - y0) * j) / 4, z = uno(x, y, s); if (z !== null) M.push([x, y, z]); }
    if (M.length < 6) return null; const n = M.length, m = [0, 1, 2].map((k) => M.reduce((a, q) => a + q[k], 0) / n); let xx = 0, yy = 0, xz = 0, yz = 0; for (const q of M) { const a = q[0] - m[0], b = q[1] - m[1], c = q[2] - m[2]; xx += a * a; yy += b * b; xz += a * c; yz += b * c; }
    const dx = xx > 1e-12 ? xz / xx : 0, dy = yy > 1e-12 ? yz / yy : 0; let sube = -9; for (const q of M) sube = Math.max(sube, s * (q[2] - (m[2] + dx * (q[0] - m[0]) + dy * (q[1] - m[1])))); return (x, y) => m[2] + dx * (x - m[0]) + dy * (y - m[1]) + s * Math.min(sube, 0.0025); };
}
/** Placa de contorno convexo (x, y) sobre el plano `Z`, de alto `h` hacia fuera, con canto matado `ch`. */
export function placa(g, poly, Z, s, h, c, ch = 0.0005, hundida = 0.004) {
  const n = poly.length, m = [0, 1].map((k) => poly.reduce((a, q) => a + q[k], 0) / n), R = Math.min(...poly.map((q) => Math.hypot(q[0] - m[0], q[1] - m[1]))), f = 1 - Math.min(0.5, ch / R), A = poly.map(([x, y]) => [x, y, Z(x, y) - s * hundida]), B = poly.map(([x, y]) => [x, y, Z(x, y) + s * (h - ch)]), C = poly.map(([x, y]) => { const u = m[0] + (x - m[0]) * f, v = m[1] + (y - m[1]) * f; return [u, v, Z(u, v) + s * h]; });
  const cara = (d, v) => { const e = [0, 1, 2].map((k) => v[1][k] - v[0][k]), q = [0, 1, 2].map((k) => v[2][k] - v[0][k]), N = [e[1] * q[2] - e[2] * q[1], e[2] * q[0] - e[0] * q[2], e[0] * q[1] - e[1] * q[0]], l = Math.hypot(...N) || 1, o = N[0] * d[0] + N[1] * d[1] + N[2] * d[2] >= 0 ? 1 / l : -1 / l, M = N.map((k) => k * o); for (let i = 1; i + 1 < v.length; i++) tri(g, [v[0], v[i], v[i + 1]], [M, M, M], c); };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, d = [(poly[i][0] + poly[j][0]) / 2 - m[0], (poly[i][1] + poly[j][1]) / 2 - m[1], 0]; cara(d, [A[i], A[j], B[j], B[i]]); cara([d[0], d[1], s * Math.hypot(d[0], d[1])], [B[i], B[j], C[j], C[i]]); } cara([0, 0, s], C);
}
export const rect = (x0, x1, y0, y1, r = 0) => r <= 0 ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[x0 + r, y0], [x1 - r, y0], [x1, y0 + r], [x1, y1 - r], [x1 - r, y1], [x0 + r, y1], [x0, y1 - r], [x0, y0 + r]];
export const circulo = (x, y, r, n = 16) => Array.from({ length: n }, (_, i) => [x + Math.cos((i / n) * 2 * Math.PI) * r, y + Math.sin((i / n) * 2 * Math.PI) * r]);
const tono = (c, k) => c.map((q) => q * k);
/** Ventana de expulsión: marco en relieve, hueco oscuro, cerrojo con su uña y deflector detrás. */
export function ventana(g, F, [x0, x1, y0, y1], c, s = 1, { deflector = true, k = 1 } = {}) {
  const Z = F(x0, x1, y0, y1, s); if (!Z) return; const b = 0.0022 * k, h = 0.0017 * k;
  placa(g, rect(x0, x1, y0, y1), Z, s, 0.0003, tono(c, 0.16), 0.0001); // fondo en sombra
  for (const q of [[x0 - b, x1 + b, y1, y1 + b], [x0 - b, x1 + b, y0 - b, y0], [x0 - b, x0, y0 - b * 0.2, y1 + b * 0.2], [x1, x1 + b, y0 - b * 0.2, y1 + b * 0.2]]) placa(g, rect(...q), Z, s, h, c, 0.0005 * k);
  const a = (y1 - y0) * 0.1, l = x1 - x0; // cerrojo: cuerpo con dos ranuras y su uña
  placa(g, rect(x0 + l * 0.04, x1 - l * 0.24, y0 + a, y1 - a), Z, s, 0.0011 * k, tono(c, 1.25), 0.0007 * k); for (const t of [0.14, 0.2]) placa(g, rect(x0 + l * t, x0 + l * (t + 0.022), y0 + a * 1.4, y1 - a * 1.4), Z, s, 0.0013 * k, tono(c, 0.35), 0.0001);
  placa(g, rect(x1 - l * 0.44, x1 - l * 0.24, y0 + (y1 - y0) * 0.42, y0 + (y1 - y0) * 0.62), Z, s, 0.0016 * k, tono(c, 0.7), 0.0003);
  if (deflector) { const D = [[x0 - b - 0.009 * k, y0 + (y1 - y0) * 0.25], [x0 - b, y0], [x0 - b, y1], [x0 - b - 0.009 * k, y0 + (y1 - y0) * 0.75]], W = F(x0 - b - 0.009 * k, x0 - b, y0, y1, s); if (W) placa(g, D, W, s, 0.0042 * k, c, 0.0016 * k); }
}
/** Palanca de montar en su corredera: ranura oscura con reborde y pomo con estrías. */
export function palanca(g, F, [x0, x1, y], c, s = 1, { k = 1, pomo = 0.011 } = {}) {
  const Z = F(x0, x1, y - 0.002 * k, y + 0.002 * k, s); if (!Z) return;
  placa(g, rect(x0 - 0.0016 * k, x1 + 0.0016 * k, y - 0.0036 * k, y + 0.0036 * k, 0.0014 * k), Z, s, 0.0009 * k, c, 0.0004); placa(g, rect(x0, x1, y - 0.0019 * k, y + 0.0019 * k), Z, s, 0.0011 * k, tono(c, 0.18), 0.0001);
  const x = x1 - 0.005 * k, P = (u, v) => Z(u, v); placa(g, rect(x - 0.0036 * k, x + 0.0036 * k, y - 0.0028 * k, y + 0.0028 * k, 0.0008), P, s, pomo * 0.45 * k, tono(c, 0.8), 0.0004);
  const B = (u, v) => Z(u, v) + s * pomo * 0.42 * k; placa(g, rect(x - 0.0062 * k, x + 0.005 * k, y - 0.0044 * k, y + 0.0044 * k, 0.0018 * k), B, s, pomo * 0.62 * k, tono(c, 0.9), 0.0016 * k, 0);
  for (const t of [-0.0036, -0.0012, 0.0012]) placa(g, rect(x + (t - 0.0005) * k, x + (t + 0.0005) * k, y - 0.0034 * k, y + 0.0034 * k), B, s, (pomo * 0.62 + 0.0005) * k, tono(c, 0.45), 0.0001, 0);
}
/** Selector de tiro: rosetón, eje con ranura, aleta y tres marcas. */
export function selector(g, F, [x, y], c, s, { k = 1, giro = 0.35 } = {}) {
  const r = 0.0052 * k, Z = F(x - r, x + r, y - r, y + r, s); if (!Z) return; placa(g, circulo(x, y, r), Z, s, 0.0011 * k, tono(c, 0.75), 0.0004); placa(g, circulo(x, y, r * 0.72), Z, s, 0.0027 * k, tono(c, 0.95), 0.0006);
  const co = Math.cos(giro), se = Math.sin(giro), P = [[-0.003, -0.0026], [0.012, -0.0017], [0.0132, 0], [0.012, 0.0017], [-0.003, 0.0026]].map(([a, b]) => [x + (a * co - b * se) * k, y + (a * se + b * co) * k]); placa(g, P, Z, s, 0.0036 * k, tono(c, 0.85), 0.0007, 0);
  // Marcas de posición: solo donde haya chapa debajo y a su altura
  for (const a of [giro, giro + 0.7, giro - 0.7]) { const u = x + Math.cos(a) * 0.0165 * k, v = y + Math.sin(a) * 0.0165 * k, w = 0.0012 * k, Zm = F(u - w, u + w, v - w, v + w, s); if (Zm) placa(g, circulo(u, v, 0.0009 * k, 8), Zm, s, 0.0004, tono(c, 1.5), 0.0001); }
}
/** Pasador: cabeza avellanada con su hueco. */
export function pasador(g, F, [x, y], c, s, r = 0.0032) { const Z = F(x - r, x + r, y - r, y + r, s); if (!Z) return; placa(g, circulo(x, y, r, 14), Z, s, 0.0009, tono(c, 1.1), 0.0004); placa(g, circulo(x, y, r * 0.5, 6), Z, s, 0.00098, tono(c, 0.25), 0.00005); }
/** Botón o retén con estrías. */
export function boton(g, F, [x0, x1, y0, y1], c, s, { h = 0.0026, n = 3, protector = true } = {}) {
  const Z = F(x0, x1, y0, y1, s); if (!Z) return; if (protector) placa(g, rect(x0 - 0.0022, x1 + 0.0022, y0 - 0.0022, y1 + 0.0022, 0.002), Z, s, 0.001, c, 0.0005); placa(g, rect(x0, x1, y0, y1, 0.0008), Z, s, h, tono(c, 0.82), 0.0006);
  for (let i = 0; i < n; i++) { const y = y0 + ((y1 - y0) * (i + 1)) / (n + 1); placa(g, rect(x0 + 0.0012, x1 - 0.0012, y - 0.0004, y + 0.0004), Z, s, h + 0.0004, tono(c, 0.4), 0.0001); }
}
/** Panel en relieve con canto y rejilla de ranuras inclinadas (o liso si `n` = 0). */
export function panel(g, F, [x0, x1, y0, y1], c, s, { h = 0.0014, n = 0, r = 0.003, inclina = 0.4 } = {}) {
  const Z = F(x0, x1, y0, y1, s); if (!Z) return; placa(g, rect(x0, x1, y0, y1, r), Z, s, h, c, 0.0007); const H = (y1 - y0) * 0.6, ym = (y0 + y1) / 2, paso = (x1 - x0 - H * inclina - r) / Math.max(1, n);
  for (let i = 0; i < n; i++) { const x = x0 + r * 0.5 + H * inclina * 0.5 + paso * (i + 0.5), w = paso * 0.26, d = (H * inclina) / 2; placa(g, [[x - w - d, ym - H / 2], [x + w - d, ym - H / 2], [x + w + d, ym + H / 2], [x - w + d, ym + H / 2]], Z, s, h + 0.0003, tono(c, 0.2), 0.0001); }
}
/** Nervio (junta de dos mitades, refuerzo) a lo largo de una línea quebrada. */
export function nervio(g, F, pts, c, s, { a = 0.0011, h = 0.0011, k = 1 } = {}) { for (let i = 0; i + 1 < pts.length; i++) { const l0 = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) || 1, e = [((pts[i + 1][0] - pts[i][0]) / l0) * 0.0007, ((pts[i + 1][1] - pts[i][1]) / l0) * 0.0007], p = i ? [pts[i][0] - e[0], pts[i][1] - e[1]] : pts[i], q = i + 2 < pts.length ? [pts[i + 1][0] + e[0], pts[i + 1][1] + e[1]] : pts[i + 1], l = Math.hypot(q[0] - p[0], q[1] - p[1]), /* (los tramos se solapan: sin muescas en las uniones) */ n = [(-(q[1] - p[1]) / l) * a, ((q[0] - p[0]) / l) * a], Z = F(Math.min(p[0], q[0]) - a, Math.max(p[0], q[0]) + a, Math.min(p[1], q[1]) - a, Math.max(p[1], q[1]) + a, s); if (Z) placa(g, [[p[0] - n[0], p[1] - n[1]], [q[0] - n[0], q[1] - n[1]], [q[0] + n[0], q[1] + n[1]], [p[0] + n[0], p[1] + n[1]]], Z, s, h, tono(c, k), 0.0003); } }
