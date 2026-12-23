// Lámina con cada malla del GLB numerada y suelta, con sus medidas en metros ya orientada: para saber qué rol dar a cada una.
import { readFileSync, writeFileSync } from "node:fs";
import { deflateSync } from "node:zlib";
import { leerGLB } from "./glb-general.mjs";
import * as M from "./malla.mjs";
import * as Z from "./trocear.mjs";

const TONOS = [[230, 90, 80], [90, 170, 240], [110, 200, 110], [240, 180, 70], [180, 120, 230], [70, 210, 200], [240, 130, 190], [170, 190, 70], [150, 110, 80], [120, 130, 240], [250, 230, 120], [120, 160, 150]];
const CIFRA = ["757", "26227".replace(/./g, (c) => c), "71747", "71717", "55711", "74717", "74757", "71111", "75757", "75717"]; // 3×5 puntos por cifra
function lienzo(W, H) { const d = Buffer.alloc(W * H * 3, 0); for (let i = 0; i < d.length; i += 3) { d[i] = 44; d[i + 1] = 50; d[i + 2] = 58; } return { W, H, d }; }
const punto = (c, x, y, [r, g, b]) => { if (x < 0 || y < 0 || x >= c.W || y >= c.H) return; const i = (y * c.W + x) * 3; c.d[i] = r; c.d[i + 1] = g; c.d[i + 2] = b; };
function texto(c, s, x, y, e = 3, col = [255, 255, 255]) { for (const ch of String(s)) { const p = /\d/.test(ch) ? CIFRA[+ch] : ch === "-" ? "00700" : ch === "." ? "00002" : ch === ":" ? "02020" : "00000", f = p.length === 3 ? [p[0], "5", "5", "5", p[2]] : [...p]; f.forEach((v, j) => { for (let i = 0; i < 3; i++) if (+v & (4 >> i)) for (let a = 0; a < e; a++) for (let b = 0; b < e; b++) punto(c, x + i * e + a, y + j * e + b, col); }); x += 4 * e; } }
function pinta(c, m, sel, X0, Y0, W, H, caja, lado = 1) {
  const k = Math.min((W - 12) / (caja.hi[0] - caja.lo[0]), (H - 12) / (caja.hi[1] - caja.lo[1])), cx = (caja.lo[0] + caja.hi[0]) / 2, cy = (caja.lo[1] + caja.hi[1]) / 2, z = new Float32Array(W * H).fill(-1e9), { P, T, R } = m, L = [0.35 * lado, 0.62, 0.7];
  for (let t = 0; t < R.length; t++) { if (!sel(R[t])) continue; const v = [0, 1, 2].map((q) => { const i = T[t * 3 + q] * 3; return [W / 2 + (P[i] - cx) * k * lado, H / 2 - (P[i + 1] - cy) * k, P[i + 2] * lado]; });
    const u = [v[1][0] - v[0][0], -(v[1][1] - v[0][1]), (v[1][2] - v[0][2]) * k], w = [v[2][0] - v[0][0], -(v[2][1] - v[0][1]), (v[2][2] - v[0][2]) * k], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]], l = Math.hypot(...n) || 1, s = 0.3 + 0.75 * Math.abs((n[0] * L[0] + n[1] * L[1] + n[2] * L[2]) / l), col = TONOS[R[t] % TONOS.length].map((x) => Math.min(255, x * s)), D = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[2][0] - v[0][0]) * (v[1][1] - v[0][1]); if (!D) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(v[0][1], v[1][1], v[2][1]))); y <= Math.min(H - 1, Math.max(v[0][1], v[1][1], v[2][1])); y++) for (let x = Math.max(0, Math.ceil(Math.min(v[0][0], v[1][0], v[2][0]))); x <= Math.min(W - 1, Math.max(v[0][0], v[1][0], v[2][0])); x++) { const b = ((x - v[0][0]) * (v[2][1] - v[0][1]) - (v[2][0] - v[0][0]) * (y - v[0][1])) / D, g = ((v[1][0] - v[0][0]) * (y - v[0][1]) - (x - v[0][0]) * (v[1][1] - v[0][1])) / D; if (b < 0 || g < 0 || b + g > 1) continue; const q = v[0][2] + b * (v[1][2] - v[0][2]) + g * (v[2][2] - v[0][2]); if (q > z[y * W + x]) { z[y * W + x] = q; punto(c, X0 + x, Y0 + y, col); } } }
}
function png({ W, H, d }) { const crc = (b) => { let c = ~0; for (const x of b) { c ^= x; for (let k = 0; k < 8; k++) c = c & 1 ? (c >>> 1) ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; }, tr = (t, b) => { const q = Buffer.concat([Buffer.from(t), b]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(b.length); e.writeUInt32BE(crc(q)); return Buffer.concat([l, q, e]); }, h = Buffer.alloc(13); h.writeUInt32BE(W); h.writeUInt32BE(H, 4); h[8] = 8; h[9] = 2; const f = Buffer.alloc(H * (W * 3 + 1)); for (let y = 0; y < H; y++) d.copy(f, y * (W * 3 + 1) + 1, y * W * 3, (y + 1) * W * 3); return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), tr("IHDR", h), tr("IDAT", deflateSync(f)), tr("IEND", Buffer.alloc(0))]); }

/** Escribe la lámina y devuelve la lista [{ nodo, n, area, caja }]. `receta` = { tipo, giro?, voltear?, largo? } */
export async function mallas(archivo, salida, receta) {
  const glb = await leerGLB(readFileSync(archivo)), nombres = [], P = [], T = [], R = []; for (const g of glb.mallas) { let id = nombres.indexOf(g.name); if (id < 0) id = nombres.push(g.name) - 1; const o = P.length / 3; for (const x of g.P) P.push(x); for (const t of g.T) T.push(t + o); for (let i = 0; i < g.T.length / 3; i++) R.push(id); }
  let m = { P: Float64Array.from(P), T: Int32Array.from(T), R: Int32Array.from(R) }; m = M.soldar(m, 1e-5, true); Z.orientar(m, receta); Z.encuadrar(m, receta.tipo, 1); // (igual que el importador: las medidas valen para --corte y --recorte)
  const n = nombres.length, num = nombres.map((s) => +(s.match(/(\d+)\s*$/)?.[1] ?? 0)), Cs = nombres.map((_, s) => { const q = []; for (let t = 0; t < m.R.length; t++) if (m.R[t] === s) q.push(m.T[t * 3], m.T[t * 3 + 1], m.T[t * 3 + 2]); return M.cajaDe(m.P, q); }), todo = M.cajaDe(m.P, m.T), W = 1500, col = 6, cw = W / col, ch = 190, H = 430 + Math.ceil(n / col) * ch, c = lienzo(W, H);
  pinta(c, m, () => true, 0, 0, W / 2, 420, todo, 1); pinta(c, m, () => true, W / 2, 0, W / 2, 420, todo, -1);
  const orden = nombres.map((_, i) => i).sort((a, b) => num[a] - num[b]); orden.forEach((s, i) => { const x = (i % col) * cw, y = 430 + Math.floor(i / col) * ch; pinta(c, m, (r) => r === s, x, y + 22, cw - 6, ch - 46, Cs[s]); texto(c, num[s], x + 6, y + 4, 4); const b = Cs[s]; texto(c, `${b.lo[0].toFixed(3)}:${b.hi[0].toFixed(3)} ${b.lo[1].toFixed(3)}:${b.hi[1].toFixed(3)}`, x + 6, y + ch - 20, 2, [200, 210, 220]); });
  writeFileSync(salida, png(c)); return orden.map((s) => ({ n: num[s], nodo: nombres[s], caja: Cs[s] }));
}
