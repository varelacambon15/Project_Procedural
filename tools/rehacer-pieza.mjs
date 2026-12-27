#!/usr/bin/env node
// Remasteriza una pieza del kit a partir de un GLB de fuera (Tripo): misma caja, mismos enganches y mismo identificador.
//   node tools/rehacer-pieza.mjs raw/tripo/kit/k-stock-rod-01.glb --id k-stock-rod-01 --triangulos 4500
// La orientación se busca sola: de los cuatro giros, el de silueta más parecida a la de la pieza vieja. Solo se cambia la malla
// principal; las demás del archivo (teja elevadora, tapas) se quedan. Marca `remaster` en el manifest.
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { leerGLB } from "./lib/glb-general.mjs";
import { sombra } from "./lib/biselar.mjs";
import * as M from "./lib/malla.mjs";
const DIR = "assets/weapons/", A = process.argv.slice(2), op = (n, d) => { const i = A.indexOf("--" + n); return i < 0 ? d : A[i + 1]; };
const id = op("id"), meta = +op("triangulos", 4500), MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), e = MAN.kit.find((k) => k.id === id); if (!e) throw new Error("pieza desconocida: " + id);
const g = await leerGLB(readFileSync(A[0])), P0 = [], T0 = []; for (const m of g.mallas) { const o = P0.length / 3; for (const x of m.P) P0.push(x); for (const t of m.T) T0.push(t + o); }
let m = { P: Float64Array.from(P0), T: Int32Array.from(T0), R: new Int32Array(T0.length / 3) };
const ps = parse(readFileSync(DIR + e.file)), r = ps.reduce((a, b) => (b.idx.length > a.idx.length ? b : a)), B = boxOf([r]), antes = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0));
/** Silueta de perfil en una rejilla de 96 × 96 (solo vértices y centros: basta para comparar). */
const N = 96, marca = (P, T) => { const b = M.cajaDe(P, T), G = new Uint8Array(N * N), s = [0, 1].map((c) => (N - 1) / Math.max(1e-9, b.hi[c] - b.lo[c]));
  for (let t = 0; t < T.length; t += 3) { const v = [0, 1, 2].map((k) => T[t + k] * 3), q = v.map((i) => [(P[i] - b.lo[0]) * s[0], (P[i + 1] - b.lo[1]) * s[1]]), n = Math.min(60, Math.ceil(Math.max(...[0, 1, 2].map((k) => Math.hypot(q[k][0] - q[(k + 1) % 3][0], q[k][1] - q[(k + 1) % 3][1]))) * 1.5) + 1);
    for (let i = 0; i <= n; i++) for (let j = 0; j <= n - i; j++) { const u = i / n, w = j / n; G[Math.round(q[0][1] + (q[1][1] - q[0][1]) * u + (q[2][1] - q[0][1]) * w) * N + Math.round(q[0][0] + (q[1][0] - q[0][0]) * u + (q[2][0] - q[0][0]) * w)] = 1; } }
  return { G, b }; }, iou = (a, b) => { let i = 0, u = 0; for (let k = 0; k < a.length; k++) { i += a[k] & b[k]; u += a[k] | b[k]; } return i / u; };
const viejo = marca(r.P, r.idx).G, giro = (P, k) => { const O = Float64Array.from(P); for (let i = 0; i < P.length; i += 3) { const [x, z] = [P[i], P[i + 2]]; [O[i], O[i + 2]] = [[x, z], [z, -x], [-x, -z], [-z, x]][k]; } return O; };
const cand = [0, 1, 2, 3].map((k) => { const P = giro(m.P, k); const { G, b } = marca(P, m.T), pr = (b.hi[0] - b.lo[0]) / (b.hi[1] - b.lo[1]) / ((B.hi[0] - B.lo[0]) / (B.hi[1] - B.lo[1])); return { k, P, q: iou(G, viejo) - Math.abs(Math.log(pr)) * 0.3, s: iou(G, viejo), pr }; }).sort((a, b) => b.q - a.q);
m.P = cand[0].P;
const b = M.cajaDe(m.P, m.T), za = +op("ancho", 1); m = M.soldar(m, Math.max(...b.hi.map((h, i) => h - b.lo[i])) * 2.5e-5); m = M.compactar(M.sinMotas(m, (b.hi[0] - b.lo[0]) * 0.008).m); M.enderezar(m);
/** Grosor del cuerpo: extremos en Z del 90 % de la superficie (los botones y palancas que asoman no cuentan). Con `--z x0,x1,y0,y1` (metros), solo de esa zona. */
const zona = op("z", "").split(",").map(Number), cuerpo = (P, T) => { const L = []; let S = 0; for (let t = 0; t < T.length; t += 3) { const v = [0, 1, 2].map((k) => T[t + k] * 3), c = [0, 1, 2].map((a) => (P[v[0] + a] + P[v[1] + a] + P[v[2] + a]) / 3); if (zona.length === 4 && !(c[0] > zona[0] && c[0] < zona[1] && c[1] > zona[2] && c[1] < zona[3])) continue;
  const u = [0, 1, 2].map((a) => P[v[1] + a] - P[v[0] + a]), w = [0, 1, 2].map((a) => P[v[2] + a] - P[v[0] + a]), A = Math.abs(u[0] * w[1] - u[1] * w[0]); if (A > 0) { L.push([c[2], A]); S += A; } } // (área vista de perfil: solo los costados)
  L.sort((x, y) => x[0] - y[0]); const q = (f) => { let a = 0; for (const [z, w] of L) if ((a += w) >= S * f) return z; return L.at(-1)[0]; }; return [q(0.25), q(0.75)]; };
{ const c = M.cajaDe(m.P, m.T), k = [0, 1].map((a) => (B.hi[a] - B.lo[a]) / (c.hi[a] - c.lo[a])); for (let i = 0; i < m.P.length; i++) if (i % 3 < 2) m.P[i] = B.lo[i % 3] + (m.P[i] - c.lo[i % 3]) * k[i % 3];
  const n = cuerpo(m.P, m.T), v = cuerpo(r.P, r.idx), kz = ((v[1] - v[0]) / (n[1] - n[0])) * za; for (let i = 2; i < m.P.length; i += 3) m.P[i] = (v[0] + v[1]) / 2 + (m.P[i] - (n[0] + n[1]) / 2) * kz; const d = M.cajaDe(m.P, m.T); console.log("escala", [...k, kz].map((x) => x.toFixed(4)).join(" "), "costados", v.map((x) => x.toFixed(4)).join(".."), "z", d.lo[2].toFixed(4), d.hi[2].toFixed(4), "antes", B.lo[2], B.hi[2]); }
M.tapar(m, {}); m = M.compactar(M.reducir(m, meta));
const col = r.C ? [0, 1, 2].map((c) => { const v = r.C.d.filter((_, i) => i % r.C.k === c).sort((a, b) => a - b); return v[Math.floor(v.length * 0.8)]; }) : [1, 1, 1];
const P = []; for (const t of m.T) P.push(m.P[t * 3], m.P[t * 3 + 1], m.P[t * 3 + 2]);
const p = { ...r, P, N: M.normalesArea(P), idx: Array.from({ length: P.length / 3 }, (_, i) => i) }; delete p.C; const K = r.C?.k ?? 3; sombra([p]).forEach((d) => { const O = []; for (let i = 0; i < d.length; i += 3) O.push(d[i] * col[0], d[i + 1] * col[1], d[i + 2] * col[2], ...(K === 4 ? [1] : [])); p.C = { d: O, k: K }; });
ps[ps.indexOf(r)] = p; writeFileSync(DIR + e.file, build(ps)); const Q = boxOf(ps); e.bounds = { min: Q.lo.map(r4), max: Q.hi.map(r4) }; if (e.profile) e.profile = profile(ps, e.profile.top?.length ?? 16); e.triangles = Math.round(ps.reduce((a, q) => a + q.idx.length / 3, 0)); e.herrajes = true; e.remaster = true;
writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
console.log(id, "giro", cand[0].k * 90, "parecido", cand[0].s.toFixed(2), "(siguiente", cand[1].s.toFixed(2) + ")", "triángulos", antes, "->", e.triangles, "tono", col.map((x) => x.toFixed(2)).join());
