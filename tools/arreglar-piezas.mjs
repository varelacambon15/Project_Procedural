#!/usr/bin/env node
// Arreglos a medida de piezas de pack (idempotente): la base que le faltaba al raíl del x-arx-160 (24 dientes sueltos a
// 4 mm del lomo) y el freno k-att-brake-lp5bolpm1, que era solo el aro delantero y quedaba como un disco en el aire.
import { readFileSync, writeFileSync } from "node:fs";
import * as THREE from "three";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { nuevo, torno } from "./lib/torno.mjs";
import { culata } from "./lib/rehacer.mjs";
import { almohada, bisel, curva, empunadura, tira } from "./lib/empunadura.mjs";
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
/** Caja [x0, x1, y0, y1] de la isla (vértices soldados) a la que pertenece cada vértice. */
function islas(p) { const n = p.P.length / 3, par = Array.from({ length: n }, (_, i) => i), F = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, m = new Map(); for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(p.P[i * 3 + c] * 1e4)).join(); if (m.has(k)) par[F(i)] = F(m.get(k)); else m.set(k, i); } for (let i = 0; i < p.idx.length; i += 3) { par[F(p.idx[i])] = F(p.idx[i + 1]); par[F(p.idx[i + 1])] = F(p.idx[i + 2]); } const C = new Map(); for (const i of p.idx) { const r = F(i), b = C.get(r) ?? [9, -9, 9, -9]; C.set(r, [Math.min(b[0], p.P[i * 3]), Math.max(b[1], p.P[i * 3]), Math.min(b[2], p.P[i * 3 + 1]), Math.max(b[3], p.P[i * 3 + 1])]); } return (i) => C.get(F(i)); }
/** Añade triángulos a la pieza `rol` de un arma y pone al día sus cajas. */
function anade(id, rol, marca, f) {
  const e = MAN.weapons.find((w) => w.id === id); if (e[marca]) return; const ps = parse(readFileSync(DIR + e.file)), r = ps.find((p) => p.role === rol), g = nuevo(), k = r.C?.k ?? 3, col = r.C ? [0, 1, 2].map((c) => { const v = r.C.d.filter((_, i) => i % k === c).sort((a, b) => a - b); return v[v.length >> 1]; }) : [1, 1, 1]; f(g, col, e);
  const b = r.P.length / 3; r.P = [...r.P, ...g.P]; r.N = [...r.N, ...g.N]; if (r.C) { const d = []; for (let i = 0; i < g.C.d.length; i += 3) d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2], ...(k === 4 ? [1] : [])); r.C.d = [...r.C.d, ...d]; } r.idx = [...r.idx, ...g.idx.map((i) => i + b)];
  writeFileSync(DIR + e.file, build(ps)); const B = boxOf([r]), T = boxOf(ps); e.partBounds[rol] = { min: B.lo.map(r4), max: B.hi.map(r4) }; e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; if (e.profiles?.[rol]) e.profiles[rol] = profile([r]); e[marca] = true; e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); console.log(id, rol, "+", g.idx.length / 3, "tri");
}
// Guardamanos calado del x-p4-lvoa-c: acababa en boca abierta sin cañón dentro (y el freno que se le montaba, en el aire)
anade("x-p4-lvoa-c", "front", "canon", (g, c, e) => {
  const y = 0.0846, z = 0.001, r = 0.0088, o = c.map((q) => q * 0.8); torno(g, [[0.018, 0], [0.018, r * 1.35], [0.12, r * 1.35], [0.122, r], [0.235, r], [0.236, r * 1.9], [0.262, r * 1.9], [0.263, r], [0.406, r], [0.4065, r * 1.18], [0.421, r * 1.18], [0.4215, r], [0.4372, r], [0.438, r - 0.0009], [0.438, 0.0048], [0.4377, 0.0044], [0.4227, 0.0044], [0.4226, 0]], y, z, o, { lados: 20 });
  e.sockets.muzzle = { ...e.sockets.muzzle, pos: [0.438, y, z], diameter: 0.0176 };
});
// Culata del x-k-nordlys: las tres varillas de la carrillera sin carrillera
anade("x-k-nordlys", "stock", "carrillera", (g, c) => { almohada(g, -0.533, -0.423, 0.083, 0.106, 0.0205, c, { zc: -0.0028 }); almohada(g, -0.5315, -0.4245, 0.0795, 0.0842, 0.0145, c.map((q) => q * 0.7), { zc: -0.0028, r: 0.002 }); });
// Empuñadura del x-sniper-1: un marco triangular de pletina sin sitio para la mano. Se quedan los bajos del cajón y el gatillo.
{
  const e = MAN.weapons.find((w) => w.id === "x-sniper-1");
  if (!e.empunadura) {
    const ps = parse(readFileSync(DIR + e.file)), p = ps.find((q) => q.role === "grip"), n = p.P.length / 3, par = Array.from({ length: n }, (_, i) => i), F = (i) => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, m = new Map();
    for (let i = 0; i < n; i++) { const k = [0, 1, 2].map((c) => Math.round(p.P[i * 3 + c] * 1e4)).join(); if (m.has(k)) par[F(i)] = F(m.get(k)); else m.set(k, i); } for (let i = 0; i < p.idx.length; i += 3) { par[F(p.idx[i])] = F(p.idx[i + 1]); par[F(p.idx[i + 1])] = F(p.idx[i + 2]); }
    const C = new Map(); for (const i of p.idx) { const r = F(i), b = C.get(r) ?? [9, -9]; C.set(r, [Math.min(b[0], p.P[i * 3]), Math.max(b[1], p.P[i * 3])]); }
    p.idx = p.idx.filter((_, i) => { const t = i - (i % 3), v = [0, 1, 2].map((k) => p.idx[t + k]), b = C.get(F(v[0])); return (b[0] > -0.29 && b[1] < -0.23) || v.every((q) => p.P[q * 3 + 1] > -0.0125 && p.P[q * 3] < -0.12); });
    writeFileSync(DIR + e.file, build(ps));
  }
  // (y la repisa del cargador que se apoyaba en el marco)
  if (!e.empunadura) { const ps = parse(readFileSync(DIR + e.file)), p = ps.find((q) => q.role === "magazine"); p.idx = p.idx.filter((_, i) => { const t = i - (i % 3); return ![0, 1, 2].every((k) => p.P[p.idx[t + k] * 3] < -0.055 && p.P[p.idx[t + k] * 3 + 1] < -0.06 && p.P[p.idx[t + k] * 3 + 1] > -0.12) || ![0, 1, 2].some((k) => p.P[p.idx[t + k] * 3] < -0.07); }); writeFileSync(DIR + e.file, build(ps)); const q = boxOf([p]); e.partBounds.magazine = { min: q.lo.map(r4), max: q.hi.map(r4) }; if (e.profiles?.magazine) e.profiles.magazine = profile([p]); }
  anade("x-sniper-1", "grip", "empunadura", (g, c) => {
    prisma(g, [[-0.206, -0.0115], [-0.122, -0.0115], [-0.117, -0.007], [-0.117, 0.002], [-0.206, 0.002]], -0.041, 0.041, c);
    empunadura(g, { arriba: { x0: -0.331, x1: -0.2805, y: -0.006 }, abajo: { x0: -0.3675, x1: -0.3185, y0: -0.119, y1: -0.1335 }, w: 0.0185, palma: 0.0055, dedos: 0.0024, n: 2.6 }, c);
    tira(g, curva([[-0.3, -0.05], [-0.283, -0.0585], [-0.26, -0.0615], [-0.238, -0.0605], [-0.2225, -0.052], [-0.2165, -0.036], [-0.215, -0.008]]), 0.0034, 0.0075, c);
  });
}
// Tambor y bandeja de la cinta del x-p5-rpd, 3 mm por debajo del cajón: se arriman
{ const e = MAN.weapons.find((w) => w.id === "x-p5-rpd");
  if (!e.bandeja) { const ps = parse(readFileSync(DIR + e.file)), d = 0.0044; for (const p of ps) { if (p.role !== "magazine") continue; for (let i = 1; i < p.P.length; i += 3) p.P[i] += d; } writeFileSync(DIR + e.file, build(ps)); const q = boxOf(ps.filter((p) => p.role === "magazine")), t = boxOf(ps); e.partBounds.magazine = { min: q.lo.map(r4), max: q.hi.map(r4) }; e.bounds = { min: t.lo.map(r4), max: t.hi.map(r4) }; e.sockets.magazine.pos[1] = r4(e.sockets.magazine.pos[1] + d); if (e.profiles?.magazine) e.profiles.magazine = profile(ps.filter((p) => p.role === "magazine")); e.bandeja = true; console.log("x-p5-rpd tambor +4,4 mm"); } }
// Cañones de cartulina: la bocacha era una lámina sin grosor y desde delante se veía a través. Pared por dentro, corona y ánima.
/** Forra por dentro el tubo de eje (y, z) y radio R entre x0 y x1 (con sus ventanas); al fondo, la boca del cañón. */
const forro = (id, x0, x1, y, z, R, { anima = 0.0042, gr = 0.0016 } = {}) => anade(id, "front", "forro", (g, c) => {
  const p = parse(readFileSync(DIR + MAN.weapons.find((w) => w.id === id).file)).find((q) => q.role === "front"), d = c.map((q) => q * 0.55);
  for (let t = 0; t < p.idx.length; t += 3) {
    const v = [0, 1, 2].map((k) => { const i = p.idx[t + k] * 3; return [p.P[i], p.P[i + 1] - y, p.P[i + 2] - z, p.N[i], p.N[i + 1], p.N[i + 2]]; }), r = v.map((q) => Math.hypot(q[1], q[2]));
    if (v.some((q, k) => q[0] < x0 || r[k] > R * 1.25 || r[k] < R * 0.6 || (q[4] * q[1] + q[5] * q[2]) / r[k] < 0.5)) continue;
    for (const k of [0, 2, 1]) { const q = v[k], f = (Math.min(r[k], R) - gr) / r[k]; g.pon([Math.min(q[0], x1 - 0.0002), y + q[1] * f, z + q[2] * f, -q[3], -q[4], -q[5], ...d]); }
  }
  torno(g, [[x1 - 0.0002, R - gr - 0.0002], [x1 + 0.0002, R - gr], [x1 + 0.0002, R - 0.0004], [x1 - 0.0004, R]].reverse(), y, z, c, { lados: 24, anima: false });
  torno(g, [[x0 + 0.0006, R - gr * 0.5], [x0 + 0.001, R * 0.62], [x0 + 0.004, R * 0.6], [x0 + 0.0044, anima + 0.0006], [x0 + 0.004, anima], [x0 - 0.014, anima], [x0 - 0.0141, 0]], y, z, c, { lados: 20 });
});
forro("x-p5-lpm1", 0.408, 0.4513, 0.085, 0, 0.0155); forro("x-k-helvet-5", 0.4885, 0.511, 0.0537, 0, 0.0104);
forro("x-k-pioneer-4", 0.3945, 0.4303, 0.0542, -0.0006, 0.0092); forro("x-k-bastion-l", 0.489, 0.5172, 0.0808, -0.0001, 0.0107);
/** Tapón torneado para un tubo liso abierto: corona y ánima. */
const corona = (id, x, y, z, R, r) => anade(id, "front", "forro", (g, c) => torno(g, [[x - 0.0006, R], [x + 0.0003, R - 0.0009], [x + 0.0003, r + 0.0005], [x - 0.0006, r], [x - 0.02, r], [x - 0.0201, 0]], y, z, c, { lados: 24 }));
corona("x-p5-lpm4", 0.4525, 0.0898, 0, 0.0088, 0.0043); corona("x-k-krone-45", 0.262, 0.0656, 0, 0.007, 0.0045); corona("x-k-borgia-12", 0.435, 0.0623, -0.001, 0.0133, 0.0095);
anade("x-k-borgia-12", "front", "tapaDeposito", (g, c) => torno(g, [[0.392, 0.0121], [0.393, 0.0136], [0.4065, 0.0136], [0.4085, 0.0122], [0.409, 0.0095], [0.4078, 0.0085], [0.4078, 0]], 0.0327, 0.0004, c, { lados: 20, anima: false }));
// Cañón del x-p4-m24: tubo abierto con dos chapas de rejilla a los lados; ahora cañón pesado torneado, con corona
{
  const e = MAN.weapons.find((w) => w.id === "x-p4-m24");
  if (!e.canon) { const ps = parse(readFileSync(DIR + e.file)), p = ps.find((q) => q.role === "front"); p.idx = p.idx.filter((_, i) => { const t = i - (i % 3); return ![0, 1, 2].every((k) => { const j = p.idx[t + k] * 3; return p.P[j] > 0.3185 && Math.hypot(p.P[j + 1] - 0.0693, p.P[j + 2] - 0.0009) < 0.0178; }); }); writeFileSync(DIR + e.file, build(ps)); }
  anade("x-p4-m24", "front", "canon", (g, c, q) => {
    torno(g, [[0.3, 0.0142], [0.336, 0.0142], [0.339, 0.0128], [0.43, 0.0116], [0.516, 0.0108], [0.5165, 0.0124], [0.5215, 0.0124], [0.522, 0.0108], [0.5225, 0.0126], [0.553, 0.0126], [0.5545, 0.0112], [0.5545, 0.0066], [0.5538, 0.0054], [0.5355, 0.0052], [0.5354, 0]], 0.0693, 0.0009, c.map((u) => u * 0.9), { lados: 24 });
    q.sockets.muzzle = { ...q.sockets.muzzle, pos: [0.5545, 0.0693, 0.0009], diameter: 0.0252 };
  });
}
// Guardamontes que acababan en una pletina al aire delante del gatillo: se cierran hasta el cajón
anade("x-fusil-1", "grip", "guardamonte", (g, c) => tira(g, curva([[-0.104, -0.0605], [-0.0935, -0.0585], [-0.0875, -0.05], [-0.0855, -0.03], [-0.086, 0.0], [-0.0885, 0.02]]), 0.0048, 0.013, c));
anade("x-subfusil-1", "grip", "guardamonte", (g, c) => tira(g, curva([[-0.06, -0.0245], [-0.0515, -0.0232], [-0.0475, -0.0175], [-0.0485, -0.008], [-0.0535, 0.003], [-0.0575, 0.0125]]), 0.0034, 0.0085, c));
// x-sniper-2: un aro diminuto pegado a la empuñadura y ningún gatillo. Fuera el aro; guardamonte hasta el cajón y gatillo curvo.
{ const e = MAN.weapons.find((w) => w.id === "x-sniper-2"); if (!e.gatillo) { const ps = parse(readFileSync(DIR + e.file)), p = ps.find((q) => q.role === "grip"), M = islas(p); p.idx = p.idx.filter((_, i) => { const b = M(p.idx[i - (i % 3)]); return !(b[1] > -0.2145 && b[0] > -0.25); }); writeFileSync(DIR + e.file, build(ps)); } }
anade("x-sniper-2", "grip", "gatillo", (g, c) => { tira(g, curva([[-0.25, -0.044], [-0.238, -0.0505], [-0.222, -0.0525], [-0.2085, -0.048], [-0.2025, -0.035], [-0.2015, -0.018], [-0.2015, -0.001]]), 0.0032, 0.0075, c); tira(g, curva([[-0.2245, 0.0], [-0.2215, -0.012], [-0.2225, -0.022], [-0.2215, -0.031], [-0.2175, -0.0385]]), 0.0042, 0.006, c.map((q) => q * 0.8)); });
/** Parte por el plano y = `y` los triángulos que lo cruzan. */
function parte(p, y) {
  const k = p.C?.k ?? 3, V = (i) => [...p.P.slice(i * 3, i * 3 + 3), ...p.N.slice(i * 3, i * 3 + 3), ...(p.C ? p.C.d.slice(i * k, i * k + k) : [])], P = [...p.P], N = [...p.N], C = p.C ? [...p.C.d] : null, idx = [], pon = (v) => { P.push(v[0], v[1], v[2]); N.push(v[3], v[4], v[5]); if (C) C.push(...v.slice(6)); return P.length / 3 - 1; };
  for (let t = 0; t < p.idx.length; t += 3) {
    const I = [0, 1, 2].map((q) => p.idx[t + q]), v = I.map(V), a = v.map((q) => q[1] - y); if (!(Math.min(...a) < -1e-6 && Math.max(...a) > 1e-6)) { idx.push(...I); continue; }
    for (const s of [1, -1]) { const R = []; for (let q = 0; q < 3; q++) { const w = (q + 1) % 3; if (a[q] * s >= 0) R.push(v[q]); if (a[q] * a[w] < 0) { const f = a[q] / (a[q] - a[w]); R.push(v[q].map((x, z) => x + (v[w][z] - x) * f)); } } const j = R.map(pon); for (let q = 1; q + 1 < j.length; q++) idx.push(j[0], j[q], j[q + 1]); }
  }
  p.P = P; p.N = N; if (C) p.C.d = C; p.idx = idx;
}
/** Pasa de la pieza `de` a la pieza `a` los triángulos que cumplen `es` (caja en x de su isla, centro del triángulo), y pone al día cajas y perfiles. */
function pasa(id, de, a, marca, es, despues) {
  const e = MAN.weapons.find((w) => w.id === id); if (e[marca]) return;
  const ps = parse(readFileSync(DIR + e.file)), D = ps.filter((q) => q.role === de), r = ps.find((q) => q.role === a), kr = r.C?.k ?? 3; let n = 0;
  for (const p of D) { const M = islas(p), va = (i) => { const t = i - (i % 3), v = [0, 1, 2].map((k) => p.idx[t + k]), m = [0, 1].map((c) => v.reduce((q, j) => q + p.P[j * 3 + c], 0) / 3); return es(M(v[0]), m); }, kp = p.C?.k ?? 3; p.idx.forEach((v, i) => { if (!va(i)) return; const b = r.P.length / 3; r.P = [...r.P, ...p.P.slice(v * 3, v * 3 + 3)]; r.N = [...r.N, ...p.N.slice(v * 3, v * 3 + 3)]; if (r.C) r.C.d = [...r.C.d, ...(p.C ? [...p.C.d.slice(v * kp, v * kp + 3)] : [1, 1, 1]), ...(kr === 4 ? [1] : [])]; r.idx = [...r.idx, b]; n++; }); p.idx = p.idx.filter((_, i) => !va(i)); }
  const quedan = ps.filter((q) => q.idx.length), usa = (rol) => quedan.filter((q) => q.role === rol).map((q) => ({ ...q, P: [...q.idx].flatMap((v) => [q.P[v * 3], q.P[v * 3 + 1], q.P[v * 3 + 2]]), idx: q.idx.map((_, i) => i) }));
  e.triangles = Math.round(quedan.reduce((t, p) => t + p.idx.length / 3, 0));  writeFileSync(DIR + e.file, build(quedan)); for (const rol of [de, a]) { const B = boxOf(usa(rol)); e.partBounds[rol] = { min: B.lo.map(r4), max: B.hi.map(r4) }; if (e.profiles?.[rol]) e.profiles[rol] = profile(usa(rol)); } e[marca] = true; despues?.(e); console.log(id + ":", n / 3, "tri de", de, "a", a);
}
// x-fusil-1: el gatillo, el guardamonte y el suelo del cajón que hay encima iban en la empuñadura, y al montarle otra se
// quedaba sin los tres. Pasan al cajón (las islas por delante del mango).
pasa("x-fusil-1", "grip", "receiver", "gatilloEnCajon", (b) => b[0] > -0.19);
// Revólveres con el mango dentro del armazón: la empuñadura prestada colgaba de la punta (rb-454) o quedaba metida en el
// marco (mp412rex). El mango pasa a la empuñadura y se cambia entero.
pasa("x-p2-rb-454", "receiver", "grip", "mangoEnEmpunadura", (b) => (Math.abs(b[0] + 0.12) < 0.0004 && Math.abs(b[1] + 0.0686) < 0.0004) || b[1] < -0.12, (e) => { for (const j of ["grip", "gripFace"]) { e.joints[j].pos = [-0.1033, 0.033, 0]; e.joints[j].size = [0.0693, 0]; } });
// (aquí el mango es una sola malla con el armazón: se parte por un plano, bajo la cabeza de la empuñadura)
{ const e = MAN.weapons.find((w) => w.id === "x-p6-mp412rex"); if (!e.mangoEnEmpunadura) { const ps = parse(readFileSync(DIR + e.file)); for (const p of ps) if (p.role === "receiver") parte(p, -0.004); writeFileSync(DIR + e.file, build(ps)); } }
pasa("x-p6-mp412rex", "receiver", "grip", "mangoEnEmpunadura", (b, m) => m[1] < -0.004 && m[0] < -0.0625);
anade("x-p6-mp412rex", "receiver", "tapaMango", (g, c) => prisma(g, [[-0.112, -0.0039], [-0.0635, -0.0039], [-0.0635, 0.001], [-0.109, 0.001]], -0.0074, 0.0074, c)); // (el corte queda cerrado por debajo)
// Islas guardadas en la pieza que no era: al cambiar una de las dos quedaban en el aire (o se quedaban en el arma al sacar el
// cargador). Miras traseras y estrías, a la corredera; gatillos, al cajón; bandejas y tapas, al cargador.
const en = (x0, x1, y0, y1) => (b) => [x0, x1, y0, y1].every((v, i) => Math.abs(b[i] * 1e3 - v) < 1.2);
pasa("x-k-halden-35", "receiver", "front", "correderaEntera", (b) => b[3] > 0.05);
pasa("x-k-titan-50", "receiver", "front", "correderaEntera", (b) => b[3] > 0.048);
pasa("x-k-morava-9", "receiver", "front", "correderaEntera", (b) => b[2] > 0.056);
pasa("x-fusil-3", "grip", "receiver", "gatilloEnCajon", en(-116, -95, -2, 10));
pasa("x-ar70", "grip", "receiver", "gatilloEnCajon", en(-130, -122, -9, 12));
pasa("x-p4-sr25", "grip", "receiver", "gatilloEnCajon", (b) => b[2] > 0.021 && b[0] > -0.1955 && b[1] < -0.168);
pasa("x-ak12", "grip", "receiver", "gatilloEnCajon", (b) => b[2] > 0.007 && b[0] > -0.2185 && b[1] < -0.191);
pasa("w-aa12", "receiver", "magazine", "cargadorEntero", en(-104, -73, -159, -149));
pasa("x-p5-mg4hk", "receiver", "magazine", "cargadorEntero", en(-161, -44, -53, -18));
pasa("x-p5-rpd", "receiver", "magazine", "cargadorEntero", (b) => b[2] > 0.0515 && b[3] < 0.073 && b[0] > -0.0765 && b[1] < -0.03);
// Frente del x-p4-hk45, hueco por detrás: en otro armazón se veía el fondo por la junta. Taco interior que entra en la corredera.
anade("x-p4-hk45", "front", "taco", (g, c) => { prisma(g, [[0.042, 0.0455], [0.05, 0.0455], [0.05, 0.0645], [0.042, 0.0645]], -0.0125, 0.0125, c.map((q) => q * 0.7)); prisma(g, [[0.0425, 0.041], [0.05, 0.041], [0.05, 0.0555], [0.0425, 0.0555]], -0.0155, 0.0155, c.map((q) => q * 0.7)); });
anade("x-subfusil-6", "grip", "guardamonte", (g, c) => prisma(g, [[-0.086, -0.0296], [-0.066, -0.0296], [-0.066, -0.0212], [-0.086, -0.0222]], -0.0165, 0.0165, c)); // (el arco se quedaba a 1 cm del mango)
anade("x-p4-welrod", "receiver", "cuello", (g, c) => prisma(g, [[-0.0865, 0.0041], [-0.061, 0.0041], [-0.061, 0.0105], [-0.088, 0.0105]], -0.0052, 0.0052, c)); // (entre el cuello y el mango quedaban 4 mm de aire)
anade("x-subfusil-4", "receiver", "guardaCerrada", (g, c) => prisma(g, [[-0.1035, -0.0355], [-0.0745, -0.0355], [-0.0745, -0.0285], [-0.1015, -0.0285]], -0.008, 0.008, c)); // (la guarda era un muñón de 1 cm delante del gatillo)
anade("x-subfusil-5", "receiver", "guardaCerrada", (g, c) => tira(g, curva([[-0.108, -0.0125], [-0.095, -0.0137], [-0.076, -0.0135], [-0.056, -0.0118]]), 0.0042, 0.011, c)); // (gatillo sin guardamonte)
anade("x-p4-lvoa-c", "receiver", "gatilloNuevo", (g, c) => tira(g, curva([[-0.1035, 0.031], [-0.104, 0.018], [-0.1012, 0.0075], [-0.096, 0.0005]]), 0.0045, 0.0065, c.map((q) => q * 0.8))); // (eran dos alambres)
anade("x-fusil-3", "receiver", "rendija", (g, c) => prisma(g, [[-0.0775, 0.009], [-0.053, 0.009], [-0.053, 0.0125], [-0.0775, 0.0125]], -0.017, 0.017, c)); // (medio milímetro de aire entre el cajón y la guarda, de lado a lado)
// Colas de guardamonte que mueren justo en su empuñadura: 1,5 cm más hacia dentro, para que con otra más estrecha no queden al aire
anade("x-p4-m82", "receiver", "colaGuarda", (g, c) => prisma(g, [[-0.359, -0.0375], [-0.335, -0.0375], [-0.335, -0.0285], [-0.356, -0.0285]], -0.0052, 0.0102, c));
{ // --- x-k-cobb-500: lo que traía como culata es un pistolete. Como culata se estiraba y llevaba forro y carrillera; ahora es su empuñadura ---
  const e = MAN.weapons.find((w) => w.id === "x-k-cobb-500"); if (!e.noStock) {
    const ps = parse(readFileSync(DIR + e.file)), a = (o, x = "stock", y = "grip") => { if (o?.[x]) { o[y] = o[x]; delete o[x]; } }, J = e.joints;
    for (const p of ps) if (p.role === "stock") p.role = "grip"; for (const p of e.parts) if (p.role === "stock") p.role = p.node = "grip";
    a(e.partBounds); a(e.profiles); e.approved = e.approved.map((r) => (r === "stock" ? "grip" : r)); delete e.noGrip; e.noStock = true;
    J.grip = { pos: [-0.33, 0.0035, 0], size: [0.0394, 0], type: "grip_mount" }; J.gripFace = { ...J.grip, pos: [...J.grip.pos] };
    J.rear = { pos: [-0.3909, 0.035, 0], size: [0, 0], type: "stock_mount" }; J.stockFace = { ...J.rear, pos: [...J.rear.pos] };
    writeFileSync(DIR + e.file, build(ps)); console.log("x-k-cobb-500: pistolete como empuñadura");
  }
}
anade("x-k-cobb-500", "receiver", "asientoPistolete", (g, c) => prisma(g, [[-0.379, 0.0095], [-0.334, 0.0035], [-0.334, 0.0105], [-0.377, 0.0148]], -0.0125, 0.0125, c)); // (cuña de aire entre el lomo del pistolete y el cajón)
// Tapa de alimentación del x-k-bastion-l: no existía y el raíl y el alza quedaban en el aire, a 16 mm del cajón. Cuerpo con faldón, caja
// ancha sobre la bandeja de cartuchos, nervios estampados, eje de la bisagra y pestillos.
anade("x-k-bastion-l", "receiver", "tapaAlimentacion", (g, c) => {
  const o = c.map((q) => q * 0.8), P = (P, z, q = c) => prisma(g, P.map(([x, y]) => [x / 1e3, y / 1e3]), -z / 1e3, z / 1e3, q), dos = (P, z0, z1, q = c) => { for (const s of [-1, 1]) prisma(g, P.map(([x, y]) => [x / 1e3, y / 1e3]), (s > 0 ? z0 : -z1) / 1e3, (s > 0 ? z1 : -z0) / 1e3, q); };
  P([[-198, 89], [50, 80], [50, 104], [46, 108], [-194, 108], [-198, 104]], 14.5); // lomo, bajo el raíl
  P([[-197, 89], [-30, 89], [-30, 104.5], [-193, 104.5], [-197, 101]], 17.4);
  P([[-196, 89], [-38, 89], [-38, 98], [-41, 100.5], [-192, 100.5], [-196, 97]], 19.6); // faldón
  P([[-48, 88], [-24, 80.5], [50, 80.5], [50, 98], [46, 103], [-40, 103], [-48, 97]], 21.5); // caja sobre la bandeja
  P([[-42, 88], [-22, 82], [47, 82], [47, 95.5], [44, 99], [-38, 99], [-42, 95]], 24);
  for (let k = 0; k < 4; k++) dos([[-182 + k * 34, 92.5], [-156 + k * 34, 92.5], [-153 + k * 34, 95], [-156 + k * 34, 97.5], [-182 + k * 34, 97.5], [-185 + k * 34, 95]], 19.2, 20.6); // nervios estampados
  for (const x of [-30, -4, 22]) dos([[x, 86.5], [x + 16, 86.5], [x + 18, 88.5], [x + 18, 93], [x + 16, 95], [x, 95], [x - 2, 93], [x - 2, 88.5]], 23.4, 24.9, o);
  dos([[-201, 91], [-189, 91], [-187.5, 94], [-189, 99.5], [-198, 99.5], [-201, 97]], 18.6, 22.2, o); // pestillos traseros
  for (let k = 0; k < 3; k++) dos([[-199.5 + k * 3.6, 92.5], [-198 + k * 3.6, 92.5], [-198 + k * 3.6, 98], [-199.5 + k * 3.6, 98]], 21.8, 23.1, o);
  P(Array.from({ length: 12 }, (_, i) => [47 + 4.4 * Math.cos((i / 12) * Math.PI * 2), 83.5 + 4.4 * Math.sin((i / 12) * Math.PI * 2)]), 25.6, o); // eje de la bisagra
});
anade("x-k-bastion-l", "receiver", "patillaGuarda", (g, c) => prisma(g, [[-0.1016, -0.0145], [-0.0998, -0.0145], [-0.0998, 0.004], [-0.1016, 0.004]], -0.0082, 0.0074, c)); // (el arco moría 1 cm por debajo del cajón)
// Carrillera volada de x-lib-cu-polimero-carrillera: solo apoyaba por detrás. Cuña y dos pilares hasta el lomo.
anade("x-lib-cu-polimero-carrillera", "stock", "apoyoCarrillera", (g, c) => { prisma(g, [[-0.178, 0.033], [-0.153, 0.0215], [-0.1275, 0.0215], [-0.1365, 0.0355], [-0.178, 0.0355]], -0.0078, 0.0078, c.map((q) => q * 0.85)); prisma(g, [[-0.1245, 0.0205], [-0.1165, 0.0205], [-0.1175, 0.0355], [-0.1255, 0.0355]], -0.0062, 0.0062, c.map((q) => q * 0.7)); });
// x-ar70: medio guardamonte y la palanca del retén iban en el cargador (al prestarlo, encogía a la mitad) y el otro medio, en el mango. Al cajón.
pasa("x-ar70", "magazine", "receiver", "retenEnCajon", (b) => b[1] < -0.078, (e) => { const b = e.partBounds.magazine, z = e.sockets.magazine; z.pos[0] = r4((b.min[0] + b.max[0]) / 2); z.size[0] = r4(b.max[0] - b.min[0]); });
pasa("x-ar70", "grip", "receiver", "guardaEnCajon", (b) => b[0] > -0.1435 && b[2] > -0.0165 && b[3] < 0);
// x-p4-mosin: su «cargador» era el gatillo y un tornillo (al recargar se quitaba el gatillo, y a otras armas se lo prestaba). Todo al cajón, y sin cargador suelto, como los demás de cerrojo.
pasa("x-p4-mosin", "magazine", "receiver", "gatilloEnCajon", () => true, (e) => { for (const o of [e.partBounds, e.profiles, e.sockets]) if (o) delete o.magazine; e.parts = e.parts.filter((p) => p.role !== "magazine"); e.approved = e.approved.filter((r) => r !== "magazine"); });
// x-p2-rd-556: el pozo empezaba a 18 mm del mango, sin sitio para gatillo ni guardamonte (no tenía). El pozo, su retén y el cargador, 42 mm hacia delante (el gatillo se le pone en cortar-mangos).
{ const e = MAN.weapons.find((w) => w.id === "x-p2-rd-556"), d = 0.042;
  if (!e.pozoAdelante) { const ps = parse(readFileSync(DIR + e.file)); for (const p of ps) { const M = islas(p); if (p.role === "receiver") p.idx = p.idx.filter((_, i) => { const b = M(p.idx[i - (i % 3)]); return !(b[0] < -0.158 && b[1] < -0.1 && b[3] < 0.035); }); const va = new Set(p.idx.filter((v) => p.role === "magazine" || (p.role === "receiver" && M(v)[3] < 0.0497 && M(v)[1] < -0.07))); for (const v of va) p.P[v * 3] += d; }
    writeFileSync(DIR + e.file, build(ps)); for (const rol of ["magazine", "receiver"]) { const q = ps.filter((p) => p.role === rol), B = boxOf(q); e.partBounds[rol] = { min: B.lo.map(r4), max: B.hi.map(r4) }; if (e.profiles?.[rol]) e.profiles[rol] = profile(q); } e.sockets.magazine.pos[0] = r4(e.sockets.magazine.pos[0] + d); e.anchors.pozo_cargador[0] = r4(e.anchors.pozo_cargador[0] + d); e.pozoAdelante = true; console.log("x-p2-rd-556: pozo adelantado"); } }
// Culatas a medio hacer: la zapata en sierra del evo3, la puntera suelta de la pioneer-c y el frente abierto de la lvoa-c.
const mm = (P) => P.map((p) => p.map((q) => q / 1e3));
anade("x-p4-evo3", "stock", "zapata", (g, c) => { bisel(g, mm([[-267, -27.5], [-259, -27.5], [-236.8, 0], [-236.8, 17], [-267, 17]]), -0.0118, 0.0141, 0.0016, c); for (const [x, y] of [[-255.5, -14], [-249.5, -6.6], [-243.5, 0.8]]) bisel(g, mm([[x - 7, y + 5.6], [x + 1.2, y - 2], [x + 3, y], [x - 5.2, y + 7.6]]), -0.0126, 0.0149, 0.0006, c.map((q) => q * 0.6)); });
anade("x-k-pioneer-c", "stock", "puntera", (g, c) => bisel(g, mm([[-505, -58], [-489, -100], [-481, -85.5], [-458, -48], [-462, -30], [-502, -30]]), -0.0122, 0.0126, 0.0014, c));
anade("x-p4-lvoa-c", "stock", "frente", (g, c) => { const cc = c.map((q) => q * 0.9); for (const z of [[-0.0278, 0.0252, 51.5, 68], [-0.0206, 0.019, 67, 80], [-0.0128, 0.0112, 79, 92.4]]) bisel(g, mm([[-242, z[2]], [-232.2, z[2]], [-232.2, z[3]], [-242, z[3]]]), z[0], z[1], 0.0008, cc); });
// La culata de la gseries era una malla agujereada: la esqueleto, a su medida.
{ const e = MAN.weapons.find((w) => w.id === "x-p6-gseries"); if (!e.culataNueva) { const ps = parse(readFileSync(DIR + e.file)), st = ps.find((p) => p.role === "stock"); st.P = []; st.N = []; st.idx = []; const k = st.C?.k ?? 3, col = [0, 1, 2].map((c) => { const v = [...st.C.d].filter((_, i) => i % k === c).sort((a, b) => a - b); return v[v.length >> 1]; }), { P, N } = culata({ lo: [-0.2695, -0.0171, -0.0205], hi: [-0.1047, 0.0902, 0.0197] }, [0.061, 0.0885, 0.0165], "esqueleto");
  st.P = P; st.N = N; st.idx = Array.from({ length: P.length / 3 }, (_, i) => i); st.C.d = Array.from({ length: P.length / 3 }, () => [...col, ...(k === 4 ? [1] : [])]).flat(); writeFileSync(DIR + e.file, build(ps)); const B = boxOf([st]), T = boxOf(ps); e.partBounds.stock = { min: B.lo.map(r4), max: B.hi.map(r4) }; e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; if (e.profiles?.stock) e.profiles.stock = profile([st]); e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); e.culataNueva = true; console.log("x-p6-gseries: culata nueva,", st.idx.length / 3, "tri"); } }
// Brocales: el dv-762 no tenía (el cargador iba 5 mm por debajo del cajón) y el del sniper-1 estaba hueco por abajo, sin tapa ni labio.
anade("x-p2-dv-762", "receiver", "brocal", (g, c) => { bisel(g, mm([[-200.4, -19], [-124.6, -19], [-119, 4], [-200.4, 4]]), -0.0168, 0.0168, 0.0016, c); bisel(g, mm([[-200.4, -22.5], [-123.6, -22.5], [-123.6, -17.5], [-200.4, -17.5]]), -0.0182, 0.0182, 0.0012, c.map((q) => q * 0.82)); for (const s of [1, -1]) bisel(g, mm([[-186, -13], [-140, -13], [-137, -4], [-186, -4]]), s > 0 ? 0.0164 : -0.0177, s > 0 ? 0.0177 : -0.0164, 0.0005, c.map((q) => q * 0.7)); });
anade("x-sniper-1", "receiver", "brocal", (g, c) => { bisel(g, mm([[-80.5, -41], [58, -41], [58, -30], [-80.5, -30]]), -0.0325, 0.0325, 0.0022, c); bisel(g, mm([[-84, -40.5], [61.5, -40.5], [61.5, -35.5], [-84, -35.5]]), -0.0345, 0.0345, 0.0016, c.map((q) => q * 0.8)); });
// Piezas que no llegaban a tocarse: manguito de la culata del helvet-5 (rendija de lado a lado), muñón, gatillo y guarda de la krone-21 (mango a 5 mm del
// cajón), collar del lpm1 (al inclinar el mango se abría una cuña) y herraje del monopié del colossus. La culata de la shryke-b acababa en punta de lanza.
anade("x-k-helvet-5", "stock", "manguito", (g, c) => bisel(g, mm([[-355.5, 31.8], [-343, 33], [-343, 74.6], [-355.5, 74.2]]), -0.0158, 0.0156, 0.0022, c));
anade("x-k-krone-21", "receiver", "munon", (g, c) => { bisel(g, mm([[-169, 1], [-165, -4], [-124, -17], [-119, -13.5], [-117, -4], [-157, 10]]), -0.0172, 0.0172, 0.0016, c); const h = (P, gr, w) => tira(g, curva(P.map((p) => p.map((q) => q / 1e3))), gr, w, c); h([[-108, -4], [-109.5, -13], [-107.6, -22], [-102.5, -29.5]], 0.0044, 0.0068); h([[-109, -42.3], [-124, -42.6], [-137, -42], [-146, -38.5]], 0.0036, 0.008); });
anade("x-p5-lpm1", "receiver", "collar", (g, c) => bisel(g, mm([[-134.5, -3.2], [-73.5, 2], [-73.5, 9.4], [-129.5, 5]]), -0.0212, 0.0212, 0.0018, c));
anade("x-k-colossus", "stock", "herraje", (g, c) => { bisel(g, mm([[-461, -11], [-415, -11], [-409, 3], [-461, 3]]), -0.0172, 0.0168, 0.0018, c.map((q) => q * 0.85)); });
anade("x-k-shryke-b", "stock", "talon", (g, c) => { bisel(g, mm([[-489, -10], [-483.5, -47], [-468, -47], [-452, -24], [-424, 28], [-440, 52], [-494, 52]]), -0.0118, 0.0109, 0.0014, c); bisel(g, mm([[-508, 118], [-505, 123.5], [-497.5, 123.5], [-478.5, -49], [-487, -49], [-490, -45]]), -0.0214, 0.0204, 0.0026, c.map((q) => q * 0.6)); });
// Guardamanos M-LOK de la biblioteca: solo tenían los aros, con aire entre uno y otro. Largueros en las siete caras: entre aro y aro quedan ranuras de verdad.
{ const V = Array.from({ length: 8 }, (_, i) => { const a = (Math.PI / 8) * (2 * i + 1) + Math.PI / 2, r = 24.6 / Math.cos(Math.PI / 8); return [r * Math.cos(a), -2.6 + r * Math.sin(a)]; }); // (de la esquina de arriba a la izquierda, en sentido antihorario; la cara de arriba es el raíl)
  for (const [id, x1] of [["corto", 150.7], ["medio", 231], ["largo", 321.4]]) anade("x-lib-gm-mlok-" + id, "front", "largueros", (g, c) => {
    const r = { pon: (v) => g.pon([v[2], v[1], -v[0], v[5], v[4], -v[3], ...v.slice(6)]) }; // (perfil z-y extruido a lo largo de x)
    for (let i = 0; i < 7; i++) { const a = V[i], b = V[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], n = [-d[1], d[0]]; for (const [u0, u1] of [[0, 5.6], [l - 5.6, l]]) { const p = (u, h) => [a[0] + d[0] * u + n[0] * h, a[1] + d[1] * u + n[1] * h]; bisel(r, mm([p(u0, 0), p(u1, 0), p(u1, 2.6), p(u0, 2.6)]), 0.0015, x1 / 1e3 - 0.0015, 0.0005, c); } }
  }); }
// Base del raíl inferior del arx-160: los dientes de delante quedaban hasta 1 cm por debajo del guardamanos.
anade("x-arx-160", "front", "base-abajo", (g, c) => bisel(g, mm([[153, 7.5], [353, 7.5], [353, 32], [153, 19]]), -0.0094, 0.0092, 0.0012, c));
// Rendijas del ar70 (tapa trasera y cajón, se veía de lado a lado) y sus dos topes del lomo, a 1 mm del cajón. Sirocco-t: chapa de la bisagra a la culata y arandela del guardamanos.
anade("x-ar70", "receiver", "nucleo", (g, c) => { const d = c.map((q) => q * 0.55); bisel(g, mm([[-234, 32], [-219, 32], [-223, 75], [-234, 75]]), -0.0112, 0.0114, 0.0008, d); bisel(g, mm([[-223, 47], [-194, 47], [-206, 78], [-223, 78]]), -0.0122, 0.0124, 0.0008, d); bisel(g, mm([[-131, 98.5], [-28.5, 98.5], [-28.5, 101.6], [-131, 101.6]]), -0.0062, 0.0058, 0.0006, c); });
anade("x-k-sirocco-t", "receiver", "bisagra", (g, c) => bisel(g, mm([[-281, 27], [-273.5, 27], [-273.5, 62], [-281, 62]]), -0.0118, 0.0118, 0.0012, c));
pasa("x-k-sirocco-t", "receiver", "front", "arandela", en(-9.1, -7.7, 16.7, 37.8));
// Raíles que flotaban de 1,7 a 3 mm sobre el cajón o el guardamanos: base corrida debajo. Y el cobb-500, con el cañón y el tubo sueltos por detrás cuando se presta: abrazadera.
const base = (id, rol, P, z0, z1, k = 0.8) => anade(id, rol, "baseRail", (g, c) => bisel(g, mm(P), z0, z1, 0.0006, c.map((q) => q * k)));
base("x-smg45", "receiver", [[-50, 87.5], [96, 87.5], [96, 92], [-50, 92]], -0.0078, 0.0078);
base("x-p6-fx05", "receiver", [[-161, 101], [161, 101], [161, 105.8], [-161, 105.8]], -0.0074, 0.003);
base("x-p4-lvoa-c", "front", [[186, 105.5], [428, 103.2], [428, 110.4], [186, 110.4]], -0.0055, 0.0074);
base("x-k-cobb-500", "front", [[-47, 14], [-44, 11], [-37, 11], [-34, 14], [-34, 94], [-37, 97], [-44, 97], [-47, 94]], -0.0152, 0.0152, 1);
// Siete dientes de raíl a medias (sin costados) encima de los buenos del x-fusil-7: fuera.
{
  const e = MAN.weapons.find((w) => w.id === "x-fusil-7"), X = [54.4, 67.4, 80.5, 93.5, 106.6, 119.6, 132.7];
  if (!e.dientes) {
    const ps = parse(readFileSync(DIR + e.file)), r = ps.find((p) => p.role === "front"), n0 = r.idx.length, idx = [];
    for (let i = 0; i < n0; i += 3) { const v = [0, 1, 2].map((k) => r.idx[i + k]), en = (x) => v.every((j) => Math.min(Math.abs(r.P[j * 3] * 1e3 - x), Math.abs(r.P[j * 3] * 1e3 - x - 5.8)) < 0.15 && Math.min(Math.abs(r.P[j * 3 + 1] * 1e3 - 45.9), Math.abs(r.P[j * 3 + 1] * 1e3 - 48.8)) < 0.15); if (!X.some(en)) idx.push(...v); }
    r.idx = idx; writeFileSync(DIR + e.file, build(ps)); e.dientes = true; e.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); console.log("x-fusil-7 front", (idx.length - n0) / 3, "tri");
  }
}
// Miras fundidas en el cajón (alzas abatibles, un holográfico, el tambor de un subfusil): con la óptica o las miras de hierro del catálogo encima se
// veían dos. Fuera las islas de la mira que caben en la caja [x0, x1, y0, y1] (mm) y asoman por encima de `alto`; el anclaje de óptica, al techo de verdad.
const techo = (r, x) => { let y = -Infinity; for (let i = 0; i < r.idx.length; i += 3) { const v = [0, 1, 2].map((k) => { const j = r.idx[i + k] * 3; return [r.P[j], r.P[j + 1], r.P[j + 2]]; }); for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if ((a[0] - x) * (b[0] - x) > 0 || a[0] === b[0]) continue; const f = (x - a[0]) / (b[0] - a[0]); if (Math.abs(a[2] + (b[2] - a[2]) * f) < 0.012) y = Math.max(y, a[1] + (b[1] - a[1]) * f); } } return y; };
function sinMira(id, cajas) {
  const e = MAN.weapons.find((w) => w.id === id); if (e.sinMira) return; const ps = parse(readFileSync(DIR + e.file)), r = ps.find((p) => p.role === "receiver"), M = islas(r), n0 = r.idx.length;
  const va = (b) => { const [x0, x1, y0, y1] = b.map((q) => q * 1e3); return cajas.some((c) => x0 >= c[0] && x1 <= c[1] && y0 >= c[2] && y1 <= c[3] && y1 > (c[4] ?? -1e9)); };
  r.idx = [...r.idx].filter((_, i, A) => !va(M(A[i - (i % 3)]))); writeFileSync(DIR + e.file, build(ps));
  const usa = (L) => L.map((q) => ({ ...q, P: [...q.idx].flatMap((v) => [q.P[v * 3], q.P[v * 3 + 1], q.P[v * 3 + 2]]), idx: q.idx.map((_, i) => i) })), B = boxOf(usa([r])), T = boxOf(usa(ps));
  e.partBounds.receiver = { min: B.lo.map(r4), max: B.hi.map(r4) }; e.bounds = { min: T.lo.map(r4), max: T.hi.map(r4) }; if (e.profiles?.receiver) e.profiles.receiver = profile(usa([r]));
  const a = e.anchors?.["raíl_superior"]; if (a) { const y = techo(r, a[0]); if (Number.isFinite(y)) a[1] = r4(y); } if (e.sockets.top) e.sockets.top.pos[1] = r4(B.hi[1]);
  e.sinMira = true; e.triangles = Math.round(ps.reduce((t, p) => t + p.idx.length / 3, 0)); console.log(id, "sin mira:", (r.idx.length - n0) / 3, "tri; raíl a", a?.[1]);
}
sinMira("x-k-krone-45", [[-41, 70, 99.7, 105.4], [-41, 70, 99.7, 146, 108.1]]);
sinMira("x-k-mauler-b", [[-28, -18, 74, 99.5], [2, 17, 74, 91]]);
sinMira("x-k-laker-7", [[-165, -59, 52, 75.5]]);
sinMira("x-k-pioneer-c", [[-179, -139, 94, 145]]);
sinMira("x-k-sirocco-t", [[-217, -176, 86.5, 116]]);
sinMira("x-k-shryke-b", [[-223, -158, 167, 209.5]]);
sinMira("x-k-borgia-f", [[-131, -85, 67.5, 89, 76]]);
sinMira("x-k-bastion-l", [[-207, -142, 106.5, 144]]);
sinMira("x-k-karhu-62", [[-90, -34, 106, 135]]);
sinMira("x-k-krone-21", [[-196, -157, 82, 113]]);
sinMira("x-k-krone-5f", [[-55, -29, 73, 92]]);
sinMira("x-k-krone-5k", [[-180, -135, 123.5, 154.5]]);
sinMira("x-k-krone-7", [[-148, -98, 81.5, 111, 93.5], [121, 175, 85.5, 111, 95]]);
sinMira("x-k-sable-64", [[83, 122, 65, 74]]);
anade("x-k-laker-7", "receiver", "railNuevo", (g, c, e) => {
  bisel(g, mm([[-158, 57.5], [-58, 57.5], [-58, 63.2], [-61, 65], [-155, 65], [-158, 63.2]]), -0.0078, 0.0098, 0.0008, c); for (let x = -153; x < -62; x += 10) bisel(g, mm([[x - 2.7, 63.5], [x + 2.7, 63.5], [x + 2.7, 67.2], [x - 2.7, 67.2]]), -0.0096, 0.0116, 0.0009, c);
  e.anchors["raíl_superior"][1] = 0.0672;
});
anade("x-k-pioneer-c", "receiver", "remateRail", (g, c) => bisel(g, mm([[-148, 86], [-137, 86], [-137, 106.5], [-143, 106.5], [-148, 101]]), -0.0098, 0.0118, 0.0012, c));
// x-k-colossus: la pletina del suelo del cajón y el arranque del guardamonte iban con el mango y la juntura quedaba 25 mm dentro del cajón: al cambiarlo, el
// nuevo asomaba solo la punta; al prestarlo, se llevaba un triángulo de cajón. Se corta a ras del suelo.
{ const e = MAN.weapons.find((w) => w.id === "x-k-colossus"); if (!e.pletinaEnCajon) { const ps = parse(readFileSync(DIR + e.file)); for (const p of ps) if (p.role === "grip") parte(p, -0.0128); writeFileSync(DIR + e.file, build(ps)); } }
pasa("x-k-colossus", "grip", "receiver", "pletinaEnCajon", (b, m) => m[1] > -0.0128 || (m[0] > -0.2215 && m[1] > -0.0415), (e) => { for (const j of ["grip", "gripFace"]) if (e.joints[j]) { e.joints[j].pos = [-0.2385, -0.0128, 0]; e.joints[j].size = [0.032, 0]; } });
// Empuñaduras de esqueleto: de lado parecían una escalera de mano. Alma maciza rehundida entre los largueros, con costillas de agarre; a la que no tenía pie, el pie.
for (const id of ["x-lib5-ep-kit-2", "x-lib5-ep-kit-4"]) anade(id, "grip", "alma", (g, c) => {
  const o = c.map((q) => q * 0.7), izq = (y) => -17 + (y + 19) * 0.668, der = (y) => 9 + (y + 33) * 0.565; // (cara interior de cada larguero)
  bisel(g, mm([[-20, -17], [-11, -15], [10, -26], [11, -33], [der(-90), -90], [izq(-85) - 2, -85]]), -0.0088, 0.0088, 0.0012, o);
  const q = id.endsWith("2") ? 0 : 4; // (la 2 ya trae dos travesaños horizontales)
  for (let y = -30; y > (q ? -82 : -76); y -= 5.2) { const a = izq(y) + 3.5, b = Math.min(der(y - q) - 3.5, 6); bisel(g, mm([[a, y], [b, y - q], [b, y - q - 2.4], [a - 1.4, y - 2.4]]), -0.0112, 0.0112, 0.001, c); }
  if (id.endsWith("4")) bisel(g, mm([[-65, -83], [-18, -92], [-18, -98.5], [-24, -99], [-64, -90.5], [-67, -87]]), -0.0128, 0.0128, 0.0016, c);
});
// x-k-cobb-500: guardamonte sin gatillo.
anade("x-k-cobb-500", "receiver", "gatillo", (g, c) => tira(g, curva(mm([[-262, 14], [-265, 2], [-264, -9], [-259, -18], [-253, -24]])), 0.0044, 0.0062, c.map((q) => q * 0.8)));
// x-k-krone-21: el poste que sujeta el cajón de cinta iba en el guardamanos y colgaba de cualquier otra arma que lo llevara. x-p6-mp412rex: lo mismo con el talón de la bisagra.
pasa("x-k-krone-21", "front", "receiver", "posteEnCajon", (b) => b[0] < 0.07 && b[3] < 0.035);
pasa("x-p6-mp412rex", "front", "receiver", "talonEnArmazon", (b) => b[3] < 0.0205 && b[1] < 0.008);
// x-p2-rb-454: el guardamonte era un aro aplastado bajo el tambor (12 mm de luz) con un gatillo de 5 mm. Guardamonte redondo detrás del tambor y gatillo curvo.
{ const e = MAN.weapons.find((w) => w.id === "x-p2-rb-454"); if (!e.gatillo) { const ps = parse(readFileSync(DIR + e.file)), p = ps.find((q) => q.role === "receiver"), M = islas(p); p.idx = [...p.idx].filter((_, i, A) => { const b = M(A[i - (i % 3)]); return !((b[2] < -0.017 && b[1] < 0.017) || (b[0] > -0.036 && b[1] < -0.02 && b[3] < 0.006 && b[2] < -0.008)); }); writeFileSync(DIR + e.file, build(ps)); } }
anade("x-p2-rb-454", "receiver", "gatillo", (g, c) => { tira(g, curva(mm([[-75.5, 9], [-77, -7], [-72.5, -20], [-61, -28], [-46, -29.5], [-33, -25], [-26.5, -14], [-25, -1]])), 0.0036, 0.0088, c); tira(g, curva(mm([[-50, 2], [-54, -5], [-54.5, -12.5], [-50.5, -19.5]])), 0.0044, 0.0062, c.map((q) => q * 0.8)); });
/** Quita de la pieza `rol` las islas cuya caja [x0, x1, y0, y1] coincide (a 0,6 mm) con alguna de `cajas` (mm). */
function saca(id, rol, marca, cajas) { const e = MAN.weapons.find((w) => w.id === id); if (e[marca]) return; const ps = parse(readFileSync(DIR + e.file)), p = ps.find((q) => q.role === rol), M = islas(p), n = p.idx.length; p.idx = [...p.idx].filter((_, i, A) => { const b = M(A[i - (i % 3)]); return !cajas.some((c) => c.every((v, k) => Math.abs(b[k] * 1e3 - v) < 0.6)); }); if (p.idx.length === n) throw new Error(id + ": nada que sacar"); writeFileSync(DIR + e.file, build(ps)); }
const oscuro = (c) => c.map((q) => q * 0.8);
// Gatillos que faltaban o eran un bulto: x-arx-160 (un bloque con un agujero en zigzag), x-p2-ls-556 (un bloque macizo), x-k-krone-sg (un gatillo de juguete), x-sniper-0 (un aro con otro dentro).
saca("x-arx-160", "receiver", "gatillo", [[-70.7, 5.8, -82.9, 11.3], [-58.5, -42.3, -29.8, -16]]);
anade("x-arx-160", "receiver", "gatillo", (g, c) => {
  bisel(g, mm([[-6, 13], [6, 13], [6, -64], [1, -64], [-3, -46], [-6, -38]]), -0.0145, 0.0145, 0.0016, c); bisel(g, mm([[-3.5, 2], [3, 2], [3, -30], [-1, -34], [-3.5, -30]]), -0.0158, 0.0158, 0.0012, oscuro(c));
  tira(g, curva(mm([[-4, -32], [-14, -38], [-46, -38.5], [-62, -35], [-74, -26]])), 0.0042, 0.0125, c);
});
saca("x-p2-ls-556", "receiver", "gatillo", [[-336.6, -216.3, -37.6, -4.4]]);
anade("x-p2-ls-556", "receiver", "gatillo", (g, c) => {
  bisel(g, mm([[-338, -3], [-216, -3], [-216, -37.6], [-240, -37.6], [-250, -28], [-254, -10], [-338, -10]]), -0.0165, 0.0145, 0.0016, c); bisel(g, mm([[-244, -8], [-222, -8], [-222, -33], [-238, -33], [-244, -26]]), -0.0178, 0.0158, 0.0012, oscuro(c));
  tira(g, curva(mm([[-333, -6], [-334, -24], [-326, -37], [-312, -41], [-268, -41], [-252, -34], [-246, -26]])), 0.0042, 0.0125, c); tira(g, curva(mm([[-296, -6], [-300, -16], [-298.5, -27], [-292, -35.5]])), 0.0046, 0.0066, oscuro(c));
});
saca("x-k-krone-sg", "receiver", "gatillo", [[-169.4, -155.6, -47.5, -29.7], [-161.6, -150.9, -47.3, -15.7], [-174.1, -169.5, -39.9, -34.2]]);
anade("x-k-krone-sg", "receiver", "gatillo", (g, c) => tira(g, curva(mm([[-155, -14], [-159.5, -24], [-158.5, -34], [-152, -43]])), 0.0042, 0.006, oscuro(c)));
saca("x-sniper-0", "receiver", "gatillo", [[-249.3, -197.1, -88.3, -46.5], [-256.5, -242.7, -65.2, -46.5], [-256.7, -212.1, -73.9, -46.5], [-256.6, -254.8, -67.9, -46.5], [-159.7, -74.2, -51.9, -47.8]]);
anade("x-sniper-0", "receiver", "gatillo", (g, c) => {
  bisel(g, mm([[-262, -44], [-190, -44], [-190, -49], [-194, -51.5], [-262, -51.5]]), -0.0125, 0.0115, 0.0014, c);
  tira(g, curva(mm([[-257, -48], [-258, -64], [-250, -77], [-236, -81], [-212, -80], [-200, -70], [-196, -48]])), 0.0046, 0.0135, c); tira(g, curva(mm([[-222, -47], [-226.5, -56], [-225.5, -66], [-219, -74]])), 0.0046, 0.0066, oscuro(c));
});
// Guardamontes vacíos.
for (const [id, P] of [["x-k-skarn-61", [[58, 23], [54.5, 15], [55.5, 7], [60.5, 0]]], ["x-k-volkov-u", [[-36, 34], [-40, 25], [-38.5, 16], [-33, 9]]], ["x-k-ranger-21", [[-196, 19], [-200.5, 8], [-199.5, -1], [-193.5, -8.5]]], ["x-k-hollow-24", [[-176, 3], [-181, -10], [-179.5, -22], [-173, -32]]]]) anade(id, "receiver", "gatillo", (g, c) => tira(g, curva(mm(P)), 0.0044, 0.0062, oscuro(c)));
// Trozos de cajón que iban con la empuñadura y se veían al prestarla: pletina y guardamonte del x-subfusil-9, la astilla del guardamonte del x-k-kestrel-9 y del x-k-krone-7.
pasa("x-subfusil-9", "grip", "receiver", "pletinaEnCajon", (b) => (b[1] > -0.061 && b[1] < -0.06) || (b[0] < -0.166 && b[2] > -0.008), (e) => { for (const j of ["grip", "gripFace"]) if (e.joints[j]) e.joints[j].pos = [-0.105, -0.007, 0]; });
pasa("x-k-kestrel-9", "grip", "receiver", "astillaEnCajon", (b) => b[0] > 0.0935);
pasa("x-k-krone-7", "grip", "receiver", "astillaEnCajon", (b) => b[0] > -0.0108 && b[1] < 0.002 && b[2] > -0.0247 && b[3] < -0.0195);
// x-smg45: el arranque del guardamonte iba con la empuñadura (prestada otra, el guardamonte quedaba suelto por detrás) y la bisagra dejaba ver el interior de la culata.
pasa("x-smg45", "grip", "receiver", "arranqueEnCajon", (b, m) => m[0] > -0.0325 && m[1] < -0.001 && m[1] > -0.016);
anade("x-smg45", "receiver", "tapaBisagra", (g, c) => bisel(g, mm([[-109, 40], [-98, 37], [-98, 85.5], [-109, 84]]), -0.0132, 0.0132, 0.0012, c.map((q) => q * 0.75)));
// gseries: mecanismo interior que no se ve desde ningún lado (581 triángulos): el modelo vuelve a quedar por debajo de 15.000.
saca("x-p6-gseries", "receiver", "sinTripas", [[32, 134, 64.6, 85.2], [-28.7, 138.2, 56.6, 84.9], [-27.1, -1.5, 57.7, 72.5], [-28.5, 125.4, 66.9, 70.4]]);
saca("x-p6-gseries", "magazine", "sinTripas2", [[80.7, 105.9, -18.8, -12.1]]);
{ const e = MAN.weapons.find((w) => w.id === "x-p6-gseries"), ps = parse(readFileSync(DIR + e.file)); e.sinTripas = e.sinTripas2 = true;
  for (const rol of ["receiver", "magazine"]) { const p = ps.find((q) => q.role === rol), B = boxOf([{ ...p, P: [...p.idx].flatMap((v) => [p.P[v * 3], p.P[v * 3 + 1], p.P[v * 3 + 2]]), idx: p.idx.map((_, i) => i) }]); e.partBounds[rol] = { min: B.lo.map(r4), max: B.hi.map(r4) }; } }
// tundra-7: varilla suelta bajo la culata y 2 mm de aire entre su tubo y la bisagra del cajón: fuera la varilla, y un casquillo que los une.
saca("x-k-tundra-7", "stock", "casquillo", [[-392.6, -278.4, -97.6, -68.5]]);
anade("x-k-tundra-7", "stock", "casquillo", (g, c) => bisel(g, mm([[-306, 1.2], [-303, -0.8], [-281, -0.8], [-279.5, 1.2], [-279.5, 18.4], [-281, 20.4], [-303, 20.4], [-306, 18.4]]), -0.0135, 0.0078, 0.0022, c));
// skarn-61: la culata de alambre no tenía dónde apoyar el hombro (de lado, un gancho): cantonera nervada entre las dos varillas.
anade("x-k-skarn-61", "stock", "cantonera", (g, c) => {
  tira(g, curva(mm([[-218, -39], [-223.5, -26], [-228.5, -10], [-231.5, 4], [-229, 15]])), 0.0036, 0.0135, oscuro(c));
  for (const [x, y] of [[-221.4, -34], [-224.6, -25], [-227.6, -15.5], [-230.3, -6], [-232.4, 3.5]]) tira(g, mm([[x - 1.6, y - 1.8], [x - 2.6, y + 1.8]]), 0.0024, 0.0115, oscuro(c));
});
// x-subfusil-1 y x-subfusil-3: el guardamonte era una barra plana sin poste ni curva; pletina doblada del bajo del cajón a la empuñadura.
saca("x-subfusil-1", "grip", "guardaCurva", [[-92.5, -91.8, -27.5, -17.8]]);
for (const [id, fuera, P] of [
  ["x-subfusil-1", [[-112, -88.5, -27.5, -17.8], [-91.8, -50.9, -27.5, -17.8], [-91.8, -91.4, -17.7, -17]], [[-101, -15], [-92, -23], [-80, -27], [-69, -25.5], [-62.5, -17], [-61, -4], [-61, 13]]],
  ["x-subfusil-3", [[-60, -31.4, -12.9, -3.1], [-31.2, -2.7, -13, -3.2], [-59.3, -56.2, -10.3, -2.5], [-60.3, -58.9, -14, -11.5]], [[-68, -5], [-58, -12.5], [-45, -16.5], [-30, -16], [-20, -11], [-14.5, -1], [-12.5, 12]]],
]) { saca(id, "receiver", "guardaCurva", fuera); anade(id, "receiver", "guardaCurva", (g, c) => tira(g, curva(mm(P)), 0.0028, 0.0064, c)); }
// Recuento de triángulos al día en todos los modelos (los cortes y traspasos lo cambian).
for (const e of MAN.weapons) if (e.file && e.triangles !== undefined) {
  const b = readFileSync(DIR + e.file), j = JSON.parse(b.subarray(20, 20 + b.readUInt32LE(12)).toString()), t = Math.round(j.meshes.flatMap((m) => m.primitives).reduce((q, p) => q + j.accessors[p.indices ?? p.attributes.POSITION].count / 3, 0));
  if (t !== e.triangles) { console.log(e.id, "triángulos", e.triangles, "->", t); e.triangles = t; }
}
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
