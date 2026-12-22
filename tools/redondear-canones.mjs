#!/usr/bin/env node
// Cañones de pocos lados (cuadrados, pentagonales, hexagonales) de las armas de pack: recorre cada arma desde la boca hacia atrás por
// secciones y, si el tubo tiene pocas caras, lo cambia por un torneado con el mismo perfil (misma área en cada sección), 18 lados y
// ánima hueca. Lo que no es tubo (punto de mira, cubiertas) se queda.
//   node tools/redondear-canones.mjs [--ids a,b]            → lista
//   node tools/redondear-canones.mjs [--ids a,b] --escribir → arregla (idempotente: un cañón torneado ya no se detecta)
import { readFileSync, writeFileSync } from "node:fs";
import { parse, build } from "./glb-piezas.mjs";
import { disena, nuevo, perfilDe, torno } from "./lib/torno.mjs";
const A = process.argv, opt = (n, d) => { const i = A.indexOf("--" + n); return i > 0 ? A[i + 1] : d; }, ids = opt("ids", ""), W = A.includes("--escribir"), DIR = "assets/weapons/", PASO = 0.0008, GORDOS = /x-(fusil-[45]|sniper-1|shotgun-1)$/;
/** Tubos que no salen por la boca del arma (gas, láser, segundo cañón): punto de partida en el corte. */
const OTROS = { "x-subfusil-1": [[0.1555, 0.0571, -0.0003]], "x-subfusil-7": [[0.177, -0.0048, -0.0013]], "x-shotgun-1": [[0.49, 0.078, 0]], "x-fusil-4": [[0.33, -0.02, 0]], "x-pistol-2": [[0.092, 0.035, 0]] };
/** Tubos lisos y desproporcionados que ganan forma: `fino` = cañón con recámara, conicidad y freno; `camisa` = camisa anillada y cañón que asoma. */
const ESTILO = { "x-fusil-4": ["fino", 0.0125], "x-fusil-5": ["fino", 0.0125], "x-sniper-1": ["camisa", 0.0105], "x-shotgun-1": ["fino", 0.0165] };
/** Cañones aplastados por una reducción antigua: se les pone un tubo encima [x0, x1, y, z, radio]. */
const ENCIMA = { "x-p5-mg338": [0.16, 0.503, 0.0565, 0.0005, 0.0098], "x-fusil-6": [0.36, 0.5175, 0.0418, 0, 0.0094] };
const MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), SEL = MAN.weapons.filter((e) => /^(x|w)-/.test(e.id) && e.sockets?.muzzle && (!ids || ids.split(",").includes(e.id)));
/** Contornos cerrados del corte x = c (y, z), con los triángulos que los forman. */
function corte(p, c) {
  const S = []; for (let t = 0; t < p.idx.length; t += 3) { const v = [0, 1, 2].map((k) => { const i = p.idx[t + k] * 3; return [p.P[i], p.P[i + 1], p.P[i + 2]]; }), q = []; for (let k = 0; k < 3; k++) { let a = v[k], b = v[(k + 1) % 3]; if ((a[0] < c) === (b[0] < c)) continue; if (a[0] > b[0] || (a[0] === b[0] && a[1] > b[1])) [a, b] = [b, a]; const f = (c - a[0]) / (b[0] - a[0]); q.push([a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]); } if (q.length === 2) S.push(q); }
  const key = (q) => Math.round(q[0] * 3e4) + "," + Math.round(q[1] * 3e4), N = new Map(); S.forEach((s, i) => s.forEach((q) => { const k = key(q); (N.get(k) ?? N.set(k, []).get(k)).push(i); })); const vis = new Set(), out = [];
  for (let i = 0; i < S.length; i++) { if (vis.has(i)) continue; const pila = [i], L = []; vis.add(i); while (pila.length) { const j = pila.pop(); L.push(S[j]); for (const q of S[j]) for (const n of N.get(key(q))) if (!vis.has(n)) { vis.add(n); pila.push(n); } } out.push(L); } return out;
}
/** Radio del contorno alrededor de (y, z) en 48 rumbos (el más lejano), o null si no lo rodea. */
function rumbo(L, y, z) { const R = new Float64Array(48); for (const [a, b] of L) { const n = 12; for (let k = 0; k <= n; k++) { const u = a[0] + ((b[0] - a[0]) * k) / n - y, w = a[1] + ((b[1] - a[1]) * k) / n - z, i = Math.floor(((Math.atan2(u, w) / Math.PI + 1) * 24) % 48); R[i] = Math.max(R[i], Math.hypot(u, w)); } } return R.filter((v) => v > 0).length > 40 ? R : null; }
function tubo(p, boca, libre, tope) {
  let x1 = -9; if (libre) x1 = boca[0]; else for (const i of p.idx) if (Math.hypot(p.P[i * 3 + 1] - boca[1], p.P[i * 3 + 2] - boca[2]) < RMAX) x1 = Math.max(x1, p.P[i * 3]);
  const E = []; let y = boca[1], z = boca[2], malas = -30; // (se perdona el primer par de centímetros: puntos de mira y frenos)
  for (let x = x1 - 0.0004; x > x1 - 0.7; x -= PASO) {
    let ok = null; for (const L of corte(p, x)) { const u = L.flat(), lo = [0, 1].map((c) => Math.min(...u.map((q) => q[c]))), hi = [0, 1].map((c) => Math.max(...u.map((q) => q[c]))), cy = (lo[0] + hi[0]) / 2, cz = (lo[1] + hi[1]) / 2; if (Math.hypot(cy - y, cz - z) > (E.length ? 0.0022 : 0.012)) continue; const R = rumbo(L, cy, cz); if (!R) continue; const r = [...R].filter((v) => v > 0), mx = Math.max(...r), mn = Math.min(...r); if (mx > RMAX || mn / mx < +opt("aspecto", 0.62)) continue; const area = Math.sqrt(r.reduce((s, v) => s + v * v, 0) / r.length); if (!ok || area > ok.r) ok = { x, r: area, y: cy, z: cz, mx, forma: [...r].sort((a, b) => a - b)[Math.floor(r.length * 0.08)] / [...r].sort((a, b) => a - b)[Math.floor(r.length * 0.92)] }; }
    if (!ok) { if (++malas > 2) break; continue; } if (E.length && (ok.r > E.at(-1).r * 1.9 || (tope && ok.r > E[0].r * tope))) break; malas = 0; if (E.length > 3 && E.length < 9 && Math.abs(E[0].r - ok.r) > 0.004) E.length = 0; E.push(ok); if (E.length === 1 || E.length === 6) { y = ok.y; z = ok.z; }
  }
  return E;
}
/** Triángulo recortado por x ≤ c. */
function recorta(P3, c) { let q = P3; const o = []; for (let i = 0; i < q.length; i++) { const a = q[i], b = q[(i + 1) % q.length], da = a[0] <= c, db = b[0] <= c; if (da) o.push(a); if (da !== db) { const f = (c - a[0]) / (b[0] - a[0]); o.push(a.map((v, k) => v + (b[k] - v) * f)); } } return o; }
let RMAX = 0.024; // (hasta 38 mm en los de caña gorda)
for (const e of SEL) { RMAX = GORDOS.test(e.id) ? 0.038 : e.id === "x-shotgun-2" ? 0.028 : 0.024;
  const ps = parse(readFileSync(DIR + e.file)), boca = e.sockets.muzzle.pos; let hecho = false;
  const suelta = ENCIMA[e.id]; if (suelta && !ps.some((p) => p.mat.name === "canon")) { console.log(`${e.id}: tubo nuevo sobre el aplastado`); if (W) { const [x0, x1, y, z, r] = suelta, g = nuevo(), base = ps.find((p) => p.role === "front"); torno(g, perfilDe([[x0, r], [x0 + (x1 - x0) * 0.3, r], [x0 + (x1 - x0) * 0.31, r * 0.9], [x1, r * 0.82]]), y, z, [0.8, 0.8, 0.8]); ps.push({ role: "front", ...g, mat: { ...structuredClone(base.mat), name: "canon" } }); hecho = true; } }
  for (const [p, punto, principal] of ps.filter((q) => q.role === "front" && q.mat.name !== "canon").flatMap((q) => [[q, boca, true], ...(OTROS[e.id] ?? []).map((o) => [q, o, false])])) {
    const E = tubo(p, punto, !principal, /x-pistol-[12346]/.test(e.id) ? 1.3 : 0); if (E.length < 14) continue; const f = E.map((q) => q.forma).sort((a, b) => a - b)[Math.floor(E.length * 0.5)], largo = E[0].x - E.at(-1).x;
    if (f > +opt("forma", 0.905)) continue; console.log(`${e.id}: tubo de ${Math.round(largo * 1000)} mm, r ${(E[0].r * 1000).toFixed(1)}..${(E.at(-1).r * 1000).toFixed(1)}, forma ${f.toFixed(2)} (${f < 0.76 ? 4 : f < 0.84 ? 5 : f < 0.89 ? 6 : 8} lados)`); if (!W) continue; hecho = true;
    const x0 = E.at(-1).x, cy = E.reduce((s, q) => s + q.y, 0) / E.length, cz = E.reduce((s, q) => s + q.z, 0) / E.length, rEn = (x) => { let b = E[0]; for (const q of E) if (Math.abs(q.x - x) < Math.abs(b.x - x)) b = q; return Math.max(b.mx, ...E.filter((q) => Math.abs(q.x - x) < PASO * 1.6).map((q) => q.mx)); };
    const g = nuevo(), pon = g.pon, col = [0, 0, 0]; let nc = 0;
    for (let t = 0; t < p.idx.length; t += 3) {
      const v = [0, 1, 2].map((k) => { const i = p.idx[t + k]; return [...p.P.slice(i * 3, i * 3 + 3), ...p.N.slice(i * 3, i * 3 + 3), ...(p.C ? [0, 1, 2].map((q) => p.C.d[i * p.C.k + q]) : [1, 1, 1])]; });
      if (v.every((q) => q[0] <= x0)) { v.forEach(pon); continue; }
      const q = recorta(v, x0), u = recorta(v.map((o) => [-o[0], ...o.slice(1)]), -x0).map((o) => [-o[0], ...o.slice(1)]); // (lo de detrás del corte se queda siempre; lo de delante, si no es tubo)
      for (let k = 1; k + 1 < q.length; k++) [q[0], q[k], q[k + 1]].forEach(pon);
      if (u.every((o) => Math.hypot(o[1] - cy, o[2] - cz) <= rEn(o[0]) + (e.id === "x-fusil-5" ? 0.013 : GORDOS.test(e.id) ? 0.0045 : 0.0006))) { for (let k = 0; k < 3; k++) col[k] += (v[0][6 + k] + v[1][6 + k] + v[2][6 + k]) / 3; nc++; } else for (let k = 1; k + 1 < u.length; k++) [u[0], u[k], u[k + 1]].forEach(pon);
    }
    const c = col.map((v) => (nc ? v / nc : 1)), Q = E.map((q) => [q.x, q.r]).reverse(); let K = [0]; // (perfil sin las estaciones que no aportan: ±0,2 mm)
    const parte = (a, b) => { let m = 0, w = -1; for (let i = a + 1; i < b; i++) { const h = Math.abs(Q[a][1] + ((Q[b][1] - Q[a][1]) * (Q[i][0] - Q[a][0])) / (Q[b][0] - Q[a][0]) - Q[i][1]); if (h > m) { m = h; w = i; } } if (m > 0.00022) { parte(a, w); parte(w, b); } else K.push(b); }; parte(0, Q.length - 1);
    let R = K.map((i) => Q[i]); const est = principal && ESTILO[e.id]; if (est) R = disena(R[0][0], R.at(-1)[0], R[0][1], est);
    if (principal) { const d = +(R.at(-1)[1] * 2).toFixed(4); if (Math.abs(d - e.sockets.muzzle.diameter) > 0.004) { console.log(`   diámetro de boca ${e.sockets.muzzle.diameter} -> ${d}`); e.sockets.muzzle.diameter = d; } }
    torno(g, perfilDe(R), cy, cz, c);
    p.P = g.P; p.N = g.N; p.C = g.C; p.idx = g.idx;
  }
  if (hecho) { writeFileSync(DIR + e.file, build(ps)); e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); }
}
if (W) writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
