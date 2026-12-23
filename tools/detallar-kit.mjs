#!/usr/bin/env node
// Piezas lisas del kit (idempotente, marca `herrajes`): empuñaduras con picado y tornillo, armazón y correderas de pistola con
// estrías, pasadores y raíl, y plataformas del 5,56 y del 12 con selector, retenes, pasadores y paneles.
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { nuevo } from "./lib/torno.mjs";
import * as H from "./lib/herrajes.mjs";
import { agarre, mapa, normales } from "./lib/rehacer.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), tono = (c, k) => c.map((q) => q * k);
const sopa = (p, es = () => true) => { const O = []; for (let t = 0; t < p.idx.length; t += 3) { const v = [0, 1, 2].flatMap((k) => [0, 1, 2].map((c) => p.P[p.idx[t + k] * 3 + c])); if (es((v[1] + v[4] + v[7]) / 3, Math.min(v[1], v[4], v[7]), (v[0] + v[3] + v[6]) / 3)) O.push(...v); } return O; };
/** Relieve de agarre sobre los triángulos `P`. */
const mango = (g, P, c, estilo, o) => { const M = mapa(P, { suave: 1 }); if (!M) throw new Error("sin mapa"); const O = agarre(P, M, estilo, o.k ?? 1, o), N = normales(O, 35); for (let i = 0; i < O.length; i += 3) g.pon([O[i], O[i + 1], O[i + 2], N[i], N[i + 1], N[i + 2], ...c]); };
/** Medidas tomadas en píxeles sobre la lámina de perfil de 384 × 210 centrada en la pieza (como en `detallar-cajones`). */
const escala = (b) => { const z = b.hi.map((v, i) => v - b.lo[i]), h = Math.max((z[0] / 2) * (210 / 384), z[1] / 2) * 1.12, m = (2 * h) / 210, X = (x) => (b.lo[0] + b.hi[0]) / 2 + (x - 192) * m, Y = (y) => (b.lo[1] + b.hi[1]) / 2 + (105 - y) * m; return { p: (x, y) => [X(x), Y(y)], r: (x0, x1, y0, y1) => [X(x0), X(x1), Y(y1), Y(y0)], l: (x0, x1, y) => [X(x0), X(x1), Y(y)] }; };
const D = {
  "k-handle-01": (g, F, c, q, r) => { mango(g, sopa(r), c, "picado", { marco: true, tornillos: 1, t0: 0.34, t1: 0.86, u0: -0.6, u1: 0.55 }); for (const s of [1, -1]) H.pasador(g, F, [0.0085, 0.006], c, s, 0.003); },
  "k-handle-02": (g, F, c, q, r) => { mango(g, sopa(r), c, "estrias", { tornillos: 1, t0: 0.32, t1: 0.88, u0: -0.66, u1: 0.6 }); for (const s of [1, -1]) H.pasador(g, F, [0.0085, 0.006], c, s, 0.003); },
  "k-slide": (g, F, c) => { for (const s of [1, -1]) {
    for (let i = 0; i < 6; i++) { const x = 0.068 + i * 0.0052; H.placa(g, [[x - 0.0008, -0.0085], [x + 0.0008, -0.0085], [x + 0.0032, 0.0085], [x + 0.0016, 0.0085]], F(x - 0.001, x + 0.003, -0.0085, 0.0085, s) ?? (() => 0), s, 0.0006, tono(c, 0.4), 0.0001); }
    H.nervio(g, F, [[-0.086, -0.0098], [0.114, -0.0098]], c, s, { a: 0.0007, h: 0.0006, k: 0.6 }); }
    const Z = F(-0.027, -0.0125, 0.0035, 0.0075, 1); if (Z) H.placa(g, H.rect(-0.027, -0.0118, 0.0035, 0.0078, 0.0008), Z, 1, 0.0009, tono(c, 1.15), 0.0003); H.pasador(g, F, [-0.0245, 0.0056], c, 1, 0.0013); }, // uña extractora
  "k-platform-9": (g, F, c, q, r, id) => {
    mango(g, sopa(r, (m, lo) => m < -0.004), c, id.endsWith("1") ? "punteado" : "picado", { marco: true, tornillos: 0, t0: 0.16, t1: 0.84, u0: -0.62, u1: 0.55, k: 0.85 });
    for (const s of [1, -1]) { H.pasador(g, F, [0.0005, 0.013], c, s, 0.0021); H.pasador(g, F, [0.026, 0.0165], c, s, 0.0021); H.pasador(g, F, [-0.0385, 0.012], c, s, 0.0021); H.boton(g, F, [0.041, 0.0475, 0.0125, 0.0165], c, s, { h: 0.0018, n: 1, protector: false }); // desmontaje
      for (let i = 0; i < 4; i++) { const x = 0.098 + i * 0.0125; H.panel(g, F, [x, x + 0.0068, 0.0085, 0.0155], c, s, { h: 0.0013, r: 0.0009 }); } H.nervio(g, F, [[0.052, 0.0195], [0.15, 0.0195]], c, s, { a: 0.0007, h: 0.0006, k: 0.7 }); }
    const Z = F(-0.002, 0.0225, 0.0185, 0.0225, -1); if (Z) { H.placa(g, [[-0.002, 0.0182], [0.016, 0.0188], [0.0225, 0.0205], [0.0225, 0.0232], [-0.002, 0.0225]], Z, -1, 0.0016, tono(c, 0.6), 0.0004); for (let i = 0; i < 4; i++) H.placa(g, H.rect(0.0145 + i * 0.0019, 0.0153 + i * 0.0019, 0.0196, 0.0228), Z, -1, 0.0021, tono(c, 0.35), 0.0001); } }, // retén de la corredera
  "k-platform-556-01": (g, F, c, q) => { H.ventana(g, F, q.r(262, 342, 63, 77), c, 1, { deflector: false }); H.boton(g, F, q.r(267, 276, 87, 104), c, -1); for (const s of [1, -1]) { H.selector(g, F, q.p(172, 106), c, s); H.pasador(g, F, q.p(152, 93), c, s, 0.0036); H.pasador(g, F, q.p(350, 93), c, s, 0.0036); H.pasador(g, F, q.p(222, 112), c, s, 0.0022); H.pasador(g, F, q.p(240, 105), c, s, 0.0022); H.panel(g, F, q.r(288, 344, 102, 138), c, s, { h: 0.0012 }); H.nervio(g, F, [q.p(280, 154), q.p(346, 143)], c, s, { a: 0.0016, h: 0.0016 }); H.nervio(g, F, [q.p(150, 84), q.p(268, 84)], c, s, { a: 0.0007, h: 0.0007, k: 0.6 }); for (let i = 0; i < 5; i++) H.nervio(g, F, [q.p(34 + i * 19, 66), q.p(34 + i * 19, 78)], c, s, { a: 0.0022, h: 0.0005, k: 0.45 }); } },
  "k-platform-12ga-01": (g, F, c, q) => { H.ventana(g, F, q.r(206, 252, 79, 91), c, 1, { deflector: false }); H.palanca(g, F, q.l(212, 262, 97), c, 1, { k: 0.9 }); H.boton(g, F, q.r(178, 186, 104, 114), c, 1); for (const s of [1, -1]) { H.pasador(g, F, q.p(128, 108), c, s, 0.0034); H.pasador(g, F, q.p(168, 110), c, s, 0.0034); H.pasador(g, F, q.p(252, 110), c, s, 0.0034); H.panel(g, F, q.r(112, 176, 82, 99), c, s, { n: 9, h: 0.0013 }); H.nervio(g, F, [q.p(186, 118), q.p(262, 118)], c, s, { k: 0.8 }); } H.panel(g, F, q.r(200, 262, 80, 104), c, -1, { h: 0.0012 }); },
};
D["k-slide-9-01"] = D["k-slide-9-02"] = D["k-slide"]; D["k-platform-9-01"] = D["k-platform-9-02"] = D["k-platform-9"];
for (const [id, f] of Object.entries(D)) {
  const e = MAN.kit.find((w) => w.id === id); if (!e || e.herrajes) continue; const ps = parse(readFileSync(DIR + e.file)), r = ps.reduce((a, b) => (b.idx.length > a.idx.length ? b : a)), k = r.C?.k ?? 3, col = r.C ? [0, 1, 2].map((c) => { const v = r.C.d.filter((_, i) => i % k === c).sort((a, b) => a - b); return v[v.length >> 1]; }) : [1, 1, 1], g = nuevo(), antes = ps.reduce((a, p) => a + p.idx.length / 3, 0);
  f(g, H.flanco(r), col, escala(boxOf(ps)), r, id); const b = r.P.length / 3; r.P = [...r.P, ...g.P]; r.N = [...r.N, ...g.N]; if (r.C) { const d = []; for (let i = 0; i < g.C.d.length; i += 3) d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2], ...(k === 4 ? [1] : [])); r.C.d = [...r.C.d, ...d]; } r.idx = [...r.idx, ...g.idx.map((i) => i + b)];
  writeFileSync(DIR + e.file, build(ps)); const B = boxOf(ps); e.bounds = { min: B.lo.map(r4), max: B.hi.map(r4) }; if (e.profile) e.profile = profile(ps, e.profile.top?.length ?? 16); e.herrajes = true; e.triangles = Math.round(antes + g.idx.length / 3); console.log(id, antes, "->", e.triangles);
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
