#!/usr/bin/env node
// Rehace las empuñaduras de pack rotas (partidas, con esquirlas o con el guardamonte en el aire) con tools/lib/empunadura.mjs.
// Idempotente: las medidas son fijas, no se leen de la malla. Uso: node tools/rehacer-empunaduras.mjs [filtro]
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { nuevo } from "./lib/torno.mjs";
import { curva, empunadura, tira } from "./lib/empunadura.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), filtro = process.argv[2] ?? "";
const guarda = (g, c, y = -0.0325) => { tira(g, curva([[-0.016, y + 0.006], [0.004, y + 0.001], [0.015, y - 0.0003], [0.03, y - 0.0005], [0.0385, y + 0.004], [0.0408, y + 0.013], [0.0405, 0.0004]]), 0.0026, 0.0048, c); tira(g, curva([[0.0165, 0.0004], [0.017, -0.008], [0.0145, -0.015], [0.0165, -0.0225], [0.0205, -0.0265]]), (t) => 0.0052 - 0.0024 * t, 0.0034, c); };
const R = {
  "x-k-pioneer-4": (g, c) => empunadura(g, { arriba: { x0: -0.1655, x1: -0.1295, y0: -0.0045, y1: -0.0185 }, abajo: { x0: -0.1985, x1: -0.1535, y0: -0.0705, y1: -0.0865 }, w: 0.0118, palma: 0.0042, dedos: 0.0014 }, c),
  "x-k-krone-21": (g, c) => empunadura(g, { arriba: { x0: -0.167, x1: -0.1225, y0: 0.0035, y1: -0.0135 }, abajo: { x0: -0.2, x1: -0.1545, y0: -0.0785, y1: -0.1 }, w: 0.0152, palma: 0.0045, dedos: 0.0017 }, c),
  "x-lib-em-madera": (g, c) => { empunadura(g, { arriba: { x0: -0.0445, x1: -0.0005, y: 0 }, abajo: { x0: -0.0705, x1: -0.0265, y0: -0.0935, y1: -0.108 }, w: 0.0172, palma: 0.0048, dedos: 0.0026, n: 2.3 }, c); guarda(g, c); },
};
for (const [id, f] of Object.entries(R)) {
  if (!id.includes(filtro)) continue; const e = MAN.weapons.find((w) => w.id === id), ps = parse(readFileSync(DIR + e.file)), k = ps.findIndex((p) => (p.role ?? p.name) === "grip"), p = ps[k], antes = p.idx.length / 3, c = p.C ? [0, 1, 2].map((i) => { const v = p.C.d.filter((_, j) => j % p.C.k === i).sort((a, b) => a - b); return v[v.length >> 1]; }) : [1, 1, 1], g = nuevo();
  f(g, c); ps[k] = { ...p, P: g.P, N: g.N, C: g.C, idx: g.idx }; writeFileSync(DIR + e.file, build(ps));
  const b = boxOf([ps[k]]), T = boxOf(ps); e.partBounds.grip = { min: b.lo.map(r4), max: b.hi.map(r4) }; e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; if (e.profiles?.grip) e.profiles.grip = profile([ps[k]]); e.triangles = Math.round(ps.reduce((a, q) => a + q.idx.length / 3, 0)); console.log(id, antes, "->", g.idx.length / 3, "tri");
}
// Las otras dos de la biblioteca conservan su cuerpo; se les cambia el guardamonte de cuatro palos rectos por el curvo.
for (const id of ["x-lib-em-ergonomica", "x-lib-em-recta"]) {
  if (!id.includes(filtro)) continue; const e = MAN.weapons.find((w) => w.id === id), ps = parse(readFileSync(DIR + e.file)), p = ps[0], n = p.P.length / 3, par = Array.from({ length: n }, (_, i) => i), F = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, m = new Map(); if (e.guardaCurva) continue;
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(p.P[i * 3 + c] * 1e4)).join(); if (m.has(k)) par[F(i)] = F(m.get(k)); else m.set(k, i); } for (let i = 0; i < p.idx.length; i += 3) { par[F(p.idx[i])] = F(p.idx[i + 1]); par[F(p.idx[i + 1])] = F(p.idx[i + 2]); }
  const cx = new Map(); for (const i of p.idx) { const r = F(i), b = cx.get(r) ?? [9, -9, 9, -9]; cx.set(r, [Math.min(b[0], p.P[i * 3]), Math.max(b[1], p.P[i * 3]), Math.min(b[2], p.P[i * 3 + 2]), Math.max(b[3], p.P[i * 3 + 2])]); }
  const fuera = (r) => { const b = cx.get(r); return b[1] > 0.012 && b[3] - b[2] < 0.012; }, g = nuevo(), c = p.C ? [0, 1, 2].map((i) => p.C.d[i]) : [1, 1, 1], idx = []; for (let i = 0; i < p.idx.length; i += 3) if (!fuera(F(p.idx[i]))) idx.push(p.idx[i], p.idx[i + 1], p.idx[i + 2]); const antes = p.idx.length / 3; guarda(g, c);
  const k = p.C?.k ?? 3, d = []; for (let i = 0; i < g.C.d.length; i += 3) d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2], ...(k === 4 ? [1] : [])); ps[0] = { ...p, P: [...p.P, ...g.P], N: [...p.N, ...g.N], C: p.C ? { ...p.C, d: [...p.C.d, ...d] } : undefined, idx: [...idx, ...g.idx.map((i) => i + n)] };
  writeFileSync(DIR + e.file, build(ps)); const b = boxOf(ps); e.bounds = { min: b.lo.map(r4), max: b.hi.map(r4) }; e.partBounds.grip = { ...e.bounds }; e.guardaCurva = true; e.triangles = ps[0].idx.length / 3; console.log(id, antes, "->", e.triangles, "tri");
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
