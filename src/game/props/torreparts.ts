// Santuario del Descenso (torreescena.ts): altar de datos contra la pared. Datos puros con las formas del atrezo
// (shapes.ts). Origen en el suelo, centro del zócalo; el frente mira a +Z.
import type { RetoId } from "../torresalas";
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

/** Puesto de venta del pozo: caseta contra la pared con mostrador, género en los estantes, persiana recogida y pantalla. 2,7 m de ancho, 2,7 de alto y 1,15 de fondo. */
export function puestoParts(): PropPart[] {
  const o: PropPart[] = [
    // Zócalo, suelo de rejilla y costados
    B("dark", 2.7, 0.12, 1.1, 0, 0.06, -0.02, 0.02), B("steel", 2.3, 0.02, 0.62, 0, 0.13, -0.2, 0), B("metal", 0.1, 2.5, 1.0, -1.28, 1.37, -0.05, 0.02), B("metal", 0.1, 2.5, 1.0, 1.28, 1.37, -0.05, 0.02), B("dark", 2.5, 2.4, 0.06, 0, 1.32, -0.53, 0),
    // Mostrador: cuerpo con paneles, tablero, canto iluminado y rodapié
    B("metal", 2.46, 0.86, 0.34, 0, 0.55, 0.3, 0.02), B("steel", 2.6, 0.05, 0.5, 0, 1.0, 0.3, 0.012), B("glow", 2.4, 0.014, 0.012, 0, 0.955, 0.475, 0), B("dark", 2.46, 0.1, 0.03, 0, 0.19, 0.475, 0),
    // Cornisa: caja de la persiana, tubo de luz y rótulo
    B("dark", 2.7, 0.34, 0.62, 0, 2.5, 0.18, 0.03), C("steel", 0.09, 2.36, 0, 2.27, 0.3, Z90, 14), B("metal", 2.3, 0.05, 0.02, 0, 2.15, 0.3, 0), B("warm", 2.1, 0.025, 0.07, 0, 2.31, 0.06, 0), B("screen", 1.5, 0.2, 0.012, 0, 2.52, 0.497, 0), B("steel", 1.58, 0.26, 0.02, 0, 2.52, 0.486, 0.006),
  ];
  for (let i = 0; i < 4; i++) { const x = -0.9 + i * 0.6; o.push(B("dark", 0.52, 0.56, 0.02, x, 0.58, 0.475, 0), B("accent", 0.4, 0.02, 0.008, x, 0.8, 0.489, 0)); for (let k = 0; k < 3; k++) o.push(B("metal", 0.4, 0.02, 0.01, x, 0.42 + k * 0.08, 0.488, 0));  }
  // Estantes con género: cajas de munición, tubos, cartuchos y maletines
  for (let e = 0; e < 3; e++) {
    const y = 1.2 + e * 0.36; o.push(B("steel", 2.36, 0.025, 0.3, 0, y, -0.36, 0), B("yellow", 2.36, 0.022, 0.008, 0, y, -0.206, 0)); for (const x of [-0.8, 0, 0.8]) o.push(B("dark", 0.03, 0.36, 0.26, x, y + 0.18, -0.38, 0));
    for (let i = 0; i < 9; i++) { const x = -1.08 + i * 0.27, q = (i * 5 + e * 7) % 6; if (q === 0) o.push(B("olive", 0.2, 0.16, 0.18, x, y + 0.093, -0.35, 0), B("steel", 0.08, 0.012, 0.03, x, y + 0.18, -0.35, 0)); else if (q === 1) for (const d of [-0.05, 0.05]) o.push(C("metal", 0.034, 0.22, x + d, y + 0.123, -0.34, undefined, 7), C("accent", 0.036, 0.03, x + d, y + 0.19, -0.34, undefined, 7));
      else if (q === 2) o.push(B("dark", 0.22, 0.13, 0.14, x, y + 0.078, -0.34, 0.02), B("glow", 0.1, 0.012, 0.006, x, y + 0.09, -0.268, 0)); else if (q === 3) for (let k = 0; k < 3; k++) o.push(B(k % 2 ? "paper" : "red", 0.19, 0.05, 0.16, x, y + 0.038 + k * 0.053, -0.34, 0)); else if (q === 4) o.push(C("steel", 0.07, 0.14, x, y + 0.083, -0.35, undefined, 10), C("rubber", 0.073, 0.02, x, y + 0.12, -0.35, undefined, 10)); }
  }
  // Terminal de compra, bandeja de entrega y brazo que la sirve
  o.push(B("dark", 0.44, 0.3, 0.05, -0.78, 1.24, 0.34, 0.015, [-0.22, 0, 0]), B("screen", 0.37, 0.23, 0.01, -0.78, 1.246, 0.368, 0, [-0.22, 0, 0]), B("metal", 0.08, 0.12, 0.06, -0.78, 1.07, 0.32, 0.01), B("metal", 0.6, 0.035, 0.34, 0.55, 1.04, 0.32, 0.01), B("rubber", 0.54, 0.01, 0.28, 0.55, 1.061, 0.32, 0));
  o.push(C("steel", 0.035, 0.12, 1.08, 1.08, 0.18, undefined, 12), W("metal", 0.026, [[1.08, 1.12, 0.18], [1.1, 1.5, 0.12], [0.95, 1.72, 0.16]], 6), C("dark", 0.05, 0.08, 0.95, 1.72, 0.16, X90, 12), W("metal", 0.022, [[0.95, 1.72, 0.16], [0.75, 1.62, 0.24], [0.62, 1.42, 0.3]], 6), B("dark", 0.1, 0.05, 0.08, 0.62, 1.4, 0.3, 0.01), B("steel", 0.014, 0.1, 0.03, 0.58, 1.33, 0.3, 0), B("steel", 0.014, 0.1, 0.03, 0.66, 1.33, 0.3, 0), W("rubber", 0.01, [[1.11, 1.1, 0.1], [1.16, 1.5, 0.04], [0.98, 1.78, 0.1], [0.76, 1.66, 0.2], [0.64, 1.44, 0.27]], 9));
  for (const s of [-1, 1]) { o.push(B("glow", 0.014, 1.9, 0.014, s * 1.335, 1.3, 0.4, 0), B("steel", 0.03, 2.36, 0.05, s * 1.24, 1.35, 0.44, 0));  }
  for (let i = 0; i < 3; i++) o.push(W("rubber", 0.02, [[0.9 + i * 0.08, 2.62, -0.1], [0.92 + i * 0.1, 2.75, -0.3], [0.9 + i * 0.1, 3.1, -0.5]], 4)); return o;
}

/** Máquina de apuestas del pozo (tragaperras o doble o nada): armario metálico contra la pared. 1,1 m de ancho, 2,3 de alto y 0,9 de fondo. */
export function maquinaParts(tipo: "tragaperras" | "doble" | RetoId): PropPart[] {
  const I: V3 = [-0.3, 0, 0], o: PropPart[] = [
    // Zócalo, armario, costados con canto iluminado y tapa
    B("concrete", 1.2, 0.1, 0.92, 0, 0.05, 0, 0.02), B("dark", 1.04, 0.74, 0.74, 0, 0.47, -0.02, 0.02), B("metal", 0.98, 1.36, 0.42, 0, 1.52, -0.2, 0.02), B("steel", 1.08, 0.05, 0.8, 0, 0.865, 0, 0.012), B("dark", 1.14, 0.09, 0.56, 0, 2.24, -0.14, 0.02),
    // Puerta de abajo: marco, paño, cerradura, bandeja y rejilla
    B("metal", 0.86, 0.56, 0.02, 0, 0.45, 0.36, 0.008), B("dark", 0.76, 0.24, 0.016, 0, 0.58, 0.373, 0), B("steel", 0.5, 0.05, 0.14, 0, 0.3, 0.42, 0.012), B("rubber", 0.44, 0.012, 0.11, 0, 0.327, 0.42, 0), B("dark", 0.44, 0.13, 0.02, 0, 0.39, 0.372, 0.006), C("steel", 0.022, 0.03, 0.36, 0.6, 0.385, X90, 10), B("dark", 0.006, 0.022, 0.006, 0.36, 0.6, 0.402, 0),
    // Repisa inclinada con los mandos y el lector
    B("metal", 0.96, 0.05, 0.34, 0, 0.95, 0.24, 0.015, [0.32, 0, 0]), B("dark", 0.2, 0.02, 0.12, -0.32, 0.985, 0.25, 0.005, [0.32, 0, 0]), B("glow", 0.14, 0.008, 0.02, -0.32, 0.999, 0.245, 0, [0.32, 0, 0]),
    // Rótulo de arriba
    B("steel", 0.94, 0.3, 0.1, 0, 2.03, 0.08, 0.015), B("screen", 0.84, 0.21, 0.012, 0, 2.03, 0.134, 0), B("warm", 0.8, 0.02, 0.05, 0, 1.865, 0.09, 0),
  ];
  for (let i = 0; i < 6; i++) o.push(B("metal", 0.68, 0.012, 0.008, 0, 0.49 + i * 0.036, 0.384, 0));
  for (const s of [-1, 1]) {
    o.push(B("dark", 0.05, 1.42, 0.66, s * 0.525, 1.5, -0.1, 0.015), B("glow", 0.012, 1.3, 0.014, s * 0.552, 1.5, 0.2, 0), B("steel", 0.03, 0.72, 0.03, s * 0.505, 0.47, 0.36, 0)); for (let i = 0; i < 4; i++) o.push(C("steel", 0.012, 0.012, s * 0.556, 0.95 + i * 0.36, 0.02, Z90, 6)); for (let i = 0; i < 5; i++) o.push(B("dark", 0.012, 0.014, 0.3, s * 0.526, 0.36 + i * 0.045, -0.05, 0));
    o.push(B("steel", 0.1, 0.03, 0.1, s * 0.5, 0.105, 0.38, 0), C("steel", 0.02, 0.03, s * 0.5, 0.13, 0.38, undefined, 6)); // (pletinas al suelo)
  }
  for (let i = 0; i < 4; i++) { const x = -0.08 + i * 0.13; o.push(C("dark", 0.036, 0.016, x, 0.968 + 0.02, 0.245, [0.32, 0, 0], 12), C(i === 3 ? "red" : i === 0 ? "glow" : "accent", 0.027, 0.02, x, 1.0, 0.25, [0.32, 0, 0], 12)); }
  for (let i = 0; i < 3; i++) o.push(W("rubber", 0.018, [[-0.3 + i * 0.09, 2.26, -0.32], [-0.32 + i * 0.12, 2.5, -0.38], [-0.3 + i * 0.12, 3.1, -0.42]], 5));
  if (tipo === "tragaperras") {
    // Ventana con tres rodillos, línea de premio y palanca
    o.push(B("steel", 0.9, 0.5, 0.05, 0, 1.45, 0.02, 0.012, I), B("dark", 0.82, 0.42, 0.04, 0, 1.45, 0.035, 0, I));
    for (let i = 0; i < 3; i++) { const x = (i - 1) * 0.26; o.push(C("paper", 0.17, 0.21, x, 1.44, -0.06, Z90, 16)); for (let k = 0; k < 5; k++) { const a = -0.9 + k * 0.55; o.push(B(["accent", "red", "glow", "yellow", "olive"][(k + i * 2) % 5] as PropRole, 0.11, 0.055, 0.012, x, 1.44 + Math.sin(a) * 0.17, -0.06 + Math.cos(a) * 0.17, 0, [-a, 0, 0])); } for (const s of [-1, 1]) o.push(C("steel", 0.178, 0.012, x + s * 0.112, 1.44, -0.06, Z90, 14)); }
    for (const s of [-1, 1]) o.push(B("red", 0.05, 0.026, 0.02, s * 0.42, 1.45, 0.09, 0, I)); o.push(B("red", 0.8, 0.006, 0.004, 0, 1.45, 0.122, 0));
    o.push(C("steel", 0.075, 0.08, 0.585, 1.12, 0.05, Z90, 16), C("dark", 0.045, 0.05, 0.64, 1.12, 0.05, Z90, 12), W("steel", 0.018, [[0.655, 1.12, 0.05], [0.68, 1.34, 0.1], [0.68, 1.6, 0.12]], 8), C("red", 0.045, 0.045, 0.68, 1.625, 0.122, undefined, 14, 0.7), C("red", 0.032, 0.03, 0.68, 1.66, 0.122, undefined, 14, 0.4));
  } else if (tipo !== "doble") {
    // Salas de reto: seta de emergencia con su marco a rayas, sirena arriba y, según el reto, tres pilotos de oleada o una diana
    const luz: PropRole = tipo === "nido" ? "red" : "accent"; o.push(B("steel", 0.56, 0.56, 0.05, 0, 1.36, 0.03, 0.014), B("dark", 0.48, 0.48, 0.03, 0, 1.36, 0.05, 0)); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; for (let k = -1; k <= 1; k++) o.push(B("yellow", 0.07, 0.05, 0.012, Math.cos(a) * 0.25 - Math.sin(a) * k * 0.15, 1.36 + Math.sin(a) * 0.25 + Math.cos(a) * k * 0.15, 0.062, 0, [0, 0, a + Math.PI / 2 + 0.5])); }
    o.push(C("steel", 0.15, 0.05, 0, 1.36, 0.08, [Math.PI / 2, 0, 0], 20), C("dark", 0.1, 0.06, 0, 1.36, 0.11, [Math.PI / 2, 0, 0], 16), C("red", 0.125, 0.055, 0, 1.36, 0.165, [Math.PI / 2, 0, 0], 22, 0.82), C("steel", 0.09, 0.05, 0.32, 2.31, -0.1, undefined, 14), C(luz, 0.07, 0.15, 0.32, 2.41, -0.1, undefined, 14, 0.8), C("steel", 0.075, 0.02, 0.32, 2.495, -0.1, undefined, 14));
    if (tipo === "nido") for (let i = 0; i < 3; i++) o.push(C("steel", 0.055, 0.03, (i - 1) * 0.17, 1.74, 0.05, [Math.PI / 2, 0, 0], 14), C(i ? "dark" : "red", 0.038, 0.03, (i - 1) * 0.17, 1.74, 0.065, [Math.PI / 2, 0, 0], 12)); else for (const [r, m] of [[0.12, "paper"], [0.085, "red"], [0.05, "paper"], [0.02, "red"]] as [number, PropRole][]) o.push(C(m, r, 0.02 + (0.12 - r) * 0.12, 0, 1.76, 0.05, [Math.PI / 2, 0, 0], 20));
  } else {
    // Vitrina con el cofre y escala de cinco luces
    o.push(B("steel", 0.66, 0.6, 0.04, -0.12, 1.46, 0.03, 0.012), B("dark", 0.58, 0.52, 0.04, -0.12, 1.46, 0.036, 0), B("metal", 0.5, 0.04, 0.16, -0.12, 1.24, 0.12, 0.01), B("glow", 0.42, 0.008, 0.1, -0.12, 1.264, 0.12, 0));
    o.push(B("dark", 0.32, 0.15, 0.17, -0.12, 1.36, 0.12, 0.018), B("metal", 0.34, 0.06, 0.19, -0.12, 1.45, 0.12, 0.015), B("accent", 0.24, 0.016, 0.006, -0.12, 1.4, 0.21, 0), B("steel", 0.05, 0.06, 0.012, -0.12, 1.42, 0.214, 0.004)); for (const s of [-1, 1]) o.push(B("steel", 0.026, 0.2, 0.196, -0.12 + s * 0.12, 1.39, 0.12, 0.004), B("steel", 0.02, 0.54, 0.02, -0.12 + s * 0.28, 1.47, 0.22, 0)); o.push(B("steel", 0.58, 0.02, 0.18, -0.12, 1.745, 0.12, 0.004));
    o.push(B("dark", 0.2, 0.62, 0.05, 0.36, 1.46, 0.035, 0.01)); for (let i = 0; i < 5; i++) o.push(B("steel", 0.15, 0.086, 0.02, 0.36, 1.23 + i * 0.115, 0.066, 0.005), B((["paper", "glow", "olive", "yellow", "red"] as PropRole[])[i], 0.115, 0.055, 0.012, 0.36, 1.23 + i * 0.115, 0.079, 0));
  }
  return o;
}
