// Piezas de los eventos de sala (roomevent.ts): puesto del mercader y tubería rota. Datos puros con las formas del atrezo
// (shapes.ts). Origen en el centro de la base; el frente mira a +Z.
import type { PropPart, PropRole } from "./catalog";

type V3 = [number, number, number];
const X90: V3 = [Math.PI / 2, 0, 0], Z90: V3 = [0, 0, Math.PI / 2];
const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, c?: number, rot?: V3): PropPart => ({ shape: "box", role, w, h, d, x, y, z, c, rot });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: V3, seg?: number): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot, seg });
const T = (role: PropRole, r: number, r2: number, x: number, y: number, z: number, rot?: V3): PropPart => ({ shape: "torus", role, r, r2, x, y, z, rot });
const W = (role: PropRole, r: number, pts: V3[], seg?: number): PropPart => ({ shape: "tube", role, r, pts, seg, x: 0, y: 0, z: 0 });

/** Dónde van las tres cosas que vende (x del mostrador). */
export const STALLS = [-0.58, 0, 0.58] as const;

/**
 * Mercader: cápsula blindada abierta con mostrador de tres huecos, toldo, estantes con género y un dependiente robot de
 * medio cuerpo con brazos. 1,9 m de ancho, 2,2 de alto.
 */
export function kioskParts(): PropPart[] {
  const out: PropPart[] = [
    B("dark", 1.96, 0.1, 1.3, 0, 0.05, -0.05, 0.03), B("olive", 1.84, 0.78, 0.46, 0, 0.49, 0.32, 0.03), B("steel", 1.92, 0.05, 0.56, 0, 0.9, 0.32, 0), // zócalo y mostrador
    B("olive", 1.84, 1.95, 0.07, 0, 1.07, -0.62, 0.02), B("dark", 1.7, 1.2, 0.03, 0, 1.3, -0.57, 0.01), // fondo
  ];
  for (const s of [-1, 1]) {
    out.push(B("olive", 0.07, 1.95, 0.62, s * 0.9, 1.07, -0.32, 0.02), B("yellow", 0.09, 0.1, 0.64, s * 0.9, 1.0, -0.32, 0), C("steel", 0.022, 1.2, s * 0.88, 1.5, 0.5, undefined, 8)); // costados y montantes
    for (const y of [1.9]) for (const z of [-0.5, -0.14]) out.push(C("steel", 0.018, 0.02, s * 0.945, y, z, Z90, 6));
    out.push(B("dark", 0.12, 0.09, 0.16, s * 0.82, 0.03, 0.5, 0.02), B("dark", 0.12, 0.09, 0.16, s * 0.82, 0.03, -0.55, 0.02)); // patas
    out.push(C("dark", 0.075, 0.34, s * 0.99, 0.5, -0.4, undefined, 8), C("glow", 0.05, 0.02, s * 0.99, 0.32, -0.4, undefined, 8)); // toberas
  }
  // Toldo a rayas, con faldón
  for (let i = 0; i < 8; i++) { const x = -0.84 + i * 0.24; out.push(B(i % 2 ? "white" : "accent", 0.238, 0.03, 1.28, x, 2.13, -0.02, 0, [0.09, 0, 0]), B(i % 2 ? "white" : "accent", 0.232, 0.13, 0.02, x, 2.01, 0.62, 0)); }
  out.push(C("steel", 0.02, 1.9, 0, 2.07, 0.6, Z90, 8), B("dark", 0.9, 0.2, 0.05, 0, 2.27, 0.5, 0), B("screen", 0.8, 0.13, 0.012, 0, 2.27, 0.53, 0));
  // Huecos del mostrador: bandeja, reborde y lector
  for (const x of STALLS) {
    out.push(B("dark", 0.46, 0.03, 0.4, x, 0.935, 0.32, 0), B("steel", 0.48, 0.03, 0.025, x, 0.955, 0.53, 0), B("steel", 0.48, 0.03, 0.025, x, 0.955, 0.11, 0));
    out.push(B("dark", 0.4, 0.3, 0.03, x, 0.55, 0.56, 0.01), B("screen", 0.32, 0.12, 0.01, x, 0.6, 0.58, 0), B("steel", 0.12, 0.05, 0.03, x, 0.47, 0.575, 0));
  }
  for (const x of [-0.29, 0.29]) out.push(B("yellow", 0.03, 0.74, 0.02, x, 0.5, 0.555, 0));
  // Género: botiquín con cruz, cajas de munición con cartuchos y estuche del arma
  out.push(B("white", 0.3, 0.18, 0.2, -0.58, 1.04, 0.32, 0.02), B("red", 0.1, 0.03, 0.006, -0.58, 1.05, 0.424, 0), B("red", 0.03, 0.1, 0.006, -0.58, 1.05, 0.425, 0), W("dark", 0.01, [[-0.65, 1.13, 0.32], [-0.62, 1.18, 0.32], [-0.54, 1.18, 0.32], [-0.51, 1.13, 0.32]]));
  out.push(B("olive", 0.26, 0.15, 0.17, 0, 1.025, 0.28, 0), B("yellow", 0.262, 0.03, 0.172, 0, 1.04, 0.28, 0)); for (let i = 0; i < 4; i++) out.push(C("warm", 0.018, 0.13, -0.09 + i * 0.06, 1.015, 0.43, undefined, 6));
  out.push(B("dark", 0.44, 0.09, 0.24, 0.58, 0.995, 0.32, 0), B("steel", 0.05, 0.03, 0.02, 0.48, 0.995, 0.447, 0), B("steel", 0.05, 0.03, 0.02, 0.68, 0.995, 0.447, 0), B("accent", 0.3, 0.012, 0.03, 0.58, 1.043, 0.32, 0));
  // Estantes del fondo
  for (const y of [1.18, 1.62]) { out.push(B("steel", 1.66, 0.025, 0.2, 0, y, -0.46, 0)); for (let i = 0; i < 6; i++) { const x = -0.74 + i * 0.296; if (Math.abs(x) < 0.3) continue; out.push((i * 5 + (y > 1.4 ? 2 : 0)) % 3 ? B((["rust", "olive", "blue"] as const)[i % 3], 0.13, 0.13 + (i % 4) * 0.035, 0.13, x, y + 0.08 + (i % 4) * 0.0175, -0.47, 0) : C((["red", "green", "steel"] as const)[i % 3], 0.05, 0.2, x, y + 0.112, -0.47, undefined, 8)); } }
  // Dependiente: columna, torso, cabeza con óptica y dos brazos apoyados
  out.push(C("dark", 0.09, 0.4, 0, 0.9, -0.2, undefined, 12), B("metal", 0.4, 0.42, 0.26, 0, 1.28, -0.2, 0.05), B("dark", 0.26, 0.16, 0.04, 0, 1.33, -0.06, 0), B("glow", 0.16, 0.025, 0.012, 0, 1.36, -0.036, 0), C("dark", 0.05, 0.1, 0, 1.53, -0.2, undefined, 8));
  out.push(B("metal", 0.26, 0.2, 0.24, 0, 1.67, -0.18, 0.05), B("dark", 0.22, 0.09, 0.04, 0, 1.68, -0.06, 0), C("glow", 0.028, 0.02, -0.05, 1.68, -0.036, X90, 8), C("glow", 0.028, 0.02, 0.05, 1.68, -0.036, X90, 8), C("steel", 0.008, 0.16, 0.1, 1.84, -0.2, undefined, 6), C("dark", 0.17, 0.02, 0, 1.775, -0.18, undefined, 10), C("dark", 0.12, 0.07, 0, 1.81, -0.18, undefined, 10));
  for (const s of [-1, 1]) out.push(C("dark", 0.075, 0.09, s * 0.235, 1.42, -0.2, Z90, 8), W("metal", 0.04, [[s * 0.26, 1.42, -0.2], [s * 0.34, 1.2, -0.12], [s * 0.3, 1.02, 0.02]], 8), C("dark", 0.05, 0.06, s * 0.34, 1.2, -0.12, Z90, 10), B("dark", 0.09, 0.05, 0.1, s * 0.29, 0.96, 0.05, 0), T("steel", 0.045, 0.008, s * 0.31, 1.07, -0.02, X90));
  out.push(W("rubber", 0.02, [[0.7, 1.9, -0.6], [0.3, 2.02, -0.5], [0, 1.95, -0.45], [-0.5, 2.04, -0.56]]));
  return out;
}

/** Tubería reventada: arqueta con dos bridas, el tramo partido y chapas dobladas hacia fuera. */
export function leakParts(): PropPart[] {
  const out: PropPart[] = [B("concrete", 0.86, 0.09, 0.86, 0, 0.045, 0, 0.02), B("dark", 0.66, 0.03, 0.66, 0, 0.1, 0, 0.01)];
  for (const s of [-1, 1]) {
    out.push(C("pipe", 0.14, 0.3, s * 0.24, 0.42, 0, Z90, 16), C("steel", 0.2, 0.05, s * 0.36, 0.42, 0, Z90, 16), C("pipe", 0.14, 0.32, s * 0.38, 0.24, 0, undefined, 16), C("steel", 0.18, 0.04, s * 0.38, 0.12, 0, undefined, 16));
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; out.push(C("dark", 0.016, 0.07, s * 0.36, 0.42 + Math.sin(a) * 0.17, Math.cos(a) * 0.17, Z90, 6)); }
    for (let i = 0; i < 5; i++) { const a = -0.3 + i * 0.85; out.push(B("rust", 0.12, 0.012, 0.07, s * 0.075, 0.42 + Math.sin(a) * 0.17, Math.cos(a) * 0.17, 0, [-a, 0, s * -0.7])); }
    out.push(B("yellow", 0.05, 0.05, 0.7, s * 0.4, 0.09, 0, 0.01));
  }
  out.push(C("dark", 0.125, 0.12, 0, 0.42, 0, Z90, 14), W("steel", 0.014, [[0.3, 0.6, 0.02], [0.18, 0.78, 0.05], [0.02, 0.74, 0.1], [-0.06, 0.6, 0.12]]), B("yellow", 0.24, 0.16, 0.012, -0.24, 0.72, -0.3, 0.004), C("steel", 0.014, 0.62, -0.24, 0.4, -0.31, undefined, 6), B("dark", 0.18, 0.025, 0.004, -0.24, 0.74, -0.292, 0));
  return out;
}
