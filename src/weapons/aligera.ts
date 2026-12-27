import { compactar, componentes, quedarse, reducir, soldar, type Malla } from "../../tools/lib/malla.mjs";

/** Suelda, quita la tornillería de menos de 12 mm y reduce a `meta` triángulos. Sin Three: vale en otro hilo. */
export function aligera(m: Malla, meta: number): Malla {
  let s: Malla = soldar(m, 0.00015, true);
  const { C, L } = componentes(s), chico = L.map((q) => Math.hypot(q.hi[0] - q.lo[0], q.hi[1] - q.lo[1], q.hi[2] - q.lo[2]) < 0.012);
  if (chico.some(Boolean)) s = compactar(quedarse(s, (t) => !chico[C[t]]));
  if (s.T.length / 3 <= meta) return s;
  // Lo pequeño y muy detallado (bocacha, cantonera, punto de mira, palanca de carga) sale tan barato que se borraba entero: se mira qué
  // trozos han desaparecido o encogido y se devuelven aparte, con un cupo pequeño
  const g = componentes(s), total = g.L.reduce((a, q) => a + q.area, 0), mat = g.L.map(() => 0), fuera = g.L.map(() => false); s.R.forEach((r, t) => { mat[g.C[t]] = r; });
  const posible = g.L.map((q) => q.area < total * 0.16 && q.area > total * 0.0012 && Math.max(...q.hi.map((h, k) => h - q.lo[k])) > 0.012);
  let sale = junta({ P: s.P.slice(), T: s.T.slice(), R: s.R.slice() }, meta);
  // (quitar presupuesto a lo grande puede borrar otro trozo: se repite hasta que no falte ninguno)
  for (let v = 0; v < 4; v++) {
    let nuevo = false; g.L.forEach((q, i) => { if (posible[i] && !fuera[i] && falta(sale, q.lo, q.hi, mat[i], q.area)) fuera[i] = nuevo = true; }); if (!nuevo) break;
    const W = g.L.reduce((a, q, i) => a + (fuera[i] ? Math.sqrt(q.area) : 0), 0), P: Malla[] = [];
    fuera.forEach((si, i) => { if (!si) return; const q = compactar(quedarse(s, (t) => g.C[t] === i)), cupo = Math.max(16, Math.min(260, Math.floor((meta * 0.25 * Math.sqrt(g.L[i].area)) / W))); P.push(q.T.length / 3 > cupo ? reducir(q, cupo, { borde: 4 }) : q); });
    const gasto = P.reduce((a, q) => a + q.T.length / 3, 0); if (gasto > meta * 0.45) break;
    sale = une([junta(compactar(quedarse(s, (t) => !fuera[g.C[t]])), meta - gasto), ...P]);
  }
  // (ningún vértice nuevo se sale de la caja del arma: alguno asomaba hasta 10 mm)
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < s.P.length; i++) { const k = i % 3; if (s.P[i] < lo[k]) lo[k] = s.P[i]; if (s.P[i] > hi[k]) hi[k] = s.P[i]; }
  for (let i = 0; i < sale.P.length; i++) sale.P[i] = Math.min(hi[i % 3], Math.max(lo[i % 3], sale.P[i]));
  return sale;
}
/** ¿Ha desaparecido de `s` lo que había en esa caja con ese material? (queda menos del 65 % de algún lado de más de 12 mm, o menos del 35 % del área) */
function falta(s: Malla, lo: number[], hi: number[], r: number, area: number): boolean {
  const a = [9, 9, 9], b = [-9, -9, -9], e = 0.002, v = [0, 0, 0, 0, 0, 0, 0, 0, 0]; let A = 0;
  for (let t = 0; t < s.R.length; t++) {
    if (s.R[t] !== r) continue; let n = 0;
    for (let c = 0; c < 3; c++) { const i = s.T[t * 3 + c] * 3; let dentro = true; for (let k = 0; k < 3; k++) { v[c * 3 + k] = s.P[i + k]; if (s.P[i + k] < lo[k] - e || s.P[i + k] > hi[k] + e) dentro = false; } if (!dentro) continue; n++; for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], s.P[i + k]); b[k] = Math.max(b[k], s.P[i + k]); } }
    if (n === 3) { const x = [v[3] - v[0], v[4] - v[1], v[5] - v[2]], y = [v[6] - v[0], v[7] - v[1], v[8] - v[2]]; A += Math.hypot(x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]) / 2; }
  }
  return A < area * 0.35 || [0, 1, 2].some((k) => { const d = hi[k] - lo[k]; return d > 0.012 && b[k] - a[k] < d * 0.65; });
}
/** Reduce la malla entera, estropeando la que recibe (si se atasca por mallas mal cerradas, suelda con más holgura y sigue). */
function junta(s: Malla, meta: number): Malla {
  for (const holgura of [0, 0.0008, 0.002, 0.004]) { if (s.T.length / 3 <= meta) break; if (holgura) s = soldar(s, holgura); s = reducir(s, meta, { borde: 4 }); }
  return s;
}
function une(L: Malla[]): Malla {
  const P: number[] = [], T: number[] = [], R: number[] = [];
  for (const m of L) { const b = P.length / 3; for (const x of m.P) P.push(x); for (const x of m.T) T.push(b + x); for (const x of m.R) R.push(x); }
  return { P: Float64Array.from(P), T: Int32Array.from(T), R: Int32Array.from(R) };
}
