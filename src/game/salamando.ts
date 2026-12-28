// Sala de mando (28/12, rehecha entera): sala de operaciones a media luz. En el centro, una mesa táctica con la maqueta holográfica
// de la red y una corona técnica colgada encima; al fondo, un muro de pantallas con el estado de la campaña y los récords; delante,
// los puestos de los operadores; y en las paredes largas, un nicho por modo de juego con su foto a gran tamaño y su consola.
// Todo el atrezo se funde por material (piezas de props/detail.ts) y no hay ninguna luz real: luminarias de lummesh.ts.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { getLang, onLang, t } from "../i18n";
import { isUnlocked, STAGE_COUNT, STAGES, stageChallenges, stageComingSoon, stageDone, type CampaignState } from "./campaign";
import { lamina, matDe } from "./hallzonas";
import type { LumBatch } from "./lummesh";
import { tagPbr, type PbrSurface } from "./pbrmaterials";
import type { PropPart, PropRole } from "./props/catalog";
import { B, bolts, C, louvre, range, T, W, X90, Z90 } from "./props/detail";
import { roleTile } from "./props/mesh";
import { partsByRole } from "./props/shapes";
import { SUPER_IDS } from "./supers";

const U = undefined, X0 = 25, X1 = 57, Z0 = 4, Z1 = 32, H = 6.5, PI = Math.PI;
/** Centro de la mesa. */ export const MESA = { x: 41, z: 18, r: 2.1 } as const;
/** Modo de cada nicho: hueco (0-3 pared sur, 4-7 pared norte), color, foto y textos. */
export const NICHOS = [
  { i: 1, id: "shaft", clave: "sign.shaft", nota: "pr.d.shaft", color: "#ff8a3a", foto: "shaft" }, { i: 2, id: "raid", clave: "sign.raid", nota: "pr.d.raid", color: "#3fd0d8", foto: "asalto-sede" },
  { i: 3, id: "hunt", clave: "sign.hunt", nota: "pr.d.hunt", color: "#ff3fb4", foto: "hunt" }, { i: 5, id: "survival", clave: "sign.survival", nota: "pr.d.survival", color: "#ff4a6a", foto: "arena-ruin" },
  { i: 6, id: "defense", clave: "sign.defense", nota: "pr.d.defense", color: "#f2c040", foto: "defensa-hangar" }, { i: 7, id: "edificio", clave: "ed.sign", nota: "pr.d.edificio", color: "#7ad46a", foto: "raid-torre" },
] as const;
/** Sitio de cada hueco (5 m entre centros); el giro es el del puesto: su frente es el +X local. */
export const hueco = (i: number) => ({ x: MESA.x - 7.5 + (i % 4) * 5, z: i < 4 ? Z0 + 0.55 : Z1 - 0.55, yaw: i < 4 ? -PI / 2 : PI / 2 });
const frentePared = (i: number) => (i < 4 ? 0 : PI);

// ---------------------------------------------------------------- piezas (frente a +Z, suelo en y = 0)
/** Módulo de revestimiento de 2,5 m: zócalo con rejilla, paño inferior atornillado, línea de luz, dos paños acústicos y remate. */
const modulo = (v: number, w = 2.5): PropPart[] => [
  B("dark", w, H, 0.06, 0, H / 2, 0.03, U, 0), B("rubber", w, 0.16, 0.12, 0, 0.08, 0.08, U, 0), B("metal", w - 0.05, 1.02, 0.05, 0, 0.72, 0.09, U, 0.01), ...bolts(0.12, 0.014, [-w / 2 + 0.1, 0.28], [w / 2 - 0.1, 0.28], [-w / 2 + 0.1, 1.16], [w / 2 - 0.1, 1.16]),
  B("dark", w, 0.1, 0.14, 0, 1.31, 0.08, U, 0), B("glow", w - 0.1, 0.018, 0.02, 0, 1.268, 0.13, U, 0),
  ...range(2).map((i) => B("cloth", w / 2 - 0.06, 2.1, 0.05, (i - 0.5) * (w / 2), 2.46, 0.085, U, 0.012)), B("steel", w, 0.035, 0.05, 0, 3.58, 0.085, U, 0), ...range(4).map((i) => B(v % 3 === 1 && i === 2 ? "metal" : "dark", w / 4 - 0.03, 1.5, 0.035, -w / 2 + (i + 0.5) * (w / 4), 4.4, 0.08, U, 0)),
  ...(v % 3 === 0 ? [B("metal", 0.8, 0.5, 0.04, 0, 0.74, 0.12, U, 0.01), ...louvre("dark", 7, 0.7, 0, 0.56, 0.06, 0.145)] : v % 3 === 1 ? [B("steel", 0.34, 0.44, 0.1, 0.5, 0.78, 0.14, U, 0.012), B("accent", 0.05, 0.03, 0.01, 0.5, 0.92, 0.195, U, 0), B("paper", 0.12, 0.05, 0.004, 0.5, 0.7, 0.192, U, 0), C("rubber", 0.02, 0.3, 0.42, 1.12, 0.14, U, 1, 6)] : [B("paper", 0.3, 0.09, 0.004, -0.6, 1.0, 0.117, U, 0)]),
  B("dark", w, 0.24, 0.34, 0, 5.32, 0.18, U, 0), C("rubber", 0.05, w, 0, 5.5, 0.2, Z90, 1, 8), C("blue", 0.035, w, 0, 5.49, 0.29, Z90, 1, 8), C("red", 0.02, w, 0, 5.47, 0.1, Z90, 1, 6),
];
/** Pilar entre nichos: cajón de acero con canal de luz a los lados y cabeza en escuadra. */
const costilla = (): PropPart[] => [
  B("dark", 0.5, 4.7, 0.62, 0, 2.35, 0.31, U, 0.03), B("metal", 0.36, 4.4, 0.06, 0, 2.3, 0.64, U, 0.012), ...range(6).map((i) => B("dark", 0.28, 0.02, 0.02, 0, 0.6 + i * 0.7, 0.672, U, 0)), B("steel", 0.6, 0.14, 0.72, 0, 0.07, 0.34, U, 0.015), B("steel", 0.6, 0.1, 0.74, 0, 4.72, 0.35, U, 0.015),
  ...[-1, 1].map((s) => B("dark", 0.05, 3.4, 0.1, s * 0.26, 2.3, 0.4, U, 0)), B("yellow", 0.37, 0.05, 0.01, 0, 0.34, 0.672, U, 0), ...bolts(0.675, 0.018, [-0.13, 0.25], [0.13, 0.25], [-0.13, 4.4], [0.13, 4.4]),
];
/** Nicho de un modo (4,5 m útiles): marco de la pantalla, repisa, dintel del rótulo y consola con teclado, palanca y monitor. */
const nicho = (): PropPart[] => [
  B("dark", 4.5, 4.7, 0.05, 0, 2.35, 0.03, U, 0), B("dark", 3.76, 2.2, 0.12, 0, 2.42, 0.1, U, 0.03), ...[-1, 1].flatMap((s) => [B("steel", 0.04, 2.2, 0.05, s * 1.87, 2.42, 0.165, U, 0), B("steel", 3.76, 0.04, 0.05, 0, 2.42 + s * 1.09, 0.165, U, 0), ...louvre("steel", 12, 0.24, s * 2.05, 1.5, 0.16, 0.08)]),
  B("metal", 4.5, 0.62, 0.3, 0, 3.98, 0.15, U, 0.03), B("steel", 4.5, 0.03, 0.34, 0, 3.65, 0.17, U, 0), B("steel", 4.5, 0.03, 0.34, 0, 4.31, 0.17, U, 0), ...range(9).map((i) => B("dark", 0.36, 0.24, 0.03, -2 + i * 0.5, 4.5, 0.07, U, 0)),
  B("metal", 4.5, 0.9, 0.12, 0, 0.6, 0.08, U, 0.02), B("steel", 4.5, 0.04, 0.3, 0, 1.08, 0.16, U, 0), ...[-1, 1].flatMap((s) => [...louvre("dark", 8, 0.8, s * 1.6, 0.34, 0.065, 0.145), C("rubber", 0.03, 1.1, s * 1.05, 0.05, 0.4, X90, 1, 8)]),
  // Consola
  B("rubber", 1.9, 0.06, 0.62, 0, 0.03, 0.62, U, 0.01), B("dark", 1.72, 0.76, 0.42, 0, 0.44, 0.56, U, 0.04), B("metal", 0.7, 0.52, 0.02, -0.42, 0.44, 0.775, U, 0.012), B("metal", 0.7, 0.52, 0.02, 0.42, 0.44, 0.775, U, 0.012), ...louvre("dark", 5, 0.5, -0.42, 0.32, 0.055, 0.79), B("steel", 0.2, 0.02, 0.03, 0.42, 0.62, 0.795, U, 0),
  B("metal", 1.96, 0.07, 0.66, 0, 0.88, 0.62, [0.2, 0, 0], 0.02), B("rubber", 1.96, 0.05, 0.05, 0, 0.82, 0.955, U, 0.015), B("dark", 0.82, 0.02, 0.24, -0.1, 0.915, 0.72, [0.2, 0, 0], 0.006), ...range(3).flatMap((f) => range(11).map((k) => B(k === 10 && f === 0 ? "red" : "rubber", 0.052, 0.014, 0.05, -0.45 + k * 0.069, 0.94 - f * 0.0145, 0.655 + f * 0.068, [0.2, 0, 0], 0))),
  B("dark", 0.26, 0.05, 0.34, 0.68, 0.915, 0.64, [0.2, 0, 0], 0.01), C("steel", 0.013, 0.2, 0.68, 1.02, 0.6, [0.35, 0, 0], 1, 8), C("red", 0.032, 0.07, 0.68, 1.12, 0.565, [0.35, 0, 0], 1, 12), ...range(4).map((i) => C(i === 3 ? "red" : "yellow", 0.018, 0.02, -0.82 + (i % 2) * 0.09, 0.945 - Math.floor(i / 2) * 0.02, 0.6 + Math.floor(i / 2) * 0.09, [0.2, 0, 0], 1, 10)),
];
/** Lo que luce de un nicho (se apaga con el modo cerrado): rebordes de la pantalla, tiras de los lados y testigos. */
const nichoLuz = (): PropPart[] => [...[-1, 1].flatMap((s) => [B("accent", 0.02, 3.3, 0.05, s * 2.235, 2.3, 0.34, U, 0), B("accent", 3.68, 0.014, 0.02, 0, 2.42 + s * 1.035, 0.185, U, 0)]), B("accent", 1.86, 0.014, 0.014, 0, 0.862, 0.972, U, 0), ...range(5).map((i) => B("accent", 0.05, 0.02, 0.012, 0.24 + i * 0.08, 0.3, 0.788, U, 0))];
/** Armario de servidores de 0,8 m: puerta de rejilla, cuchillas con testigos y cables arriba. */
const rack = (v: number): PropPart[] => [
  B("dark", 0.78, 2.3, 0.9, 0, 1.2, 0.45, U, 0.02), B("rubber", 0.8, 0.06, 0.92, 0, 0.03, 0.46, U, 0), ...range(16).map((i) => B((i * 5 + v * 3) % 7 === 2 ? "dark" : "metal", 0.64, 0.105, 0.03, 0, 0.28 + i * 0.125, 0.905, U, 0.006)), ...range(16).flatMap((i) => ((i * 5 + v * 3) % 7 === 2 ? [] : [B("accent", 0.028, 0.014, 0.006, -0.27, 0.28 + i * 0.125, 0.922, U, 0), ...((i + v) % 3 ? [B("glow", 0.014, 0.014, 0.006, -0.22, 0.28 + i * 0.125, 0.922, U, 0)] : []), B("dark", 0.26, 0.05, 0.006, 0.12, 0.28 + i * 0.125, 0.921, U, 0)])),
  ...[-0.35, 0.35].map((x) => B("steel", 0.03, 2.12, 0.05, x, 1.22, 0.92, U, 0)), B("steel", 0.03, 0.24, 0.05, 0.35, 1.2, 0.955, U, 0.006), ...range(4).map((i) => C((["blue", "yellow", "rubber", "red"] as PropRole[])[i], 0.018, 0.9, -0.2 + i * 0.12, 2.75, 0.3 + (i % 2) * 0.1, U, 1, 6)),
];
/** Mesa de operador de `l` metros: tablero en voladizo, cajoneras, tres monitores por puesto, teclado, flexo y papeles. */
const puestoOp = (l: number, n: number, v: number): PropPart[] => {
  const P: PropPart[] = [B("dark", l, 0.05, 0.86, 0, 0.75, 0, U, 0.015), B("steel", l + 0.02, 0.02, 0.03, 0, 0.752, 0.44, U, 0), B("metal", l, 0.62, 0.04, 0, 0.42, -0.36, U, 0.01), B("metal", l, 0.42, 0.05, 0, 0.98, -0.42, U, 0.012), B("glow", l - 0.2, 0.014, 0.02, 0, 0.72, -0.33, U, 0), B("rubber", l, 0.05, 0.7, 0, 0.025, -0.03, U, 0)];
  for (const x of [-l / 2 + 0.24, l / 2 - 0.24, ...(n > 2 ? [0] : [])]) P.push(B("metal", 0.42, 0.66, 0.66, x, 0.38, -0.02, U, 0.012), ...range(3).flatMap((i) => [B("dark", 0.38, 0.19, 0.012, x, 0.17 + i * 0.205, 0.315, U, 0.004), B("steel", 0.14, 0.014, 0.02, x, 0.22 + i * 0.205, 0.328, U, 0)]));
  for (let i = 0; i < n; i++) {
    const x = -l / 2 + ((i + 0.5) * l) / n;
    for (const s of [-1, 0, 1]) { const a = -s * 0.38, px = x + s * 0.57, pz = -0.2 + Math.abs(s) * 0.09; P.push(B("dark", 0.56, 0.35, 0.03, px, 1.19, pz, [0, a, 0], 0.008), B("screen", 0.52, 0.31, 0.006, px + Math.sin(a) * 0.018, 1.192, pz + Math.cos(a) * 0.018, [0, a, 0], 0), C("steel", 0.016, 0.28, px, 0.9, pz - 0.03, U, 1, 8)); }
    P.push(B("steel", 1.3, 0.03, 0.05, x, 0.98, -0.24, U, 0), B("rubber", 0.42, 0.02, 0.15, x, 0.787, 0.18, U, 0.004), ...range(3).map((k) => B("dark", 0.39, 0.008, 0.03, x, 0.8, 0.135 + k * 0.045, U, 0)), B("rubber", 0.06, 0.03, 0.1, x + 0.32, 0.79, 0.19, U, 0.012), B("paper", 0.21, 0.004, 0.297, x - 0.44, 0.778, 0.16, [0, 0.25 + i * 0.3, 0], 0));
    if ((i + v) % 2) P.push(C("white", 0.04, 0.09, x + 0.5, 0.82, 0.1, U, 0.9, 12), T("white", 0.028, 0.007, x + 0.545, 0.82, 0.1)); else P.push(C("dark", 0.05, 0.03, x + 0.56, 0.79, 0, U, 1, 12), W("dark", 0.01, [x + 0.56, 0.8, 0], [x + 0.58, 1.1, 0.02], [x + 0.44, 1.2, 0.14]), C("dark", 0.045, 0.08, x + 0.42, 1.18, 0.16, [0.7, 0, 0.3], 0.6, 12));
  }
  return P;
};
/** Silla de operador: cinco radios con ruedas, pistón, asiento, respaldo de malla y brazos. */
const silla = (): PropPart[] => [
  ...range(5).flatMap((i) => { const a = (i * 2 * PI) / 5; return [B("dark", 0.3, 0.03, 0.045, Math.cos(a) * 0.16, 0.09, -Math.sin(a) * 0.16, [0, a, 0], 0.008), C("rubber", 0.028, 0.03, Math.cos(a) * 0.3, 0.03, -Math.sin(a) * 0.3, [X90[0], 0, a], 1, 10)]; }), C("steel", 0.026, 0.34, 0, 0.27, 0, U, 1, 10),
  B("dark", 0.3, 0.04, 0.28, 0, 0.44, 0, U, 0.01), B("rubber", 0.5, 0.08, 0.48, 0, 0.5, 0.01, U, 0.035), B("dark", 0.05, 0.34, 0.03, 0, 0.62, 0.27, [0.1, 0, 0], 0.008), B("rubber", 0.46, 0.6, 0.05, 0, 0.92, 0.27, [0.12, 0, 0], 0.025), B("dark", 0.3, 0.14, 0.05, 0, 1.32, 0.32, [0.12, 0, 0], 0.02), ...[-1, 1].flatMap((s) => [B("dark", 0.03, 0.2, 0.05, s * 0.28, 0.62, 0.05, U, 0.006), B("rubber", 0.07, 0.03, 0.27, s * 0.28, 0.73, 0.02, U, 0.012)]),
];
const OCT = PI / 8;
/** Tarima octogonal, mesa táctica con ocho puestos de mando y su pasamanos. */
const mesa = (): PropPart[] => {
  const R = 4.7, a = R * Math.cos(OCT), l = 2 * R * Math.sin(OCT), r = MESA.r, b = r * Math.cos(OCT), m = 2 * r * Math.sin(OCT);
  const P: PropPart[] = [C("dark", R, 0.22, 0, 0.11, 0, [0, OCT, 0], 1, 8), C("rubber", R - 0.28, 0.02, 0, 0.226, 0, [0, OCT, 0], 1, 8), C("metal", R - 1.5, 0.02, 0, 0.23, 0, [0, OCT, 0], 1, 8), C("rubber", R - 1.6, 0.024, 0, 0.231, 0, [0, OCT, 0], 1, 8), C("dark", 1.25, 0.72, 0, 0.58, 0, [0, OCT, 0], 1.25, 8), C("dark", r, 0.2, 0, 1.02, 0, [0, OCT, 0], 1, 8), C("steel", r + 0.03, 0.03, 0, 0.925, 0, [0, OCT, 0], 1, 8), C("dark", 1.5, 0.05, 0, 1.13, 0, U, 1, 40), T("steel", 1.5, 0.03, 0, 1.155, 0, X90)];
  for (let i = 0; i < 8; i++) {
    const q = (i * PI) / 4, s = Math.sin(q), c = Math.cos(q), en = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, k = 0): PropPart => B(role, w, h, d, x * c + z * s, y, -x * s + z * c, rx ? [Math.atan2(Math.tan(rx), c) , q, 0] : [0, q, 0], k);
    P.push(en("steel", l, 0.05, 0.06, 0, 0.21, a - 0.02), en("glow", l - 0.5, 0.02, 0.012, 0, 0.1, a + 0.004), en("yellow", l * 0.96, 0.006, 0.05, 0, 0.226, a - 0.14)); // canto y luz de peldaño
    P.push(en("metal", m - 0.06, 0.035, 0.42, 0, 1.135, b - 0.2, 0, 0.01), en("screen", m * 0.44, 0.012, 0.24, -m * 0.2, 1.156, b - 0.22), en("rubber", m * 0.3, 0.014, 0.13, m * 0.24, 1.156, b - 0.16), ...range(4).map((k) => en(k === 3 ? "red" : "steel", 0.035, 0.02, 0.035, m * 0.14 + k * 0.07, 1.16, b - 0.3)), en("rubber", m, 0.07, 0.07, 0, 1.12, b + 0.03, 0, 0.025)); // mando
    P.push(en("metal", 0.72, 0.5, 0.03, 0, 0.56, 1.27, 0, 0.01), ...range(5).map((k) => en("dark", 0.56, 0.03, 0.02, 0, 0.42 + k * 0.07, 1.29)), en("steel", 0.06, 0.62, 0.7, m * 0.5 * 0.98, 0.6, b * 0.66, 0, 0.008), en("glow", m * 0.8, 0.014, 0.02, 0, 0.905, b - 0.06));
  }
  // Pasamanos en los cuatro chaflanes (deja libres la entrada, los lados y la salida al muro de pantallas)
  for (let i = 0; i < 4; i++) { const q = PI / 4 + (i * PI) / 2, s = Math.sin(q), c = Math.cos(q), w = l - 0.5, d = a - 0.45; for (const y of [1.18, 0.78]) P.push(B("steel", w, y > 1 ? 0.05 : 0.025, y > 1 ? 0.05 : 0.025, d * s, y, d * c, [0, q, 0], 0.01)); for (const k of [-0.5, -0.17, 0.17, 0.5]) P.push(C("dark", 0.022, 0.98, d * s + k * w * c, 0.71, d * c - k * w * s, U, 1, 8)); }
  return P;
};
/** Corona técnica colgada sobre la mesa: aro doble con radios, focos, proyectores y haces de cable al techo. */
const corona = (): PropPart[] => [
  T("dark", 2.5, 0.09, 0, 0, 0, X90), T("steel", 2.1, 0.04, 0, 0.02, 0, X90), T("dark", 1.0, 0.07, 0, 0.14, 0, X90), C("dark", 0.42, 0.3, 0, 0.14, 0, U, 1, 16), C("steel", 0.3, 0.06, 0, -0.04, 0, U, 1, 20), C("glow", 0.2, 0.02, 0, -0.075, 0, U, 1, 20),
  ...range(8).flatMap((i) => { const q = (i * PI) / 4, s = Math.sin(q), c = Math.cos(q); return [B("steel", 0.05, 0.06, 2.1, s * 1.45, 0.08, c * 1.45, [0, q, 0], 0), B("dark", 0.2, 0.2, 0.34, s * 2.28, -0.13, c * 2.28, [0, q, 0], 0.02), C("glow", 0.055, 0.02, s * 2.1, -0.16, c * 2.1, [X90[0], q, 0], 1, 12), ...(i % 2 ? [] : [C("steel", 0.014, 1.2, s * 2.4, 0.66, c * 2.4, U, 1, 6)])]; }),
  ...range(5).map((i) => W((["rubber", "blue", "rubber", "red", "rubber"] as PropRole[])[i], 0.03, [0.1 * Math.cos(i), 0.25, 0.1 * Math.sin(i)], [0.25 * Math.cos(i * 1.3), 0.7, 0.25 * Math.sin(i * 1.3)], [0.5 + i * 0.05, 1.25, -0.2 + i * 0.08])),
];
/** Estructura del muro de pantallas: bastidor, juntas, peana con ventilación y focos bañadores. */
const muro = (w: number, h: number, y: number): PropPart[] => [
  B("dark", w + 0.36, h + 0.36, 0.2, 0, y, 0.1, U, 0.04), ...[-1, 1].flatMap((s) => [B("steel", 0.05, h + 0.2, 0.06, s * (w / 2 + 0.07), y, 0.22, U, 0), B("steel", w + 0.2, 0.05, 0.06, 0, y + s * (h / 2 + 0.07), 0.22, U, 0)]), ...range(Math.round(w / 1.4) + 1).map((i) => B("metal", 0.09, 0.09, 0.03, -w / 2 + (i * w) / Math.round(w / 1.4), y + h / 2 + 0.13, 0.215, U, 0.01)),
];

// ---------------------------------------------------------------- montaje
export interface SalaMando {
  mallas: THREE.Object3D[]; cajas: THREE.Box3[]; /** Mallas que no se funden (se animan o se apagan). */ sueltas: THREE.Object3D[]; suelos: THREE.Mesh[];
  /** Objeto de cada modo: `HallBloqueo` lo apaga mientras está cerrado. */ puestos: Map<string, THREE.Group>;
  /** Repinta el muro de pantallas. */ pinta(): void; anima(dt: number): void;
}
interface Datos { inv?: { progress?: { level?: number; superTokens?: number }; supersOwned?: string[]; records?: { survival?: number; defense?: number } }; camp?: CampaignState }
const datos = (): Datos => (window as unknown as { __game?: Datos }).__game ?? {};
const fotos = new Map<string, HTMLImageElement>();
/** Foto del menú de un modo; al llegar, avisa para repintar. */
function foto(n: string, lista: () => void): HTMLImageElement | null { let q = fotos.get(n); if (!q) { q = new Image(); q.decoding = "async"; q.src = `./menu/${n}.webp`; fotos.set(n, q); } if (q.complete && q.naturalWidth) return q; q.addEventListener("load", lista, { once: true }); return null; }
const F = (px: number, b = 700) => `${b} ${px}px "Barlow Condensed", "Roboto Condensed", "Arial Narrow", system-ui, sans-serif`;
const cabe = (c: CanvasRenderingContext2D, s: string, w: number, px: number, b = 700) => { while (px > 12) { c.font = F(px, b); if (c.measureText(s).width <= w) break; px -= 2; } return px; };
const parrafo = (c: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, lh: number, max: number) => { let l = "", n = 0; for (const p of s.split(" ")) { const q = l ? `${l} ${p}` : p; if (c.measureText(q).width > w && l) { c.fillText(l, x, y + n * lh); if (++n >= max) return; l = p; } else l = q; } c.fillText(l, x, y + n * lh); };
const cubre = (c: CanvasRenderingContext2D, im: HTMLImageElement, x: number, y: number, w: number, h: number) => { const k = Math.max(w / im.naturalWidth, h / im.naturalHeight), a = w / k, b = h / k; c.drawImage(im, (im.naturalWidth - a) / 2, (im.naturalHeight - b) / 2, a, b, x, y, w, h); };

/** Maqueta holográfica: manzanas de la red sobre un disco, con una torre por etapa (color según cómo va). */
function maqueta(): { malla: THREE.Mesh; mat: THREE.ShaderMaterial; colores(c: readonly number[]): void } {
  const L: THREE.BufferGeometry[] = []; let s = 77; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, torres: [number, number][] = range(STAGE_COUNT).map((i) => { const a = (i * 2 * PI) / STAGE_COUNT; return [Math.cos(a) * 1.02, Math.sin(a) * 1.02]; });
  const caja = (x: number, z: number, w: number, h: number, d: number, tipo: number) => { const g = new THREE.BoxGeometry(w, h, d).translate(x, h / 2, z).toNonIndexed(), n = g.attributes.position.count, a = new Float32Array(n * 4); for (let i = 0; i < n; i++) a.set([w, h, d, tipo], i * 4); g.setAttribute("caja", new THREE.BufferAttribute(a, 4)); L.push(g); };
  for (let i = -8; i <= 8; i++) for (let j = -8; j <= 8; j++) { const x = i * 0.165, z = j * 0.165, q = Math.hypot(x, z); if (q > 1.4 || i % 4 === 0 || j % 4 === 0 || r() < 0.16 || torres.some((o) => Math.hypot(o[0] - x, o[1] - z) < 0.17)) continue; const k = Math.max(0, 1 - q / 1.4); caja(x, z, 0.07 + r() * 0.07, 0.04 + (k * k * 0.95 + 0.12) * (0.25 + r() * 0.9), 0.07 + r() * 0.07, 0); }
  caja(0, 0, 0.17, 1.35, 0.17, 1); caja(0, 0, 0.27, 0.62, 0.27, 0); torres.forEach(([x, z], i) => caja(x, z, 0.13, 0.62, 0.13, 2 + i));
  const g = mergeGeometries(L, false)!; for (const q of L) q.dispose();
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { t: { value: 0 }, col: { value: range(12).map(() => new THREE.Color(0x24404c)) } },
    vertexShader: "attribute vec4 caja; varying vec2 vUv; varying vec4 vC; varying vec3 vP; varying vec3 vN; void main(){ vUv = uv; vC = caja; vP = position; vN = normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: /* glsl */`uniform float t; uniform vec3 col[12]; varying vec2 vUv; varying vec4 vC; varying vec3 vP; varying vec3 vN;
      void main(){ bool techo = abs(vN.y) > 0.5; vec2 m = techo ? vC.xz : vec2(abs(vN.x) > 0.5 ? vC.z : vC.x, vC.y); vec2 q = vUv * m, e = min(q, m - q); float ancho = 0.0035 + fwidth(q.x + q.y) * 0.6;
        float borde = 1.0 - smoothstep(ancho * 0.5, ancho, min(e.x, e.y)), pisos = techo ? 0.0 : step(0.62, fract(vP.y * 26.0)) * step(0.35, fract(q.x * 38.0));
        vec3 base = vC.w < 0.5 ? vec3(0.16, 0.62, 0.78) : vC.w < 1.5 ? vec3(0.95, 0.72, 0.34) : col[int(vC.w + 0.5) - 2]; float d = length(vP.xz), onda = smoothstep(0.1, 0.0, abs(d - fract(t * 0.16) * 1.8)), sube = vC.w > 1.5 ? smoothstep(0.05, 0.0, abs(vP.y - fract(t * 0.5 + vC.w * 0.13) * 0.62)) : 0.0;
        float k = borde * 0.85 + pisos * 0.16 + 0.05 + (techo ? 0.12 : 0.0) + onda * 0.45 + sube * 0.8; k *= 0.93 + 0.07 * sin(vP.y * 420.0 + t * 9.0); gl_FragColor = vec4(base * k * (vC.w > 0.5 ? 1.25 : 0.72), 1.0); }` });
  const malla = new THREE.Mesh(g, mat); malla.name = "maqueta_red"; return { malla, mat, colores: (c) => c.forEach((x, i) => (mat.uniforms.col.value as THREE.Color[])[i]?.setHex(x)) };
}

export function construyeSalaMando(lum: LumBatch, low: boolean): SalaMando {
  const mallas: THREE.Object3D[] = [], sueltas: THREE.Object3D[] = [], suelos: THREE.Mesh[] = [], cajas: THREE.Box3[] = [], puestos = new Map<string, THREE.Group>();
  const lotes = new Map<string, { role: PropRole; ac: number; l: THREE.BufferGeometry[] }>(), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), uno = new THREE.Vector3(1, 1, 1), EMITE = new Set<PropRole>(["accent", "screen", "glow", "tint"]);
  const pon = (partes: readonly PropPart[], x: number, y: number, z: number, yaw = 0, acento = 0x8fd4ea) => { M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, yaw), uno); for (const [role, g] of partsByRole(partes, roleTile, y < 0.5)) { const ac = EMITE.has(role) ? acento : 0, id = `${role}:${ac}`; g.applyMatrix4(M); (lotes.get(id) ?? lotes.set(id, { role, ac, l: [] }).get(id)!).l.push(g); } };
  const caja = (x0: number, z0: number, x1: number, z1: number, h: number) => cajas.push(new THREE.Box3(new THREE.Vector3(Math.min(x0, x1), 0, Math.min(z0, z1)), new THREE.Vector3(Math.max(x0, x1), h, Math.max(z0, z1))));
  const plano = (w: number, h: number, mat: THREE.Material, x: number, y: number, z: number, yaw: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat); m.position.set(x, y, z); m.rotation.y = yaw; m.userData.noMerge = true; return m; };

  // Paredes: los nichos en las largas y revestimiento en lo demás
  for (const s of [0, PI]) { const z = s ? Z1 : Z0, d = s ? -1 : 1; for (const x of [26.25, 28.75, 53.25, 55.75]) pon(modulo(Math.round(x)), x, 0, z, s); for (const x of [30.4, 51.6]) pon(modulo(2, 0.8), x, 0, z, s); for (let i = 0; i < 5; i++) { const x = MESA.x - 10 + i * 5; pon(costilla(), x, 0, z, s); caja(x - 0.3, z, x + 0.3, z + d * 0.7, 3); } }
  for (const z of [5.25, 7.75, 10.25, 12.75, 23.25, 25.75, 28.25, 30.75]) { pon(modulo(Math.round(z)), X1, 0, z, -PI / 2); if (z < 15.2 || z > 20.8) pon(modulo(Math.round(z) + 1), X0, 0, z, PI / 2); }
  pon(modulo(2, 1.55), X0, 0, 14.75, PI / 2); pon(modulo(2, 1.55), X0, 0, 21.25, PI / 2); pon([B("dark", 8.2, H, 0.06, 0, H / 2, 0.03, U, 0)], X1, 0, MESA.z, -PI / 2);
  pon([B("dark", 4.9, 2.7, 0.06, 0, 5.0, 0.03, U, 0), ...range(5).map((i) => B("metal", 0.9, 1.9, 0.04, -1.9 + i * 0.95, 5.1, 0.07, U, 0.01)), B("glow", 4.4, 0.02, 0.03, 0, 3.94, 0.09, U, 0)], X0, 0, MESA.z, PI / 2);

  // Nichos de los modos
  const tintas: (() => void)[] = [];
  for (const n of NICHOS) {
    const h = hueco(n.i), f = frentePared(n.i), zp = n.i < 4 ? Z0 : Z1, col = new THREE.Color(n.color).getHex(), dz = n.i < 4 ? 1 : -1; pon(nicho(), h.x, 0, zp, f, col);
    // Rótulo del dintel: siempre encendido, se lee desde la entrada
    const rot = lamina(4.2, 0.46, 1024, (c, W1, H1) => { c.fillStyle = "#0a0e11"; c.fillRect(0, 0, W1, H1); c.fillStyle = n.color; c.fillRect(0, 0, 14, H1); const s = t(n.clave).toLocaleUpperCase(getLang()); cabe(c, s, W1 - 80, 84); c.textBaseline = "middle"; c.fillStyle = "#eef4f6"; c.fillText(s, 44, H1 / 2 + 4); }); tintas.push(rot.da);
    mallas.push(plano(4.2, 0.46, new THREE.MeshBasicMaterial({ map: rot.tx, toneMapped: false, color: 0xe6e6e6 }), h.x, 3.98, zp + dz * 0.306, f));
    // Lo que se apaga: pantalla con la foto y luces de color
    const g = new THREE.Group(); g.position.set(h.x, 0, h.z); g.rotation.y = h.yaw; g.name = `nicho_${n.id}`; const luz = new THREE.Group(); luz.rotation.y = PI / 2; luz.position.x = -0.55; g.add(luz);
    let pinta = () => {}; const pan = lamina(3.68, 2.07, low ? 512 : 896, (c, W1, H1) => {
      const e = W1 / 896, im = foto(n.foto, () => pinta()); c.fillStyle = "#0b1014"; c.fillRect(0, 0, W1, H1); if (im) cubre(c, im, 0, 0, W1, H1); const v = c.createLinearGradient(0, H1 * 0.42, 0, H1); v.addColorStop(0, "rgba(5,9,12,0)"); v.addColorStop(1, "rgba(5,9,12,.94)"); c.fillStyle = v; c.fillRect(0, 0, W1, H1);
      c.fillStyle = n.color; c.fillRect(34 * e, H1 - 118 * e, 6 * e, 78 * e); c.fillStyle = "#e9eff2"; c.font = F(36 * e, 500); c.textBaseline = "alphabetic"; parrafo(c, t(n.nota), 58 * e, H1 - 88 * e, W1 - 110 * e, 41 * e, 2); c.globalAlpha = 0.09; c.fillStyle = "#000"; for (let y = 0; y < H1; y += 4) c.fillRect(0, y, W1, 1); c.globalAlpha = 1; }); pinta = pan.da; tintas.push(pan.da);
    const mp = new THREE.MeshBasicMaterial({ map: pan.tx, toneMapped: false, color: 0xe8e8e8 }); mp.userData.tenue = 0x4a545a; const p = plano(3.68, 2.07, mp, 0, 2.42, 0.168, 0); luz.add(p); for (const [role, geo] of partsByRole(nichoLuz(), roleTile, false)) { const m = new THREE.Mesh(geo, matDe(role, col)); luz.add(m); }
    // Marca del suelo: marco fino de luz delante de la consola
    const marca = [B("accent", 2.5, 0.006, 0.035, 0, 0.034, 3.3, U, 0), ...[-1, 1].map((s) => B("accent", 0.035, 0.006, 1.7, s * 1.235, 0.034, 2.45, U, 0))]; for (const [role, geo] of partsByRole(marca, roleTile, false)) luz.add(new THREE.Mesh(geo, matDe(role, col)));
    puestos.set(n.id, g); sueltas.push(g); cajas.push(new THREE.Box3(new THREE.Vector3(h.x - 1.0, 0, h.z - 0.55), new THREE.Vector3(h.x + 1.0, 1.0, h.z + 0.55))); caja(h.x - 2.3, zp, h.x + 2.3, zp + dz * 0.2, 4);
  }
  // Encima de los nichos: chapa con respiraderos y la bandeja de cables
  for (const s of [0, PI]) { const z = s ? Z1 : Z0; pon([B("dark", 21, H - 4.6, 0.08, 0, 4.7 + (H - 4.7) / 2, 0.04, U, 0), ...range(10).flatMap((i) => [B("dark", 1.96, 1.1, 0.04, -9 + i * 2, 5.45, 0.1, U, 0.012), ...(i % 3 === 1 ? louvre("dark", 9, 1.5, -9 + i * 2, 5.15, 0.07, 0.125) : bolts(0.122, 0.016, [-9.88 + i * 2, 5.0], [-8.12 + i * 2, 5.0]))]), B("steel", 20.6, 0.05, 0.3, 0, 4.8, 0.2, U, 0), B("glow", 20.4, 0.03, 0.04, 0, 4.84, 0.3, U, 0)], MESA.x, 0, z, s); }
  // Luz rasante de las cornisas sobre paredes y nichos: cintas aditivas con caída por vértice (una sola malla)
  { const P: number[] = [], K: number[] = [], cinta = (x: number, z: number, yaw: number, w: number, y0: number, y1: number, fuera: number, col: number, k: number) => { const c = new THREE.Color(col).multiplyScalar(k), dx = Math.cos(yaw), dz = -Math.sin(yaw), nx = Math.sin(yaw) * fuera, nz = Math.cos(yaw) * fuera, N = 7; const v = (u: number, j: number) => { const f = j / N, y = y0 + (y1 - y0) * f, q = (1 - f) ** 2; P.push(x + dx * u * w + nx, y, z + dz * u * w + nz); K.push(c.r * q, c.g * q, c.b * q); }; for (let j = 0; j < N; j++) for (const [u, e] of [[-0.5, 0], [-0.5, 1], [0.5, 1], [-0.5, 0], [0.5, 1], [0.5, 0]]) v(u, j + e); };
    for (const s of [0, PI]) { const z = s ? Z1 : Z0; for (let i = 0; i < 4; i++) { cinta(MESA.x - 7.5 + i * 5, z, s, 4.4, 4.6, 0.9, 0.24, 0xcfe2ee, 0.14); } cinta(MESA.x, z, s, 20.4, 4.86, 6.5, 0.16, 0xffd9a8, 0.3); for (const x of [27.5, 54.5]) { cinta(x, z, s, 5, 5.2, 1.3, 0.16, 0xffe2bd, 0.24); cinta(x, z, s, 5, 1.25, 0, 0.16, 0xffe2bd, 0.2); } }
    for (const [x, yaw] of [[X1, -PI / 2], [X0, PI / 2]] as const) for (const z of [9, 27]) { cinta(x, z, yaw, 10, 5.2, 1.3, 0.16, 0xffe2bd, 0.24); cinta(x, z, yaw, 10, 1.25, 0, 0.16, 0xffe2bd, 0.2); cinta(x, z, yaw, 10, 5.5, 6.5, 0.16, 0xffd9a8, 0.26); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(K, 3)); const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })); m.name = "banos_luz"; m.raycast = () => {}; m.userData.noMerge = m.userData.noBlock = true; sueltas.push(m); }
  // Los dos huecos libres: sala de servidores y mesa de planificación
  { const a = hueco(0), b = hueco(4); for (let i = 0; i < 5; i++) pon(rack(i), a.x - 1.68 + i * 0.84, 0, Z0 + 0.06, 0); pon([B("dark", 4.5, 4.7, 0.05, 0, 2.35, 0.03, U, 0), B("steel", 4.4, 0.08, 0.9, 0, 3.24, 0.5, U, 0), ...range(9).map((i) => B("steel", 0.03, 0.03, 0.86, -2 + i * 0.5, 3.3, 0.5, U, 0)), ...range(6).map((i) => C(i % 2 ? "rubber" : "blue", 0.03, 4.3, 0, 3.34, 0.2 + i * 0.1, Z90, 1, 6)), B("metal", 4.5, 0.6, 0.1, 0, 3.98, 0.08, U, 0.02), ...louvre("dark", 8, 4.1, 0, 3.76, 0.065, 0.14)], a.x, 0, Z0, 0); caja(a.x - 2.2, Z0, a.x + 2.2, Z0 + 1, 2.4);
    pon([B("dark", 4.5, 4.7, 0.05, 0, 2.35, 0.03, U, 0), B("wood", 3.7, 1.9, 0.04, 0, 2.3, 0.08, U, 0), ...[-1, 1].flatMap((s) => [B("steel", 0.05, 1.96, 0.06, s * 1.87, 2.3, 0.09, U, 0), B("steel", 3.78, 0.05, 0.06, 0, 2.3 + s * 0.97, 0.09, U, 0)]), B("steel", 1.6, 0.03, 0.12, 0.6, 1.36, 0.15, U, 0), ...range(5).map((i) => C((["red", "blue", "dark", "yellow", "white"] as PropRole[])[i], 0.012, 0.13, 0.1 + i * 0.12, 1.39, 0.16, Z90, 1, 8)),
      B("metal", 4.4, 0.06, 0.62, 0, 0.9, 0.36, U, 0.015), ...range(4).flatMap((i) => [B("metal", 1.06, 0.84, 0.56, -1.65 + i * 1.1, 0.45, 0.33, U, 0.012), B("dark", 0.98, 0.36, 0.015, -1.65 + i * 1.1, 0.62, 0.615, U, 0.006), B("dark", 0.98, 0.36, 0.015, -1.65 + i * 1.1, 0.23, 0.615, U, 0.006), B("steel", 0.26, 0.02, 0.03, -1.65 + i * 1.1, 0.72, 0.63, U, 0), B("steel", 0.26, 0.02, 0.03, -1.65 + i * 1.1, 0.33, 0.63, U, 0)]),
      B("dark", 0.5, 0.36, 0.34, -1.6, 1.11, 0.34, U, 0.03), B("glow", 0.1, 0.02, 0.01, -1.5, 1.2, 0.515, U, 0), C("glass", 0.07, 0.15, -1.6, 1.02, 0.52, U, 1, 14), ...range(3).map((i) => C("white", 0.04, 0.09, -1.15 + i * 0.11, 0.975, 0.4, U, 0.9, 12)), B("olive", 0.62, 0.24, 0.4, 1.5, 1.05, 0.34, [0, 0.12, 0], 0.02), ...range(7).map((i) => B((["blue", "red", "olive", "paper"] as PropRole[])[i % 4], 0.055, 0.3, 0.23, 0.2 + i * 0.062, 1.08, 0.3, [0, 0, i === 6 ? -0.16 : 0], 0))], b.x, 0, Z1, PI); caja(b.x - 2.25, Z1, b.x + 2.25, Z1 - 0.7, 1);
    const tabl = lamina(3.6, 1.82, 1024, (c, W1, H1) => { c.fillStyle = "#c9b48c"; c.fillRect(0, 0, W1, H1); let s = 5; const r = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 5000; i++) { c.fillStyle = r() < 0.5 ? "rgba(70,50,25,.16)" : "rgba(255,240,210,.14)"; c.fillRect(r() * W1, r() * H1, 3, 2); }
      const hoja = (x: number, y: number, w: number, h1: number, a1: number, f1: () => void, fon = "#e9e5da") => { c.save(); c.translate(x, y); c.rotate(a1); c.shadowColor = "rgba(0,0,0,.45)"; c.shadowBlur = 9; c.shadowOffsetY = 4; c.fillStyle = fon; c.fillRect(0, 0, w, h1); c.shadowColor = "transparent"; f1(); c.fillStyle = "#b5322a"; c.beginPath(); c.arc(w / 2, 9, 6, 0, 7); c.fill(); c.restore(); };
      hoja(300, 40, 430, 330, -0.012, () => { c.fillStyle = "#1d3444"; c.fillRect(10, 20, 410, 300); c.strokeStyle = "rgba(190,225,240,.75)"; c.lineWidth = 2; for (const [x, y, w, h1] of [[40, 50, 120, 90], [160, 50, 90, 90], [250, 50, 140, 60], [40, 140, 70, 150], [110, 170, 140, 120], [250, 110, 140, 100], [250, 210, 140, 80]]) c.strokeRect(x, y, w, h1); c.strokeStyle = "#ff6a4a"; c.lineWidth = 4; c.setLineDash([12, 8]); c.beginPath(); c.moveTo(75, 280); c.lineTo(75, 95); c.lineTo(205, 95); c.lineTo(205, 230); c.lineTo(320, 250); c.stroke(); c.setLineDash([]); c.beginPath(); c.arc(320, 250, 16, 0, 7); c.stroke(); });
      hoja(40, 60, 210, 140, -0.05, () => { const im = foto("raid-nave", () => tabl.da()); if (im) cubre(c, im, 10, 18, 190, 108); }); hoja(60, 240, 200, 135, 0.04, () => { const im = foto("raid-comisaria", () => tabl.da()); if (im) cubre(c, im, 10, 18, 180, 104); }); hoja(770, 50, 210, 140, 0.03, () => { const im = foto("asalto-puerto", () => tabl.da()); if (im) cubre(c, im, 10, 18, 190, 108); });
      for (const [x, y, f1] of [[780, 230, "#f3d35a"], [890, 250, "#8fd0e0"], [800, 340, "#f0a0a0"], [905, 365, "#f3d35a"], [320, 400, "#e9e5da"], [480, 410, "#f3d35a"]] as const) hoja(x, y, 92, 86, (x % 7) * 0.02 - 0.06, () => { c.fillStyle = "rgba(30,30,40,.7)"; for (let i = 0; i < 4; i++) c.fillRect(12, 24 + i * 14, 40 + ((x + i * 17) % 28), 4); }, f1);
      c.strokeStyle = "#b5322a"; c.lineWidth = 2; c.beginPath(); c.moveTo(145, 70); c.lineTo(515, 52); c.lineTo(875, 60); c.moveTo(160, 250); c.lineTo(515, 52); c.lineTo(826, 240); c.stroke(); }); mallas.push(plano(3.6, 1.82, new THREE.MeshStandardMaterial({ map: tabl.tx, roughness: 0.9, emissive: 0xffffff, emissiveMap: tabl.tx, emissiveIntensity: 0.16 }), b.x, 2.3, Z1 - 0.105, PI)); }

  // Mesa, corona y puestos de los operadores
  pon(mesa(), MESA.x, 0, MESA.z); pon(corona(), MESA.x, 5.2, MESA.z); { const q = 4.7 * Math.cos(OCT); for (const [a, b] of [[q, 1.8], [3.9, 3.0], [3.0, 3.9], [1.8, q]]) caja(MESA.x - a, MESA.z - b, MESA.x + a, MESA.z + b, 0.22); for (const [a, b] of [[1.95, 0.9], [1.5, 1.5], [0.9, 1.95]]) caja(MESA.x - a, MESA.z - b, MESA.x + a, MESA.z + b, 1.15); }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) for (const [a, b] of [[2.15, 3.55], [2.85, 2.85], [3.55, 2.15]]) caja(MESA.x + sx * a - 0.36, MESA.z + sz * b - 0.36, MESA.x + sx * a + 0.36, MESA.z + sz * b + 0.36, 1.2);
  const ops: [number, number, number, number][] = [[49.4, 11.2, 4.2, 2], [49.4, 24.8, 4.2, 2], [53.3, 18, 6.0, 3]];
  for (const [i, [x, z, l, n]] of ops.entries()) { pon(puestoOp(l, n, i), x, 0, z, -PI / 2, i === 2 ? 0xf2b45a : 0x8fd4ea); caja(x - 0.46, z - l / 2, x + 0.46, z + l / 2, 1.35); for (let k = 0; k < n; k++) { const zz = z - l / 2 + ((k + 0.5) * l) / n; pon(silla(), x - 0.95, 0, zz + (k % 2 ? 0.12 : -0.08), -PI / 2 + (((k * 5 + i * 3) % 5) - 2) * 0.17); caja(x - 1.2, zz - 0.26, x - 0.7, zz + 0.26, 1); } }

  // Muro de pantallas
  const cx = X1 - 0.08; pon(muro(8.6, 4.0, 3.35), cx, 0, MESA.z, -PI / 2); pon([B("metal", 9.2, 0.9, 0.5, 0, 0.45, 0.25, U, 0.02), ...range(6).flatMap((i) => louvre("dark", 8, 1.2, -3.75 + i * 1.5, 0.22, 0.065, 0.51)), B("steel", 9.3, 0.04, 0.56, 0, 0.92, 0.28, U, 0), B("accent", 9.0, 0.02, 0.02, 0, 0.98, 0.5, U, 0)], cx, 0, MESA.z, -PI / 2, 0xf2b45a); caja(cx, MESA.z - 4.6, cx - 0.6, MESA.z + 4.6, 6);
  const lado = (s: number) => ({ x: X1 - 0.85, z: MESA.z + s * 7.15, yaw: -PI / 2 + s * 0.36 }); for (const s of [-1, 1]) { const q = lado(s); pon([...muro(4.4, 2.9, 3.5), B("steel", 0.12, 2.0, 0.12, -1.6, 1.0, 0, U, 0.01), B("steel", 0.12, 2.0, 0.12, 1.6, 1.0, 0, U, 0.01), B("dark", 0.5, 0.04, 0.5, -1.6, 0.02, 0, U, 0), B("dark", 0.5, 0.04, 0.5, 1.6, 0.02, 0, U, 0)], q.x, 0, q.z, q.yaw); caja(X1, q.z - 2.2, X1 - 1.7, q.z + 2.2, 5); }
  const panel = (c: CanvasRenderingContext2D, W1: number, H1: number, titulo: string) => { c.fillStyle = "#080d11"; c.fillRect(0, 0, W1, H1); c.strokeStyle = "rgba(143,212,234,.05)"; c.lineWidth = 1; for (let x = 0; x < W1; x += 48) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, H1); c.stroke(); } for (let y = 0; y < H1; y += 48) { c.beginPath(); c.moveTo(0, y); c.lineTo(W1, y); c.stroke(); } c.textBaseline = "alphabetic"; c.textAlign = "left"; c.fillStyle = "#e9eff2"; cabe(c, titulo, W1 - 60, 50); c.fillText(titulo, 30, 60); c.fillStyle = "#f2b45a"; c.fillRect(30, 76, 90, 5); };
  const centro = lamina(8.6, 4.0, 1376, (c, W1, H1) => {
    const d = datos().camp; panel(c, W1, H1, t("sala.content.into").toLocaleUpperCase(getLang())); const n = STAGE_COUNT, por = Math.ceil(n / 2), w = (W1 - 60 - (por - 1) * 16) / por, h1 = (H1 - 130) / 2 - 12;
    for (let e = 1; e <= n; e++) { const x = 30 + ((e - 1) % por) * (w + 16), y = 108 + Math.floor((e - 1) / por) * (h1 + 16), cerrada = !d || !isUnlocked(d, `e${e}-l1`), hecha = !!d && stageDone(d, e), pronto = stageComingSoon(e), im = pronto ? null : foto(`etapa-${STAGES[e - 1].theme}`, () => centro.da());
      c.fillStyle = "#10181d"; c.fillRect(x, y, w, h1); if (im) { c.globalAlpha = cerrada ? 0.13 : 0.62; cubre(c, im, x, y, w, h1); c.globalAlpha = 1; } const v = c.createLinearGradient(0, y, 0, y + h1); v.addColorStop(0, "rgba(6,10,13,.15)"); v.addColorStop(1, "rgba(6,10,13,.92)"); c.fillStyle = v; c.fillRect(x, y, w, h1);
      c.fillStyle = hecha ? "#7fe0a0" : cerrada ? "#5b6a72" : "#f2b45a"; c.fillRect(x, y, w, 6); c.font = F(74); c.fillStyle = cerrada ? "#6d7c84" : "#f4f8fa"; c.fillText(String(e), x + 18, y + 74); const ti = t(`cp.st.e${e}`); cabe(c, ti, w - 36, 34, 600); c.fillText(ti, x + 18, y + h1 - 52);
      c.font = F(26, 500); c.fillStyle = hecha ? "#7fe0a0" : cerrada ? "#6d7c84" : "#ffd08a"; c.fillText(pronto ? "—" : cerrada ? t("sala.content.locked") : hecha ? "✓" : t("sala.content.challenges", { n: stageChallenges(d!, e) }), x + 18, y + h1 - 18); } });
  const fila = (c: CanvasRenderingContext2D, W1: number, y: number, k: string, v: string, col: string) => { c.fillStyle = "#93a4ad"; cabe(c, k, W1 * 0.62, 38, 500); c.fillText(k, 30, y); c.fillStyle = col; c.textAlign = "right"; c.font = F(56); c.fillText(v, W1 - 30, y + 4); c.textAlign = "left"; c.fillStyle = "rgba(143,212,234,.16)"; c.fillRect(30, y + 20, W1 - 60, 2); };
  const corta = (s: string) => { const [k, ...v] = s.split(":"); return [k.trim(), v.join(":").trim()] as const; };
  const izq = lamina(4.4, 2.9, 768, (c, W1, H1) => { const i = datos().inv, r = i?.records; panel(c, W1, H1, t("sala.content.records").toLocaleUpperCase(getLang())); ([["survival", { n: r?.survival || "—" }, "#ff7a8a"], ["defense", { n: r?.defense || "—" }, "#f2c040"], ["level", { n: i?.progress?.level ?? 1 }, "#f4f8fa"], ["supers", { n: i?.supersOwned?.length ?? 0, of: SUPER_IDS.length }, "#c39aff"], ["tokens", { n: i?.progress?.superTokens ?? 0 }, "#7fe0a0"]] as const).forEach(([k, p, col], q) => { const [a, b] = corta(t(`sala.content.${k}`, p)); fila(c, W1, 150 + q * 76, a, b, col); }); });
  // El de la derecha es la telemetría de la sala: gráficas que corren (un dibujo por segundo, y solo con alguien dentro)
  let reloj = 0, seg = 0; const der = lamina(4.4, 2.9, 512, (c, W1, H1) => { c.fillStyle = "#080d11"; c.fillRect(0, 0, W1, H1); const d = new Date(); c.textBaseline = "alphabetic"; c.fillStyle = "#e9eff2"; c.font = F(76); c.fillText(`${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`, 22, 78); c.fillStyle = "#93a4ad"; const f1 = d.toLocaleDateString(getLang() === "es" ? "es-ES" : "en-GB", { weekday: "short", day: "numeric", month: "short" }); cabe(c, f1, 210, 30, 500); c.textAlign = "right"; c.fillText(f1, W1 - 22, 74); c.textAlign = "left";
    for (const [k, col] of ["#8fd4ea", "#f2b45a", "#7fe0a0"].entries()) { const y = 104 + k * 76; c.fillStyle = "#0e161b"; c.fillRect(22, y, W1 - 44, 64); c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); for (let x = 0; x <= 60; x++) { const q = x + seg, v = 0.5 + 0.26 * Math.sin(q * 0.21 + k * 2) + 0.15 * Math.sin(q * 0.83 + k) + 0.08 * Math.sin(q * 2.1); const X = 22 + (x / 60) * (W1 - 44), Yy = y + 60 - v * 54; if (x) c.lineTo(X, Yy); else c.moveTo(X, Yy); } c.stroke(); c.lineTo(W1 - 22, y + 64); c.lineTo(22, y + 64); c.globalAlpha = 0.14; c.fillStyle = col; c.fill(); c.globalAlpha = 1; } });
  const pantalla = (tx: THREE.Texture) => new THREE.MeshBasicMaterial({ map: tx, toneMapped: false, color: 0xe0e0e0 }); mallas.push(plano(8.6, 4.0, pantalla(centro.tx), cx - 0.206, 3.35, MESA.z, -PI / 2)); for (const s of [-1, 1]) { const q = lado(s); mallas.push(plano(4.4, 2.9, pantalla((s < 0 ? izq : der).tx), q.x + Math.sin(q.yaw) * 0.206, 3.5, q.z + Math.cos(q.yaw) * 0.206, q.yaw)); }

  // Techo: vigas, bandejas, conductos y paneles acústicos colgados
  for (const x of [29, 35, 47, 53]) pon([...[-0.2, 0.2].map((y) => B("dark", 0.2, 0.05, 27.8, 0, y, 0, U, 0)), B("dark", 0.05, 0.4, 27.8, 0, 0, 0, U, 0), ...range(14).map((i) => B("metal", 0.19, 0.34, 0.02, 0, 0, -13 + i * 2, U, 0))], x, H - 0.24, MESA.z);
  for (const s of [-1, 1]) { const z = MESA.z + s * 9.6; pon([C("metal", 0.3, 31.6, 0, 0, 0, Z90, 1, 16), ...range(15).map((i) => T("steel", 0.305, 0.022, -15 + i * 2.14, 0, 0, [0, PI / 2, 0])), ...range(8).map((i) => B("dark", 0.03, 0.5, 0.03, -14 + i * 4, 0.45, 0, U, 0)), ...range(6).map((i) => B("dark", 0.5, 0.06, 0.3, -12.5 + i * 5, -0.31, 0, U, 0.01))], MESA.x, H - 0.95, z);
    pon([...[-1, 1].map((q) => B("steel", 31.4, 0.09, 0.02, 0, 0, q * 0.22, U, 0)), ...range(40).map((i) => B("steel", 0.03, 0.012, 0.44, -15.4 + i * 0.79, -0.035, 0, U, 0)), ...(["rubber", "blue", "red", "rubber", "yellow"] as PropRole[]).map((r, i) => C(r, 0.03, 31.4, 0, 0, -0.14 + i * 0.07, Z90, 1, 6))], MESA.x, H - 0.75, MESA.z + s * 6.6); }
  for (const x of [32, 38, 44, 50]) for (const z of [8.2, 13, 23, 27.8]) pon(range(5).map((i) => B("cloth", 1.3, 0.34, 0.05, 0, 0, -0.9 + i * 0.45, U, 0)).concat([C("steel", 0.008, 0.9, -0.5, 0.6, 0, U, 1, 5), C("steel", 0.008, 0.9, 0.5, 0.6, 0, U, 1, 5)]), x, H - 1.35, z);

  // Luminarias: líneas sobre los pasillos, bañadores en los nichos y bañador cálido en los operadores
  const todo = [{ s0: X0 + 0.4, s1: X1 - 0.4, t0: Z0 + 0.4, t1: Z1 - 0.4 }], una = (kind: Parameters<LumBatch["put"]>[0], opt: Parameters<LumBatch["put"]>[1], x: number, y: number, z: number, yaw: number, tint: number, k: number, ch: number) => { const o = { tint, k }, { at, half } = lum.put(kind, { ...opt, low }, x, y, z, yaw, o); if (ch) lum.pool(at, half, Math.abs(Math.sin(yaw)) < 0.5, 0.036, todo, ch, o); };
  for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) una("bar", { L: 3.6 }, MESA.x - 7.5 + i * 5, 5.0, MESA.z + s * 11.2, 0, 0xeaf2f8, 1, 26); for (const x of [29.5, 52.5]) una("bar", { L: 3 }, x, 5.0, MESA.z + s * 5.2, PI / 2, 0xffe6c4, 1, 22); }
  for (const x of [27.4, 32.6]) una("louver", { L: 2.6 }, x, 5.1, MESA.z, PI / 2, 0xeaf2f8, 1, 22); for (const h1 of [2.1, 1.7, 1.4]) lum.pool(new THREE.Vector3(MESA.x, h1 + 1.6, MESA.z), 1.6, true, 0.04, todo, 24, { tint: 0xbfe6f4, k: 1 });

  // Suelo: goma técnica oscura con juntas, pasillo de acceso y líneas que llevan a la mesa y a los nichos
  const liso = (color: number, rough: number, metal: number, pbr: PbrSurface) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); m.userData.envBoost = 0.25; tagPbr(m, pbr, [1, 1]); return m; };
  const piso = (x0: number, x1: number, z0: number, z1: number, mat: THREE.MeshStandardMaterial, y: number, tile: number, son: string) => { const w = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * d) / tile); const m = new THREE.Mesh(g, mat); m.rotation.x = -PI / 2; m.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); m.receiveShadow = true; m.userData.surface = son; m.userData.noMerge = true; suelos.push(m); mallas.push(m); };
  piso(X0, X1, Z0, Z1, liso(0x474e56, 0.6, 0, "hormigonLiso"), 0.012, 2, "hormigon"); piso(X0 + 0.1, MESA.x - 4.4, 16.2, 19.8, liso(0x2b3138, 0.95, 0, "goma"), 0.02, 0.6, "goma"); for (const s of [-1, 1]) piso(47, 54.4, MESA.z + (s < 0 ? -9.4 : 4.4), MESA.z + (s < 0 ? -4.4 : 9.4), liso(0x2b3138, 0.95, 0, "goma"), 0.02, 0.6, "goma");
  { const J: PropPart[] = []; for (let x = 27; x < X1; x += 2) J.push(B("dark", 0.018, 0.004, 28, x - MESA.x, 0.0145, 0, U, 0)); for (let z = Z0 + 2; z < Z1; z += 2) J.push(B("dark", 32, 0.004, 0.018, 0, 0.0145, z - MESA.z, U, 0)); pon(J, MESA.x, 0, MESA.z);
    pon([...[-1, 1].flatMap((s) => [B("steel", 11.4, 0.012, 0.07, -10.1, 0.024, s * 1.83, U, 0), B("glow", 11.3, 0.008, 0.025, -10.1, 0.031, s * 1.72, U, 0)])], MESA.x, 0, MESA.z); }

  // Holograma, haz y tablero de la mesa
  const red = maqueta(); red.malla.position.set(MESA.x, 1.17, MESA.z); sueltas.push(red.malla);
  const haz = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 1.45, 3.7, 40, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: "varying vec2 v; void main(){ v = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "varying vec2 v; void main(){ float k = pow(1.0 - v.y, 3.0) * 0.16 + pow(v.y, 5.0) * 0.05; gl_FragColor = vec4(vec3(0.35, 0.75, 0.9) * k, 1.0); }" })); haz.position.set(MESA.x, 3.02, MESA.z); sueltas.push(haz);
  const disco = lamina(2.9, 2.9, 512, (c, W1) => { const q = W1 / 2; c.translate(q, q); c.fillStyle = "#07161d"; c.beginPath(); c.arc(0, 0, q, 0, 7); c.fill(); c.strokeStyle = "rgba(120,215,240,.5)"; for (const r of [0.32, 0.58, 0.8, 0.96]) { c.lineWidth = r > 0.9 ? 4 : 1.5; c.beginPath(); c.arc(0, 0, r * q, 0, 7); c.stroke(); } c.lineWidth = 2; for (let i = 0; i < 72; i++) { const a = (i * PI) / 36, r0 = i % 6 ? 0.9 : 0.84; c.beginPath(); c.moveTo(Math.cos(a) * r0 * q, Math.sin(a) * r0 * q); c.lineTo(Math.cos(a) * 0.95 * q, Math.sin(a) * 0.95 * q); c.stroke(); } c.setTransform(1, 0, 0, 1, 0, 0); });
  { const m = new THREE.Mesh(new THREE.CircleGeometry(1.46, 48), new THREE.MeshBasicMaterial({ map: disco.tx, toneMapped: false })); m.rotation.x = -PI / 2; m.position.set(MESA.x, 1.162, MESA.z); m.userData.noMerge = true; mallas.push(m); }
  // Atril de Into the ProcNet en el lado de la entrada
  { const g = new THREE.Group(); g.position.set(MESA.x - 2.45, 0, MESA.z); g.rotation.y = -PI / 2; g.name = "atril_procnet"; for (const [role, geo] of partsByRole([B("dark", 0.5, 0.05, 0.5, 0, 0.25, 0, U, 0.01), B("dark", 0.16, 0.9, 0.12, 0, 0.7, -0.05, U, 0.015), B("dark", 1.7, 0.72, 0.07, 0, 1.36, 0, [-0.5, 0, 0], 0.03), B("steel", 1.72, 0.03, 0.05, 0, 1.05, 0.18, U, 0), ...[-1, 1].map((s) => B("accent", 0.02, 0.6, 0.012, s * 0.83, 1.375, 0.037, [-0.5, 0, 0], 0))], roleTile, false)) g.add(new THREE.Mesh(geo, matDe(role, EMITE.has(role) ? 0xa684ff : 0)));
    const at = lamina(1.56, 0.6, 768, (c, W1, H1) => { const im = foto("nivel-1", () => at.da()); c.fillStyle = "#0b0a14"; c.fillRect(0, 0, W1, H1); if (im) { c.globalAlpha = 0.5; cubre(c, im, 0, 0, W1, H1); c.globalAlpha = 1; } const v = c.createLinearGradient(0, 0, W1, 0); v.addColorStop(0, "rgba(10,8,20,.95)"); v.addColorStop(1, "rgba(10,8,20,.2)"); c.fillStyle = v; c.fillRect(0, 0, W1, H1); c.fillStyle = "#a684ff"; c.fillRect(34, 70, 7, H1 - 140); c.fillStyle = "#f3f0ff"; c.textBaseline = "middle"; const s = t("sign.hack").toLocaleUpperCase(getLang()); cabe(c, s, W1 - 110, 92); c.fillText(s, 66, H1 / 2 + 3); }); tintas.push(at.da);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(1.56, 0.6), new THREE.MeshBasicMaterial({ map: at.tx, toneMapped: false })); m.rotation.x = -0.5; m.position.set(0, 1.36 + Math.sin(0.5) * 0.037, Math.cos(0.5) * 0.037); g.add(m); sueltas.push(g); puestos.set("hack", g); caja(MESA.x - 2.85, MESA.z - 0.85, MESA.x - 2.1, MESA.z + 0.85, 1.6); }

  for (const { role, ac, l } of lotes.values()) { const m = new THREE.Mesh(mergeGeometries(l, false)!, matDe(role, ac)); for (const g of l) g.dispose(); m.name = `mando_${role}`; m.castShadow = !low && !EMITE.has(role) && role !== "glass"; m.receiveShadow = true; m.userData.noMerge = true; mallas.push(m); }
  const colores = () => { const d = datos().camp; red.colores(range(STAGE_COUNT).map((i) => (!d || !isUnlocked(d, `e${i + 1}-l1`) ? 0x2c4652 : stageDone(d, i + 1) ? 0x5fe08a : 0xffb347))); };
  onLang(() => { for (const f of tintas) f(); centro.da(); izq.da(); });
  return { mallas, cajas, sueltas, suelos, puestos, pinta: () => { centro.da(); izq.da(); colores(); }, anima: (dt) => { reloj += dt; red.mat.uniforms.t.value = reloj; red.malla.rotation.y += dt * 0.06; if (Math.floor(reloj) !== seg) { seg = Math.floor(reloj); der.da(); } } };
}
