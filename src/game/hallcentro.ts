// Centro de la nave: a un lado del eje, un robot pesado en su pórtico de mantenimiento; al otro, más bajo, un remolque de
// plataforma con carga y la carretilla que lo está llenando. Y el techo de la nave: correas, cercha delantera y lucernarios.
// Piezas del mismo sistema que el resto del atrezo (frente a +Z, suelo en y = 0); hallzonas.ts las funde por material.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { loadEnemyModel } from "./enemymodels";
import { FIJOS, LUCERNARIOS } from "./hallplano";
import { PROP_DEFS, type PropPart, type PropRole } from "./props/catalog";
import { B, bolts, C, louvre, put, range, T, W, X90, Z90 } from "./props/detail";
import { newRoleMat, roleTile } from "./props/mesh";
import { HALL } from "./sitios";

const U = undefined, { W: ANCHO, BACK, H } = HALL;
/** Barra entre dos puntos del plano XY (z fija): para celosías. */
const barra = (r: PropRole, x0: number, y0: number, x1: number, y1: number, z: number, g = 0.05): PropPart => B(r, Math.hypot(x1 - x0, y1 - y0), g, g, (x0 + x1) / 2, (y0 + y1) / 2, z, [0, 0, Math.atan2(y1 - y0, x1 - x0)], 0);
/** La misma barra en el plano ZY (x fija). */
const barraZ = (r: PropRole, z0: number, y0: number, z1: number, y1: number, x: number, g = 0.05): PropPart => B(r, g, g, Math.hypot(z1 - z0, y1 - y0), x, (y0 + y1) / 2, (z0 + z1) / 2, [-Math.atan2(y1 - y0, z1 - z0), 0, 0], 0);
/** Franja de peligro a lo largo de X. */
const franja = (l: number, h: number, d: number, x: number, y: number, z: number): PropPart[] => { const n = Math.round(l / 0.26); return range(n).map((i) => B(i % 2 ? "dark" : "yellow", l / n, h, d, x - l / 2 + ((i + 0.5) * l) / n, y, z, U, 0)); };

// ---------------------------------------------------------------- pórtico de mantenimiento
/** Dónde queda el robot dentro del pórtico: sitio, giro y altura (metros). */
const ROBOT = { x: -0.1, y: 0.22, z: -1.25, yaw: 0.42, alto: 4.15 } as const, BRAZO = { x: 0.8, y: 0.9, z: 2.35 } as const;
const caballete = (x: number, z: number, w: number): PropPart[] => [
  B("yellow", w, 0.09, 0.1, x, 0.82, z, U, 0.01), B("rubber", w * 0.94, 0.025, 0.11, x, 0.875, z, U, 0), ...[-1, 1].flatMap((s) => [-1, 1].map((q) => B("dark", 0.05, 0.84, 0.05, x + s * (w / 2 - 0.08), 0.4, z + q * 0.17, [q * -0.36, 0, 0], 0))), ...[-1, 1].map((s) => B("steel", 0.03, 0.03, 0.42, x + s * (w / 2 - 0.08), 0.3, z, U, 0)), ...[-1, 1].flatMap((s) => [-1, 1].map((q) => B("rubber", 0.09, 0.03, 0.09, x + s * (w / 2 - 0.08), 0.016, z + q * 0.31, U, 0))),
];
export function portico(): PropPart[] {
  const P: PropPart[] = [], zc = -1.25, X = 2.3, Z = 1.75, top = 5.0;
  // Bancada: bastidor, rejilla, canto de peligro y rampa
  P.push(B("dark", 4.3, 0.12, 4.3, 0, 0.06, zc, U, 0), B("metal", 4.2, 0.03, 4.2, 0, 0.165, zc, U, 0), ...range(27).map((i) => B("dark", 0.03, 0.035, 4.1, -2.02 + i * 0.1555, 0.19, zc, U, 0)), ...range(6).map((i) => B("steel", 4.12, 0.03, 0.035, 0, 0.192, zc - 1.95 + i * 0.78, U, 0)),
    ...franja(4.36, 0.13, 0.03, 0, 0.14, zc + 2.17), ...franja(4.36, 0.13, 0.03, 0, 0.14, zc - 2.17), ...[-1, 1].flatMap((s) => put(franja(4.3, 0.13, 0.03, 0, 0, 0), s * 2.17, 0.14, zc, Math.PI / 2)), B("steel", 1.9, 0.02, 0.62, 0.1, 0.1, zc + 2.45, [0.3, 0, 0], 0), ...range(5).map((i) => B("dark", 1.86, 0.012, 0.03, 0.1, 0.17 - i * 0.034, zc + 2.23 + i * 0.11, [0.3, 0, 0], 0)));
  // Pies de celosía con su placa, y vigas de cabeza
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = sx * X, z = zc + sz * Z; P.push(B("steel", 0.46, 0.035, 0.46, x, 0.018, z, U, 0.008), ...[-0.17, 0.17].flatMap((a) => [-0.17, 0.17].map((b) => C("steel", 0.022, 0.05, x + a, 0.055, z + b, U, 1, 6))));
    for (const a of [-0.11, 0.11]) for (const b of [-0.11, 0.11]) P.push(B("yellow", 0.055, top - 0.05, 0.055, x + a, top / 2, z + b, U, 0));
    for (let i = 0; i < 8; i++) { const y0 = 0.12 + i * 0.6, y1 = y0 + 0.6; for (const b of [-0.11, 0.11]) P.push(barra("yellow", x + (i % 2 ? 0.11 : -0.11), y0, x + (i % 2 ? -0.11 : 0.11), y1, z + b, 0.026)); for (const a of [-0.11, 0.11]) P.push(barraZ("yellow", z + (i % 2 ? 0.11 : -0.11), y0, z + (i % 2 ? -0.11 : 0.11), y1, x + a, 0.026)); }
    P.push(B("dark", 0.3, 0.6, 0.3, x, 0.36, z, U, 0.01), ...range(3).map((i) => B("yellow", 0.304, 0.09, 0.304, x, 0.18 + i * 0.18, z, U, 0)));
  }
  for (const sx of [-1, 1]) { const x = sx * X; P.push(...[-0.16, 0.16].map((y) => B("yellow", 0.26, 0.05, 4.3, x, top + 0.2 + y, zc, U, 0)), B("yellow", 0.05, 0.3, 4.3, x, top + 0.2, zc, U, 0), B("steel", 0.07, 0.05, 4.3, x, top + 0.41, zc, U, 0), ...range(7).map((i) => B("dark", 0.2, 0.28, 0.02, x, top + 0.2, zc - 1.95 + i * 0.65, U, 0)),
    // Tira de trabajo por dentro de cada pie
    ...[-1, 1].flatMap((sz) => [B("dark", 0.05, 2.5, 0.09, x - sx * 0.165, 2.6, zc + sz * Z, U, 0), B("glow", 0.012, 2.4, 0.045, x - sx * 0.195, 2.6, zc + sz * Z, U, 0)])); }
  // Puente grúa: dos perfiles, carro con motor y tambor, y cadenas hasta los hombros
  for (const s of [-1, 1]) P.push(B("yellow", 4.9, 0.05, 0.2, 0, top + 0.72, zc + s * 0.3, U, 0), B("yellow", 4.9, 0.26, 0.04, 0, top + 0.58, zc + s * 0.3, U, 0), B("yellow", 4.9, 0.05, 0.2, 0, top + 0.45, zc + s * 0.3, U, 0), ...[-1, 1].map((q) => C("dark", 0.09, 0.1, q * X, top + 0.5, zc + s * 0.46, Z90, 1, 14)));
  P.push(...franja(1.3, 0.12, 0.012, 0, top + 0.58, zc + 0.327), ...[-1, 1].map((q) => B("dark", 0.2, 0.34, 0.9, q * X, top + 0.6, zc, U, 0.02)), B("dark", 0.95, 0.1, 0.8, -0.05, top + 0.82, zc, U, 0.015), C("steel", 0.15, 0.6, -0.05, top + 1.0, zc, Z90, 1, 18), ...range(4).map((i) => C("dark", 0.16, 0.02, -0.25 + i * 0.13, top + 1.0, zc, Z90, 1, 14)), C("blue", 0.16, 0.42, 0.5, top + 1.0, zc, Z90, 1, 18), ...range(4).map((i) => C("blue", 0.17, 0.014, 0.38 + i * 0.08, top + 1.0, zc, Z90, 1, 12)), B("yellow", 0.16, 0.36, 0.4, -0.44, top + 0.98, zc, U, 0.03));
  P.push(B("yellow", 1.5, 0.12, 0.1, ROBOT.x, 4.66, ROBOT.z, [0, ROBOT.yaw, 0], 0.02), B("dark", 0.2, 0.26, 0.16, ROBOT.x, 4.78, ROBOT.z, [0, ROBOT.yaw, 0], 0.02), ...[-0.04, 0.04].map((x) => C("steel", 0.013, 0.72, -0.05 + x, 5.24, zc, U, 1, 6)));
  for (const s of [-1, 1]) { const c = Math.cos(ROBOT.yaw), n = Math.sin(ROBOT.yaw), x = ROBOT.x + s * 0.66 * c, z = ROBOT.z - s * 0.66 * n; for (let i = 0; i < 9; i++) P.push(B("steel", i % 2 ? 0.012 : 0.044, 0.07, i % 2 ? 0.044 : 0.012, x, 4.57 - i * 0.056, z, U, 0)); P.push(T("dark", 0.045, 0.014, x, 4.04, z)); }
  // Pasarela lateral a la altura del torso, con barandilla y escala
  const px = -1.72; P.push(B("dark", 0.86, 0.06, 3.1, px, 2.2, zc, U, 0), ...range(5).map((i) => B("steel", 0.022, 0.02, 3.06, px - 0.34 + i * 0.17, 2.24, zc, U, 0)), ...[-1, 1].map((s) => B("yellow", 0.05, 0.12, 3.1, px + s * 0.43, 2.22, zc, U, 0)), ...range(4).map((i) => C("yellow", 0.02, 1.0, px - 0.41, 2.74, zc - 1.5 + i, U, 1, 8)), ...[0.55, 1.0].map((y) => C("yellow", 0.02, 3.05, px - 0.41, 2.24 + y, zc, X90, 1, 8)), ...[-1, 1].map((s) => barra("dark", px - 0.36, 1.72, px + 0.4, 2.16, zc + s * 1.4, 0.05)));
  P.push(...[-0.2, 0.2].map((x) => C("steel", 0.02, 3.2, px + x, 1.72, zc + 1.66, U, 1, 8)), ...range(9).map((i) => C("steel", 0.014, 0.4, px, 0.42 + i * 0.24, zc + 1.66, Z90, 1, 6)));
  P.push(B("red", 0.3, 0.22, 0.2, px + 0.1, 2.37, zc - 1.1, [0, 0.2, 0], 0.015), B("steel", 0.14, 0.02, 0.03, px + 0.1, 2.5, zc - 1.1, [0, 0.2, 0], 0), C("rubber", 0.16, 0.05, px, 2.28, zc + 0.75, U, 1, 16));
  // Mangueras y cables: del carrete de arriba a la espalda, y por el suelo hasta el cuadro
  P.push(C("dark", 0.26, 0.24, 1.95, top - 0.14, zc - 1.5, Z90, 1, 18), T("red", 0.2, 0.05, 1.95, top - 0.14, zc - 1.5, [0, Math.PI / 2, 0]), W("red", 0.022, [1.9, 4.65, zc - 1.5], [1.5, 3.4, zc - 1.4], [0.8, 3.1, zc - 1.0], [0.35, 3.3, zc - 0.55]), W("rubber", 0.03, [2.1, 4.9, zc - 1.6], [1.75, 2.9, zc - 1.5], [0.95, 2.5, zc - 1.0], [0.3, 2.9, zc - 0.6]), W("rubber", 0.028, [-0.1, 2.6, zc - 0.7], [0.5, 1.1, zc - 1.2], [1.2, 0.26, zc - 1.3], [1.9, 0.24, zc - 0.6], [2.2, 0.8, zc + 1.0], [2.12, 1.25, zc + 1.62]));
  // Pupitre de la grúa, en el pie derecho de delante
  P.push(B("dark", 0.36, 0.56, 0.16, X - 0.02, 1.42, zc + Z + 0.24, U, 0.015), B("screen", 0.26, 0.17, 0.006, X - 0.02, 1.55, zc + Z + 0.323, U, 0), ...range(6).map((i) => C(i === 5 ? "red" : i % 2 ? "yellow" : "steel", 0.022, 0.02, X - 0.11 + (i % 3) * 0.09, 1.36 - Math.floor(i / 3) * 0.09, zc + Z + 0.33, X90, 1, 10)));
  // Delante: el brazo desmontado sobre caballetes, focos, carro, gato y bandeja de goteo
  P.push(...caballete(BRAZO.x, BRAZO.z - 0.5, 1.5), ...caballete(BRAZO.x, BRAZO.z + 0.45, 1.5));
  P.push(...put([...PROP_DEFS.floodlight.parts], 2.2, 0, 3.05, Math.PI + 0.62), ...put([...PROP_DEFS.cart.parts], -1.55, 0, 2.3, Math.PI + 0.35));
  P.push(...put([B("red", 0.34, 0.1, 0.62, 0, 0.12, 0, U, 0.02), C("steel", 0.05, 0.3, 0, 0.3, 0.1, U, 1, 12), B("red", 0.16, 0.04, 0.16, 0, 0.46, 0.1, U, 0.01), C("red", 0.018, 0.85, 0, 0.5, -0.5, [-0.7, 0, 0], 1, 8), ...[-1, 1].flatMap((s) => [C("rubber", 0.055, 0.05, s * 0.18, 0.055, 0.24, Z90, 1, 12), C("rubber", 0.055, 0.05, s * 0.18, 0.055, -0.24, Z90, 1, 12)])], 2.25, 0, 1.75, 0.5));
  P.push(B("metal", 0.7, 0.05, 0.5, 0.3, 0.235, zc + 1.35, [0, 0.2, 0], 0.01), B("dark", 0.62, 0.012, 0.42, 0.3, 0.262, zc + 1.35, [0, 0.2, 0], 0), ...bolts(zc + 2.19, 0.018, [-1.9, 0.14], [-0.95, 0.14], [0.95, 0.14], [1.9, 0.14]));
  return P;
}

// ---------------------------------------------------------------- remolque y carretilla
const rueda = (r: number, w: number, x: number, z: number): PropPart[] => [C("rubber", r, w * 0.74, x, r, z, Z90, 1, 20), C("rubber", r - 0.022, w, x, r, z, Z90, 1, 20), C("steel", r * 0.58, w + 0.012, x, r, z, Z90, 1, 14), C("dark", r * 0.4, w + 0.022, x, r, z, Z90, 1, 12), C("yellow", r * 0.16, w + 0.05, x, r, z, Z90, 1, 10), ...range(5).map((i) => { const a = i * 1.2566; return B("steel", w + 0.03, 0.022, 0.022, x, r + Math.cos(a) * r * 0.49, z + Math.sin(a) * r * 0.49, [a, 0, 0], 0); })];
/** Remolque de plataforma baja (largo en Z, lanza hacia +Z) con su carga trincada. */
export function remolque(palet: (v: number) => PropPart[]): PropPart[] {
  const P: PropPart[] = [], y = 0.72, L = 5.2;
  P.push(...[-0.62, 0.62].flatMap((x) => [B("dark", 0.1, 0.2, L, x, y - 0.17, 0, U, 0), B("dark", 0.18, 0.03, L, x, y - 0.27, 0, U, 0)]), ...range(9).map((i) => B("dark", 2.2, 0.09, 0.07, 0, y - 0.09, -L / 2 + 0.2 + i * 0.6, U, 0)), ...range(9).map((i) => B("wood", 0.245, 0.045, L, -1.0 + i * 0.25, y - 0.02, 0, U, 0.005)),
    ...[-1, 1].flatMap((s) => [B("yellow", 0.06, 0.16, L + 0.06, s * 1.16, y - 0.07, 0, U, 0.008), ...range(8).map((i) => B("dark", 0.03, 0.1, 0.1, s * 1.2, y - 0.07, -L / 2 + 0.3 + i * 0.66, U, 0)), ...range(4).map((i) => B(i % 2 ? "yellow" : "red", 0.012, 0.045, 0.13, s * 1.195, y - 0.125, -L / 2 + 0.62 + i * 1.32, U, 0))]), ...franja(2.34, 0.16, 0.05, 0, y - 0.07, L / 2 + 0.03), ...franja(2.34, 0.16, 0.05, 0, y - 0.07, -L / 2 - 0.03));
  for (const z of [-1.55, -0.75]) { P.push(C("steel", 0.045, 1.9, 0, 0.3, z, Z90, 1, 10), ...[-1, 1].flatMap((s) => [...rueda(0.3, 0.2, s * 0.88, z), ...range(4).map((i) => B("metal", 0.07, 0.014, 0.66 - i * 0.12, s * 0.62, 0.36 + i * 0.016, z, U, 0))])); }
  P.push(...[-1, 1].flatMap((s) => [B("dark", 0.24, 0.03, 1.75, s * 1.0, 0.645, -1.15, U, 0), ...rueda(0.26, 0.17, s * 0.8, 1.75)]), B("dark", 1.7, 0.1, 0.12, 0, 0.3, 1.75, U, 0.01), C("dark", 0.3, 0.1, 0, 0.47, 1.75, U, 1, 20));
  // Lanza con su muelle, argolla y pie de apoyo
  P.push(...[-1, 1].map((s) => B("yellow", 0.07, 0.07, 1.35, s * 0.2, 0.33, 2.5, [0, -s * 0.24, 0], 0.008)), B("yellow", 0.16, 0.08, 0.3, 0, 0.33, 3.12, U, 0.01), T("steel", 0.07, 0.022, 0, 0.33, 3.32, X90), W("rubber", 0.014, [0.1, 0.5, 2.55], [0.2, 0.2, 2.9], [0.12, 0.38, 3.15]), W("red", 0.012, [-0.1, 0.5, 2.55], [-0.22, 0.16, 2.9], [-0.1, 0.38, 3.15]));
  // Carga: dos palés, un cajón de máquina atornillado y bidones tumbados sobre cuñas
  P.push(...put(palet(0), -0.52, y, 1.75, 0.03), ...put(palet(1), 0.6, y, 1.8, 1.6));
  const cz = 0.05; P.push(...[-0.62, 0, 0.62].map((x) => B("wood", 0.12, 0.1, 1.5, x, y + 0.055, cz, U, 0)), B("wood", 1.7, 1.0, 1.4, 0, y + 0.61, cz, U, 0), ...[-1, 1].flatMap((s) => [...range(4).map((i) => B("wood", 0.11, 1.08, 0.035, -0.79 + i * 0.527, y + 0.63, cz + s * 0.715, U, 0.004)), ...[0.16, 1.08].map((q) => B("wood", 1.74, 0.11, 0.035, 0, y + q, cz + s * 0.74, U, 0.004)), ...range(3).map((i) => B("wood", 0.035, 1.08, 0.11, s * 0.865, y + 0.63, cz - 0.6 + i * 0.6, U, 0.004)), ...range(4).flatMap((i) => [0.16, 1.08].map((q) => B("steel", 0.05, 0.05, 0.012, -0.79 + i * 0.527, y + q, cz + s * 0.763, U, 0)))]), B("dark", 1.76, 0.03, 1.46, 0, y + 1.145, cz, U, 0), B("paper", 0.34, 0.24, 0.006, 0.4, y + 0.66, cz + 0.722, U, 0), ...range(3).map((i) => B("red", 0.006, 0.05, 0.05, 0.875, y + 0.6 + i * 0.09, cz + 0.3, U, 0)));
  for (const x of [-0.72, 0, 0.72]) { P.push(C(x ? "blue" : "rust", 0.29, 0.88, x, y + 0.33, -1.6, X90, 1, 22), ...[-0.435, -0.15, 0.15, 0.435].map((z) => C(x ? "blue" : "rust", 0.304, 0.022, x, y + 0.33, -1.6 + z, X90, 1, 20)), C("steel", 0.035, 0.02, x + 0.14, y + 0.42, -1.15, X90, 1, 10)); } P.push(...[-1.25, -1.95].map((z) => B("wood", 2.2, 0.08, 0.1, 0, y + 0.045, z, U, 0)));
  // Cinchas con su trinquete
  for (const z of [cz - 0.38, cz + 0.4]) P.push(B("yellow", 1.8, 0.006, 0.05, 0, y + 1.166, z, U, 0), ...[-1, 1].map((s) => barra("yellow", s * 0.9, y + 1.166, s * 1.15, y - 0.02, z, 0.012)), B("steel", 0.05, 0.14, 0.09, 1.04, y + 0.62, z, [0, 0, 0.2], 0.006)); P.push(...[-0.36, 0.36].map((x) => W("yellow", 0.014, [x * 3.1, y, -1.75], [x * 2, y + 0.63, -1.75], [0, y + 0.64, -1.75], [-x * 2, y + 0.63, -1.75])).slice(0, 1));
  return P;
}
/** Carretilla elevadora contrapesada, con un palé en las horquillas (frente a +Z). */
export function carretilla(palet: (v: number) => PropPart[]): PropPart[] {
  const P: PropPart[] = [], a = 0.34; // (altura de las horquillas)
  P.push(B("yellow", 1.06, 0.66, 0.5, 0, 0.66, -1.12, U, 0.1), B("yellow", 1.02, 0.3, 0.36, 0, 1.02, -1.02, [0.16, 0, 0], 0.07), B("dark", 0.6, 0.16, 0.04, 0, 0.56, -1.365, U, 0.01), ...louvre("dark", 5, 0.62, 0, 0.78, 0.05, -1.372), C("steel", 0.035, 0.16, 0, 0.4, -1.4, U, 1, 8), ...franja(0.98, 0.07, 0.01, 0, 0.42, -1.375),
    B("yellow", 1.02, 0.34, 1.2, 0, 0.56, -0.3, U, 0.05), B("dark", 0.96, 0.18, 1.7, 0, 0.32, -0.25, U, 0.02), B("dark", 0.98, 0.03, 0.62, 0, 0.5, 0.32, U, 0), ...[-1, 1].flatMap((s) => [B("steel", 0.18, 0.02, 0.34, s * 0.56, 0.36, 0.1, U, 0), B("dark", 0.03, 0.2, 0.34, s * 0.57, 0.47, 0.1, U, 0), ...louvre("dark", 4, 0.01, s * 0.512, 0.5, 0.04, -0.6)]), B("yellow", 0.86, 0.2, 0.74, 0, 0.82, -0.52, U, 0.05));
  // Puesto: asiento, volante, palancas y salpicadero
  P.push(B("rubber", 0.5, 0.1, 0.48, 0, 0.97, -0.4, U, 0.035), B("rubber", 0.48, 0.52, 0.1, 0, 1.24, -0.66, [-0.14, 0, 0], 0.04), ...[-0.27, 0.27].map((x) => B("dark", 0.05, 0.05, 0.3, x, 1.12, -0.44, U, 0.012)), B("dark", 0.8, 0.44, 0.16, 0, 0.76, 0.5, [-0.12, 0, 0], 0.03), B("screen", 0.16, 0.09, 0.006, 0.22, 1.02, 0.45, [-0.6, 0, 0], 0), C("dark", 0.024, 0.36, 0, 1.04, 0.36, [-0.55, 0, 0], 1, 8), T("rubber", 0.16, 0.016, 0, 1.2, 0.26, [1.02, 0, 0]), B("dark", 0.28, 0.02, 0.03, 0, 1.2, 0.26, [-0.55, 0, 0], 0), ...range(3).flatMap((i) => [C("steel", 0.008, 0.18, 0.26 + i * 0.06, 1.08, 0.4, [-0.2, 0, 0], 1, 6), C("dark", 0.018, 0.04, 0.26 + i * 0.06, 1.18, 0.38, [-0.2, 0, 0], 1, 8)]));
  // Jaula y techo de protección, girofaro, focos y bombona
  P.push(...[-1, 1].flatMap((s) => [barraZ("dark", 0.56, 0.74, 0.34, 2.1, s * 0.47, 0.06), barraZ("dark", -0.98, 1.1, -0.72, 2.1, s * 0.47, 0.06), B("dark", 0.06, 0.06, 1.16, s * 0.47, 2.12, -0.19, U, 0)]), ...range(8).map((i) => B("dark", 0.94, 0.045, 0.035, 0, 2.12, -0.74 + i * 0.155, U, 0)), C("dark", 0.06, 0.03, 0.3, 2.16, -0.62, U, 1, 12), C("tint", 0.045, 0.09, 0.3, 2.21, -0.62, U, 0.85, 12), ...[-1, 1].flatMap((s) => [C("dark", 0.075, 0.08, s * 0.4, 1.98, 0.44, X90, 1, 14), C("glow", 0.06, 0.012, s * 0.4, 1.98, 0.486, X90, 1, 14)]), ...[-1, 1].map((s) => B("red", 0.09, 0.05, 0.02, s * 0.38, 1.98, -0.8, U, 0)),
    C("white", 0.16, 0.66, 0, 1.36, -1.08, Z90, 1, 20), ...[-0.2, 0.2].map((x) => T("dark", 0.163, 0.016, x, 1.36, -1.08, [0, Math.PI / 2, 0])), C("steel", 0.05, 0.08, 0.37, 1.36, -1.08, Z90, 1, 10), W("rubber", 0.014, [0.4, 1.36, -1.08], [0.48, 1.2, -0.95], [0.36, 0.95, -0.85]));
  // Ruedas, mástil doble, cilindros, cadenas y tablero con sus horquillas
  P.push(...[-1, 1].flatMap((s) => [...rueda(0.31, 0.2, s * 0.46, 0.5), ...rueda(0.23, 0.17, s * 0.4, -0.92), B("yellow", 0.24, 0.05, 0.62, s * 0.47, 0.67, 0.5, U, 0.015), B("dark", 0.09, 2.1, 0.13, s * 0.35, 1.2, 0.86, U, 0.008), B("steel", 0.06, 2.0, 0.09, s * 0.26, 1.24, 0.88, U, 0), C("dark", 0.036, 1.3, s * 0.18, 0.85, 0.83, U, 1, 12), C("steel", 0.022, 0.7, s * 0.18, 1.82, 0.83, U, 1, 10), B("dark", 0.025, 1.75, 0.012, s * 0.08, 1.28, 0.87, U, 0), barraZ("steel", 0.72, 0.42, 0.42, 0.62, s * 0.3, 0.05)]), ...[0.24, 1.3, 2.24].map((y) => B("dark", 0.76, 0.09, 0.07, 0, y, 0.84, U, 0.006)),
    ...[a + 0.02, a + 0.42].map((y) => B("dark", 0.98, 0.1, 0.05, 0, y, 0.97, U, 0.006)), ...range(7).map((i) => B("dark", 0.025, 0.72, 0.025, -0.42 + i * 0.14, a + 0.82, 0.97, U, 0)), B("dark", 0.92, 0.035, 0.035, 0, a + 1.18, 0.97, U, 0), ...[-0.3, 0.3].flatMap((x) => [B("steel", 0.11, 0.52, 0.045, x, a + 0.24, 1.015, U, 0), B("steel", 0.11, 0.042, 1.08, x, a, 1.54, U, 0.008)]), W("rubber", 0.013, [0.05, 2.2, 0.8], [0.14, 1.6, 0.74], [0.1, 0.9, 0.78]));
  P.push(...put(palet(1), 0, a + 0.02, 1.68, Math.PI / 2));
  return P;
}

// ---------------------------------------------------------------- techo de la nave
/** Correas a lo largo de toda la nave, una cercha más sobre la entrada y el marco de los lucernarios. */
export function techoNave(): PropPart[] {
  const P: PropPart[] = [], y1 = H - 0.34, y0 = H - 1.1, n = 32, a = ANCHO / n;
  for (let z = 1.3; z < BACK; z += 1.9) P.push(B("dark", ANCHO - 0.3, 0.11, 0.06, 0, H - 0.075, z, U, 0));
  for (const x of [-20, -15.8, -11.6, 11.6, 15.8, 20]) P.push(B("dark", 0.09, 0.06, BACK - 0.4, x, H - 0.17, BACK / 2, U, 0));
  for (const z of [3.7, 4.05]) P.push(B("dark", ANCHO - 0.2, 0.09, 0.07, 0, y1, z, U, 0), B("dark", ANCHO - 0.2, 0.09, 0.07, 0, y0, z, U, 0), ...range(n).map((i) => barra("metal", -ANCHO / 2 + i * a, i % 2 ? y1 : y0, -ANCHO / 2 + (i + 1) * a, i % 2 ? y0 : y1, z, 0.05)));
  P.push(...range(n / 2 + 1).map((i) => B("metal", 0.05, 0.05, 0.4, -ANCHO / 2 + i * a * 2, i % 2 ? y1 : y0, 3.875, U, 0)));
  for (const q of LUCERNARIOS) {
    for (const s of [-1, 1]) P.push(B("metal", 0.1, 0.3, q.d + 0.1, q.x + (s * q.w) / 2, H - 0.13, q.z, U, 0), B("metal", q.w, 0.3, 0.1, q.x, H - 0.13, q.z + (s * q.d) / 2, U, 0));
    for (const k of [-1, 1]) P.push(B("dark", 0.045, 0.1, q.d, q.x + (k * q.w) / 6, H - 0.07, q.z, U, 0)); const m = Math.round(q.d / 1.1); for (let i = 1; i < m; i++) P.push(B("dark", q.w, 0.1, 0.045, q.x, H - 0.07, q.z - q.d / 2 + (i * q.d) / m, U, 0));
  }
  return P;
}
/** Campanas del eje: una cada seis metros. */
export const CAMPANAS = [5.4, 11.4, 17.4, 23.4, 29.4] as const;
/** Vidrios de los lucernarios: un cielo velado por la suciedad. De día entra claro y frío; de noche, el resplandor de la ciudad. */
export function vidrios(): { mallas: THREE.Mesh[]; noche(on: boolean): void } {
  const cv = document.createElement("canvas"); cv.width = 128; cv.height = 256; const c = cv.getContext("2d")!; let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const g0 = c.createLinearGradient(0, 0, 128, 256); g0.addColorStop(0, "#c9d2d8"); g0.addColorStop(0.5, "#eef3f5"); g0.addColorStop(1, "#b4bfc7"); c.fillStyle = g0; c.fillRect(0, 0, 128, 256);
  for (let i = 0; i < 90; i++) { c.fillStyle = `rgba(52,56,58,${0.03 + r() * 0.08})`; c.beginPath(); c.ellipse(r() * 128, r() * 256, 4 + r() * 22, 6 + r() * 30, r() * 3, 0, 7); c.fill(); } for (let i = 0; i < 26; i++) { c.fillStyle = `rgba(40,42,44,${0.05 + r() * 0.1})`; c.fillRect(r() * 128, 0, 1 + r() * 3, 256); }
  const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace;
  const g = LUCERNARIOS.map((q) => { const p = new THREE.PlaneGeometry(q.w - 0.05, q.d - 0.05); p.rotateX(Math.PI / 2); p.translate(q.x, H - 0.02, q.z); return p; });
  const mat = new THREE.MeshBasicMaterial({ map: tx }), malla = new THREE.Mesh(mergeGeometries(g, false)!, mat); malla.name = "lucernarios"; malla.userData.noMerge = malla.userData.noBlock = true; malla.raycast = () => {};
  // Resplandor de cada campana sobre el eje: los charcos normales multiplican el suelo, y en la rejilla casi negra no se verían de noche
  const cr = document.createElement("canvas"); cr.width = cr.height = 64; const q = cr.getContext("2d")!, rg = q.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [t, k] of [[0, 1], [0.3, 0.72], [0.6, 0.26], [0.85, 0.05], [1, 0]]) rg.addColorStop(t, `rgb(${k * 255},${k * 255},${k * 255})`); q.fillStyle = rg; q.fillRect(0, 0, 64, 64);
  const tr = new THREE.CanvasTexture(cr), discos = CAMPANAS.map((z) => { const p = new THREE.PlaneGeometry(8.4, 5.4); p.rotateX(-Math.PI / 2); p.translate(0, 0.058, z); return p; }), luz = new THREE.Mesh(mergeGeometries(discos, false)!, new THREE.MeshBasicMaterial({ map: tr, color: 0x4c4234, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  luz.name = "charcos_eje"; luz.userData.noMerge = luz.userData.noBlock = true; luz.raycast = () => {}; luz.visible = false;
  return { mallas: [malla, luz], noche: (on) => { mat.color.set(on ? 0x3a4a78 : 0xdfe8ee); luz.visible = on; } };
}

// ---------------------------------------------------------------- robot
/** Acabado de cada material del modelo: el papel del atrezo que le da la chapa y el desgaste, con su color y su brillo (nada cromado). */
const PAPEL: Record<string, readonly [PropRole, number, number, number]> = { gris: ["metal", 0x7c838a, 0.3, 0.72], placa: ["metal", 0x7c838a, 0.3, 0.72], pavon: ["dark", 0x4a5057, 0.45, 0.62], oliva: ["olive", 0x5f624c, 0.08, 0.86], negro: ["rubber", 0x2a2c2f, 0, 0.9], luz_ambar: ["tint", 0xffa040, 0, 0.4] };
const acabado = (role: PropRole, color: number, metal: number, rug: number) => { const m = newRoleMat(role, 0, color); if (role !== "tint") { m.color.set(color); m.metalness = metal; m.roughness = rug; } m.userData.shared = true; return m; };
/** Uso de la pintura en un punto: manchas anchas, chorretones finos hacia abajo, bajos sucios de polvo y vientres en sombra. */
const uso = (v: THREE.Vector3, ny: number) => { const m = Math.sin(v.x * 3.1 + Math.sin(v.y * 2.3) * 1.7) * Math.sin(v.z * 3.7 + v.y * 1.9), c = Math.max(0, Math.sin(v.x * 19 + v.z * 23 + Math.sin(v.y * 1.3)) - 0.45); return (0.98 + 0.2 * m - 0.42 * c * (1 - Math.abs(ny))) * (0.62 + 0.38 * Math.min(1, v.y / 1.6)) * (ny < -0.4 ? 0.62 : ny > 0.6 ? 1.12 : 1); };
/** Robot pesado (el del juego, parado): en pie en el pórtico y con un brazo desmontado sobre los caballetes. Llega cuando carga su GLB. */
export async function robotEnPortico(sombra: boolean): Promise<THREE.Mesh[]> {
  const f = FIJOS.find((q) => q.id === "portico")!, m = await loadEnemyModel("mech").catch(() => null); if (!m?.fromGlb) return [];
  const root = m.root; root.position.set(0, 0, 0); root.rotation.set(0, 0, 0); root.updateMatrixWorld(true);
  const caja = new THREE.Box3().setFromObject(root), k = ROBOT.alto / (caja.max.y - caja.min.y), aqui = (x: number, y: number, z: number, yaw: number, s = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw), new THREE.Vector3(s, s, s));
  const plano = aqui(f.x, 0, f.z, f.yaw), brazo = m.rig.get("mov_brazo_izq") ?? root.getObjectByName("mov_brazo_izq");
  // En pie: el frente del modelo es +X; el del pórtico, +Z
  const pie = plano.clone().multiply(aqui(ROBOT.x, ROBOT.y - caja.min.y * k, ROBOT.z, ROBOT.yaw - Math.PI / 2, k));
  // El brazo, tumbado de lado y centrado sobre los caballetes
  const tumba = new THREE.Matrix4(); if (brazo) { const inv = brazo.matrixWorld.clone().invert(), giro = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.PI / 2, 0, 0)), q = new THREE.Box3(), v = new THREE.Vector3(), t = giro.clone().multiply(inv); brazo.traverse((o) => { const e = o as THREE.Mesh; if (!e.isMesh) return; const p = e.geometry.attributes.position, M = t.clone().multiply(e.matrixWorld); for (let i = 0; i < p.count; i += 3) q.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(M)); }); q.getCenter(v); tumba.copy(plano).multiply(aqui(BRAZO.x, BRAZO.y, BRAZO.z, 0.25, k)).multiply(new THREE.Matrix4().makeTranslation(-v.x, -q.min.y, -v.z)).multiply(t); }
  const lotes = new Map<PropRole, THREE.BufferGeometry[]>(); let enBrazo = new Set<THREE.Object3D>(); if (brazo) { enBrazo = new Set(); brazo.traverse((o) => enBrazo.add(o)); }
  root.traverse((o) => {
    const e = o as THREE.Mesh; if (!e.isMesh || !e.visible) return; const M = (enBrazo.has(o) ? tumba : pie).clone().multiply(e.matrixWorld), g0 = e.geometry.index ? e.geometry.toNonIndexed() : e.geometry, p = g0.attributes.position, n = g0.attributes.normal, N = new THREE.Matrix3().getNormalMatrix(M);
    const [role] = PAPEL[(e.material as THREE.Material).name] ?? PAPEL.gris, tile = roleTile(role) || 1, P = new Float32Array(p.count * 3), Q = new Float32Array(p.count * 3), C0 = new Float32Array(p.count * 3), UV = new Float32Array(p.count * 2), v = new THREE.Vector3(), w = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(M); w.fromBufferAttribute(n, i).applyMatrix3(N).normalize(); v.toArray(P, i * 3); w.toArray(Q, i * 3); const y = uso(v, w.y); C0[i * 3] = y * 1.02; C0[i * 3 + 1] = y; C0[i * 3 + 2] = y * 0.94;
      const ax = Math.abs(w.x), ay = Math.abs(w.y), az = Math.abs(w.z); UV[i * 2] = (ax > ay && ax > az ? v.z : v.x) / tile; UV[i * 2 + 1] = (ay >= ax && ay >= az ? v.z : v.y) / tile;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(Q, 3)); g.setAttribute("uv", new THREE.BufferAttribute(UV, 2)); g.setAttribute("color", new THREE.BufferAttribute(C0, 3)); (lotes.get(role) ?? lotes.set(role, []).get(role)!).push(g);
  });
  return [...lotes].map(([role, l]) => { const e = new THREE.Mesh(mergeGeometries(l, false)!, acabado(...Object.values(PAPEL).find((q) => q[0] === role)!)); for (const g of l) g.dispose(); e.name = `robot_${role}`; e.castShadow = sombra && role !== "tint"; e.receiveShadow = true; e.userData.noMerge = e.userData.noBlock = true; e.raycast = () => {}; return e; });
}
