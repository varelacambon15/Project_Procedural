#!/usr/bin/env node
// Herrajes a medida para los cajones de pack que eran un bloque liso (idempotente, marca `herrajes`).
//   node tools/detallar-cajones.mjs [--solo id,…]
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { nuevo } from "./lib/torno.mjs";
import * as H from "./lib/herrajes.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), solo = process.argv.includes("--solo") ? process.argv.at(-1).split(",") : null;
const D = {
  "x-subfusil-1": (g, F, c) => {
    H.ventana(g, F, [-0.084, -0.042, 0.0475, 0.0585], c); H.palanca(g, F, [-0.032, 0.012, 0.053], c); for (const s of [1, -1]) { H.selector(g, F, [-0.1065, 0.0245], c, s); H.pasador(g, F, [-0.06, 0.019], c, s); }
    H.panel(g, F, [-0.09, -0.03, 0.0475, 0.0575], c, -1, { n: 7 }); H.boton(g, F, [-0.052, -0.045, 0.021, 0.032], c, -1);
  },
  "x-subfusil-3": (g, F, c) => {
    H.ventana(g, F, [-0.066, -0.022, 0.0475, 0.0585], c); H.palanca(g, F, [-0.012, 0.03, 0.053], c); for (const s of [1, -1]) { H.selector(g, F, [-0.098, 0.031], c, s); H.pasador(g, F, [-0.05, 0.0285], c, s); H.panel(g, F, [0.0, 0.034, 0.004, 0.026], c, s, { n: 0, h: 0.0012 }); for (const y of [-0.0075, -0.0045, -0.0015]) H.nervio(g, F, [[-0.006, y], [0.04, y]], c, s, { a: 0.0008, k: 0.7 }); H.panel(g, F, [-0.12, -0.076, 0.0555, 0.067], c, s, { n: 5 }); }
    H.boton(g, F, [-0.009, -0.003, 0.004, 0.016], c, -1);
  },
  "x-subfusil-6": (g, F, c) => {
    H.ventana(g, F, [-0.09, -0.05, 0.048, 0.0595], c); H.palanca(g, F, [-0.026, 0.02, 0.05], c, -1); for (const s of [1, -1]) { H.selector(g, F, [-0.127, 0.0275], c, s); H.pasador(g, F, [-0.075, 0.0165], c, s); H.panel(g, F, [-0.022, 0.044, 0.014, 0.034], c, s, { n: 8 }); H.pasador(g, F, [0.036, 0.044], c, s); }
  },
  "x-fusil-1": (g, F, c) => {
    const k = 1.35; H.ventana(g, F, [-0.205, -0.112, 0.082, 0.107], c, 1, { k, deflector: false }); H.palanca(g, F, [-0.2, -0.108, 0.095], c, -1, { k }); for (const s of [1, -1]) { H.selector(g, F, [-0.232, 0.052], c, s, { k }); H.pasador(g, F, [-0.17, 0.05], c, s, 0.0042); H.pasador(g, F, [-0.14, 0.05], c, s, 0.0042); H.panel(g, F, [-0.012, 0.075, 0.008, 0.028], c, s, { n: 6, h: 0.0016 }); }
  },
  "x-fusil-3": (g, F, c) => {
    const k = 1.35; H.ventana(g, F, [-0.108, -0.045, 0.089, 0.108], c, 1, { k }); H.palanca(g, F, [-0.11, -0.04, 0.1], c, -1, { k }); for (const s of [1, -1]) { H.selector(g, F, [-0.108, 0.03], c, s, { k }); H.pasador(g, F, [0.024, 0.03], c, s, 0.0042); H.panel(g, F, [0.1, 0.172, 0.035, 0.074], c, s, { n: 6, h: 0.0018, r: 0.005 }); H.panel(g, F, [0.1, 0.172, -0.012, 0.022], c, s, { n: 0, h: 0.0014, r: 0.005 }); H.nervio(g, F, [[-0.12, 0.066], [0.036, 0.066]], c, s, { a: 0.0014, h: 0.0014 }); for (const y of [-0.06, -0.053, -0.046]) H.nervio(g, F, [[0.058, y], [0.142, y]], c, s, { a: 0.0011, k: 0.7 }); H.pasador(g, F, [0.176, -0.008], c, s, 0.004); }
    H.boton(g, F, [0.0375, 0.045, -0.012, 0.004], c, -1);
  },
  "x-sniper-1": (g, F, c) => {
    const k = 1.4; H.ventana(g, F, [-0.205, -0.142, 0.054, 0.076], c, 1, { k }); H.palanca(g, F, [-0.21, -0.135, 0.066], c, -1, { k }); for (const s of [1, -1]) { H.selector(g, F, [-0.258, 0.03], c, s, { k }); H.panel(g, F, [-0.075, 0.085, 0.006, 0.03], c, s, { n: 10, h: 0.0016 }); H.pasador(g, F, [-0.03, 0.044], c, s, 0.0044); H.pasador(g, F, [0.1, 0.044], c, s, 0.0044); }
  },
  "x-p2-rd-556": (g, F, c) => {
    H.ventana(g, F, [-0.066, -0.018, 0.066, 0.081], c); H.palanca(g, F, [-0.075, -0.02, 0.083], c, -1); for (const s of [1, -1]) { H.selector(g, F, [-0.142, 0.062], c, s); H.pasador(g, F, [-0.085, 0.057], c, s); }
    H.boton(g, F, [-0.052, -0.045, 0.054, 0.066], c, -1);
  },
};
for (const [id, f] of Object.entries(D)) {
  if (solo && !solo.includes(id)) continue; const e = MAN.weapons.find((w) => w.id === id); if (e.herrajes) continue;
  const ps = parse(readFileSync(DIR + e.file)), r = ps.find((p) => p.role === "receiver"), k = r.C?.k ?? 3, col = r.C ? [0, 1, 2].map((c) => { const v = r.C.d.filter((_, i) => i % k === c).sort((a, b) => a - b); return v[v.length >> 1]; }) : [1, 1, 1], g = nuevo();
  f(g, H.flanco(r), col); const b = r.P.length / 3, n = g.idx.length / 3; r.P = [...r.P, ...g.P]; r.N = [...r.N, ...g.N];
  if (r.C) { const d = []; for (let i = 0; i < g.C.d.length; i += 3) d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2], ...(k === 4 ? [1] : [])); r.C.d = [...r.C.d, ...d]; } r.idx = [...r.idx, ...g.idx.map((i) => i + b)];
  writeFileSync(DIR + e.file, build(ps)); const B = boxOf([r]), T = boxOf(ps); e.partBounds.receiver = { min: B.lo.map(r4), max: B.hi.map(r4) }; e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; if (e.profiles?.receiver) e.profiles.receiver = profile([r]); e.herrajes = true; const t = e.triangles; e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); console.log(id, "+" + n, "tri", t, "->", e.triangles, "color", col.map((q) => q.toFixed(2)).join());
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
