#!/usr/bin/env node
// Cargadores del kit (idempotente, marca `herrajes`): nervios que siguen la curva, tapa inferior con reborde, testigos de
// munición y pestaña; los depósitos tubulares, torneados (eran un tubo de seis caras retorcido).
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { nuevo, torno } from "./lib/torno.mjs";
import { tri } from "./lib/empunadura.mjs";
import * as H from "./lib/herrajes.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), tono = (c, k) => c.map((q) => q * k);
/** Contorno lateral: x mínima y máxima de la pieza a la altura y. */
const borde = (p) => (y) => { let a = 9, b = -9; for (let t = 0; t < p.idx.length; t += 3) for (let k = 0; k < 3; k++) { const i = p.idx[t + k] * 3, j = p.idx[t + ((k + 1) % 3)] * 3, y0 = p.P[i + 1], y1 = p.P[j + 1]; if ((y0 - y) * (y1 - y) > 0 || y0 === y1) continue; const x = p.P[i] + ((p.P[j] - p.P[i]) * (y - y0)) / (y1 - y0); a = Math.min(a, x); b = Math.max(b, x); } return [a, b]; };
/** Prisma (x, y) entre z0 y z1 con los cantos matados: tapa del fondo. */
function tapa(g, poly, w, c, ch = 0.0012) {
  const n = poly.length, m = [0, 1].map((k) => poly.reduce((a, q) => a + q[k], 0) / n), R = (q, d) => { const v = [q[0] - m[0], q[1] - m[1]]; return [q[0] - Math.sign(v[0]) * d, q[1] - Math.sign(v[1]) * d]; }, L = [[-w, ch], [-w + ch, 0], [w - ch, 0], [w, ch]].map(([z, d]) => poly.map((q) => [...R(q, d), z]));
  const q4 = (d, v) => { const e = [0, 1, 2].map((k) => v[1][k] - v[0][k]), f = [0, 1, 2].map((k) => v[2][k] - v[0][k]), N = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...N) || 1, o = N[0] * d[0] + N[1] * d[1] + N[2] * d[2] >= 0 ? 1 / l : -1 / l, M = N.map((k) => k * o); for (let i = 1; i + 1 < v.length; i++) tri(g, [v[0], v[i], v[i + 1]], [M, M, M], c); };
  for (let s = 0; s < 3; s++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; q4([(poly[i][0] + poly[j][0]) / 2 - m[0], (poly[i][1] + poly[j][1]) / 2 - m[1], (s - 1) * 0.004], [L[s][i], L[s][j], L[s + 1][j], L[s + 1][i]]); } q4([0, 0, -1], L[0]); q4([0, 0, 1], L[3]);
}
const curvo = (F, E, g, c, s, ts, y0, y1, { N = 1, ...o } = {}) => { for (const t of ts) { const pts = []; for (let i = 0; i <= N; i++) { const y = y0 + ((y1 - y0) * i) / N, [a, b] = E(y); pts.push([a + (b - a) * t, y]); } H.nervio(g, F, pts, c, s, { a: 0.0013, h: 0.0012, ...o }); } };
const D = {
  // 5,56 curvo: dos acanaladuras altas, costillas de agarre abajo
  "k-magazine-556-01": (g, F, E, c, w) => { for (const s of [1, -1]) { curvo(F, E, g, c, s, [0.24, 0.5, 0.76], -0.035, -0.098, { N: 4 }); for (let y = -0.108; y > -0.15; y -= 0.0085) { const [a, b] = E(y), p = (y + 0.108) * -0.22; H.nervio(g, F, [[a + 0.007, y - p * 0.2], [b - 0.007, y + (b - a) * 0.2]], c, s, { a: 0.0015, h: 0.0014 }); } } tapa(g, [[-0.0115, -0.1752], [0.0545, -0.1572], [0.0558, -0.149], [-0.0135, -0.1675]], w + 0.0016, tono(c, 0.82)); },
  "k-magazine-556-02": (g, F, E, c, w, B) => { const h = B.hi[1] - B.lo[1], y0 = B.lo[1] + h * 0.2, y1 = B.lo[1] + h * 0.6; for (const s of [1, -1]) { curvo(F, E, g, c, s, [0.12, 0.88], y1, y0); const [a, b] = E((y0 + y1) / 2), W = b - a; for (let i = 0; i < 4; i++) { const y = y0 + ((y1 - y0) * (i + 0.5)) / 4; H.nervio(g, F, [[a + W * 0.2, y], [a + W * 0.8, y]], c, s, { a: 0.0015, h: 0.0013 }); } }
    const e = B.lo[1], [a, b] = E(e + h * 0.13), ry = e + h * 0.115; tapa(g, [[a - 0.0014, e - 0.0012], [b + 0.0014, ry - 0.0012], [b + 0.0014, ry + 0.0065], [a - 0.0014, e + 0.0065]], w + 0.0014, tono(c, 0.82)); },
  // 5,56 de cuatro hileras: acanaladuras en el cuello, casetones y tapa atornillada en el cuerpo ancho
  "k-magazine-556-03": (g, F, E, c, w) => { for (const s of [1, -1]) { curvo(F, E, g, c, s, [0.3, 0.7], -0.03, -0.064); for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) H.panel(g, F, [-0.0265 + j * 0.0275, -0.0015 + j * 0.0275 - 0.001, -0.106 - i * 0.0185, -0.0905 - i * 0.0185], c, s, { h: 0.0013, r: 0.0022 }); } tapa(g, [[-0.0342, -0.1764], [0.0342, -0.1764], [0.0342, -0.167], [-0.0342, -0.167]], w + 0.0014, tono(c, 0.82)); for (const s of [1, -1]) for (const x of [-0.027, 0.027]) H.pasador(g, (...q) => (x, y) => s * (w + 0.0014), [x, -0.1717], c, s, 0.0024); },
};
// 9 mm: hilera de testigos y dos acanaladuras
for (const id of ["k-magazine-9-01", "k-magazine-9-02"]) D[id] = (g, F, E, c, w, B) => { const h = B.hi[1] - B.lo[1], y0 = B.lo[1] + h * 0.12, y1 = B.lo[1] + h * 0.72; for (const s of [1, -1]) { curvo(F, E, g, c, s, [0.36, 0.78], y1, y0, { a: 0.0009, h: 0.0008 }); for (let i = 0; i < 6; i++) { const y = y0 + ((y1 - y0) * (i + 0.4)) / 6, [a, b] = E(y), x = a + (b - a) * 0.57, r = 0.0017, Z = F(x - r, x + r, y - r, y + r, s); if (!Z) continue; H.placa(g, H.circulo(x, y, r * 1.5, 12), Z, s, 0.0005, c, 0.0003); H.placa(g, H.circulo(x, y, r, 10), Z, s, 0.00062, tono(c, 0.18), 0.0001); } } };
for (const [id, f] of Object.entries(D)) {
  const e = MAN.kit.find((w) => w.id === id); if (!e || e.herrajes) continue; const ps = parse(readFileSync(DIR + e.file)), r = ps[0], k = r.C?.k ?? 3, col = r.C ? [0, 1, 2].map((c) => { const v = r.C.d.filter((_, i) => i % k === c).sort((a, b) => a - b); return v[v.length >> 1]; }) : [1, 1, 1], g = nuevo(), B0 = boxOf(ps);
  f(g, H.flanco(r), borde(r), col, Math.max(B0.hi[2], -B0.lo[2]) - (id.endsWith("-01") && id.includes("556") ? 0.001 : 0), B0); const b = r.P.length / 3; r.P = [...r.P, ...g.P]; r.N = [...r.N, ...g.N]; if (r.C) { const d = []; for (let i = 0; i < g.C.d.length; i += 3) d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2], ...(k === 4 ? [1] : [])); r.C.d = [...r.C.d, ...d]; } r.idx = [...r.idx, ...g.idx.map((i) => i + b)];
  guarda(e, ps, g.idx.length / 3);
}
function guarda(e, ps, n) { writeFileSync(DIR + e.file, build(ps)); const B = boxOf(ps); e.bounds = { min: B.lo.map(r4), max: B.hi.map(r4) }; if (e.profile) e.profile = profile(ps, e.profile.top?.length ?? 16); e.herrajes = true; e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); console.log(e.id, "+" + n, "->", e.triangles, JSON.stringify(e.bounds)); }
for (const id of ["k-magazine-12ga-6shell", "k-magazine-12ga-8shell"]) {
  const e = MAN.kit.find((w) => w.id === id); if (!e || e.herrajes) continue; const ps = parse(readFileSync(DIR + e.file)), r = ps[0], B = boxOf(ps), k = r.C?.k ?? 3, c = r.C ? [0, 1, 2].map((q) => r.C.d[q]) : [1, 1, 1], g = nuevo(), cy = (B.lo[1] + B.hi[1]) / 2, cz = (B.lo[2] + B.hi[2]) / 2, R = (B.hi[1] - B.lo[1]) / 2, x0 = B.lo[0], x1 = B.hi[0], t = R * 0.84, L = x1 - R * 2.9;
  const P = [[x0, 0], [x0, t - 0.0018], [x0, t - 0.0006], [x0 + 0.0008, t], [L - 0.006, t], [L - 0.0055, R * 0.93], [L - 0.001, R * 0.93], [L, R * 0.97]]; for (let i = 0; i < 6; i++) { const x = L + 0.002 + i * ((x1 - L - 0.012) / 6), s = (x1 - L - 0.012) / 6; P.push([x, R], [x + s * 0.6, R], [x + s * 0.72, R * 0.94], [x + s * 0.9, R * 0.94]); } P.push([x1 - 0.008, R], [x1 - 0.003, R * 0.97], [x1 - 0.0008, R * 0.82], [x1, R * 0.62], [x1 - 0.001, R * 0.3], [x1 - 0.0012, 0]);
  torno(g, P, cy, cz, c, { lados: 24, anima: false }); if (k === 4 && r.C) { const d = []; for (let i = 0; i < g.C.d.length; i += 3) d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2], 1); g.C = { d, k: 4 }; }
  guarda(e, [{ ...r, P: g.P, N: g.N, C: r.C ? g.C : undefined, idx: g.idx }], g.idx.length / 3);
}
// Cargador del x-fusil-1: dos fundas solapadas y el retén suelto en el aire. Uno solo, inclinado, con acanaladuras,
// costillas de agarre, testigos y tapa.
{ const e = MAN.weapons.find((w) => w.id === "x-fusil-1");
  if (!e.cargador) { const ps = parse(readFileSync(DIR + e.file)), r = ps.find((p) => p.role === "magazine"), k = r.C?.k ?? 3, col = r.C ? [0, 1, 2].map((c) => { const v = r.C.d.filter((_, i) => i % k === c).sort((a, b) => a - b); return v[v.length >> 1]; }) : [1, 1, 1], g = nuevo(), L = (y) => -0.026 + 0.347 * (y - 0.0118), W = 0.106;
    const par = (y0, y1, a, b) => [[L(y0) + a, y0], [L(y0) + W + b, y0], [L(y1) + W + b, y1], [L(y1) + a, y1]];
    tapa(g, par(-0.202, 0.0118, 0, 0), 0.0165, col, 0.0042); tapa(g, par(-0.196, -0.118, -0.0022, 0.0022), 0.0185, col, 0.0042); // cuerpo y funda de agarre
    const q = { P: g.P, N: g.N, idx: g.idx }, F = H.flanco(q), E = borde(q);
    for (const s of [1, -1]) {
      curvo(F, E, g, col, s, [0.2, 0.36], -0.018, -0.11, { a: 0.0019, h: 0.0015 }); H.nervio(g, F, [[L(-0.116) + 0.004, -0.116], [L(-0.116) + W - 0.004, -0.116]], col, s, { a: 0.0017, h: 0.0016 });
      for (let i = 0; i < 5; i++) { const y = -0.028 - i * 0.0185, x = L(y) + W * 0.68, Z = F(x - 0.007, x + 0.007, y - 0.004, y + 0.004, s); if (!Z) continue; H.placa(g, H.rect(x - 0.0095, x + 0.0095, y - 0.0052, y + 0.0052, 0.002), Z, s, 0.0009, col, 0.0004); H.placa(g, H.rect(x - 0.0072, x + 0.0072, y - 0.003, y + 0.003, 0.0012), Z, s, 0.00105, tono(col, 0.2), 0.0001); }
      for (let i = 0; i < 6; i++) { const y = -0.128 - i * 0.0112; H.nervio(g, F, [[L(y) + 0.008, y], [L(y) + W - 0.008, y]], col, s, { a: 0.0021, h: 0.0017 }); }
    }
    tapa(g, par(-0.213, -0.2, -0.0042, 0.0042), 0.0212, tono(col, 0.8), 0.002); tapa(g, [[L(-0.21) + W + 0.003, -0.2105], [L(-0.21) + W + 0.0115, -0.2085], [L(-0.21) + W + 0.0115, -0.2045], [L(-0.21) + W + 0.003, -0.2025]], 0.009, tono(col, 0.8), 0.001);
    if (r.C && k === 4) { const d = []; for (let i = 0; i < g.C.d.length; i += 3) d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2], 1); g.C = { d, k: 4 }; }
    Object.assign(r, { P: g.P, N: g.N, C: r.C ? g.C : undefined, idx: g.idx }); writeFileSync(DIR + e.file, build(ps)); const B = boxOf([r]), T = boxOf(ps); e.partBounds.magazine = { min: B.lo.map(r4), max: B.hi.map(r4) }; e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; if (e.profiles?.magazine) e.profiles.magazine = profile([r]); e.cargador = true; e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); console.log("x-fusil-1 cargador", g.idx.length / 3, "tri", JSON.stringify(e.partBounds.magazine)); } }
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
