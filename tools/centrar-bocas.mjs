#!/usr/bin/env node
// Punto de boca centrado en el cañón de verdad. En las armas con dos tubos (cañón y depósito) o con el punto de mira en la
// punta, el anclaje salía del centro de la caja: frenos, silenciadores y fogonazo quedaban entre los dos tubos.
// Busca en los últimos 60 mm los contornos cerrados y redondos sobre el plano medio y toma el cañón: en las escopetas, el tubo de arriba; en el resto, el que llega más lejos.
// Uso: node tools/centrar-bocas.mjs [--escribir]   (idempotente)
import { readFileSync, writeFileSync } from "node:fs";
import { parse } from "./glb-piezas.mjs";
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), W = process.argv.includes("--escribir"); let n = 0;
function aros(ps, X) {
  const S = []; for (const p of ps) for (let t = 0; t < p.idx.length; t += 3) { const v = [0, 1, 2].map((k) => { const i = p.idx[t + k] * 3; return [p.P[i], p.P[i + 1], p.P[i + 2]]; }); if (Math.min(v[0][0], v[1][0], v[2][0]) > X || Math.max(v[0][0], v[1][0], v[2][0]) < X) continue; const h = []; for (let k = 0; k < 3; k++) { const a = v[k], b = v[(k + 1) % 3]; if (a[0] < X === b[0] < X) continue; const u = (X - a[0]) / (b[0] - a[0]); h.push([a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]); } if (h.length === 2) S.push(h); }
  if (S.length > 1500) return []; const par = S.map((_, i) => i), F = (i) => { while (par[i] !== i) i = par[i]; return i; }; for (let i = 0; i < S.length; i++) for (let j = 0; j < i; j++) if (S[i].some((a) => S[j].some((b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 4e-4))) par[F(i)] = F(j);
  const C = new Map(); S.forEach((s, i) => { const r = F(i), b = C.get(r) ?? { b: [9, -9, 9, -9], p: [] }; for (const q of s) { b.b = [Math.min(b.b[0], q[0]), Math.max(b.b[1], q[0]), Math.min(b.b[2], q[1]), Math.max(b.b[3], q[1])]; b.p.push(q); } C.set(r, b); });
  return [...C.values()].map(({ b, p }) => { const y = (b[0] + b[1]) / 2, z = (b[2] + b[3]) / 2, h = b[1] - b[0], a = b[3] - b[2], r = p.map((q) => Math.hypot(q[0] - y, q[1] - z)), me = r.reduce((s, q) => s + q, 0) / r.length; return { y, z, d: (h + a) / 2, red: Math.min(h, a) / Math.max(h, a), dv: Math.max(...r.map((q) => Math.abs(q - me))) / me, k: p.length }; }).filter((c) => c.d > 0.009 && c.d < 0.06 && c.red > 0.88 && c.dv < 0.17 && c.k >= 10 && Math.abs(c.z) < 0.004);
}
for (const e of MAN.weapons) {
  const m = e.sockets?.muzzle; if (!m || !/^(x|w)-/.test(e.id) || ["x-p2-rb-454", "x-k-krone-5k"].includes(e.id) /* (ya bien: lo redondo que se ve ahí es la varilla del extractor y el aro del punto de mira) */ || !e.file) continue; let ps; try { ps = parse(readFileSync(DIR + e.file)).filter((p) => p.role === "front" || p.role === "barrel" || p.role === "receiver"); } catch { continue; }
  const v = []; for (const d of [0.006, 0.014, 0.024, 0.036, 0.05, 0.064]) { const A = aros(ps, m.pos[0] - d); if (!A.length) continue; const top = e.type === "shotgun" ? Math.max(...A.map((c) => c.y)) : v.length ? v[0].y : A.sort((a, b) => Math.abs(a.y - m.pos[1]) - Math.abs(b.y - m.pos[1]))[0].y; v.push(A.filter((c) => Math.abs(c.y - top) < 0.003).sort((a, b) => b.d - a.d)[0]); if (!v.at(-1)) v.pop(); }
  if (v.length < 3) continue; const ys = v.map((c) => c.y).sort((a, b) => a - b), y = ys[ys.length >> 1], buenos = v.filter((c) => Math.abs(c.y - y) < 0.0025); if (buenos.length < 3) continue; const d = buenos.map((c) => c.d).sort((a, b) => a - b)[buenos.length >> 1], z = buenos.map((c) => c.z).sort((a, b) => a - b)[buenos.length >> 1];
  const off = Math.hypot(y - m.pos[1], z - m.pos[2]); if (off < 0.0035) continue; n++; console.log(`${e.id} (${e.type}${e.excluded ? ", excl" : ""}) y ${(m.pos[1] * 1e3).toFixed(0)} -> ${(y * 1e3).toFixed(0)} mm · diámetro ${(m.diameter * 1e3).toFixed(0)} -> ${(d * 1e3).toFixed(0)}`);
  if (W) { m.pos = [m.pos[0], +y.toFixed(4), +z.toFixed(4)]; m.diameter = +d.toFixed(4); }
}
console.log(n, "bocas descentradas");
// Y en el largo: con el punto de mira más adelantado que el cañón, el anclaje quedaba delante de la boca y el freno, en el aire
let nx = 0;
for (const e of MAN.weapons) {
  const m = e.sockets?.muzzle; if (!m || !/^(x|w)-/.test(e.id) || !e.file) continue; let ps; try { ps = parse(readFileSync(DIR + e.file)).filter((p) => p.role === "front" || p.role === "barrel" || p.role === "receiver"); } catch { continue; }
  const R = Math.min(0.026, m.diameter * 0.62), A = Array(12).fill(-9); // (último punto del tubo en cada sector alrededor del eje)
  for (const p of ps) for (const i of p.idx) { const y = p.P[i * 3 + 1] - m.pos[1], z = p.P[i * 3 + 2] - m.pos[2], r = Math.hypot(y, z); if (r > R || r < 0.002) continue; const s = Math.floor(((Math.atan2(z, y) + Math.PI) / (Math.PI * 2)) * 11.999); A[s] = Math.max(A[s], p.P[i * 3]); }
  const L = A.filter((x) => x > -1).sort((a, b) => a - b); if (L.length < 6) continue; const x = L[L.length >> 1], d = m.pos[0] - x; if (d < 0.0035 || d > 0.05) continue; nx++; console.log(`${e.id} (${e.type}) x ${(m.pos[0] * 1e3).toFixed(0)} -> ${(x * 1e3).toFixed(0)} mm`); if (W) m.pos[0] = +x.toFixed(4);
}
console.log(nx, "bocas adelantadas al cañón"); if (W) writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
