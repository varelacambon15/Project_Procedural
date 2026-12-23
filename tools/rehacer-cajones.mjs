#!/usr/bin/env node
// Dos cajones rehechos a petición del usuario (idempotente por la marca `cajonNuevo`):
// - w-xm8: fuera el puente alto de la mira (un bloque de 4 cm sobre el cajón); lomo seguido con raíl bajo, bajos del
//   cajón, guardamonte y gatillo nuevos en la pieza que les toca, y empuñadura de verdad (la suya caía 38° hacia atrás).
// - x-arx-160: empuñadura nueva (tumbada 45° y con escamas), alojamiento del gatillo, brocal y costados en relieve, y el
//   hueco del lomo, por el que se veía el cielo, cerrado.
//   node tools/rehacer-cajones.mjs   (después de arreglar-piezas.mjs)
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { nuevo } from "./lib/torno.mjs";
import { bisel, curva, empunadura, tira } from "./lib/empunadura.mjs";
import { flanco, nervio, panel, pasador, placa, rect } from "./lib/herrajes.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8"));
const mm = (P) => P.map(([x, y]) => [x / 1e3, y / 1e3]), k = (c, f) => c.map((q) => q * f);
/** Vértices de un triángulo de la pieza: [x, y, z, nx, ny, nz, color…]. */
const leer = (p, i) => [0, 1, 2].map((q) => { const v = p.idx[i + q], n = p.C?.k ?? 0; return [...[0, 1, 2].map((a) => p.P[v * 3 + a]), ...[0, 1, 2].map((a) => p.N[v * 3 + a]), ...Array.from({ length: n }, (_, a) => p.C.d[v * n + a])]; });
/** Se queda con la parte de `poly` donde f(v) <= 0 (f lineal en x, y). */
function corta(poly, f) { const D = poly.map(f), O = []; for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length; if (D[i] <= 0) O.push(poly[i]); if ((D[i] < 0 && D[j] > 0) || (D[i] > 0 && D[j] < 0)) { const t = D[i] / (D[i] - D[j]); O.push(poly[i].map((x, a) => x + (poly[j][a] - x) * t)); } } return O.length > 2 ? O : null; }
/** Rehace la pieza con la lista de polígonos y lo que traiga `g` (modelado aparte). */
function arma(p, L, g) {
  const n = p.C?.k ?? 0; p.P = []; p.N = []; p.idx = []; if (n) p.C = { d: [], k: n }; const m = new Map(), pon = (v) => { const K = v.map((x) => Math.round(x * 1e5)).join(); let i = m.get(K); if (i === undefined) { m.set(K, (i = p.P.length / 3)); p.P.push(v[0], v[1], v[2]); p.N.push(v[3], v[4], v[5]); if (n) p.C.d.push(...v.slice(6, 6 + n)); } p.idx.push(i); };
  for (const q of L) for (let i = 1; i + 1 < q.length; i++) for (const v of [q[0], q[i], q[i + 1]]) pon(v);
  for (const i of g.idx) pon([...g.P.slice(i * 3, i * 3 + 3), ...g.N.slice(i * 3, i * 3 + 3), ...g.C.d.slice(i * 3, i * 3 + 3), 1]);
}
const color = (p) => { const n = p.C?.k ?? 0; return n ? [0, 1, 2].map((c) => { const v = p.C.d.filter((_, i) => i % n === c).sort((a, b) => a - b); return v[v.length >> 1]; }) : [1, 1, 1]; };
/** Raíl Picatinny: base con chaflán y dientes de 5 mm cada 10. */
function rail(g, x0, x1, y0, y1, c) { bisel(g, [[x0, y0], [x1, y0], [x1, y1], [x0 + (y1 - y0) * 1.2, y1]], -0.0082, 0.0082, 0.0012, c); for (let x = x0 + 0.008; x + 0.0052 < x1; x += 0.01) bisel(g, [[x, y1 - 0.0015], [x + 0.0052, y1 - 0.0015], [x + 0.0052, y1 + 0.0036], [x + 0.0047, y1 + 0.0044], [x + 0.0005, y1 + 0.0044], [x, y1 + 0.0036]], -0.0105, 0.0105, 0.0018, c); }
function rehaz(id, f) {
  const e = MAN.weapons.find((w) => w.id === id); if (e.cajonNuevo) return; const ps = parse(readFileSync(DIR + e.file)), P = (r) => ps.find((p) => p.role === r), antes = ps.reduce((a, p) => a + p.idx.length / 3, 0);
  f(e, P); writeFileSync(DIR + e.file, build(ps)); for (const r of ["receiver", "grip"]) { const b = boxOf([P(r)]); e.partBounds[r] = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (e.profiles?.[r]) e.profiles[r] = profile([P(r)]); }
  const T = boxOf(ps); e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; e.cajonNuevo = true; e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); console.log(id, antes, "->", e.triangles, "tri");
}
const junta = (e, x, y, w) => { for (const j of ["grip", "gripFace"]) { e.joints[j].pos = [x, y, 0]; e.joints[j].size = [w, 0]; } };
rehaz("w-xm8", (e, P) => {
  const R = P("receiver"), G = P("grip"), cr = color(R), cg = color(G), L = [], g = nuevo(), m = nuevo();
  // lomo: rampa desde la rabera y plano a 84 mm (fuera el puente)
  const rampa = (v) => v[1] - 0.0625 - (v[0] + 0.19) * 0.62, plano = (v) => v[1] - 0.0838, detras = (v) => v[0] + 0.19, delante = (v) => -0.19 - v[0];
  for (let i = 0; i < R.idx.length; i += 3) { const t = leer(R, i), a = corta(t, detras); if (a) L.push(a); let b = corta(t, delante); if (b) b = corta(b, rampa); if (b) b = corta(b, plano); if (b) L.push(b); }
  // bajos del cajón: venían con la empuñadura y cambiaban de color con ella
  for (let i = 0; i < G.idx.length; i += 3) { const t = leer(G, i), x = t.map((v) => v[0] * 1e3), y = t.map((v) => v[1] * 1e3); if (x.every((q) => q > -84 && q < -37) && y.every((q) => q < -26)) continue; /* (retén en zigzag, colgando del guardamonte) */ const a = corta(t, (v) => -0.0035 - v[1]); if (a) { const b = corta(a, (v) => -0.188 - v[0]); if (b) L.push(b); } }
  // tapa del lomo, raíl y suelo de los bajos
  bisel(g, mm([[-188, 58], [-14, 58], [-40, 84.6], [-154, 84.6], [-188, 63.4]]), -0.0215, 0.0216, 0.0065, cr); bisel(g, mm([[-64, 66], [101, 66], [101, 82.6], [-64, 84.6]]), -0.0138, 0.0138, 0.005, cr);
  rail(g, -0.148, 0.101, 0.083, 0.0885, k(cr, 0.92));
  bisel(g, mm([[-187, 27], [-46, 27], [-46, -7.5], [-174, -7.5], [-187, 5]]), -0.0208, 0.0208, 0.0026, cr);
  bisel(g, mm([[-58, -4], [-48.5, -4], [-48.5, -27], [-51.5, -34], [-56, -34], [-58, -26]]), -0.0062, 0.0062, 0.0014, k(cr, 0.85)); for (const y of [-21, -25, -29]) bisel(g, mm([[-59, y], [-55, y], [-55, y - 2], [-59, y - 2]]), -0.0056, 0.0056, 0.0004, k(cr, 0.6));
  const o = k(cr, 0.8); tira(g, curva(mm([[-62, -5], [-63.5, -22], [-70, -34], [-84, -38.5], [-104, -38], [-121, -33.5], [-131, -27]])), 0.0044, 0.0125, cr); tira(g, curva(mm([[-93, -5], [-96, -14], [-95, -24], [-89.5, -32.5]])), 0.0048, 0.0068, o);
  arma(R, L, g); const h = nuevo(), F = flanco(R); // herrajes sobre la piel nueva
  for (const s of [1, -1]) {
    panel(h, F, [-0.178, -0.126, 0.03, 0.05], k(cr, 0.9), s, { h: 0.0014 }); for (let i = 0; i < 5; i++) placa(h, mm([[-262 + i * 11, 29], [-256.5 + i * 11, 29], [-251 + i * 11, 53], [-256.5 + i * 11, 53]]), F(-0.262, -0.2, 0.029, 0.053, s), s, 0.0013, k(cr, 0.75), 0.0006);
    for (const [x, y] of [[-70, 8], [-150, 8]]) pasador(h, F, [x / 1e3, y / 1e3], cr, s); nervio(h, F, mm([[-120, 14.5], [-50, 14.5]]), cr, s);
  }
  arma(R, Array.from({ length: R.idx.length / 3 }, (_, i) => leer(R, i * 3)), h);
  empunadura(m, { arriba: { x0: -0.1725, x1: -0.12, y: -0.003 }, abajo: { x0: -0.2035, x1: -0.156, y0: -0.099, y1: -0.113 }, w: 0.0186, palma: 0.0055, dedos: 0.0022, n: 2.5 }, cg); arma(G, [], m); junta(e, -0.1463, -0.004, 0.0525);
  const y = 0.0929; if (e.sockets.top) e.sockets.top.pos = [-0.03, y, 0]; if (e.sockets.rail) e.sockets.rail.pos = [-0.0235, y, 0], (e.sockets.rail.length = 0.249);
});
rehaz("x-arx-160", (e, P) => {
  const R = P("receiver"), G = P("grip"), cr = color(R), cg = color(G), g = nuevo(), m = nuevo(), o = k(cr, 0.8), L = [];
  // (el gatillo quedaba a 4 cm del mango: fuera, y uno a su sitio)
  for (let i = 0; i < R.idx.length; i += 3) { const t = leer(R, i); if (!t.every((v) => v[0] > -0.0201 && v[0] < -0.0091 && v[1] < 0.0134 && Math.abs(v[2]) < 0.00685)) L.push(t); }
  bisel(g, mm([[-204, 96], [-56, 96], [-56, 111.6], [-198, 111.6], [-204, 107]]), -0.0238, 0.0234, 0.0042, cr); // hueco del lomo
  bisel(g, mm([[-122, 26], [6, 26], [6, 6.5], [-46, 9.5], [-108, 9.5], [-122, 18]]), -0.0192, 0.0192, 0.0026, cr); // alojamiento del gatillo
  tira(g, curva(mm([[-30, 11], [-32.5, 1], [-31.5, -9.5], [-26, -19.5]])), 0.0048, 0.007, o);
  // brocal con rebordes y costados de dos niveles
  bisel(g, mm([[2, 36], [2, -5.5], [90, -5.5], [104, 3], [112, 20], [112, 36]]), -0.0278, 0.0275, 0.0034, cr); bisel(g, mm([[0, 3], [0, -8], [97, -8], [101, -1], [101, 3]]), -0.0292, 0.0289, 0.0022, k(cr, 0.88));
  for (let i = 0; i < 6; i++) bisel(g, mm([[18 + i * 12, 8], [23 + i * 12, 8], [33 + i * 12, 30], [28 + i * 12, 30]]), -0.0288, 0.0285, 0.0008, k(cr, 0.62));
  bisel(g, mm([[-229, 24], [-24, 24], [-6, 44], [-229, 44], [-233, 38], [-233, 29]]), -0.0278, 0.0275, 0.0032, cr); bisel(g, mm([[-222, 86], [-76, 86], [-66, 94], [-66, 101], [-214, 101], [-222, 95]]), -0.0272, 0.0269, 0.0028, cr);
  for (let i = 0; i < 6; i++) bisel(g, mm([[-216 + i * 9, 28.5], [-212.5 + i * 9, 28.5], [-212.5 + i * 9, 39.5], [-216 + i * 9, 39.5]]), -0.0285, 0.0282, 0.0006, k(cr, 0.65));
  arma(R, L, g); const h = nuevo(), F = flanco(R); for (const s of [1, -1]) { for (const [x, y] of [[-140, 34], [-60, 34], [-206, 93], [-90, 93], [-108, 15], [-8, 15]]) pasador(h, F, [x / 1e3, y / 1e3], cr, s); placa(h, rect(-0.19, -0.115, 0.0915, 0.0955, 0.001), F(-0.19, -0.115, 0.0915, 0.0955, s), s, 0.0002, k(cr, 0.3), 0.0001); }
  arma(R, Array.from({ length: R.idx.length / 3 }, (_, i) => leer(R, i * 3)), h);
  empunadura(m, { arriba: { x0: -0.1055, x1: -0.0525, y: 0.0113 }, abajo: { x0: -0.1375, x1: -0.0905, y0: -0.085, y1: -0.099 }, w: 0.0188, palma: 0.0055, dedos: 0.0024, n: 2.5 }, cg); arma(G, [], m); junta(e, -0.0792, 0.0113, 0.053);
});
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
