#!/usr/bin/env node
// Corte limpio entre empuñadura y cajón (idempotente por la marca `corteMango`). Los modelos se trocearon triángulo a
// triángulo y la frontera quedaba en dientes de sierra: se veía con el mango de otro color y al montar uno ajeno.
// Aquí se juntan las dos piezas, se parte cada triángulo por la línea de verdad (tapa del mango y correa delantera, sin
// llevarse el guardamonte ni el gatillo) y se recalculan cajas, perfiles y junta.
import { readFileSync, writeFileSync } from "node:fs";
import { nuevo } from "./lib/torno.mjs";
import { curva, tira } from "./lib/empunadura.mjs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), LEJOS = 900;
/** Tramos convexos (mm) a la izquierda de la frontera delantera `F` ([x, y] de arriba abajo); el primer punto da la altura de la tapa. */
const bandas = (F, x0 = -LEJOS) => F.slice(1).map((q, i) => [[x0, F[i][1]], F[i], q, [x0, q[1]]]);
const CORTES = {
  "x-p4-hk45": bandas([[-19, 16.9], [-24.5, -7], [-24.5, -200]]),
  "x-p4-welrod": bandas([[-57, 4], [-57, -200]]),
  "x-p4-cz75": bandas([[-22, 18.9], [-28.5, -5], [-28.5, -200]]),
  "x-p4-cp33": bandas([[-4.5, 11.7], [-4, 3], [-8.5, -5], [-8.5, -200]]),
  "x-p4-m9": bandas([[-35.5, 16.2], [-34, 5], [-38.5, -9], [-38.5, -200]]),
  "x-p4-mk23": bandas([[-42, 12.5], [-44, 3], [-43.5, -8.5], [-43.5, -200]]),
  "x-pistol-1": bandas([[-31, 14.6], [-36.5, 0], [-39.5, -10], [-39.5, -200]]),
  "x-p4-nagant": bandas([[-46, 14.4], [-46, -200]]),
  "x-p4-vector": [[[-90, 77.6], [-8, 77.6], [-11, 66], [-90, 66]], [[-90, 66], [-11, 66], [-14.5, 50], [-90, 50]], [[-90, 50], [-14.5, 50], [-32, -7.3], [-90, 12.9]]], // (la pletina de abajo une el mango con el brocal: es del cajón)
  "x-p4-qb327": bandas([[-311, 42], [-311, -400]]),
  "x-p5-mg4hk": bandas([[-258, -38.5], [-276.5, -69], [-279, -76], [-279, -400]]),
  "x-p4-m2": bandas([[-200, 32.6], [-200, -400]]),
  "x-p4-m249": [[[-250, 29.5], [-165, 25], [-165, -20], [-250, -20]], [[-300, -20], [-165, -20], [-165, -400], [-300, -400]]],
};
Object.assign(CORTES, {
  "x-subfusil-8": bandas([[-76, -13], [-76, -200]]), // (llevaba pegadas las tapas de debajo del cajón y media guarda)
  "x-sniper-1": bandas([[-280.5, -9.3], [-286.5, -28], [-296.3, -53], [-296.5, -60], [-285, -64], [-285, -300]]),
  "x-pistol-5": bandas([[-28.5, -2], [-49.5, -29.5], [-50.5, -36], [-40, -37], [-40, -200]]),
  "x-shotgun-2": bandas([[-408, 28.1], [-404, 0], [-402.5, -16], [-404.5, -17], [-405, -29], [-400, -30], [-400, -300]]),
  "x-mgp7": bandas([[-94.5, -10], [-103, -29.5], [-107, -41], [-107, -300]]),
});
/** Solo gatillo y guardamonte: lo que el mango tenga dentro de estos polígonos convexos pasa al cajón (así no cambia de color con el mango ni se va con él). */
const caja = (x0, y0, x1, y1) => [[x0, y1], [x1, y1], [x1, y0], [x0, y0]];
const AL_CAJON = {
  "x-fusil-3": [[[-131, 12], [-40, 12], [-40, -30], [-142, -30], [-142, 3]]], "x-fusil-7": [[[-94.8, 1], [-70, 1], [-70, -12], [-99.4, -12]]],
  "x-subfusil-1": [caja(-84.5, -35, -40, 10.2), caja(-91.8, -28.5, -84.5, -17)], "x-subfusil-2": [[[-118, 1], [-80, 1], [-80, -10], [-119.5, -10]]], "x-subfusil-3": [[[-57.2, -2.5], [-25, -2.5], [-25, -14], [-60.3, -14]]],
  "x-subfusil-4": [caja(-95.9, -40, -70, 0.5)], "x-subfusil-5": [caja(-101, 0, -70, 19)], "x-subfusil-6": [caja(-66, -32, -10, 11), [[-76.5, -17.5], [-66, -17.5], [-66, -31], [-78, -31]]],
  "x-p5-lpm1": [caja(-75.5, -25, -55, 8)], "x-p4-m24": [caja(-206.5, -30, -180, 40)], "x-arx-160": [[[-30, 12], [10, 12], [10, -16], [-42.3, -16]], [[-42.3, -16], [10, -16], [10, -31.5], [-60.5, -31.5]], [[-60.5, -31.5], [10, -31.5], [10, -90], [-71, -90], [-71, -40.5]]],
  "x-sniper-0": [[[-256.2, -46.5], [-190, -46.5], [-190, -95], [-257.2, -95]]], "x-sniper-2": [caja(-239, -30, -190, -1), [[-239, -30], [-190, -30], [-190, -80], [-247, -80], [-245, -48]]],
  "x-ak12": [caja(-214, -20, -140, 40)], "x-k-mauler-b": [caja(-105, -100, -40, 0), [[-107.8, -3], [-105, -3], [-105, -17.5], [-110, -17.5]], caja(-117.5, -100, -105, -84)], "x-k-falke-36": [caja(-169, -40, -140, -20)], "x-k-tundra-7": [caja(-218.5, -60, -195, -33.5)],
  "x-p4-m82": [caja(-341, -45, -325, -27.5), caja(-337, -5, -325, 3)], "x-p4-g36c": [[[-49.5, 1.5], [20, 3.5], [20, -60], [-49.5, -60]], caja(-61.2, -45, -49.5, -18)], "x-p5-esc1": [[[-221, 12.5], [-120, 12.5], [-120, -18], [-209.5, -18]], caja(-209.5, -25, -120, -18)],
  "x-pistol-2": [[[-25, 11], [20, 11], [20, -15], [-29.7, -15], [-29.7, -3.5]]], "x-p4-lvoa-c": [caja(-123.5, -10, -100, 28)], "x-zc57": [[[-24, 8], [-15, 8], [-15, -4], [-30.5, -4]]],
};
for (const id of Object.keys(AL_CAJON)) CORTES[id] = AL_CAJON[id];
/** Islas que sobran en el mango: [x0, y0, x1, y1] (mm) que las contiene enteras. (sniper-2: el aro antiguo, cruzado con el guardamonte bueno.) */
const SOBRA = { "x-sniper-2": [-264, -71, -212.5, -25] };
const quita = (p, [x0, y0, x1, y1]) => { const n = p.P.length / 3, par = Array.from({ length: n }, (_, i) => i), F = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, m = new Map(), B = new Map(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(p.P[i * 3 + c] * 1e4)).join(); if (m.has(k)) par[F(i)] = F(m.get(k)); else m.set(k, i); }
  for (let i = 0; i < p.idx.length; i += 3) { par[F(p.idx[i])] = F(p.idx[i + 1]); par[F(p.idx[i + 1])] = F(p.idx[i + 2]); } for (const i of p.idx) { const r = F(i), b = B.get(r) ?? [9e9, 9e9, -9e9, -9e9], x = p.P[i * 3] * 1e3, y = p.P[i * 3 + 1] * 1e3; B.set(r, [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]); }
  const a = p.idx.length; p.idx = p.idx.filter((_, i) => { const b = B.get(F(p.idx[i - (i % 3)])); return !(b[0] > x0 && b[1] > y0 && b[2] < x1 && b[3] < y1); }); console.log("  fuera", (a - p.idx.length) / 3, "tri"); };
/** Dónde se cuelga un mango ajeno cuando el propio es mucho más ancho: detrás del gatillo (qb327) o a ras del lomo (nagant). */
const AQUI = { "x-p4-qb327": -0.338, "x-p4-nagant": -0.075 };
/** Recorta un polígono de vértices [x,y,z,nx,ny,nz,r,g,b…] por la recta a→b (mm): devuelve [dentro (izquierda del sentido de giro), fuera]. */
function parte(poly, a, b, s) {
  const d = (v) => s * ((b[0] - a[0]) * (v[1] * 1e3 - a[1]) - (b[1] - a[1]) * (v[0] * 1e3 - a[0])), D = poly.map(d), I = [], O = [], eps = 1e-6;
  if (D.every((q) => q >= -eps)) return [poly, null]; if (D.every((q) => q <= eps)) return [null, poly];
  for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length, p = poly[i], q = poly[j]; if (D[i] >= -eps) I.push(p); if (D[i] <= eps) O.push(p); if ((D[i] > eps && D[j] < -eps) || (D[i] < -eps && D[j] > eps)) { const t = D[i] / (D[i] - D[j]), m = p.map((x, k) => x + (q[k] - x) * t); I.push(m); O.push(m); } }
  return [I.length > 2 ? I : null, O.length > 2 ? O : null];
}
const giro = (P) => (P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1);
const ref = (r) => { const k = r.C?.k ?? 0; return (i) => [r.P[i * 3], r.P[i * 3 + 1], r.P[i * 3 + 2], r.N[i * 3], r.N[i * 3 + 1], r.N[i * 3 + 2], ...(k ? Array.from({ length: k }, (_, c) => r.C.d[i * k + c]) : [])]; };
const arma = (r, L) => { const k = r.C?.k ?? 0, q = { ...r, P: [], N: [], C: k ? { d: [], k } : null, idx: [] }, m = new Map(), pon = (v) => { const K = v.map((x) => Math.round(x * 1e5)).join(); let i = m.get(K); if (i === undefined) { i = q.P.length / 3; m.set(K, i); q.P.push(v[0], v[1], v[2]); q.N.push(v[3], v[4], v[5]); if (k) q.C.d.push(...v.slice(6)); } q.idx.push(i); };
  for (const p of L) for (let i = 1; i + 1 < p.length; i++) { const [a, b, c] = [p[0], p[i], p[i + 1]], u = [0, 1, 2].map((q) => b[q] - a[q]), v = [0, 1, 2].map((q) => c[q] - a[q]); if (Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) > 1e-11) [a, b, c].forEach(pon); } return q; };
for (const [id, R] of Object.entries(CORTES)) {
  const e = MAN.weapons.find((w) => w.id === id); if (!e || e.corteMango) continue;
  const ps = parse(readFileSync(DIR + e.file)), antes = ps.reduce((a, p) => a + p.idx.length / 3, 0), sal = [];
  let nR = 0, nG = 0; const gr = ps.find((p) => p.role === "grip"), re = ps.find((p) => p.role === "receiver"), LG = [], LR = [], solo = !!AL_CAJON[id]; if (SOBRA[id]) quita(gr, SOBRA[id]);
  if (solo) { const V = ref(re); for (let i = 0; i < re.idx.length; i += 3) LR.push([0, 1, 2].map((c) => V(re.idx[i + c]))); }
  for (const p of ps) {
    if (p.role !== "grip" && p.role !== "receiver") continue; if (solo && p === re) continue; const V = ref(p);
    for (let i = 0; i < p.idx.length; i += 3) { let resto = [[0, 1, 2].map((c) => V(p.idx[i + c]))]; const dentro = [];
      for (const poly of R) { const s = giro(poly), sig = []; for (const t of resto) { let q = t; for (let k = 0; k < poly.length && q; k++) { const [a, b] = parte(q, poly[k], poly[(k + 1) % poly.length], s); if (b) sig.push(b); q = a; } if (q) dentro.push(q); } resto = sig; }
      if (dentro.length && p.role === "receiver") nG++; if (resto.length && p.role === "grip") nR++; if (solo) { LG.push(...resto); LR.push(...dentro); if (dentro.length) nR++; } else { LG.push(...dentro); LR.push(...resto); } }
  }
  const G = arma(gr, LG), C = arma(re, LR); for (const p of ps) if (p === gr) sal.push(G); else if (p === re) sal.push(C); else if (p.role !== "grip" && p.role !== "receiver") sal.push(p);
  writeFileSync(DIR + e.file, build(sal)); for (const [rol, q] of [["grip", G], ["receiver", C]]) { const b = boxOf([q]); e.partBounds[rol] = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (e.profiles?.[rol]) e.profiles[rol] = profile([q]); }
  { // junta: ancho y centro del mango bajo su tapa (el mayor de cuatro cortes si la tapa es inclinada)
    const b = boxOf([G]), ancho = (y) => { let x0 = 9, x1 = -9; for (let i = 0; i < G.idx.length; i += 3) for (let k = 0; k < 3; k++) { const a = G.idx[i + k] * 3, c = G.idx[i + ((k + 1) % 3)] * 3, d0 = G.P[a + 1] - y, d1 = G.P[c + 1] - y; if (d0 * d1 < 0) { const x = G.P[a] + ((G.P[c] - G.P[a]) * d0) / (d0 - d1); x0 = Math.min(x0, x); x1 = Math.max(x1, x); } } return [x1 - x0, (x0 + x1) / 2]; };
    const [w, x] = id === "x-p5-esc1" ? [0.054, -0.242] /* (tapa en rampa: medida a mano) */ : solo ? [0.003, 0.009, 0.016, 0.024].map((d) => ancho(b.hi[1] - d)).sort((p, q) => q[0] - p[0])[id === "x-ak12" ? 1 : 0] : ancho(b.hi[1] - 0.002);
    for (const j of ["grip", "gripFace"]) if (e.joints?.[j]) { e.joints[j].pos = [r4(x), r4(solo ? e.joints[j].pos[1] : b.hi[1]), 0]; e.joints[j].size = [r4(w), 0]; } if (AQUI[id] && e.joints?.grip) e.joints.grip.pos[0] = AQUI[id];
  }
  const T = boxOf(sal); e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; e.corteMango = true; e.triangles = Math.round(sal.reduce((a, p) => a + p.idx.length / 3, 0));
  console.log(id, antes, "->", e.triangles, "tri · al mango", nG, "· al cajón", nR, "· junta", JSON.stringify(e.joints?.grip?.pos), e.joints?.grip?.size?.[0]);
}
// Lo que venía como «mango» de la x-shotgun-1 es solo su guardamonte (la mano coge la garganta de la culata): va con el cajón y el arma no cambia de empuñadura.
{ const e = MAN.weapons.find((w) => w.id === "x-shotgun-1"); if (!e.noGrip) { const ps = parse(readFileSync(DIR + e.file)), re = ps.find((p) => p.role === "receiver"), L = [], K = []; for (const p of ps) if (p.role === "grip" || p === re || p.role === "stock") { const V = ref(p); for (let i = 0; i < p.idx.length; i += 3) { const t = [0, 1, 2].map((c) => V(p.idx[i + c])), x = (t[0][0] + t[1][0] + t[2][0]) / 3, y = (t[0][1] + t[1][1] + t[2][1]) / 3;
    if (p.role === "stock") { if (!(x > -0.141 && y < -0.0215 + (x + 0.12) * 0.44) && !t.every((v) => Math.abs(v[2]) < 0.0181 && v[0] > -0.1415 && v[1] < 0.03)) K.push(t); } else if (!t.every((v) => Math.abs(v[2]) < 0.0181 && v[0] < -0.0185 && v[1] < 0.0341)) L.push(t); } } // (el arco venía partido entre el cajón y la culata, y sin gatillo: fuera, y uno entero nuevo)
  const st = ps.find((p) => p.role === "stock"), g = nuevo(), col = [0, 1, 2].map((c) => re.C.d[c] * 0.8); tira(g, curva([[-0.012, 0.004], [-0.015, -0.012], [-0.021, -0.028], [-0.033, -0.0385], [-0.05, -0.0415], [-0.067, -0.0395], [-0.077, -0.031], [-0.0795, -0.018], [-0.079, 0.002]]), 0.0042, 0.013, col); tira(g, curva([[-0.052, 0.006], [-0.0525, -0.006], [-0.0505, -0.016], [-0.0455, -0.0255], [-0.0425, -0.0285]]), 0.0055, 0.0075, col.map((q) => q * 0.75)); const T = ref(g); for (let i = 0; i < g.idx.length; i += 3) L.push([0, 1, 2].map((c) => [...T(g.idx[i + c]), ...(re.C.k === 4 ? [1] : [])]));
  const C = arma(re, L), Q = arma(st, K), sal = ps.filter((p) => p.role !== "grip").map((p) => (p === re ? C : p === st ? Q : p)), b = boxOf([C]); writeFileSync(DIR + e.file, build(sal)); e.partBounds.receiver = { min: b.lo.map(r4), max: b.hi.map(r4) }; delete e.partBounds.grip; if (e.profiles) { e.profiles.receiver = profile([C]); delete e.profiles.grip; } for (const j of ["grip", "gripFace"]) e.joints[j].size = [0, 0]; { const b = boxOf([Q]), T = boxOf(sal); e.partBounds.stock = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (e.profiles) e.profiles.stock = profile([Q]); e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; } e.approved = e.approved.filter((r) => r !== "grip"); e.triangles = Math.round(sal.reduce((a, p) => a + p.idx.length / 3, 0)); e.parts = e.parts.filter((p) => p.role !== "grip"); e.noGrip = true; console.log("x-shotgun-1: guardamonte al cajón, sin mango suelto"); } }
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
