#!/usr/bin/env node
// Guardamanos rehechos de las armas de pack que traían una caja lisa (o una malla rota): mismo sitio, misma junta y misma boca.
//   node tools/rehacer-guardamanos.mjs [id,id…]   (escribe GLB y manifest; idempotente)
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { guardamanos } from "./lib/guardamanos.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), solo = process.argv[2]?.split(",");
const rieles = (xg) => ({ x0: 0, xg, y0: -0.0232, y1: 0.0195, hw: 0.0172, rail: 0.028, canon: 0.0088, estilo: "cuatro", ranura: "mlok" });
const G = {
  "x-p6-gseries": { x0: 0.1161, xg: 0.258, y0: 0.0295, y1: 0.0985, hw: 0.0198, rail: 0.1069, canon: 0.0088, estilo: "octogono", ranura: "mlok", filas: 1, bajo: 0.0232 },
  "x-p4-smg-s": { x0: 0.0929, xg: 0.214, y0: 0.07, y1: 0.1295, hw: 0.0198, rail: 0.139, canon: 0.0094, estilo: "polimero", ranura: "sesgada", sube: 1, tope: 0.0585 },
  "x-smg-w": { x0: 0.1068, xg: 0.258, y0: 0.0035, y1: 0.0688, hw: 0.0222, rail: 0.077, canon: 0.0098, estilo: "polimero", ranura: "sesgada", sube: 1, cono: 0.06 },
  "x-tar-21": { x0: 0.1041, xg: 0.279, y0: -0.0175, y1: 0.0655, hw: 0.028, rail: 0.0745, canon: 0.0105, estilo: "polimero", ranura: "sesgada", sube: 1, tope: -0.0355, cono: 0.1 },
  "x-p2-rd-556": { x0: 0.0261, xg: 0.321, y0: 0.0512, y1: 0.0982, hw: 0.0208, rail: 0.107, canon: 0.0088, estilo: "octogono", ranura: "mlok", filas: 1 },
  "x-lib-gm-rieles-corto": rieles(0.151), "x-lib-gm-rieles-medio": rieles(0.231), "x-lib-gm-rieles-largo": rieles(0.321),
};
for (const [id, o] of Object.entries(G)) {
  if (solo && !solo.includes(id)) continue; const e = MAN.weapons.find((w) => w.id === id), ps = parse(readFileSync(DIR + e.file)), F = ps.filter((p) => p.role === "front"), [x1, by, bz] = e.sockets.muzzle.pos, col = [0, 0, 0]; let n = 0;
  if (!e.guardamanos) for (const p of F) if (p.C) for (let i = 0; i < p.C.d.length; i += p.C.k) { for (let c = 0; c < 3; c++) col[c] += p.C.d[i + c]; n++; }
  const c = e.guardamanos ?? (n ? col.map((v) => Math.min(1, Math.max(v / n, 0.55) * 1.12)) : [1, 1, 1]), antes = F.reduce((a, p) => a + p.idx.length / 3, 0), g = guardamanos({ ...o, x1, by, bz }, c), q = { role: "front", P: g.P, N: g.N, C: g.C, idx: g.idx, mat: F[0].mat };
  const out = [...ps.filter((p) => p.role !== "front"), q]; writeFileSync(DIR + e.file, build(out)); const b = boxOf([q]); e.partBounds.front = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (e.profiles?.front) e.profiles.front = profile([q]); e.sockets.muzzle.diameter = r4(o.canon * 2.5); e.triangles = Math.round(out.reduce((a, p) => a + p.idx.length / 3, 0)); for (let k = 0; k < 3; k++) { e.bounds.min[k] = Math.min(...Object.values(e.partBounds).map((v) => v.min[k])); e.bounds.max[k] = Math.max(...Object.values(e.partBounds).map((v) => v.max[k])); }
  console.log(`${id}: guardamanos ${antes} -> ${g.idx.length / 3} tri`);
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
