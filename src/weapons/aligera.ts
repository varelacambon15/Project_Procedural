import { compactar, componentes, quedarse, reducir, soldar, type Malla } from "../../tools/lib/malla.mjs";

/** Suelda, quita la tornillería de menos de 12 mm y reduce a `meta` triángulos. Sin Three: vale en otro hilo. */
export function aligera(m: Malla, meta: number): Malla {
  let s: Malla = soldar(m, 0.00015, true);
  const { C, L } = componentes(s), chico = L.map((q) => Math.hypot(q.hi[0] - q.lo[0], q.hi[1] - q.lo[1], q.hi[2] - q.lo[2]) < 0.012);
  if (chico.some(Boolean)) s = compactar(quedarse(s, (t) => !chico[C[t]]));
  // (si se atasca por mallas mal cerradas, suelda con más holgura y sigue)
  for (const holgura of [0, 0.0008, 0.002, 0.004]) { if (s.T.length / 3 <= meta) break; if (holgura) s = soldar(s, holgura); s = reducir(s, meta, { borde: 4 }); }
  return s;
}
