// Santuario del Descenso (torreescena.ts): altar de datos contra la pared. Datos puros con las formas del atrezo
// (shapes.ts). Origen en el suelo, centro del zócalo; el frente mira a +Z.
import type { PropPart, PropRole } from "./catalog";

type V3 = [number, number, number];
const X90: V3 = [Math.PI / 2, 0, 0], Z90: V3 = [0, 0, Math.PI / 2];
const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, c?: number, rot?: V3): PropPart => ({ shape: "box", role, w, h, d, x, y, z, c, rot });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: V3, seg?: number, k?: number): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot, seg, k });
const T = (role: PropRole, r: number, r2: number, x: number, y: number, z: number, rot?: V3): PropPart => ({ shape: "torus", role, r, r2, x, y, z, rot });
const W = (role: PropRole, r: number, pts: V3[], seg?: number): PropPart => ({ shape: "tube", role, r, pts, seg, x: 0, y: 0, z: 0 });

/** Altura del centro del núcleo que flota entre las garras. */ export const SANTUARIO_Y = 1.42;

/** Altar: zócalo de dos escalones, columna con anillos y nervios, tres garras alrededor del núcleo, dos atriles con pantalla y el mazo de cables que sube por la pared. 2,2 m de ancho, 2,5 de alto. */
export function santuarioParts(): PropPart[] {
  const o: PropPart[] = [
    C("concrete", 0.98, 0.12, 0, 0.06, 0, undefined, 8), C("dark", 0.84, 0.1, 0, 0.17, 0, undefined, 8), C("metal", 0.72, 0.05, 0, 0.245, 0, undefined, 8), T("glow", 0.77, 0.012, 0, 0.225, 0, X90),
    C("dark", 0.36, 0.5, 0, 0.5, 0, undefined, 12, 0.72), C("metal", 0.3, 0.06, 0, 0.78, 0, undefined, 16), C("dark", 0.2, 0.12, 0, 0.86, 0, undefined, 12), C("metal", 0.33, 0.05, 0, 0.94, 0, undefined, 16, 0.86), T("accent", 0.27, 0.014, 0, 0.972, 0, X90), C("dark", 0.2, 0.03, 0, 0.975, 0, undefined, 14),
  ];
  for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); o.push(C("steel", 0.022, 0.03, s * 0.78, 0.235, c * 0.78, undefined, 6), B("metal", 0.05, 0.48, 0.09, s * 0.33, 0.5, c * 0.33, 0.01, [0, a, 0])); }
  // Garras: brazo en dos tramos, rótula y uña que apunta al núcleo
  for (let i = 0; i < 3; i++) {
    const a = Math.PI + (i / 3) * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), p = (r: number, y: number): V3 => [s * r, y, c * r];
    o.push(W("metal", 0.036, [p(0.27, 0.95), p(0.42, 1.12), p(0.47, 1.4), p(0.4, 1.66)], 12), W("dark", 0.02, [p(0.31, 0.94), p(0.48, 1.12), p(0.53, 1.4), p(0.46, 1.68)], 12), C("steel", 0.055, 0.1, s * 0.42, 1.12, c * 0.42, [0, a, Math.PI / 2], 10), C("steel", 0.05, 0.09, s * 0.47, 1.4, c * 0.47, [0, a, Math.PI / 2], 10));
    o.push(B("dark", 0.07, 0.13, 0.05, s * 0.36, 1.69, c * 0.36, 0.01, [0.75, a, 0]), B("glow", 0.02, 0.1, 0.012, s * 0.33, 1.655, c * 0.33, 0, [0.75, a, 0]));
  }
  // Atriles: pie, caja inclinada, pantalla, tira de teclas y rejilla
  for (const s of [-1, 1]) {
    const x = s * 0.86; o.push(B("dark", 0.36, 0.08, 0.34, x, 0.16, 0.34, 0.02), B("metal", 0.14, 0.66, 0.12, x, 0.5, 0.3, 0.015), B("steel", 0.05, 0.5, 0.02, x, 0.5, 0.37, 0), W("rubber", 0.016, [[x + s * 0.09, 0.2, 0.28], [x + s * 0.13, 0.5, 0.26], [x + s * 0.06, 0.78, 0.27]], 8));
    o.push(B("metal", 0.46, 0.08, 0.34, x, 0.9, 0.36, 0.02, [0.62, 0, 0]), B("dark", 0.4, 0.02, 0.27, x, 0.938, 0.384, 0.005, [0.62, 0, 0]), B("screen", 0.34, 0.008, 0.16, x, 0.968, 0.345, 0, [0.62, 0, 0]));
    for (let i = 0; i < 5; i++) o.push(B(i === 2 ? "accent" : "steel", 0.045, 0.014, 0.03, x - 0.13 + i * 0.065, 0.895, 0.465, 0, [0.62, 0, 0]));
    for (let i = 0; i < 4; i++) o.push(B("dark", 0.3, 0.014, 0.012, x, 0.8 + i * 0.03, 0.2, 0));
    o.push(C("warm", 0.012, 0.012, x + 0.19, 0.985, 0.31, [0.62, 0, 0], 8));
  }
  // Espaldar: dos montantes, traviesas, radiador y los cables que suben por la pared
  for (const s of [-1, 1]) { o.push(B("dark", 0.14, 2.3, 0.14, s * 0.6, 1.15, -0.62, 0.015), B("metal", 0.05, 2.1, 0.03, s * 0.6, 1.15, -0.54, 0), B("glow", 0.014, 1.5, 0.01, s * 0.6, 1.3, -0.52, 0)); for (let i = 0; i < 6; i++) o.push(C("steel", 0.014, 0.02, s * 0.645, 0.35 + i * 0.36, -0.545, X90, 6)); }
  for (const y of [0.5, 1.95, 2.25]) o.push(B("metal", 1.2, 0.09, 0.08, 0, y, -0.62, 0.012));
  for (let i = 0; i < 9; i++) o.push(B("dark", 0.9, 0.02, 0.1, 0, 0.62 + i * 0.05, -0.62, 0));
  o.push(B("steel", 0.5, 0.2, 0.06, 0, 2.1, -0.56, 0.01), B("screen", 0.42, 0.12, 0.01, 0, 2.1, -0.525, 0));
  for (let i = 0; i < 7; i++) { const x = -0.3 + i * 0.1; o.push(W(i % 3 === 1 ? "accent" : "rubber", 0.013 + (i % 3) * 0.004, [[x * 0.5, 0.86, -0.16], [x * 0.9, 0.75 + (i % 2) * 0.06, -0.38], [x, 1.2, -0.55], [x * 1.15, 1.9, -0.57], [x * 1.1, 2.5, -0.6]], 18)); }
  o.push(C("pipe", 0.06, 0.9, 0, 2.3, -0.68, undefined, 12), T("steel", 0.07, 0.014, 0, 2.02, -0.68, X90), C("dark", 0.03, 0.5, 0.45, 0.32, -0.3, Z90, 8), C("dark", 0.03, 0.5, -0.45, 0.32, -0.3, Z90, 8));
  return o;
}
/** Núcleo que gira entre las garras (origen en su centro). */
export function nucleoParts(): PropPart[] {
  const o: PropPart[] = [C("glow", 0.1, 0.13, 0, 0.065, 0, undefined, 6, 0.02), C("glow", 0.1, 0.13, 0, -0.065, 0, X90.map((v) => v * 2) as V3, 6, 0.02), T("steel", 0.18, 0.01, 0, 0, 0, X90), T("steel", 0.18, 0.01, 0, 0, 0, [0, 0.6, 0]), T("dark", 0.225, 0.013, 0, 0, 0, [0.9, 0, 0.4])];
  for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2; o.push(B("metal", 0.035, 0.05, 0.02, Math.cos(a) * 0.18, 0, Math.sin(a) * 0.18, 0.004, [0, -a, 0])); }
  return o;
}
