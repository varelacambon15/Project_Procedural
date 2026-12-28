// Gestos de la mano al invocar energía (28/12): uno por rayo. Cada gesto es una lista de posturas clave y todo (muñeca,
// orientación y dedos) pasa por ellas con una curva continua, sin pararse en cada una. El lado va en `side`: las X están
// escritas para la derecha. La energía sale en `SUELTA.palm` (0,46) o `SUELTA.slash` (0,52), y `PALMA.fija` (0,62) es
// donde se queda la palma mientras el chorro o el escudo siguen.
import * as THREE from "three";
import { handBasis } from "./arms";

export type EstiloEnergia = "ebeam" | "espread" | "orb" | "epulse" | "estream" | "eblade" | "escudo";
type V3 = readonly [number, number, number];
/** q, muñeca (m), hacia dónde van los dedos, hacia dónde mira el dorso, cierre de los dedos (−0,2..1,4), separación (rad) y pulgar. */
interface Clave { q: number; p: V3; d: V3; b: V3; c: number; s: number; t: number }
const K = (q: number, p: V3, d: V3, b: V3, c: number, s: number, t: number): Clave => ({ q, p, d, b, c, s, t });
/** Palma al frente: dedos arriba y dorso hacia la cara. */ const DA: V3 = [-0.2, 0.95, -0.18], BA: V3 = [0.12, 0.2, 0.97];
const FUERA = (q: number): Clave => K(q, [0.25, -0.33, -0.37], [-0.2, 0.35, -0.9], [0.3, 0.9, 0.2], 0.35, 0, 0.3);

export const GESTOS: Record<EstiloEnergia, readonly Clave[]> = {
  // Rayo: alarga la mano, la recoge al costado con la bola en el cuenco, empuja con todo el brazo y aguanta el retroceso
  ebeam: [FUERA(0), K(0.13, [0.15, -0.115, -0.43], [-0.25, 0.45, -0.85], [0.35, 0.75, 0.5], 0.12, 0.1, 0.1), K(0.28, [0.185, -0.135, -0.335], [-0.5, 0.42, -0.75], [0.62, -0.72, -0.2], 0.5, 0.2, 0.1), K(0.39, [0.205, -0.14, -0.3], [-0.42, 0.5, -0.75], [0.66, -0.66, -0.1], 0.62, 0.22, 0.15),
    K(0.47, [0.14, -0.1, -0.555], [-0.16, 0.96, -0.1], BA, -0.08, 0.3, 0), K(0.54, [0.172, -0.118, -0.445], [-0.2, 0.92, -0.3], [0.12, 0.32, 0.94], 0.16, 0.24, 0.06), K(0.62, [0.165, -0.12, -0.47], DA, BA, 0.08, 0.26, 0.04), K(0.74, [0.18, -0.14, -0.45], [-0.2, 0.8, -0.5], [0.2, 0.5, 0.82], 0.3, 0.1, 0.15), FUERA(1)],
  // Dispersión: puño apretado ante el pecho que se abre de golpe hacia fuera, con los dedos en abanico
  espread: [FUERA(0), K(0.16, [0.1, -0.12, -0.38], [-0.7, 0.55, -0.4], [0.2, 0.5, 0.84], 0.85, 0, 0.6), K(0.37, [0.075, -0.105, -0.33], [-0.8, 0.5, -0.25], [0.15, 0.4, 0.9], 1.3, 0, 0.85),
    K(0.47, [0.165, -0.085, -0.53], [-0.05, 0.98, -0.08], [0.05, 0.12, 0.99], -0.16, 0.42, -0.05), K(0.55, [0.2, -0.1, -0.47], [0.12, 0.95, -0.2], [0.02, 0.25, 0.96], 0.04, 0.36, 0), K(0.64, [0.195, -0.115, -0.46], [0.08, 0.9, -0.35], [0.1, 0.4, 0.9], 0.14, 0.24, 0.05), K(0.76, [0.205, -0.17, -0.43], [-0.05, 0.6, -0.75], [0.2, 0.75, 0.6], 0.35, 0.06, 0.2), FUERA(1)],
  // Esfera: la sostiene en la palma vuelta arriba, la sube y la lanza por encima; la muñeca cae al soltar
  orb: [FUERA(0), K(0.15, [0.17, -0.18, -0.4], [-0.35, 0.05, -0.93], [0.1, -0.97, -0.1], 0.4, 0.14, 0.05), K(0.3, [0.165, -0.115, -0.4], [-0.35, 0.25, -0.9], [0.05, -0.96, -0.25], 0.34, 0.26, 0), K(0.4, [0.21, -0.03, -0.34], [0.05, 0.7, -0.7], [0.1, -0.72, -0.68], 0.4, 0.22, 0.05),
    K(0.47, [0.13, -0.035, -0.55], [-0.1, 0.92, -0.38], [0.05, 0.38, 0.92], 0, 0.28, 0), K(0.56, [0.12, -0.11, -0.56], [-0.18, -0.05, -0.98], [0.1, 0.98, -0.05], 0.12, 0.16, 0.05), K(0.68, [0.15, -0.18, -0.48], [-0.25, -0.3, -0.92], [0.2, 0.92, -0.32], 0.4, 0.04, 0.2), FUERA(1)],
  // Onda de choque: la mano se arma junto al pecho y se abre de golpe hacia el enemigo, con el brazo estirado
  epulse: [FUERA(0), K(0.17, [0.14, -0.13, -0.36], [-0.2, 0.9, -0.3], [0.1, 0.3, 0.95], 0.5, 0.05, 0.2), K(0.37, [0.15, -0.125, -0.29], [-0.24, 0.93, -0.2], [0.1, 0.2, 0.97], 0.62, 0.05, 0.3),
    K(0.46, [0.07, -0.075, -0.6], [-0.1, 0.97, 0.2], [0.08, -0.18, 0.98], -0.14, 0.4, -0.08), K(0.53, [0.082, -0.085, -0.545], [-0.12, 0.98, -0.04], [0.1, 0.05, 0.99], 0.0, 0.36, -0.04), K(0.66, [0.088, -0.09, -0.55], [-0.13, 0.98, -0.06], BA, 0.06, 0.32, 0), K(0.78, [0.15, -0.16, -0.45], [-0.2, 0.7, -0.68], [0.2, 0.68, 0.7], 0.4, 0.06, 0.2), FUERA(1)],
  // Onda continua: dedos en garra que dirigen el chorro, con el brazo firme
  estream: [FUERA(0), K(0.16, [0.14, -0.13, -0.41], [-0.4, 0.6, -0.7], [0.5, 0.2, 0.84], 0.45, 0.12, 0.2), K(0.36, [0.16, -0.125, -0.36], [-0.35, 0.75, -0.55], [0.35, 0.35, 0.87], 0.7, 0.16, 0.35),
    K(0.47, [0.145, -0.1, -0.52], DA, BA, 0.1, 0.34, 0.02), K(0.54, [0.16, -0.112, -0.46], [-0.24, 0.92, -0.3], [0.16, 0.3, 0.94], 0.36, 0.28, 0.12), K(0.62, [0.155, -0.112, -0.475], [-0.24, 0.94, -0.22], [0.16, 0.24, 0.96], 0.32, 0.3, 0.1), K(0.74, [0.18, -0.15, -0.44], [-0.2, 0.7, -0.65], [0.2, 0.6, 0.76], 0.4, 0.06, 0.2), FUERA(1)],
  // Hoja: mano de canto, dedos juntos; carga en el hombro contrario y corta en diagonal hasta el final del brazo
  eblade: [FUERA(0), K(0.17, [0.06, -0.08, -0.4], [-0.3, 0.8, -0.5], [0.6, 0.35, 0.7], 0.12, 0, 0.35), K(0.33, [-0.06, -0.015, -0.35], [-0.6, 0.72, -0.3], [0.5, 0.55, 0.66], 0.05, -0.03, 0.45), K(0.44, [-0.085, 0.0, -0.33], [-0.72, 0.66, -0.15], [0.5, 0.62, 0.6], 0.04, -0.03, 0.5),
    K(0.53, [0.06, -0.045, -0.51], [-0.02, 0.5, -0.87], [0.42, 0.78, 0.46], 0, -0.03, 0.4), K(0.61, [0.215, -0.115, -0.46], [0.6, 0.12, -0.79], [0.25, 0.94, 0.28], 0.02, 0, 0.35), K(0.72, [0.262, -0.16, -0.41], [0.82, -0.12, -0.56], [0.1, 0.98, -0.1], 0.14, 0.06, 0.25), FUERA(1)],
  // Escudo magnético: la palma empuja y se queda, bien abierta
  escudo: [FUERA(0), K(0.2, [0.16, -0.13, -0.36], [-0.35, 0.8, -0.45], [0.2, 0.45, 0.87], 0.7, 0.04, 0.4), K(0.36, [0.17, -0.13, -0.32], [-0.3, 0.88, -0.35], [0.15, 0.35, 0.92], 0.8, 0.04, 0.4),
    K(0.48, [0.14, -0.105, -0.525], [-0.16, 0.97, -0.02], [0.1, 0.02, 0.99], -0.1, 0.36, -0.05), K(0.56, [0.162, -0.12, -0.465], DA, BA, 0.08, 0.3, 0.02), K(0.62, [0.158, -0.118, -0.48], DA, BA, 0.03, 0.32, 0), K(0.76, [0.19, -0.16, -0.44], [-0.2, 0.75, -0.6], [0.2, 0.55, 0.8], 0.35, 0.06, 0.2), FUERA(1)],
};

/** Curva continua por valores en tiempos desiguales (Hermite); la pendiente se anula en los picos, así no se pasa de la postura. */
function curva(L: readonly Clave[], q: number, v: (k: Clave) => number): number {
  let i = 1; while (i < L.length - 1 && q > L[i].q) i++;
  const a = L[i - 1], b = L[i], h = b.q - a.q, u = Math.min(1, Math.max(0, (q - a.q) / h)), sec = (x: Clave, y: Clave) => (v(y) - v(x)) / (y.q - x.q);
  const m = (j: number) => { if (j <= 0 || j >= L.length - 1) return 0; const s0 = sec(L[j - 1], L[j]), s1 = sec(L[j], L[j + 1]); return s0 * s1 <= 0 ? 0 : (2 * s0 * s1) / (s0 + s1); };
  const u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * v(a) + (u3 - 2 * u2 + u) * h * m(i - 1) + (3 * u2 - 2 * u3) * v(b) + (u3 - u2) * h * m(i);
}
/** Reparto de la separación entre índice, corazón, anular y meñique, y retraso con que cada uno sigue a la mano. */
const ABANICO = [1, 0.25, -0.4, -1] as const, RETRASO = [0, 0.008, 0.017, 0.028] as const;

export interface PoseEnergia { pos: THREE.Vector3; orient: THREE.Quaternion; /** Cuánto manda sobre el agarre (0–1). */ w: number; /** Falanges de cada dedo (rad) y su separación. */ phal: number[][]; thumb: number }
/** Postura en `q` (0–1). `fuerza`: la mano está sosteniendo el chorro (tiembla y cede hacia atrás); `n`: reloj (s). */
export function poseEnergia(e: EstiloEnergia, q: number, side: 1 | -1, fuerza: boolean, n: number): PoseEnergia {
  const L = GESTOS[e], ss = THREE.MathUtils.smoothstep, tri = (f: (k: Clave) => V3) => new THREE.Vector3(side * curva(L, q, (k) => f(k)[0]), curva(L, q, (k) => f(k)[1]), curva(L, q, (k) => f(k)[2]));
  const pos = tri((k) => k.p), d = tri((k) => k.d).normalize(), b = tri((k) => k.b), junta = e === "eblade" ? 0 : ss(q, 0.12, 0.38) * (1 - ss(q, 0.41, 0.46)), f = fuerza && q > 0.5 ? 1 : 0, A = 0.0006 * junta + (e === "estream" ? 0.0016 : 0.0012) * f;
  if (A) { pos.x += A * (Math.sin(n * 71) + Math.sin(n * 113)); pos.y += A * (Math.sin(n * 83) + Math.sin(n * 127)); pos.z += A * 1.6 * Math.sin(n * 61); }
  if (f) { pos.x += 0.004 * Math.sin(n * 2.3); pos.y += 0.003 * Math.sin(n * 3.1); d.x += 0.03 * Math.sin(n * 2.7); d.z += 0.035 * Math.sin(n * 3.7); }
  const phal = [0, 1, 2, 3].map((i) => {
    const r = Math.max(0, q - RETRASO[i]), c = curva(L, r, (k) => k.c) * (1 + 0.07 * i) + (junta * 0.05 + f * 0.035) * Math.sin(n * (31 + 5 * i) + i * 2) + 0.02 * i;
    return [c * 0.85, Math.max(0.03, c * 1.15), Math.max(0.02, c * 0.75), curva(L, r, (k) => k.s) * ABANICO[i] * -side];
  });
  return { pos, orient: handBasis(d, b.normalize()), w: ss(q, 0, 0.13) * (1 - ss(q, 0.8, 1)), phal, thumb: curva(L, q, (k) => k.t) + f * 0.02 * Math.sin(n * 37) };
}
