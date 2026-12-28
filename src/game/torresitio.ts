// SHAFT//, el Descenso: sitio libre para lo que se coloca en una planta ya construida (cofres, santuario, puesto, máquina).
// El plano solo conoce las coberturas; el atrezo y las piezas de cada tema llegan después, y un cofre acababa metido en una
// cuchara de fundición o de cara a una estantería. Aquí se mira lo que hay de verdad y se busca el hueco más cercano.
import * as THREE from "three";

/** Rectángulo de suelo (metros del mundo). */ export interface Suelo { x0: number; x1: number; z0: number; z1: number }
/** Lo que ocupa: media anchura, medio fondo y lo que necesita libre por delante. */ export interface Bulto { ancho: number; fondo: number; delante: number }
export interface Sitio { x: number; z: number; /** Hacia dónde mira. */ dx: number; dz: number }
export const COFRE: Bulto = { ancho: 0.8, fondo: 0.55, delante: 1.3 };

/** Suelo que pisa el bulto con el frente que necesita despejado. */
export function pisada(s: Sitio, b: Bulto): Suelo {
  const X = Math.abs(s.dx) > 0.5, a = -b.fondo, c = b.fondo + b.delante, d = X ? s.dx : s.dz, u = Math.min(a * d, c * d), v = Math.max(a * d, c * d);
  return X ? { x0: s.x + u, x1: s.x + v, z0: s.z - b.ancho, z1: s.z + b.ancho } : { x0: s.x - b.ancho, x1: s.x + b.ancho, z0: s.z + u, z1: s.z + v };
}
/** ¿Hay algo sólido (más alto que un bordillo) o un techo bajo encima de ese suelo? */
export function ocupado(r: Suelo, cajas: readonly THREE.Box3[]) { return cajas.some((b) => b.max.y > 0.12 && b.min.y < 1.9 && b.min.x < r.x1 && b.max.x > r.x0 && b.min.z < r.z1 && b.max.z > r.z0); }
const LADOS: readonly [number, number][] = [[0, 1], [0, -1], [1, 0], [-1, 0]];
/** El sitio pedido si está libre; si no, el hueco más cercano de la sala, mirando al centro. null si no cabe en ninguna parte. */
export function sitioLibre(s: Sitio, b: Bulto, sala: Suelo, cajas: readonly THREE.Box3[], pared = false): Sitio | null {
  const cx = (sala.x0 + sala.x1) / 2, cz = (sala.z0 + sala.z1) / 2, cerca = cajas.filter((q) => q.min.x < sala.x1 && q.max.x > sala.x0 && q.min.z < sala.z1 && q.max.z > sala.z0);
  const dentro = (r: Suelo) => r.x0 > sala.x0 + 0.05 && r.x1 < sala.x1 - 0.05 && r.z0 > sala.z0 + 0.05 && r.z1 < sala.z1 - 0.05, vale = (q: Sitio) => { const r = pisada(q, b); return dentro(r) && !ocupado(r, cerca); };
  if (vale(s)) return s; let mejor: Sitio | null = null, coste = Infinity; const mira = (q: Sitio, c: number) => { if (c < coste && vale(q)) { mejor = q; coste = c; } };
  if (pared) { // (arrimado a una pared: se corre a lo largo de las cuatro)
    const f = b.fondo + 0.12; for (const [dx, dz] of LADOS) { const L = dx ? sala.z1 - sala.z0 : sala.x1 - sala.x0; for (let k = b.ancho + 0.2; k < L - b.ancho; k += 0.4) { const q = { x: dx ? (dx > 0 ? sala.x0 + f : sala.x1 - f) : sala.x0 + k, z: dz ? (dz > 0 ? sala.z0 + f : sala.z1 - f) : sala.z0 + k, dx, dz }; mira(q, Math.hypot(q.x - s.x, q.z - s.z)); } }
    return mejor;
  }
  for (let x = sala.x0 + 0.8; x < sala.x1 - 0.8; x += 0.4) for (let z = sala.z0 + 0.8; z < sala.z1 - 0.8; z += 0.4) for (const [dx, dz] of LADOS) {
    const alCentro = (cx - x) * dx + (cz - z) * dz, igual = dx === s.dx && dz === s.dz; mira({ x, z, dx, dz }, Math.hypot(x - s.x, z - s.z) + (igual ? 0 : 0.8) + (alCentro < -0.5 ? 1.2 : 0));
  }
  return mejor;
}
