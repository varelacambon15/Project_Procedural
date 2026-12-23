// Pistolas de corredera entera: la corredera de una se monta sobre el armazón de otra. La junta estaba en el centro de una caja que
// incluía miras, bloques y varillas, así que la ajena flotaba o se hundía hasta 1,5 cm. Aquí la junta es la LÍNEA DE APOYO (canto de
// abajo de la corredera) y el alto es el del cuerpo sin miras; y lo que venía repartido al revés cambia de pieza (estrías y punzón a la
// corredera; varilla guía y palancas al armazón). Se pasa la última, tras medir-juntas.mjs. Repetible.
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
const DIR = new URL("../assets/weapons/", import.meta.url).pathname, MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8"));
/** `y`: [canto de abajo, lomo] del cuerpo de la corredera (mm). `corredera` / `armazon`: cajas (x0, y0, x1, y1 en mm) de las islas que pasan a esa pieza.
 *  `taco`: x (mm) desde el que lo que cuelga por debajo de la línea se corta y pasa al armazón (con otro armazón quedaba al aire). `cara`: apoyo cuando se presta, si el canto lleva una pestaña. */
const PISTOLAS = {
  "x-p6-automag44": { y: [33, 57], cara: 36 }, "x-k-apex-11": { y: [52, 76] }, "x-k-halden-35": { y: [39, 60], taco: 56 }, "x-k-lark-22": { y: [26, 40] },
  "x-k-halden-45": { y: [40, 61], taco: 70, corredera: [[-70, 39, -20, 62]] },
  "x-k-halden-59": { y: [45, 69], taco: 72, corredera: [[-76, 33, -67, 67]], armazon: [[25, 33, 96, 43], [-19, 34, 23, 46]] },
  "x-k-morava-52": { y: [40, 66] }, "x-k-morava-9": { y: [36, 61] }, "x-k-onyx-30": { y: [31, 51], corredera: [[30, 34, 67, 56], [-20, 39, 13, 51]] },
  "x-k-titan-44": { y: [30, 53], cara: 32.5, corredera: [[-91, 33, -19, 51], [-100, 38, -73, 51]] }, "x-k-titan-50": { y: [28, 62] }, "x-k-whisper-6": { y: [22, 41] },
};
/** Parte la pieza en [lo que cae en alguna caja, el resto], por islas de malla. */
function islas(p, cajas) {
  const n = p.P.length / 3, par = Array.from({ length: n }, (_, i) => i), F = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, m = new Map(), B = new Map();
  for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(p.P[i * 3 + c] * 1e4)).join(); if (m.has(k)) par[F(i)] = F(m.get(k)); else m.set(k, i); }
  for (let i = 0; i < p.idx.length; i += 3) { par[F(p.idx[i])] = F(p.idx[i + 1]); par[F(p.idx[i + 1])] = F(p.idx[i + 2]); }
  for (const i of p.idx) { const r = F(i), b = B.get(r) ?? [9e9, 9e9, -9e9, -9e9], x = p.P[i * 3] * 1e3, y = p.P[i * 3 + 1] * 1e3; B.set(r, [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)]); }
  const si = [], no = []; for (let i = 0; i < p.idx.length; i += 3) { const b = B.get(F(p.idx[i])); (cajas.some(([x0, y0, x1, y1]) => b[0] > x0 && b[1] > y0 && b[2] < x1 && b[3] < y1) ? si : no).push(...p.idx.slice(i, i + 3)); } return [si, no];
}
/** Añade a `a` los triángulos `idx` de `b` (mismos canales de color; el que falte se rellena). */
function suma(a, b, idx) {
  const ka = a.C?.k ?? 0, kb = b.C?.k ?? 0, q = { ...a, P: [...a.P], N: [...a.N], C: ka ? { ...a.C, d: [...a.C.d] } : a.C, idx: [...a.idx] }, m = new Map();
  for (const i of idx) { let j = m.get(i); if (j === undefined) { j = q.P.length / 3; m.set(i, j); for (let c = 0; c < 3; c++) { q.P.push(b.P[i * 3 + c]); q.N.push(b.N[i * 3 + c]); } for (let c = 0; c < ka; c++) q.C.d.push(c < kb ? b.C.d[i * kb + c] : 1); } q.idx.push(j); } return q;
}
/** Corta la pieza por y = `h` (m) a partir de x > `x0`: [lo de arriba, ya con su tapa por debajo; triángulos sueltos de lo de abajo]. */
function taco(p, h, x0) {
  const k = p.C?.k ?? 0, V = (i) => [p.P[i * 3], p.P[i * 3 + 1], p.P[i * 3 + 2], p.N[i * 3], p.N[i * 3 + 1], p.N[i * 3 + 2], ...(k ? Array.from({ length: k }, (_, c) => p.C.d[i * k + c]) : [])], A = [], B = [], z = [9, -9], xs = [9, -9], w = 6 + k;
  const pon = (L, q) => { for (let i = 1; i + 1 < q.length; i++) L.push([q[0], q[i], q[i + 1]]); };
  for (let i = 0; i < p.idx.length; i += 3) {
    const t = [0, 1, 2].map((c) => V(p.idx[i + c])); if ((t[0][0] + t[1][0] + t[2][0]) / 3 < x0 || t.every((v) => v[1] >= h)) { A.push(t); continue; } if (t.every((v) => v[1] <= h)) { B.push(t); continue; }
    const up = [], dn = []; for (let j = 0; j < 3; j++) { const a = t[j], b = t[(j + 1) % 3], da = a[1] - h, db = b[1] - h; if (da >= 0) up.push(a); if (da <= 0) dn.push(a); if (da * db < 0) { const f = da / (da - db), m = a.map((v, c) => v + (b[c] - v) * f); up.push(m); dn.push(m); z[0] = Math.min(z[0], m[2]); z[1] = Math.max(z[1], m[2]); xs[0] = Math.min(xs[0], m[0]); xs[1] = Math.max(xs[1], m[0]); } } pon(A, up); pon(B, dn);
  }
  const col = k ? B[0][0].slice(6) : [], v = (x, q) => [x, h, q, 0, -1, 0, ...col]; A.push([v(xs[0], z[0]), v(xs[1], z[0]), v(xs[1], z[1])], [v(xs[0], z[0]), v(xs[1], z[1]), v(xs[0], z[1])]);
  const arma = (L) => { const q = { ...p, P: [], N: [], C: k ? { ...p.C, d: [] } : p.C, idx: [] }, m = new Map(); for (const t of L) for (const u of t) { const K = u.map((x) => Math.round(x * 1e5)).join(); let i = m.get(K); if (i === undefined) { i = q.P.length / 3; m.set(K, i); q.P.push(u[0], u[1], u[2]); q.N.push(u[3], u[4], u[5]); for (let c = 6; c < w; c++) q.C.d.push(u[c]); } q.idx.push(i); } return q; };
  return [arma(A), arma(B)];
}
for (const [id, A] of Object.entries(PISTOLAS)) {
  const e = MAN.weapons.find((w) => w.id === id), ps = parse(readFileSync(DIR + e.file)); let re = ps.find((p) => p.role === "receiver"), fr = ps.find((p) => p.role === "front"), n = 0;
  if (!e.corredera && (A.corredera || A.armazon || A.taco)) {
    const [aF, R] = islas(re, A.corredera ?? []), [aR, F] = islas(fr, A.armazon ?? []), re0 = re, fr0 = fr; n = (aF.length + aR.length) / 3;
    re = suma({ ...re0, idx: R }, fr0, aR); fr = suma({ ...fr0, idx: F }, re0, aF);
    if (A.taco) { const [up, dn] = taco(fr, A.y[0] / 1e3, A.taco / 1e3); fr = up; re = suma(re, dn, dn.idx); n += dn.idx.length / 3; }
    writeFileSync(DIR + e.file, build(ps.map((p) => (p === re0 ? re : p === fr0 ? fr : p))));
    for (const [rol, q] of [["receiver", re], ["front", fr]]) { const b = boxOf([q]); e.partBounds[rol] = { min: b.lo.map(r4), max: b.hi.map(r4) }; if (e.profiles?.[rol]) e.profiles[rol] = profile([q]); }
  }
  e.corredera = true; e.triangles = Math.round(parse(readFileSync(DIR + e.file)).reduce((a, p) => a + p.idx.length / 3, 0)); const [y0, y1] = A.y, antes = `${r4(e.joints.front.pos[1])}/${e.joints.front.size[0]}`;
  for (const j of ["front", "frontFace"]) { e.joints[j].pos = [e.joints[j].pos[0], r4((j === "frontFace" ? A.cara ?? y0 : y0) / 1e3), 0]; e.joints[j].size = [r4((y1 - y0) / 1e3), 0]; }
  console.log(id.padEnd(17), "junta", antes, "->", `${y0 / 1e3}/${(y1 - y0) / 1e3}`, n ? `· ${n} tri cambian de pieza` : "");
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
