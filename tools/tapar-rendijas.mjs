#!/usr/bin/env node
// Tapajuntas (idempotente, marca `juntas`): cajones, culatas y guardamanos de pack hechos de varias mallas que no llegaban a tocarse, con costuras de
// 0,3 a 1,2 mm por las que se veía el fondo de lado a lado. Se busca en la silueta lateral lo que cierra un cierre morfológico de 1,6 mm y, si es una tira
// fina y larga con la misma pieza a los dos lados, se pone por dentro una pletina oscura. Luego lo mismo por cada costado contando solo las caras que miran a
// él (el taller, los iconos y las armas del suelo no pintan las de espaldas, y se veía el fondo donde faltaba una de las dos paredes). Los huecos de verdad (gatillo, freno, cilindro, pozo) no entran.
//   node tools/tapar-rendijas.mjs [--ver] [id…]
import { readFileSync, writeFileSync } from "node:fs";
import { boxOf, build, parse, profile, r4 } from "./glb-piezas.mjs";
import { bisel } from "./lib/empunadura.mjs";
import { nuevo } from "./lib/torno.mjs";
// Y las paredes sueltas con una sola cara (los postes del raíl del x-k-sirocco-t, el guardamonte del x-p6-fx05…), invisibles desde el otro costado: se les da la vuelta en copia.
const DIR = "assets/weapons/", MAN = JSON.parse(readFileSync(DIR + "manifest.json", "utf8")), arg = process.argv.slice(2), ver = arg.includes("--ver"), ids = arg.filter((a) => !a.startsWith("--"));
const PASES = [[0, 3, 1.25], [1, 5, 2.4], [-1, 5, 2.4]]; // [costado: 0 = se ve al través, ±1 = solo falta la pared de ese lado, medio cierre en px, ancho máximo en mm]
const E = 4, LARGA = 7, ROLES = ["receiver", "stock", "front"]; // px por mm, largo de costura (mm)

function pinta(M, W, H, p) { // triángulo relleno, con su borde
  const x0 = Math.max(0, Math.floor(Math.min(p[0], p[2], p[4]))), x1 = Math.min(W - 1, Math.ceil(Math.max(p[0], p[2], p[4]))), y0 = Math.max(0, Math.floor(Math.min(p[1], p[3], p[5]))), y1 = Math.min(H - 1, Math.ceil(Math.max(p[1], p[3], p[5]))), A = (p[2] - p[0]) * (p[5] - p[1]) - (p[4] - p[0]) * (p[3] - p[1]);
  if (Math.abs(A) < 1e-6) return; const s = Math.sign(A), l = [0, 2, 4].map((a) => { const b = (a + 2) % 6; return [p[a], p[a + 1], p[b] - p[a], p[b + 1] - p[a + 1], Math.hypot(p[b] - p[a], p[b + 1] - p[a + 1]) * 0.35]; });
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (l.every(([a, b, u, v, t]) => s * (u * (y - b) - v * (x - a)) >= -t)) M[y * W + x] = 1;
}
const pasada = (M, W, H, v, K) => { for (const [n, m, a, b] of [[H, W, W, 1], [W, H, 1, W]]) for (let i = 0; i < n; i++) { const o = i * a, L = new Uint8Array(m); for (let j = 0; j < m; j++) if (M[o + j * b] === v) for (let q = Math.max(0, j - K); q <= Math.min(m - 1, j + K); q++) L[q] = 1; for (let j = 0; j < m; j++) if (L[j]) M[o + j * b] = v; } };

let total = 0;
for (const w of MAN.weapons) {
  if (w.excluded || !/^x-/.test(w.id) || !w.parts?.some((p) => p.role === "receiver") || w.type === "pistol" || w.type === "revolver" || w.juntas || w.id === "x-k-tidal-12" /* (retirada, con todas las normales al revés) */ || (ids.length && !ids.includes(w.id))) continue;
  const ps = parse(readFileSync(DIR + w.file)), T = []; for (const r of ps) if (r.role !== "scope") for (let i = 0; i < r.idx.length; i += 3) T.push(Object.assign([r.role, ...[0, 1, 2].flatMap((e) => [0, 1, 2].map((c) => r.P[r.idx[i + e] * 3 + c] * 1e3))], { i }));
  let bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9; for (const t of T) for (const e of [1, 4, 7]) { bx0 = Math.min(bx0, t[e]); bx1 = Math.max(bx1, t[e]); by0 = Math.min(by0, t[e + 1]); by1 = Math.max(by1, t[e + 1]); }
  bx0 -= 4; by1 += 4; const W = Math.ceil((bx1 - bx0 + 4) * E), H = Math.ceil((by1 - by0 + 4) * E), silueta = (s) => { const M = new Uint8Array(W * H); for (const t of T) if (!s || s * ((t[4] - t[1]) * (t[8] - t[2]) - (t[7] - t[1]) * (t[5] - t[2])) > 0) pinta(M, W, H, [1, 4, 7].flatMap((e) => [(t[e] - bx0) * E, (by1 - t[e + 1]) * E])); return M; }, TODO = silueta(0);
  // Paredes de una sola cara: zonas de más de 20 mm² que solo se ven desde el costado contrario
  const VUELTA = {}; let caras = 0;
  for (const s of [1, -1]) {
    const M = silueta(s), f = new Uint8Array(W * H), sac = new Set(); for (let i = 0; i < M.length; i++) f[i] = TODO[i] && !M[i] ? 1 : 0;
    for (let i0 = 0; i0 < f.length; i0++) if (f[i0]) {
      const S = [i0], Q = []; f[i0] = 0; let a0 = 1e9, a1 = 0, b0 = 1e9, b1 = 0; while (S.length) { const i = S.pop(), x = i % W, y = (i / W) | 0; Q.push([x, y]); a0 = Math.min(a0, x); a1 = Math.max(a1, x); b0 = Math.min(b0, y); b1 = Math.max(b1, y); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const u = x + a, v = y + b, q = v * W + u; if (u >= 0 && u < W && v >= 0 && v < H && f[q]) { f[q] = 0; S.push(q); } } }
      const mm2 = Q.length / E / E; if (mm2 < 20 || mm2 / (Math.hypot(a1 - a0, b1 - b0) / E) < 0.9) continue;
      for (let k = 0; k < Q.length; k += 7) { const x = bx0 + (Q[k][0] + 0.5) / E, y = by1 - (Q[k][1] + 0.5) / E; let mejor = null, z0 = -1e9; for (const t of T) { const d = (t[4] - t[1]) * (t[8] - t[2]) - (t[7] - t[1]) * (t[5] - t[2]); if (d * s >= -1e-9) continue; const u = ((x - t[1]) * (t[8] - t[2]) - (t[7] - t[1]) * (y - t[2])) / d, v = ((t[4] - t[1]) * (y - t[2]) - (x - t[1]) * (t[5] - t[2])) / d; if (u < 0 || v < 0 || u + v > 1) continue; const z = s * (t[3] + u * (t[6] - t[3]) + v * (t[9] - t[3])); if (z > z0) { z0 = z; mejor = t; } } if (mejor) sac.add(mejor); }
    }
    for (const t of sac) { (VUELTA[t[0]] ??= []).push(t.i); T.push([t[0], t[1], t[2], t[3], t[7], t[8], t[9], t[4], t[5], t[6]]); caras++; }
  }
  // z que cubre la malla en un punto del costado, por pieza
  const cubre = (x, y) => { const o = {}; for (const t of T) { const d = (t[4] - t[1]) * (t[8] - t[2]) - (t[7] - t[1]) * (t[5] - t[2]); if (Math.abs(d) < 1e-9) continue; const u = ((x - t[1]) * (t[8] - t[2]) - (t[7] - t[1]) * (y - t[2])) / d, v = ((t[4] - t[1]) * (y - t[2]) - (x - t[1]) * (t[5] - t[2])) / d; if (u < 0 || v < 0 || u + v > 1) continue; const z = t[3] + u * (t[6] - t[3]) + v * (t[9] - t[3]), q = (o[t[0]] ??= [1e9, -1e9]); q[0] = Math.min(q[0], z); q[1] = Math.max(q[1], z); } return o; };
  const G = {}, notas = [];
  for (const [lado, K, FINA] of PASES) {
  const M = lado ? silueta(lado) : TODO;
  const C = M.slice(); pasada(C, W, H, 1, K); pasada(C, W, H, 0, K); const falta = new Uint8Array(W * H); for (let i = 0; i < M.length; i++) if (C[i] && !M[i] && (!lado || TODO[i])) falta[i] = 1;
  for (let i0 = 0; i0 < falta.length; i0++) if (falta[i0]) {
    const S = [i0], Q = []; falta[i0] = 0; while (S.length) { const i = S.pop(), x = i % W, y = (i / W) | 0; Q.push([x, y]); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const u = x + a, v = y + b, q = v * W + u; if (u >= 0 && u < W && v >= 0 && v < H && falta[q]) { falta[q] = 0; S.push(q); } } }
    if (Q.length < LARGA * E * 0.7) continue;
    const tramo = (P) => { // recta por mínimos cuadrados; si la costura dobla, se parte
      const n = P.length; if (n < 8) return; let mx = 0, my = 0; for (const p of P) { mx += p[0]; my += p[1]; } mx /= n; my /= n; let xx = 0, xy = 0, yy = 0; for (const p of P) { const a = p[0] - mx, b = p[1] - my; xx += a * a; xy += a * b; yy += b * b; }
      const an = 0.5 * Math.atan2(2 * xy, xx - yy), d = [Math.cos(an), Math.sin(an)], n1 = [-d[1], d[0]]; let a0 = 1e9, a1 = -1e9, h = 0; for (const p of P) { const a = (p[0] - mx) * d[0] + (p[1] - my) * d[1]; a0 = Math.min(a0, a); a1 = Math.max(a1, a); h = Math.max(h, Math.abs((p[0] - mx) * n1[0] + (p[1] - my) * n1[1])); }
      const L = (a1 - a0 + 1) / E, g = n / E / E / L; if (L < 1.5 || g > FINA) return; if (h / E > g / 2 + 0.9 && L > 4) { const m = (a0 + a1) / 2, k = (p) => (p[0] - mx) * d[0] + (p[1] - my) * d[1] < m; tramo(P.filter(k)); tramo(P.filter((p) => !k(p))); return; }
      const mm = (a, b) => [bx0 + (mx + d[0] * a + n1[0] * b + 0.5) / E, by1 - (my + d[1] * a + n1[1] * b + 0.5) / E], fuera = (g / 2 + 1) * E, voto = {}; let z0 = -1e9, z1 = 1e9, malos = 0, sm = 0;
      for (const f of [0.12, 0.31, 0.5, 0.69, 0.88]) { const a = a0 + (a1 - a0) * f, L2 = [1, -1].map((s) => cubre(...mm(a, s * fuera))); const comun = ROLES.find((r) => L2[0][r] && L2[1][r]); sm++; if (!comun) { malos++; continue; } voto[comun] = (voto[comun] ?? 0) + 1; for (const o of L2) { z0 = Math.max(z0, o[comun][0]); z1 = Math.min(z1, o[comun][1]); } }
      const rol = Object.keys(voto).sort((a, b) => voto[b] - voto[a])[0]; if (!rol || malos > sm * 0.4 || (rol === "front" && mm(0, 0)[0] > w.partBounds.front.max[0] * 1e3 - 55)) return; // (las ranuras del freno de boca son suyas) z0 += 1; z1 -= 1; if (z1 - z0 < 3) return;
      const e = 0.8 * E, b = (g / 2 + 1.1) * E; (G[rol] ??= []).push([[mm(a0 - e, -b), mm(a1 + e, -b), mm(a1 + e, b), mm(a0 - e, b)], z0, z1]); notas.push(`${lado ? (lado > 0 ? "+z " : "-z ") : ""}${rol} ${Math.round(mm(0, 0)[0])},${Math.round(mm(0, 0)[1])} ${L.toFixed(0)}x${g.toFixed(1)}`);
    };
    const xs = Q.map((q) => q[0]), ys = Q.map((q) => q[1]), largo = Math.hypot(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / E; if (largo >= LARGA) tramo(Q);
  }
  }
  if (caras) notas.push(`${caras} caras vueltas`); if (!notas.length) continue; total += notas.length; console.log(w.id, notas.length, "·", notas.join(" · ")); if (ver) continue;
  for (const rol of new Set([...Object.keys(G), ...Object.keys(VUELTA)])) { const L = G[rol] ?? [];
    const r = ps.find((p) => p.role === rol), g = nuevo(), k = r.C?.k ?? 3, col = r.C ? [0, 1, 2].map((c) => { const v = [...r.C.d].filter((_, i) => i % k === c).sort((a, b) => a - b); return v[v.length >> 1] * 0.45; }) : [1, 1, 1];
    for (const [P, z0, z1] of L) bisel(g, P.map((p) => p.map((q) => q / 1e3)), z0 / 1e3, z1 / 1e3, 0.0002, col);
    for (const i of VUELTA[rol] ?? []) for (const e of [0, 2, 1]) { const q = r.idx[i + e]; g.pon([r.P[q * 3], r.P[q * 3 + 1], r.P[q * 3 + 2], -r.N[q * 3], -r.N[q * 3 + 1], -r.N[q * 3 + 2], ...(r.C ? [r.C.d[q * k], r.C.d[q * k + 1], r.C.d[q * k + 2]] : [1, 1, 1])]); }
    const b = r.P.length / 3; r.P = [...r.P, ...g.P]; r.N = [...r.N, ...g.N]; if (r.C) { const d = []; for (let i = 0; i < g.C.d.length; i += 3) d.push(g.C.d[i], g.C.d[i + 1], g.C.d[i + 2], ...(k === 4 ? [1] : [])); r.C.d = [...r.C.d, ...d]; } r.idx = [...r.idx, ...g.idx.map((i) => i + b)];
    const B = boxOf([r]); w.partBounds[rol] = { min: B.lo.map(r4), max: B.hi.map(r4) }; if (w.profiles?.[rol]) w.profiles[rol] = profile([r]);
  }
  writeFileSync(DIR + w.file, build(ps)); const B = boxOf(ps); w.bounds = { min: B.lo.map(r4), max: B.hi.map(r4) }; w.triangles = Math.round(ps.reduce((a, p) => a + p.idx.length / 3, 0)); w.juntas = true;
}
if (!ver) writeFileSync(DIR + "manifest.json", JSON.stringify(MAN, null, 1) + "\n");
console.log(total, "costuras");
