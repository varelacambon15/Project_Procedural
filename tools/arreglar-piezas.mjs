#!/usr/bin/env node
// Arreglos a medida de dos piezas de pack (idempotente): la base que le faltaba al raíl del x-arx-160 (24 dientes sueltos a
// 4 mm del lomo) y el freno k-att-brake-lp5bolpm1, que era solo el aro delantero y quedaba como un disco en el aire.
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { nuevo, torno } from "./lib/torno.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8"));
/** Prisma recto de un polígono (x, y) entre dos z, con caras vivas. */
function prisma(g, poly, z0, z1, c) {
  const cara = (d, ...v) => { const e1 = v[1].map((q, i) => q - v[0][i]), e2 = v[2].map((q, i) => q - v[0][i]), N = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]], l = Math.hypot(...N) || 1, s = N[0] * d[0] + N[1] * d[1] + N[2] * d[2] >= 0 ? 1 : -1, u = s > 0 ? v : [...v].reverse(); for (let i = 1; i + 1 < u.length; i++) for (const p of [u[0], u[i], u[i + 1]]) g.pon([...p, ...N.map((q) => (q * s) / l), ...c]); };
  const n = poly.length, m = [poly.reduce((s, p) => s + p[0], 0) / n, poly.reduce((s, p) => s + p[1], 0) / n]; for (let i = 0; i < n; i++) { const a = poly[i], b = poly[(i + 1) % n]; cara([(a[0] + b[0]) / 2 - m[0], (a[1] + b[1]) / 2 - m[1], 0], [...a, z0], [...b, z0], [...b, z1], [...a, z1]); } cara([0, 0, 1], ...poly.map((p) => [...p, z1])); cara([0, 0, -1], ...poly.map((p) => [...p, z0]));
}
{ // --- raíl del x-arx-160 ---
  const e = MAN.weapons.find((w) => w.id === "x-arx-160"); if (!e.railBase) {
    const ps = parse(readFileSync(DIR + e.file)), r = ps.find((p) => p.role === "receiver"), ray = new THREE.Ray(), h = new THREE.Vector3(), V = (i) => new THREE.Vector3(...[0, 1, 2].map((k) => r.P[r.idx[i] * 3 + k])), alto = (x) => { ray.origin.set(x, 0.1119, 0); ray.direction.set(0, -1, 0); let y = -1; for (let i = 0; i < r.idx.length; i += 3) if (ray.intersectTriangle(V(i), V(i + 1), V(i + 2), false, h)) y = Math.max(y, h.y); return y; };
    let x0 = 9, x1 = -9; for (let i = 0; i < r.P.length; i += 3) if (r.P[i + 1] > 0.12) { x0 = Math.min(x0, r.P[i]); x1 = Math.max(x1, r.P[i]); } const g = nuevo(), S = [], k = r.C?.k ?? 3, col = r.C ? [0, 1, 2].map((c) => r.C.d[c]) : [1, 1, 1];
    for (let i = 0; i <= 12; i++) { const x = x0 + ((x1 - x0) * i) / 12; S.push([x, Math.max(0.09, alto(x)) - 0.002]); }
    for (let i = 0; i < 12; i++) prisma(g, [S[i], S[i + 1], [S[i + 1][0], 0.1138], [S[i][0], 0.1138]], -0.0078, 0.0078, col);
    const b = r.P.length / 3; r.P = [...r.P, ...g.P]; r.N = [...r.N, ...g.N]; if (r.C) { const d = []; for (let i = 0; i < g.C.d.length; i += 3) { d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2]); if (k === 4) d.push(1); } r.C.d = [...r.C.d, ...d]; } r.idx = [...r.idx, ...g.idx.map((i) => i + b)];
    writeFileSync(DIR + e.file, build(ps)); e.railBase = true; e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); console.log("x-arx-160: raíl con base, lomo a", (S[0][1] * 1e3).toFixed(1), "mm");
  }
}
{ // --- freno de tres cámaras ---
  const e = MAN.kit.find((w) => w.id === "k-att-brake-lp5bolpm1"), ps = parse(readFileSync(DIR + e.file)), antes = ps.reduce((a, p) => a + p.idx.length / 3, 0), g = nuevo(), R = 0.0152, r = 0.0092, c = ps[0].C ? [0, 1, 2].map((i) => ps[0].C.d[i]) : [1, 1, 1], perfil = [[0, 0.0062], [0, 0.0112], [0.0012, 0.0124], [0.0085, 0.0124], [0.0096, 0.0114], [0.0106, r]];
  for (const x of [0.0165, 0.0265, 0.0365]) perfil.push([x - 0.0002, r], [x + 0.0006, R - 0.0008], [x + 0.0014, R], [x + 0.0034, R], [x + 0.0042, R - 0.0008], ...(x < 0.03 ? [[x + 0.0048, r]] : []));
  perfil.push([0.0412, 0.0072], [0.0405, 0.0064], [0.026, 0.0064], [0.0259, 0]); torno(g, perfil, 0, 0, c, { lados: 24 });
  for (const s of [-1, 1]) prisma(g, [[0.0102, s * (r - 0.001)], [0.0385, s * (r - 0.001)], [0.0385, s * (R - 0.0014)], [0.0145, s * (R - 0.0014)], [0.0102, s * (r + 0.0018)]], -0.0042, 0.0042, c); // (nervios de arriba y de abajo que unen los tabiques)
  for (let k = 0; k < 2; k++) { const s = k ? -1 : 1; prisma(g, [[0.003, -0.0035], [0.0072, -0.0035], [0.0072, 0.0035], [0.003, 0.0035]], s > 0 ? 0.0116 : -0.0128, s > 0 ? 0.0128 : -0.0116, c); } // (planos para la llave)
  const q = { ...ps[0], P: g.P, N: g.N, C: g.C, idx: g.idx }, b = boxOf([q]); writeFileSync(DIR + e.file, build([q])); e.bounds = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (e.profile) e.profile = profile([q], e.profile.top?.length ?? 16); e.triangles = g.idx.length / 3; console.log("k-att-brake-lp5bolpm1:", antes, "->", g.idx.length / 3, "tri", JSON.stringify(e.bounds));
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
