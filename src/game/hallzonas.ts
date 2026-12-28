// Decorado del hall por zonas (el plano, en hallplano.ts): armería, forja, estar, ascensor, intendencia, operaciones y entrada.
// Cada una con su suelo, sus paredes, su techo y sus cosas. Todo el atrezo de una parte de la nave se funde por material, así que
// cuesta unas pocas llamadas de dibujo; la luz es de las luminarias del hall (lummesh.ts), sin ninguna luz real nueva.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { onLang, t } from "../i18n";
import { cajasFijas, FIJOS, loteDe, type LoteId, PANELES, PUESTOS, TECHOS, ZONAS, type Fijo, type PiezaHall, type ZonaId, SUELOS_ZONA, ZONAS_NOMBRE } from "./hallplano";
import { CAMPANAS, carretilla, portico, remolque, robotEnPortico, techoNave, vidrios } from "./hallcentro";
import type { LumBatch } from "./lummesh";
import { pieza } from "./lugar/piezas";
import { tagPbr, type PbrSurface } from "./pbrmaterials";
import { PROP_DEFS, type PropKind, type PropPart, type PropRole } from "./props/catalog";
import { B, bolts, C, louvre, put, range, T, W, X90, Z90 } from "./props/detail";
import { newRoleMat, roleTile } from "./props/mesh";
import { partsByRole } from "./props/shapes";
import { HALL } from "./sitios";

const { BACK, H } = HALL, U = undefined;
const prop = (id: PropKind, v = 0) => { const d = PROP_DEFS[id]; return v && d.alt ? d.alt : d.parts; };

// ---------------------------------------------------------------- piezas propias (frente a +Z, suelo en y = 0)
/** Fusil en su armero, de pie y visto de lado: culata, armazón, cargador, guardamanos, cañón y mira. */
const fusil = (x: number, v: number): PropPart[] => {
  const s: PropRole = v % 3 === 1 ? "olive" : v % 3 === 2 ? "warm" : "dark", o = v % 2 ? 0.05 : 0;
  return [
    B(s, 0.045, 0.27, 0.13, x, 0.3, 0.02, [0.06, 0, 0], 0.012), B("rubber", 0.048, 0.02, 0.135, x, 0.16, 0.012), B("dark", 0.05, 0.32, 0.075, x, 0.59, 0.03, U, 0.012), B("steel", 0.052, 0.07, 0.05, x, 0.64, 0.045, U, 0),
    B("dark", 0.03, 0.05, 0.17, x, 0.55, 0.13, [0.28, 0, 0], 0.008), B("rubber", 0.034, 0.045, 0.12, x, 0.43, 0.115, [0.35, 0, 0], 0.008), B(s, 0.052, 0.3 + o, 0.065, x, 0.9 + o / 2, 0.03, U, 0.012), ...range(4).map((i) => B("dark", 0.054, 0.012, 0.045, x, 0.8 + i * 0.06, 0.03, U, 0)),
    C("steel", 0.011, 0.42, x, 1.2 + o, 0.025, U, 1, 8), C("dark", 0.018, 0.09, x, 1.43 + o, 0.025, U, 1, 8), ...(v % 2 ? [C("dark", 0.024, 0.15, x, 0.66, -0.055, U, 1, 10), C("dark", 0.03, 0.05, x, 0.74, -0.055, U, 1, 10)] : [B("dark", 0.035, 0.08, 0.05, x, 0.7, -0.04, U, 0.008)]),
  ];
};
const armeroFijo = (v: number): PropPart[] => [
  B("metal", 1.9, 0.1, 0.4, 0, 0.05, 0), B("dark", 1.86, 1.75, 0.03, 0, 1.0, -0.18, U, 0), ...[-0.93, 0.93].map((x) => B("metal", 0.05, 1.9, 0.38, x, 1.0, 0)), B("metal", 1.9, 0.06, 0.4, 0, 1.94, 0), B("rubber", 1.76, 0.03, 0.26, 0, 0.12, 0.02, U, 0),
  B("steel", 1.8, 0.05, 0.05, 0, 1.12, -0.06, U, 0), B("rubber", 1.8, 0.02, 0.055, 0, 1.15, -0.06, U, 0), ...range(7).map((i) => fusil(-0.72 + i * 0.24, i + v * 2)).flat(), ...range(8).map((i) => B("rubber", 0.02, 0.05, 0.1, -0.84 + i * 0.24, 1.12, 0, U, 0)),
  C("steel", 0.012, 1.8, 0, 1.0, 0.14, Z90, 1, 8), B("steel", 0.07, 0.1, 0.05, 0.84, 1.0, 0.15), B("yellow", 0.05, 0.06, 0.03, 0.84, 0.91, 0.16), ...range(7).map((i) => B("paper", 0.1, 0.035, 0.004, -0.72 + i * 0.24, 1.94, 0.203, U, 0)), B("glow", 1.7, 0.015, 0.03, 0, 1.9, 0.12, U, 0),
];
const cargador = (x: number, y: number, z: number, r = 0): PropPart => B("dark", 0.07, 0.03, 0.2, x, y, z, [0, r, 0], 0.006);
/** Mostrador de cristal: cajonera a un lado, bandejas de espuma con género dentro y tablero de goma a un extremo. */
const vitrina = (v: number): PropPart[] => [
  B("dark", 3.1, 0.1, 0.72, 0, 0.05, 0), B("metal", 3.2, 0.52, 0.8, 0, 0.36, 0, U, 0.015), ...range(4).flatMap((i) => [B("metal", 0.74, 0.21, 0.02, -1.17 + i * 0.78, 0.49, 0.405, U, 0.006), B("metal", 0.74, 0.21, 0.02, -1.17 + i * 0.78, 0.25, 0.405, U, 0.006), B("steel", 0.22, 0.02, 0.03, -1.17 + i * 0.78, 0.54, 0.425, U, 0), B("steel", 0.22, 0.02, 0.03, -1.17 + i * 0.78, 0.3, 0.425, U, 0), B("paper", 0.12, 0.04, 0.004, -1.38 + i * 0.78, 0.45, 0.417, U, 0)]),
  B("rubber", 2.36, 0.03, 0.74, -0.38, 0.635, 0, U, 0), ...[-1.57, 0.81].flatMap((x) => [-0.37, 0.37].map((z) => B("steel", 0.03, 0.42, 0.03, x, 0.83, z, U, 0))), ...[-0.37, 0.37].map((z) => B("steel", 2.4, 0.025, 0.03, -0.38, 1.035, z, U, 0)), ...[-1.57, 0.81].map((x) => B("steel", 0.03, 0.025, 0.76, x, 1.035, 0, U, 0)),
  B("glass", 2.36, 0.012, 0.74, -0.38, 1.04, 0, U, 0), B("glass", 2.36, 0.38, 0.01, -0.38, 0.84, 0.375, U, 0), B("glow", 2.3, 0.012, 0.02, -0.38, 1.018, -0.35, U, 0),
  ...(v ? [
    ...range(5).flatMap((i) => [C("dark", 0.024, 0.2, -1.4 + i * 0.2, 0.69, 0.18, X90, 1, 10), C("steel", 0.026, 0.02, -1.4 + i * 0.2, 0.69, 0.29, X90, 1, 10)]), ...range(4).flatMap((i) => [C("dark", 0.03, 0.17, -0.15 + i * 0.24, 0.72, 0.08, X90, 1, 12), C("dark", 0.04, 0.05, -0.15 + i * 0.24, 0.72, 0.18, X90, 1, 12), B("steel", 0.05, 0.035, 0.09, -0.15 + i * 0.24, 0.672, 0.06, U, 0)]),
    ...range(6).map((i) => cargador(-1.42 + i * 0.13, 0.67, -0.16, 0.05)), ...range(5).map((i) => B("paper", 0.16, 0.055, 0.1, -0.35 + i * 0.22, 0.68, -0.2, [0, 0.1 * (i - 2), 0], 0.004)),
  ] : [
    ...range(3).flatMap((i) => put([B("dark", 0.03, 0.035, 0.2, 0, 0.69, 0), B("steel", 0.026, 0.02, 0.19, 0, 0.715, 0.005, U, 0), B("rubber", 0.028, 0.03, 0.1, 0.055, 0.68, -0.075, [0, 1.35, 0], 0.006)], -1.3 + i * 0.42, 0, 0.12, 1.4)), ...range(8).map((i) => cargador(-1.42 + i * 0.12, 0.67, -0.18, 0)),
    B("olive", 0.42, 0.1, 0.3, 0.3, 0.7, 0.12, [0, 0.2, 0], 0.02), ...range(4).map((i) => C("yellow", 0.02, 0.06, -0.12 + i * 0.06, 0.68, 0.22, U, 1, 8)), ...range(6).map((i) => B(i % 2 ? "red" : "paper", 0.12, 0.05, 0.08, -0.2 + (i % 3) * 0.14, 0.675, -0.1 - Math.floor(i / 3) * 0.11, U, 0.004)),
  ]),
  B("wood", 0.78, 0.04, 0.84, 1.21, 0.99, 0, U, 0.008), B("metal", 0.72, 0.36, 0.74, 1.21, 0.8, 0, U, 0.01), B("rubber", 0.6, 0.01, 0.5, 1.2, 1.015, 0.08, U, 0),
  ...(v ? [B("dark", 0.3, 0.05, 0.26, 1.2, 1.04, 0.05), B("steel", 0.26, 0.012, 0.22, 1.2, 1.072, 0.05, U, 0), B("screen", 0.12, 0.04, 0.005, 1.2, 1.04, 0.182, U, 0), B("olive", 0.2, 0.1, 0.13, 1.21, 1.128, 0.05, [0, 0.3, 0], 0.01)] : [B("dark", 0.36, 0.25, 0.03, 1.22, 1.2, -0.2, [-0.15, 0.15, 0]), B("screen", 0.32, 0.2, 0.005, 1.225, 1.202, -0.183, [-0.15, 0.15, 0], 0), B("dark", 0.14, 0.03, 0.14, 1.22, 1.02, -0.24), B("paper", 0.2, 0.012, 0.28, 1.12, 1.022, 0.14, [0, 0.25, 0], 0), C("steel", 0.006, 0.14, 1.36, 1.03, 0.16, [Math.PI / 2, 0, 0.6], 1, 6)]),
  ...bolts(0.402, 0.009, [-1.55, 0.14], [1.55, 0.14], [-1.55, 0.58], [1.55, 0.58]),
];
/** Paño de reja con marco, malla y candado. */
const reja = (w: number, h: number): PropPart[] => [
  ...[-1, 0, 1].map((s) => B("dark", 0.07, h, 0.07, s * (w / 2 - 0.035), h / 2, 0, U, 0.008)), ...[0.05, h * 0.5, h - 0.035].map((y) => B("dark", w, 0.06, 0.055, 0, y, 0, U, 0)),
  ...range(Math.floor(w / 0.1)).map((i) => B("steel", 0.008, h - 0.1, 0.008, -w / 2 + 0.08 + i * 0.1, h / 2, 0.006, U, 0)), ...range(Math.floor(h / 0.12)).map((i) => B("steel", w - 0.1, 0.008, 0.008, 0, 0.1 + i * 0.12, -0.006, U, 0)),
  ...[-1, 0, 1].map((s) => B("steel", 0.18, 0.015, 0.14, s * (w / 2 - 0.09), 0.008, 0, U, 0)), B("yellow", 0.42, 0.26, 0.01, -w / 4, h * 0.72, 0.035, U, 0), B("dark", 0.36, 0.2, 0.004, -w / 4, h * 0.72, 0.042, U, 0), B("paper", 0.3, 0.03, 0.003, -w / 4, h * 0.72 + 0.04, 0.045, U, 0), B("paper", 0.22, 0.02, 0.003, -w / 4 - 0.04, h * 0.72 - 0.03, 0.045, U, 0),
];
/** Bastidor de la mampara de soldadura (las lamas de plástico van aparte: son translúcidas). */
const bastidor = (w: number, h: number): PropPart[] => [
  ...[-1, 1].flatMap((s) => [B("yellow", 0.07, h, 0.07, s * (w / 2 - 0.05), h / 2, 0), B("dark", 0.3, 0.02, 0.22, s * (w / 2 - 0.15), 0.01, 0, U, 0), ...[-0.08, 0.08].map((z) => C("steel", 0.012, 0.02, s * (w / 2 - 0.22), 0.025, z, U, 1, 6))]), B("yellow", w, 0.08, 0.07, 0, h - 0.04, 0), B("steel", w - 0.2, 0.05, 0.03, 0, h - 0.12, 0.03, U, 0), ...range(Math.floor(w / 0.34)).map((i) => C("dark", 0.013, 0.02, -w / 2 + 0.25 + i * 0.34, h - 0.12, 0.05, X90, 1, 6)), B("steel", w - 0.2, 0.012, 0.012, 0, 0.14, 0, U, 0),
];
/** Banco de forja: tablero de plancha con yunque, tornillo, herramientas y esmeriladora. */
const bancoForja = (): PropPart[] => [
  B("steel", 2.5, 0.07, 0.95, 0, 0.86, 0, U, 0.008), ...[-1.14, 1.14].flatMap((x) => [-0.38, 0.38].map((z) => B("dark", 0.1, 0.83, 0.1, x, 0.415, z, U, 0.01))), B("dark", 2.3, 0.05, 0.8, 0, 0.22, 0, U, 0), ...[-0.38, 0.38].map((z) => B("dark", 2.2, 0.08, 0.05, 0, 0.76, z, U, 0)),
  C("wood", 0.2, 0.05, -0.75, 0.92, 0.05, U, 1, 14), B("dark", 0.26, 0.05, 0.2, -0.75, 0.97, 0.05), B("dark", 0.14, 0.09, 0.13, -0.75, 1.03, 0.05, U, 0.01, 0.8), B("steel", 0.36, 0.1, 0.14, -0.75, 1.12, 0.05, U, 0.012), C("steel", 0.055, 0.24, -1.03, 1.125, 0.05, Z90, 0.25, 10),
  B("blue", 0.16, 0.12, 0.18, 0.95, 0.955, 0.25), B("steel", 0.2, 0.08, 0.05, 0.95, 1.05, 0.31), B("steel", 0.2, 0.08, 0.05, 0.95, 1.05, 0.2), C("steel", 0.014, 0.3, 0.95, 1.0, 0.42, X90, 1, 8), C("steel", 0.008, 0.16, 0.95, 1.0, 0.55, Z90, 1, 6),
  B("wood", 0.03, 0.03, 0.34, -0.38, 0.915, 0.12, [0, 0.5, 0], 0), B("steel", 0.06, 0.06, 0.13, -0.47, 0.93, -0.04, [0, 0.5 + Math.PI / 2, 0]), ...[0, 0.05].map((d) => W("dark", 0.011, [-0.1 + d, 0.905, 0.32], [-0.06 + d * 0.4, 0.91, 0], [-0.1 + d * 1.6, 0.905, -0.2])),
  B("red", 0.3, 0.13, 0.14, 0.35, 0.99, -0.22, U, 0.02), ...[-1, 1].map((s) => C("concrete", 0.09, 0.035, 0.35 + s * 0.2, 1.0, -0.22, Z90, 1, 16)), W("rubber", 0.012, [0.35, 0.94, -0.3], [0.4, 0.8, -0.44], [0.5, 0.3, -0.46]),
  ...range(5).map((i) => C(i % 2 ? "rust" : "steel", 0.03 + i * 0.004, 1.5, -0.5 + i * 0.1, 0.3 + (i % 2) * 0.03, -0.1 + (i % 3) * 0.12, Z90, 1, 8)), B("rust", 0.5, 0.2, 0.36, 0.8, 0.35, 0.05), B("dark", 0.42, 0.02, 0.28, 0.8, 0.46, 0.05, U, 0), ...range(5).map((i) => C("steel", 0.02, 0.14, 0.66 + i * 0.07, 0.5, 0.05 + (i % 2) * 0.07, [0.5, 0, 0.4 * i], 1, 6)),
];
const bidones = (): PropPart[] => [
  B("yellow", 1.55, 0.05, 1.55, 0, 0.1, 0, U, 0), ...[-1, 1].flatMap((s) => [B("yellow", 1.6, 0.14, 0.04, 0, 0.08, s * 0.78), B("yellow", 0.04, 0.14, 1.6, s * 0.78, 0.08, 0)]), ...range(12).map((i) => B("dark", 1.5, 0.012, 0.03, 0, 0.13, -0.66 + i * 0.12, U, 0)),
  ...put([...prop("barrel")], -0.36, 0.14, -0.36, 0.4), ...put([...prop("barrel", 1)], 0.36, 0.14, -0.34, 2.2), ...put([...prop("barrel")], -0.3, 0.14, 0.38, 3.6), ...put([C("red", 0.14, 0.36, 0, 0.18, 0, U, 1, 14), T("steel", 0.142, 0.01, 0, 0.35, 0, X90), W("steel", 0.008, [-0.14, 0.34, 0], [0, 0.5, 0], [0.14, 0.34, 0]), C("dark", 0.03, 0.05, 0, 0.38, 0, U, 1, 8)], 0.38, 0.14, 0.4),
];
/** Botellas de gas en su jaula, con cadena, reguladores y mangueras recogidas. */
const gases = (): PropPart[] => [
  B("dark", 1.5, 0.08, 0.55, 0, 0.04, 0), B("dark", 1.5, 0.06, 0.05, 0, 1.0, -0.25), ...[-0.72, 0.72].flatMap((x) => [B("dark", 0.05, 1.6, 0.05, x, 0.8, -0.25), B("dark", 0.05, 0.05, 0.5, x, 1.0, 0)]),
  ...(["red", "white", "blue"] as PropRole[]).flatMap((r, i) => { const x = -0.47 + i * 0.47; return [C(r, 0.15, 1.18, x, 0.68, -0.02, U, 1, 16), C(r, 0.15, 0.12, x, 1.33, -0.02, U, 0.45, 16), C("steel", 0.04, 0.1, x, 1.43, -0.02, U, 1, 8), T("dark", 0.045, 0.012, x, 1.5, -0.02, X90), B("paper", 0.16, 0.2, 0.01, x, 0.95, 0.128, U, 0), C("steel", 0.045, 0.03, x + 0.09, 1.44, 0.06, X90, 1, 12), C("white", 0.038, 0.032, x + 0.09, 1.44, 0.062, X90, 1, 12)]; }),
  W("steel", 0.01, [-0.72, 1.0, 0.2], [-0.35, 0.93, 0.2], [0, 0.96, 0.18], [0.35, 0.92, 0.2], [0.72, 1.0, 0.2]), ...[0, 1].map((i) => T(i ? "red" : "blue", 0.16 - i * 0.02, 0.014, 0.72, 0.62, 0.06 + i * 0.03, [0, Math.PI / 2, 0])), W("red", 0.012, [-0.38, 1.42, 0.08], [-0.1, 1.2, 0.24], [0.4, 0.95, 0.22], [0.7, 0.75, 0.1]),
];
const mesaBaja = (): PropPart[] => [
  B("wood", 1.3, 0.05, 0.7, 0, 0.395, 0, U, 0.01), B("wood", 1.1, 0.03, 0.5, 0, 0.14, 0, U, 0.008), ...[-0.56, 0.56].flatMap((x) => [-0.27, 0.27].map((z) => B("dark", 0.045, 0.37, 0.045, x, 0.185, z))), C("white", 0.04, 0.09, 0.32, 0.465, 0.12, U, 1, 12), C("red", 0.04, 0.09, -0.36, 0.465, -0.14, U, 1, 12), T("white", 0.028, 0.007, 0.375, 0.47, 0.12, [0, 0, 0]),
  B("paper", 0.3, 0.012, 0.22, -0.05, 0.427, 0.05, [0, 0.3, 0], 0), B("blue", 0.26, 0.02, 0.19, -0.03, 0.443, 0.05, [0, 0.1, 0], 0), B("dark", 0.05, 0.02, 0.17, 0.1, 0.43, -0.2, [0, 0.7, 0]), ...range(4).map((i) => B((["red", "blue", "olive", "paper"] as PropRole[])[i], 0.3, 0.03, 0.22, -0.2, 0.17 + i * 0.031, 0, [0, i * 0.12, 0], 0)), C("wood", 0.11, 0.05, 0.02, 0.445, 0.2, U, 1.25, 14), ...range(3).map((i) => C("yellow", 0.03, 0.03, 0.02 + Math.cos(i * 2.1) * 0.05, 0.47, 0.2 + Math.sin(i * 2.1) * 0.05, U, 0.9, 8)),
];
const lampara = (): PropPart[] => [
  C("dark", 0.17, 0.03, 0, 0.015, 0, U, 1, 18), C("steel", 0.013, 1.45, 0, 0.75, 0, U, 1, 8), { ...C("glow", 0.2, 0.26, 0, 1.6, 0, U, 0.72, 18), open: true }, C("glow", 0.045, 0.1, 0, 1.56, 0, U, 1, 10), T("dark", 0.2, 0.006, 0, 1.47, 0, X90), T("dark", 0.145, 0.006, 0, 1.73, 0, X90), W("rubber", 0.006, [0, 0.03, -0.16], [0.05, 0.01, -0.3], [0.2, 0.01, -0.42]),
];
/** Contrapeso y sus guías, dentro de un cercado de malla con puerta: suben hasta el techo. */
const contrapeso = (): PropPart[] => [
  B("concrete", 1.7, 0.14, 1.6, 0, 0.07, 0, U, 0.015), ...[-0.52, 0.52].flatMap((x) => [B("steel", 0.09, H - 0.2, 0.02, x, H / 2, -0.35, U, 0), B("steel", 0.02, H - 0.2, 0.08, x, H / 2, -0.31, U, 0), ...range(5).map((i) => B("dark", 0.18, 0.12, 0.4, x, 1.2 + i * 1.35, -0.56, U, 0))]),
  B("dark", 0.94, 0.12, 0.3, 0, 0.72, -0.3), B("dark", 0.94, 0.12, 0.3, 0, 3.0, -0.3), ...[-0.44, 0.44].map((x) => B("dark", 0.07, 2.3, 0.26, x, 1.86, -0.3)), ...range(9).map((i) => B(i % 4 === 1 ? "rust" : "concrete", 0.8, 0.19, 0.24, (i % 3 - 1) * 0.008, 0.9 + i * 0.2, -0.3, U, 0.012)), ...range(3).map((i) => C("steel", 0.011, H - 3.6, -0.08 + i * 0.08, 3.06 + (H - 3.6) / 2, -0.3, U, 1, 6)),
  C("steel", 0.1, 0.36, 0, 0.32, -0.3, U, 1, 14), T("yellow", 0.13, 0.02, 0, 0.5, -0.3, X90), ...put(reja(1.7, 2.25), 0, 0, 0.77), ...put(reja(1.52, 2.25), 0.82, 0, 0, Math.PI / 2), ...put(reja(1.52, 2.25), -0.82, 0, 0, -Math.PI / 2),
];
const bolardo = (): PropPart[] => [C("dark", 0.13, 0.03, 0, 0.015, 0, U, 1, 16), C("yellow", 0.075, 0.92, 0, 0.49, 0, U, 1, 16), C("yellow", 0.075, 0.04, 0, 0.97, 0, U, 0.6, 16), ...[0.4, 0.7].map((y) => C("dark", 0.077, 0.09, 0, y, 0, U, 1, 16)), ...range(4).map((i) => C("steel", 0.012, 0.025, Math.cos(i * 1.57 + 0.78) * 0.105, 0.035, Math.sin(i * 1.57 + 0.78) * 0.105, U, 1, 6))];
/** Bulto de almacén: cartón, plástico o metal, con cinta, etiqueta o asas. */
const bultoAlm = (i: number, w: number, h: number, d: number, x: number, y: number, z: number): PropPart[] => {
  const k = i % 5, r: PropRole = (["warm", "olive", "warm", "blue", "metal"] as PropRole[])[k], y0 = y + h / 2, ry = ((i * 37) % 7 - 3) * 0.012;
  return [B(r, w, h, d, x, y0, z, [0, ry, 0], k === 0 || k === 2 ? 0.006 : 0.02), ...(k === 0 || k === 2 ? [B("paper", 0.06, h + 0.004, d + 0.004, x, y0, z, [0, ry, 0], 0), B("paper", w * 0.3, h * 0.28, 0.006, x + w * 0.22, y0 - h * 0.1, z + d / 2 + 0.002, U, 0)]
    : [B("dark", w + 0.01, 0.03, d + 0.01, x, y0 + h * 0.3, z, [0, ry, 0], 0), ...[-1, 1].map((s) => B("steel", 0.05, 0.06, 0.03, x + s * w * 0.3, y0 + h * 0.28, z + d / 2 + 0.01, U, 0)), B("yellow", w * 0.25, 0.05, 0.004, x, y0 - h * 0.12, z + d / 2 + 0.004, U, 0)])];
};
/** Estantería de carga: puntales perforados, largueros, tres alturas y todo lo que guarda. */
const estanteria = (w: number, v: number): PropPart[] => {
  const n = Math.round(w / 2.7), a = w / n, P: PropPart[] = [], alt = [0.16, 1.5, 2.85];
  for (let i = 0; i <= n; i++) { const x = -w / 2 + 0.05 + i * ((w - 0.1) / n);
    for (const z of [-0.5, 0.5]) P.push(B("blue", 0.09, 4.3, 0.07, x, 2.15, z, U, 0.006), B("steel", 0.16, 0.015, 0.14, x, 0.008, z, U, 0), ...range(9).map((q) => B("dark", 0.02, 0.05, 0.004, x, 0.5 + q * 0.42, z + 0.036, U, 0)));
    for (const y of [0.5, 1.4, 2.3, 3.2, 4.1]) P.push(B("blue", 0.04, 0.04, 0.96, x, y, 0, U, 0)); for (const y of [0.95, 2.75]) P.push(B("blue", 0.03, 0.03, 1.3, x, y, 0, [0.72, 0, 0], 0)); P.push(B("yellow", 0.14, 0.4, 0.14, x, 0.2, 0.52, U, 0.02)); }
  for (const [k, y] of alt.entries()) { for (const z of [-0.5, 0.5]) P.push(B("yellow", w, 0.11, 0.05, 0, y, z, U, 0.006)); P.push(B("wood", w - 0.1, 0.025, 0.98, 0, y + 0.065, 0, U, 0)); for (let i = 0; i < n; i++) P.push(B("paper", 0.22, 0.07, 0.004, -w / 2 + a * (i + 0.5), y, 0.528, U, 0));
    let x = -w / 2 + 0.16, i = k * 7 + v * 5; while (x < w / 2 - 0.45) { const q = i * 13 % 11, an = 0.42 + (q % 4) * 0.13, al = Math.min(1.12, 0.32 + (q % 5) * 0.15), fo = 0.62 + (q % 3) * 0.12; if (x + an > w / 2 - 0.12) break; if (q !== 6) { P.push(...bultoAlm(i, an, al, fo, x + an / 2, y + 0.08, 0.04)); if (al < 0.55 && q % 2) P.push(...bultoAlm(i + 3, an * 0.8, 0.28, fo * 0.8, x + an / 2, y + 0.08 + al, 0.02)); } x += an + 0.07; i++; }
  }
  return P;
};
const palet = (v: number): PropPart[] => [
  ...range(5).map((i) => B("wood", 1.2, 0.022, 0.16, 0, 0.125, -0.5 + i * 0.25, U, 0)), ...[-0.52, 0, 0.52].flatMap((x) => [B("wood", 0.1, 0.09, 1.16, x, 0.07, 0, U, 0), B("wood", 0.1, 0.02, 1.16, x, 0.012, 0, U, 0)]),
  ...(v ? range(4).flatMap((i) => bultoAlm(i * 5 + 1, 0.56, 0.42, 0.52, (i % 2 ? 0.29 : -0.29), 0.137, i < 2 ? -0.28 : 0.28)) : range(12).flatMap((i) => bultoAlm((i % 4) * 2 + (i > 9 ? 1 : 0), 0.56, 0.4, 0.52, (i % 2 ? 0.29 : -0.29), 0.137 + Math.floor(i / 4) * 0.405, i % 4 < 2 ? -0.28 : 0.28)).slice(0, -5)),
  ...(v ? bultoAlm(3, 0.7, 0.4, 0.6, 0.05, 0.56, 0.05) : []), ...[-0.3, 0.3].flatMap((x) => [B("yellow", 0.03, v ? 0.42 : 1.22, 0.004, x, v ? 0.35 : 0.75, 0.545, U, 0), B("yellow", 0.03, v ? 0.42 : 1.22, 0.004, x, v ? 0.35 : 0.75, -0.545, U, 0)]),
];
const transpaleta = (): PropPart[] => [
  ...[-0.2, 0.2].flatMap((x) => [B("red", 0.16, 0.06, 1.2, x, 0.11, 0.3, U, 0.015), B("red", 0.12, 0.04, 0.1, x, 0.08, 0.93, U, 0.01, 0.6), C("rubber", 0.04, 0.11, x, 0.04, 0.72, Z90, 1, 12)]), B("red", 0.62, 0.34, 0.2, 0, 0.27, -0.36, U, 0.03), C("steel", 0.045, 0.32, 0, 0.5, -0.42, U, 1, 12), B("dark", 0.3, 0.12, 0.16, 0, 0.18, -0.5), ...[-0.1, 0.1].map((x) => C("rubber", 0.09, 0.06, x, 0.09, -0.56, Z90, 1, 16)),
  B("red", 0.05, 0.86, 0.05, 0, 0.78, -0.62, [-0.35, 0, 0], 0.01), T("dark", 0.12, 0.018, 0, 1.17, -0.79, [-0.35, 0, 0]), B("dark", 0.04, 0.16, 0.03, 0, 1.13, -0.77, [-0.35, 0, 0]), W("rubber", 0.01, [0.03, 1.0, -0.7], [0.08, 0.7, -0.6], [0.05, 0.4, -0.5]), B("yellow", 0.2, 0.06, 0.004, 0, 0.33, -0.257, U, 0),
];
/** Mostrador de almacén: chapa, tablero de madera gastado, y encima lo de cada día. */
const mostradorAlmacen = (v: number): PropPart[] => [
  B("dark", 2.5, 0.1, 0.66, 0, 0.05, 0), B("olive", 2.6, 0.84, 0.72, 0, 0.52, 0, U, 0.012), ...range(4).flatMap((i) => [B("dark", 0.02, 0.8, 0.01, -1.28 + i * 0.853, 0.52, 0.365, U, 0), ...(i < 3 ? louvre("dark", 4, 0.4, -0.85 + i * 0.853, 0.24, 0.05, 0.366) : [])]), B("steel", 2.62, 0.04, 0.03, 0, 0.93, 0.375, U, 0), B("wood", 2.6, 0.05, 0.8, 0, 0.965, 0, U, 0.008), B("yellow", 2.6, 0.05, 0.006, 0, 0.86, 0.363, U, 0),
  ...(v ? [B("metal", 0.46, 0.07, 0.4, -0.75, 1.03, 0), B("steel", 0.42, 0.015, 0.36, -0.75, 1.075, 0, U, 0), B("dark", 0.2, 0.14, 0.04, -0.75, 1.13, -0.2, [-0.25, 0, 0]), B("screen", 0.16, 0.07, 0.004, -0.75, 1.14, -0.177, [-0.25, 0, 0], 0), ...bultoAlm(5, 0.34, 0.24, 0.3, -0.75, 1.083, 0.02), ...bultoAlm(2, 0.44, 0.3, 0.36, 0.2, 0.99, -0.06), ...bultoAlm(6, 0.3, 0.16, 0.26, 0.22, 1.29, -0.06), B("paper", 0.22, 0.03, 0.3, 0.8, 1.005, 0.12, [0, 0.2, 0], 0), C("dark", 0.03, 0.12, 1.05, 1.05, -0.2, U, 1, 8)]
    : [B("dark", 0.34, 0.24, 0.03, 0.6, 1.2, -0.12, [-0.15, 0.2, 0]), B("screen", 0.3, 0.19, 0.004, 0.603, 1.202, -0.103, [-0.15, 0.2, 0], 0), B("dark", 0.16, 0.05, 0.14, 0.6, 1.015, -0.15), B("rubber", 0.32, 0.02, 0.12, 0.56, 1.0, 0.12, [0, 0.15, 0], 0), B("yellow", 0.07, 0.17, 0.06, 1.0, 1.07, 0.1, [0.3, 0.3, 0], 0.01), B("dark", 0.08, 0.06, 0.1, 1.0, 1.16, 0.12, [0.3, 0.3, 0], 0.01), ...bultoAlm(0, 0.4, 0.26, 0.32, -0.7, 0.99, 0), ...bultoAlm(7, 0.32, 0.2, 0.28, -0.25, 0.99, 0.08), T("paper", 0.05, 0.022, 0.15, 1.03, 0.2, X90)]),
];
/** Tótem de la entrada: pie, cuerpo y marco (el texto va en su lámina). */
const directorio = (): PropPart[] => [B("dark", 0.92, 0.06, 0.3, 0, 0.03, 0), B("metal", 0.84, 2.0, 0.1, 0, 1.1, 0, U, 0.015), B("dark", 0.76, 1.62, 0.02, 0, 1.24, 0.052, U, 0), ...[-0.4, 0.4].map((x) => B("steel", 0.03, 2.04, 0.13, x, 1.1, 0, U, 0.006)), B("steel", 0.84, 0.03, 0.13, 0, 2.115, 0, U, 0.006), ...louvre("dark", 5, 0.5, 0, 0.17, 0.045, 0.055), ...bolts(0.055, 0.009, [-0.34, 0.4], [0.34, 0.4])];

/** Piezas de cada objeto fijo. */
function dibuja(f: Fijo): PropPart[] {
  switch (f.id) {
    case "vitrina": return vitrina(f.v ?? 0);
    case "fusiles": return armeroFijo(f.v ?? 0);
    case "reja": return reja(f.w, f.h);
    case "lamas": return bastidor(f.w, f.h);
    case "yunque": return bancoForja();
    case "bidones": return bidones();
    case "gases": return gases();
    case "cajasMunicion": return [...put([...prop("ammocrate")], -0.48, 0, 0, 0.06), ...put([...prop("ammocrate", 1)], 0.48, 0, 0.05, -0.1), ...put([...prop("ammocrate")], -0.1, 0.39, -0.02, 0.2)];
    case "carro": return [...prop("cart")];
    case "mesaBaja": return mesaBaja();
    case "lampara": return lampara();
    case "contrapeso": return contrapeso();
    case "bolardo": return bolardo();
    case "estanteria": return estanteria(f.w, f.v ?? 0);
    case "palet": return palet(f.v ?? 0);
    case "transpaleta": return transpaleta();
    case "mostradorAlmacen": return mostradorAlmacen(f.v ?? 0);
    case "directorio": return directorio();
    case "portico": return portico();
    case "remolque": return remolque(palet);
    case "carretilla": return carretilla(palet);
    case "planta": return [...prop("plant")];
    case "recepcion": return pieza("mostrador").partes;
    default: return pieza(f.id).partes; // bancos, cuadro, mesaMando, silla, sofa, libreria, barra
  }
}
/** Lo que suena cada objeto al recibir un disparo (surfaces de los impactos). */
const SUENA: Partial<Record<PiezaHall, string>> = { sofa: "madera", mesaBaja: "madera", libreria: "madera", barra: "madera", palet: "madera", planta: "hormigon", recepcion: "madera", lamas: "plastico" };

// ---------------------------------------------------------------- montaje
const ACENTO: Record<ZonaId, number> = { entrada: 0xbfe2ea, centro: 0xffc06a, armeria: 0xbfdcff, forja: 0xff8a3a, estar: 0xffc27a, ascensor: 0xffc06a, intendencia: 0x9fe08a, operaciones: 0xf2b45a };
const EMITE = new Set<PropRole>(["accent", "screen", "glow", "tint"]);

export interface Zonas { mallas: THREE.Object3D[]; cajas: THREE.Box3[]; impactos: THREE.Mesh[]; /** De noche los lucernarios se apagan hasta el resplandor de la ciudad. */ noche(on: boolean): void; /** Pone solo los conjuntos comprados: rehace las mallas (una por material, como siempre) y devuelve sus cajas de choque. */ viste(tiene: ReadonlySet<string>): THREE.Box3[] }

export function construyeZonas(lum: LumBatch, low: boolean): Zonas {
  // Un lote por material para todo el hall: son unos 40.000 triángulos en total y partirlos por zonas costaba 30 llamadas más en la vista larga.
  const lotes = new Map<string, { role: PropRole; acento: number; l: THREE.BufferGeometry[] }>(), mallas: THREE.Object3D[] = [], impactos: THREE.Mesh[] = [];
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
  const pon = (zona: ZonaId, partes: readonly PropPart[], x = 0, y = 0, z = 0, yaw = 0, k = 1) => {
    M.compose(new THREE.Vector3(x, y, z), Q.setFromAxisAngle(Y, yaw), new THREE.Vector3(k, k, k));
    for (const [role, g] of partsByRole(partes, roleTile, y < 0.5)) { const ac = EMITE.has(role) ? ACENTO[zona] : 0, id = `${role}:${ac}`; g.applyMatrix4(M); (lotes.get(id) ?? lotes.set(id, { role, acento: ac, l: [] }).get(id)!).l.push(g); }
  };
  const ponFijo = (f: Fijo) => pon(f.zona, dibuja(f), f.x, 0, f.id === "bancos" ? f.z - 0.1 : f.z, f.yaw, f.id === "planta" ? 1.35 : 1);
  for (const f of FIJOS) if (!loteDe(f)) ponFijo(f);
  const alfombra = suelos(mallas); obra(pon, mallas); luces(lum, low); pon("entrada", techoNave());
  const cielo = vidrios(); mallas.push(...cielo.mallas);
  const robot = new THREE.Group(); robot.name = "robot_portico"; robot.userData.noMerge = true; mallas.push(robot); let pedido = false;
  // De noche los focos de obra del pórtico lo dejan leer: sin luz real, aclarando su pintura y con un punto de emisión del mismo tono
  let oscuro = false; const alumbra = () => { for (const e of robot.children) { const m = (e as THREE.Mesh).material as THREE.MeshStandardMaterial, c = ((m.userData.base ??= m.color.clone()) as THREE.Color); if (e.name === "robot_tint") continue; m.color.copy(c).multiplyScalar(oscuro ? 1.5 : 1.15); m.emissive.copy(c); m.emissiveIntensity = oscuro ? 0.05 : 0.02; } };

  // Lo del edificio, fundido una vez por material; al comprar un conjunto se rehace la malla de cada material con esa base más lo comprado
  const pieza = new Map<string, { base: THREE.BufferGeometry | null; m: THREE.Mesh }>(), grupo = new THREE.Group(); grupo.name = "zonas"; grupo.userData.noMerge = grupo.userData.noBlock = true; mallas.push(grupo);
  const deMaterial = (id: string, role: PropRole, acento: number) => {
    let p = pieza.get(id); if (p) return p; const m = new THREE.Mesh(new THREE.BufferGeometry(), matDe(role, acento));
    m.name = `zonas_${role}`; m.castShadow = !low && !EMITE.has(role) && role !== "glass"; m.receiveShadow = true; m.userData.noMerge = m.userData.noBlock = true; grupo.add(m); pieza.set(id, (p = { base: null, m })); return p;
  };
  for (const [id, { role, acento, l }] of lotes) { const p = deMaterial(id, role, acento); p.base = p.m.geometry = mergeGeometries(l, false)!; for (const g of l) g.dispose(); }
  // Colisión y parada de balas: una caja por objeto (las invisibles, fundidas por el sonido que hacen)
  const choque = (tiene: ReadonlySet<string>, soloLotes: boolean) => {
    const cajas: THREE.Box3[] = [], porSon = new Map<string, THREE.BufferGeometry[]>();
    for (const [id, x0, y0, z0, x1, y1, z1] of cajasFijas(tiene)) {
      const f = FIJOS[+id.split("#")[1].split(".")[0]], son = SUENA[f.id] ?? "metal"; if (!!loteDe(f) !== soloLotes) continue; cajas.push(new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1))); if (f.id === "reja") continue;
      const g = f.bultos ? new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0) : new THREE.BoxGeometry(f.w, f.h, f.d); if (!f.bultos) g.rotateY(f.yaw); g.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); (porSon.get(son) ?? porSon.set(son, []).get(son)!).push(g);
    }
    return { cajas, porSon };
  };
  const NADA: ReadonlySet<string> = new Set(), fijo = choque(NADA, false);
  const golpe = (s: string, g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, INVISIBLE); m.userData.surface = s; m.userData.noMerge = true; impactos.push(m); mallas.push(m); return m; };
  for (const [s, l] of fijo.porSon) golpe(s, mergeGeometries(l, false)!);
  const golpes = new Map([...new Set(FIJOS.filter(loteDe).map((f) => SUENA[f.id] ?? "metal"))].map((s) => [s, golpe(s, new THREE.BufferGeometry())] as const));
  let puesto = "?";
  const viste = (tiene: ReadonlySet<string>) => {
    const { cajas, porSon } = choque(tiene, true), clave = FIJOS.map((f) => { const l = loteDe(f); return l && tiene.has(l) ? 1 : 0; }).join(""); if (clave === puesto) return cajas; puesto = clave;
    lotes.clear(); for (const f of FIJOS) { const l = loteDe(f); if (l && tiene.has(l)) ponFijo(f); }
    for (const [id, { role, acento }] of lotes) deMaterial(id, role, acento);
    for (const [id, p] of pieza) { const l = lotes.get(id)?.l ?? [], g = l.length ? mergeGeometries(p.base ? [p.base, ...l] : l, false)! : p.base; for (const q of l) q.dispose(); if (p.m.geometry !== p.base) p.m.geometry.dispose(); p.m.visible = !!g; p.m.geometry = g ?? new THREE.BufferGeometry(); }
    lotes.clear();
    for (const [s, m] of golpes) { m.geometry.dispose(); const l = porSon.get(s); m.geometry = l ? mergeGeometries(l, false)! : new THREE.BufferGeometry(); }
    alfombra.visible = tiene.has("lounge"); robot.visible = tiene.has("mech");
    if (robot.visible && !pedido) { pedido = true; void robotEnPortico(!low).then((l) => { if (l.length) robot.add(...l); alumbra(); }); } // (el modelo del robot solo se carga si está comprado)
    return cajas;
  };
  return { mallas, cajas: fijo.cajas, impactos, viste, noche: (on) => { cielo.noche(on); oscuro = on; alumbra(); } };
}
/** La pieza que representa a cada conjunto en su icono (juntas salían diminutas: están repartidas por la zona). */
const CARA: Record<LoteId, readonly PiezaHall[]> = { waiting: ["bancos"], lounge: ["sofa", "mesaBaja"], library: ["libreria"], bar: ["barra"], workshop: ["yunque"], displays: ["vitrina"], gunracks: ["fusiles"], opsdesk: ["mesaMando", "silla"], freight: ["carretilla"], mech: ["portico"] };
/** Maqueta de un conjunto para su icono en la tienda. */
export function maquetaLote(id: LoteId): THREE.Group {
  const g = new THREE.Group(), M = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
  for (const f of FIJOS.filter((q) => loteDe(q) === id && CARA[id].includes(q.id) && (id === "lounge" || id === "opsdesk" || FIJOS.find((w) => w.id === q.id) === q))) for (const [role, q] of partsByRole(dibuja(f), roleTile, true)) g.add(new THREE.Mesh(q.applyMatrix4(M.compose(new THREE.Vector3(f.x, 0, f.z), new THREE.Quaternion().setFromAxisAngle(Y, f.yaw), new THREE.Vector3(1, 1, 1))), matDe(role, 0)));
  return g;
}
const INVISIBLE = new THREE.MeshBasicMaterial({ visible: false });
const mats = new Map<string, THREE.MeshStandardMaterial>();
export function matDe(role: PropRole, acento: number) { const k = `${role}:${acento}`; let m = mats.get(k); if (!m) { m = newRoleMat(role, 0, acento); if (role === "glow" || role === "accent") m.emissiveIntensity = 1.15; m.userData.shared = true; mats.set(k, m); } return m; }

export const lamina = (w: number, h: number, px: number, pinta: (c: CanvasRenderingContext2D, W: number, H: number) => void) => {
  const cv = document.createElement("canvas"); cv.width = px; cv.height = Math.round((px * h) / w); const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4;
  const da = () => { const c = cv.getContext("2d")!; c.clearRect(0, 0, cv.width, cv.height); pinta(c, cv.width, cv.height); tx.needsUpdate = true; }; da(); return { tx, da };
};
/** Ruido repetible para manchas y vetas. */
const azar = (s: number) => () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;

/** Suelos: goma en la armería, hormigón ennegrecido en la forja, tarima en el estar, muelle pintado en intendencia y moqueta técnica en operaciones. */
function suelos(out: THREE.Object3D[]): THREE.Object3D { // (devuelve la alfombra, que va con los sofás)
  const pon = (x0: number, x1: number, z0: number, z1: number, mat: THREE.MeshStandardMaterial, surface: string, tile: number) => {
    const w = x1 - x0, d = z1 - z0, g = new THREE.PlaneGeometry(w, d), uv = g.attributes.uv as THREE.BufferAttribute; for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * d) / tile);
    mat.polygonOffset = true; mat.polygonOffsetFactor = -1; mat.polygonOffsetUnits = -2; const m = new THREE.Mesh(g, mat); m.rotation.x = -Math.PI / 2; m.position.set((x0 + x1) / 2, 0.0275, (z0 + z1) / 2); m.receiveShadow = true; m.userData.surface = surface; m.userData.noMerge = true; m.name = "suelo_zona"; out.push(m);
  };
  const liso = (color: number, rough: number, metal: number, pbr: PbrSurface) => { const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal }); m.userData.envBoost = 0.25; tagPbr(m, pbr, [1, 1]); return m; };
  const Z = Object.fromEntries(ZONAS.map((z) => [z.id, z])) as Record<ZonaId, (typeof ZONAS)[number]>;
  const piso = Object.fromEntries(SUELOS_ZONA.map((q) => [q.zona, q])) as Record<(typeof SUELOS_ZONA)[number]["zona"], (typeof SUELOS_ZONA)[number]>, cubre = (q: (typeof SUELOS_ZONA)[number], ...r: [THREE.MeshStandardMaterial, string, number]) => pon(q.x0, q.x1, q.z0, q.z1, ...r);
  cubre(piso.armeria, liso(0x24272b, 0.95, 0, "goma"), "goma", 1);
  cubre(piso.forja, liso(0x35312e, 0.97, 0, "hormigonLiso"), "hormigon", 2);
  cubre(piso.estar, liso(0x5b4e45, 0.68, 0, "madera"), "madera", 1.6);
  cubre(piso.operaciones, liso(0x2a3038, 0.97, 0, "goma"), "goma", 0.6);
  // Pintura encima: hollín de la forja, alfombra del estar y calles del muelle
  const capa = (x: number, z: number, w: number, d: number, px: number, op: number, pinta: (c: CanvasRenderingContext2D, W: number, H: number) => void, rough = 0.95) => {
    const { tx } = lamina(w, d, px, pinta), m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshStandardMaterial({ map: tx, transparent: true, opacity: op, depthWrite: false, roughness: rough, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }));
    m.rotation.x = -Math.PI / 2; m.position.set(x, 0.029, z); m.receiveShadow = true; m.userData.noMerge = m.userData.noBlock = true; m.raycast = () => {}; out.push(m);
  };
  const fx = (Z.forja.x0 + Z.forja.x1) / 2, fz = (Z.forja.z0 + Z.forja.z1) / 2;
  capa(fx, fz, 10.4, 10, 512, 1, (c, W, h) => {
    const r = azar(77), px = (x: number) => ((x - fx) / 10.4 + 0.5) * W, pz = (z: number) => ((z - fz) / 10 + 0.5) * h;
    for (const [x, z, R, a] of [[-22, 21.4, 3.6, 0.85], [-17, 21.2, 2.4, 0.55], [-22.2, 25.8, 1.9, 0.5], [-19.5, 24, 3.2, 0.35]]) { const g = c.createRadialGradient(px(x), pz(z), 4, px(x), pz(z), (R / 10.4) * W); g.addColorStop(0, `rgba(10,8,7,${a})`); g.addColorStop(0.5, `rgba(14,11,9,${a * 0.55})`); g.addColorStop(1, "rgba(14,11,9,0)"); c.fillStyle = g; c.fillRect(0, 0, W, h); }
    for (let i = 0; i < 260; i++) { c.fillStyle = `rgba(12,9,7,${0.1 + r() * 0.3})`; const q = 1 + r() * r() * 9; c.beginPath(); c.ellipse(r() * W, r() * h, q, q * (0.5 + r() * 0.5), r() * 3, 0, 7); c.fill(); }
    for (let i = 0; i < 26; i++) { c.strokeStyle = `rgba(150,140,130,${0.08 + r() * 0.1})`; c.lineWidth = 0.6 + r(); const x = r() * W, y = r() * h; c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 90, y + (r() - 0.5) * 50); c.stroke(); }
  });
  capa(-14.2, 32.2, 4.6, 5.0, 512, 1, (c, W, h) => { // alfombra tejida: fondo tostado, orillas y flecos
    const r = azar(31); c.fillStyle = "#5b3a30"; c.fillRect(6, 18, W - 12, h - 36); c.strokeStyle = "#b08a58"; c.lineWidth = 7; c.strokeRect(30, 42, W - 60, h - 84); c.lineWidth = 2.5; c.strokeRect(46, 58, W - 92, h - 116); c.fillStyle = "#7c4d3a"; c.fillRect(56, 68, W - 112, h - 136);
    c.strokeStyle = "#a98455"; c.lineWidth = 3; for (let y = 0; y < 4; y++) for (let x = 0; x < 3; x++) { const X = 128 + x * 128, Yy = 130 + y * 100; for (const q of [44, 28, 12]) { c.beginPath(); c.moveTo(X, Yy - q); c.lineTo(X + q * 1.2, Yy); c.lineTo(X, Yy + q); c.lineTo(X - q * 1.2, Yy); c.closePath(); c.stroke(); } }
    for (let i = 0; i < 9000; i++) { c.fillStyle = r() < 0.5 ? "rgba(0,0,0,.13)" : "rgba(255,235,205,.08)"; c.fillRect(r() * W, 18 + r() * (h - 36), 3, 1); } c.strokeStyle = "#cbb48c"; c.lineWidth = 1.6; for (let x = 8; x < W - 6; x += 7) for (const y of [2, h - 18]) { c.beginPath(); c.moveTo(x, y); c.lineTo(x + (r() - 0.5) * 3, y + 16); c.stroke(); }
  });
  const alfombra = out[out.length - 1];
  const ix0 = 7.4, ix1 = 22.2, iz0 = 28.2, iz1 = BACK - 2.2;
  capa((ix0 + ix1) / 2, (iz0 + iz1) / 2, ix1 - ix0, iz1 - iz0, 1024, 0.9, (c, W, h) => { // muelle: calles amarillas, plazas numeradas y rodadas
    const r = azar(9), s = W / (ix1 - ix0), X = (x: number) => (ix1 - x) * s, Zz = (z: number) => (iz1 - z) * s; c.translate(W, h); c.scale(-1, -1); // (el plano se mira desde el pasillo)
    c.scale(-1, -1); c.translate(-W, -h); const px = (x: number) => (x - ix0) * s, pz = (z: number) => (z - iz0) * s; void X; void Zz;
    c.strokeStyle = "#c8982e"; c.lineWidth = 0.1 * s; c.strokeRect(0.05 * s, 0.05 * s, W - 0.1 * s, h - 0.1 * s); for (const [x, z, a, b] of [[7.75, 33.6, 1.75, 1.7], [7.85, 30.4, 1.75, 1.7]]) c.strokeRect(px(x), pz(z), a * s, b * s);
    c.save(); c.beginPath(); c.rect(px(18.4), pz(31.2), 3.6 * s, 0.7 * s); c.clip(); c.fillStyle = "#c8982e"; for (let i = -2; i < 16; i++) { c.beginPath(); c.moveTo(px(18.4) + i * 0.36 * s, pz(31.9)); c.lineTo(px(18.4) + (i + 0.5) * 0.36 * s, pz(31.9)); c.lineTo(px(18.4) + (i + 1.3) * 0.36 * s, pz(31.2)); c.lineTo(px(18.4) + (i + 0.8) * 0.36 * s, pz(31.2)); c.fill(); } c.restore();
    c.globalCompositeOperation = "destination-out"; for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(0,0,0,${0.2 + r() * 0.6})`; const q = r() * r() * 7; c.fillRect(r() * W, r() * h, q * 1.6, q); } c.globalCompositeOperation = "source-over";
    for (const x of [11.2, 11.7, 15.9, 16.4]) { c.strokeStyle = "rgba(12,12,12,.2)"; c.lineWidth = 0.09 * s; c.beginPath(); c.moveTo(px(x), pz(28.3)); c.quadraticCurveTo(px(x + 0.8), pz(32), px(x + 0.2), pz(36.6)); c.stroke(); }
  });
  return alfombra;
}

type Pon = (zona: ZonaId, partes: readonly PropPart[], x?: number, y?: number, z?: number, yaw?: number, k?: number) => void;
/** Obra: revestimientos de pared, techos bajos, campana, maquinaria del ascensor, cantos de los suelos y láminas con texto. */
function obra(pon: Pon, out: THREE.Object3D[]) {
  const L = Math.PI / 2, XW = -23.9; // (cara de los módulos de pared del kit)
  // Cantos metálicos de cada suelo
  const canto = (zona: ZonaId, x: number, z: number, l: number, enX: boolean, r: PropRole = "steel") => pon(zona, [B(r, enX ? l : 0.07, 0.012, enX ? 0.07 : l, 0, 0.033, 0, U, 0)], x, 0, z);
  canto("armeria", -13.4, 9.1, 18.2, false); canto("forja", -13.4, 23.25, 10.1, false, "yellow"); canto("forja", -18.7, 18.2, 10.6, true); canto("estar", -15.6, 28.3, 16.8, true); canto("estar", -7.2, 34.15, 11.7, false); canto("operaciones", 13.4, 16.5, 22.2, false); canto("operaciones", 18.7, 5.4, 10.6, true); canto("operaciones", 18.7, 27.6, 10.6, true);

  // --- Armería: paño perforado con gancheras y cajoneras altas; bastidor bajo con bandeja de cables
  const paño = (w: number, h: number): PropPart[] => [B("dark", w, h, 0.03, 0, h / 2, 0, U, 0), ...range(Math.floor(w / 1.2) + 1).map((i) => B("metal", 0.05, h, 0.05, -w / 2 + 0.025 + (i * (w - 0.05)) / Math.floor(w / 1.2), h / 2, 0.012, U, 0)), B("steel", w, 0.05, 0.06, 0, h, 0.012, U, 0), B("steel", w, 0.03, 0.05, 0, h * 0.52, 0.012, U, 0)];
  for (const [z, w] of [[12.9, 9.8], [4.4, 5.6]]) pon("armeria", paño(w, 2.55), XW, 1.6, z, L);
  for (const z of [8.75, 11.3, 13.7]) pon("armeria", range(3).flatMap((i) => [B("olive", 0.5, 0.26, 0.3, -0.56 + i * 0.56, 0.17, 0.2, U, 0.02), B("steel", 0.16, 0.03, 0.03, -0.56 + i * 0.56, 0.2, 0.36, U, 0), B("paper", 0.16, 0.06, 0.004, -0.56 + i * 0.56, 0.1, 0.352, U, 0)]).concat([B("steel", 1.75, 0.03, 0.4, 0, 0.02, 0.2, U, 0), ...[-0.8, 0.8].map((x) => B("dark", 0.03, 0.22, 0.34, x, -0.1, 0.18, U, 0))]), XW, 3.95, z, L);
  const T1 = TECHOS.armeria; techoBastidor(pon, "armeria", T1, 5, 3);
  // --- Operaciones: paneles acústicos con franja ámbar, techo técnico
  for (const [z, w] of [[12.7, 3.6], [24.6, 5.0]]) pon("operaciones", [...range(Math.round(w / 0.6)).flatMap((i) => { const x = -w / 2 + 0.3 + i * 0.6; return [B("cloth", 0.57, 1.35, 0.05, x, 0.7, 0, U, 0.012), B("cloth", 0.57, 1.35, 0.05, x, 2.09, 0, U, 0.012)]; }), B("accent", w, 0.02, 0.03, 0, 1.395, 0.02, U, 0), B("dark", w + 0.1, 0.06, 0.08, 0, 0, 0), B("dark", w + 0.1, 0.06, 0.08, 0, 2.8, 0)], 23.9, 1.4, z, -L);
  techoBastidor(pon, "operaciones", TECHOS.operaciones, 6, 3);
  // --- Forja: chapas ennegrecidas atornilladas, campana con su conducto y extractor de pared
  pon("forja", [...range(6).flatMap((i) => { const x = -4.05 + i * 1.62; return [B(i === 4 ? "rust" : "dark", 1.58, 1.5, 0.025, x, 0.76, 0, U, 0), B(i === 1 ? "metal" : "dark", 1.58, 1.4, 0.025, x, 2.24, 0, U, 0), ...bolts(0.018, 0.016, ...([[x - 0.7, 0.1], [x + 0.7, 0.1], [x - 0.7, 1.42], [x + 0.7, 1.42], [x - 0.7, 2.86], [x + 0.7, 2.86]] as [number, number][]))]; })], XW, 0.05, 23.3, L);
  pon("forja", [...[-1, 1].map((s) => B("metal", 0.03, 0.7, 1.5, s * 1.25, 0.32, 0.85, [0, 0, s * 0.42], 0)), B("metal", 2.24, 0.75, 0.03, 0, 0.32, 1.45, [-0.5, 0, 0], 0), B("dark", 2.86, 0.16, 0.05, 0, -0.03, 1.66), ...[-1, 1].map((s) => B("dark", 0.05, 0.16, 1.7, s * 1.42, -0.03, 0.84)), B("rust", 1.9, 0.06, 1.2, 0, 0.62, 0.72, U, 0), B("glow", 1.5, 0.03, 0.08, 0, 0.1, 1.15, U, 0),
    C("metal", 0.36, H - 4.95, 0, 0.62 + (H - 4.95) / 2, 0.72, U, 1, 20), ...[0.72, 1.5, 2.3].map((y) => T("steel", 0.37, 0.022, 0, y, 0.72, X90)), ...[-1.3, 1.3].map((x) => C("steel", 0.012, H - 4.0, x, (H - 4.0) / 2, 1.5, U, 1, 6)), ...bolts(1.69, 0.016, [-1.3, -0.03], [-0.65, -0.03], [0, -0.03], [0.65, -0.03], [1.3, -0.03])], XW, 4.0, 21.4, L);
  pon("forja", [...pieza("ventilador").partes], XW, 5.3, 25.4, L);
  // Lamas de soldador: tiras de vinilo naranja translúcido que se solapan
  { const g: THREE.BufferGeometry[] = [];
    for (const f of FIJOS) if (f.id === "lamas") for (let i = 0, n = Math.floor((f.w - 0.2) / 0.17); i < n; i++) { const abre = f.v ? i < 6 : i > n - 7, x = abre ? (f.v ? -f.w / 2 + 0.16 + i * 0.055 : f.w / 2 - 0.16 - (n - 1 - i) * 0.055) : -f.w / 2 + 0.2 + i * 0.17, p = new THREE.PlaneGeometry(0.2, f.h - 0.34, 2, 1), a = p.attributes.position as THREE.BufferAttribute; for (let k = 0; k < a.count; k++) a.setZ(k, a.getX(k) === 0 ? 0.018 : 0); p.computeVertexNormals(); p.rotateY(((i * 29) % 7 - 3) * 0.03 + (abre ? 0.7 : 0)); p.translate(f.x + x, (f.h - 0.34) / 2 + 0.2, f.z + (i % 2 ? 0.014 : -0.014)); g.push(p); }
    const m = new THREE.Mesh(mergeGeometries(g, false)!, new THREE.MeshStandardMaterial({ color: 0x6b3416, roughness: 0.4, transparent: true, opacity: 0.8, side: THREE.DoubleSide, emissive: 0x2a1205, emissiveIntensity: 0.4 })); m.name = "zonas_lamas"; m.userData.noMerge = m.userData.noBlock = true; m.receiveShadow = true; out.push(m); }
  // --- Estar: techo de listones de madera colgado, pared de listones tras el televisor y estante alto
  { const q = TECHOS.estar, n = Math.round(q.d / 0.3), P: PropPart[] = []; for (let i = 0; i < n; i++) P.push(B("wood", q.w, 0.15, 0.05, 0, 0.075, -q.d / 2 + 0.05 + (i * (q.d - 0.1)) / (n - 1), U, 0)); for (const x of [-0.46, -0.16, 0.16, 0.46]) P.push(B("dark", 0.06, 0.05, q.d, x * q.w, 0.175, 0, U, 0), ...[-0.42, 0.42].map((z) => C("steel", 0.008, H - q.y - 0.4, x * q.w, 0.2 + (H - q.y - 0.4) / 2, z * q.d, U, 1, 6)));
    P.push(...[-1, 1].flatMap((s) => [B("wood", q.w + 0.06, 0.2, 0.04, 0, 0.09, s * (q.d / 2 + 0.02)), B("wood", 0.04, 0.2, q.d + 0.08, s * (q.w / 2 + 0.02), 0.09, 0)])); pon("estar", P, q.x, q.y, q.z); }
  pon("estar", [B("dark", 7.0, 3.0, 0.02, 0, 1.5, 0, U, 0), ...range(36).map((i) => B("wood", 0.1, 3.0, 0.035, -3.42 + i * 0.1955, 1.5, 0.026, U, 0)), B("dark", 7.1, 0.06, 0.07, 0, 3.02, 0.02)], PANELES.tele.x + 0.45, 0.05, BACK - 0.13, Math.PI);
  pon("estar", [B("wood", 2.2, 0.04, 0.4, 0, 0, 0.2, U, 0.006), ...[-0.9, 0.9].map((x) => B("dark", 0.03, 0.18, 0.32, x, -0.1, 0.17, U, 0)), B("dark", 0.7, 0.26, 0.24, -0.3, 0.15, 0.2, U, 0.02), ...[-0.5, -0.1].map((x) => C("rubber", 0.085, 0.02, x, 0.15, 0.325, X90, 1, 16)), B("steel", 0.12, 0.1, 0.006, -0.3, 0.17, 0.323, U, 0), ...range(9).map((i) => B((["red", "paper", "blue", "olive", "warm"] as PropRole[])[i % 5], 0.03, 0.22 + (i % 3) * 0.02, 0.18, 0.3 + i * 0.035, 0.13, 0.18, U, 0)), C("concrete", 0.07, 0.12, 0.85, 0.08, 0.2, U, 1.2, 12)], XW, 1.95, 37.2, L);
  // --- Ascensor: guías de la cabina, viga de máquinas con su motor, cables y bajantes
  { const z = BACK - 2.63, P: PropPart[] = []; for (const s of [-1, 1]) P.push(B("dark", 0.12, H - 3.5, 0.2, s * 1.95, 3.45 + (H - 3.5) / 2, 0), B("steel", 0.05, H - 3.5, 0.06, s * 1.86, 3.45 + (H - 3.5) / 2, 0.02, U, 0), ...range(4).map((i) => B("dark", 0.34, 0.1, 0.26, s * 2.02, 3.9 + i * 1.0, 0)));
    P.push(B("dark", 7.4, 0.12, 0.26, 0.5, 6.0, 0.35), B("dark", 7.4, 0.12, 0.26, 0.5, 6.0, -0.35), ...range(8).map((i) => B("metal", 0.1, 0.1, 0.6, -2.9 + i * 1.0, 6.0, 0, U, 0)), B("dark", 2.5, 0.05, 0.9, 0.4, 6.09, 0), C("steel", 0.42, 0.24, 0.0, 6.5, 0, X90, 1, 24), ...range(5).map((i) => T("dark", 0.425, 0.012, 0, 6.5, -0.08 + i * 0.04)), C("yellow", 0.13, 0.32, 0, 6.5, 0, X90, 1, 16), B("yellow", 0.6, 0.5, 0.5, 0, 6.35, -0.42, U, 0.05), C("blue", 0.26, 0.85, 0.95, 6.42, -0.36, Z90, 1, 20), ...range(8).map((i) => C("blue", 0.275, 0.016, 0.62 + i * 0.09, 6.42, -0.36, Z90, 1, 20)), C("dark", 0.27, 0.06, 1.4, 6.42, -0.36, Z90, 1, 20), B("dark", 0.2, 0.16, 0.2, 0.95, 6.72, -0.36),
      ...range(4).map((i) => C("steel", 0.011, 2.9, -0.42, 5.0, -0.06 + i * 0.04, U, 1, 6)), ...range(3).map((i) => W("steel", 0.011, [0.42, 6.55, -0.04 + i * 0.04], [2, 6.9, 0], [3.4 + i * 0.06, 6.95, 0.6])), W("rubber", 0.03, [1.4, 6.3, -0.4], [-1.5, 6.15, -0.4], [-3.3, 5.6, -0.8], [-4.2, 3.4, 2.1 - 0.25]), B("metal", 0.5, 0.08, 0.06, -0.42, 3.55, 0));
    pon("ascensor", P, 0, 0, z); pon("ascensor", [B("dark", 0.4, 3.9, 0.14, 0, 1.95, 0), ...range(8).map((i) => B("steel", 0.42, 0.03, 0.15, 0, 0.3 + i * 0.48, 0, U, 0)), ...range(3).map((i) => C(i ? "rubber" : "red", 0.03, 3.9, -0.1 + i * 0.1, 1.95, 0.09, U, 1, 8))], -4.6, 2.35, BACK - 0.25, Math.PI);
    // Chapa de rejilla y franja ante las puertas
    pon("ascensor", [B("dark", 5.4, 0.012, 0.09, 0, 0.034, 0, U, 0), ...range(18).map((i) => ({ ...B("yellow", 0.16, 0.004, 0.42, -2.55 + i * 0.3, 0.032, -0.32, [0, 0.6, 0], 0) }))], 0, 0, 34.6); }
  // --- Intendencia: lona, matrículas de pasillo y rejilla de protección tras el mostrador
  pon("intendencia", [B("olive", 9.2, 0.5, 0.05, 0, 0.25, 0, U, 0), B("steel", 9.2, 0.04, 0.07, 0, 0.51, 0, U, 0), ...range(24).map((i) => B("olive", i % 2 ? 0.383 : 0.37, 0.42, i % 2 ? 0.02 : 0.026, -4.41 + i * 0.383, 0.02, 0.06, [0.22, 0, 0], 0)), ...[-4.5, 0, 4.5].map((x) => B("dark", 0.05, 0.06, 1.5, x, 0.5, -0.75, U, 0))], 13, 3.55, BACK - 1.75, Math.PI);
  pon("intendencia", range(3).flatMap((i) => [B("steel", 9.0, 0.03, 0.4, 0, i * 0.52, 0, U, 0), ...range(11).flatMap((k) => ((k * 5 + i * 3) % 9 === 4 || (i < 2 && k > 3 && k < 7) ? [] : bultoAlm(k * 3 + i, 0.5 + (k % 3) * 0.08, 0.26 + ((k + i) % 3) * 0.06, 0.3, -4.1 + k * 0.82, i * 0.52 + 0.015, 0)))]), 13, 1.62, BACK - 0.36, Math.PI);
  // --- Entrada: respaldo de la recepción, felpudo técnico y tótem
  pon("entrada", [B("wood", 4.6, 2.5, 0.05, 0, 1.45, 0, U, 0), ...range(7).map((i) => B("dark", 0.02, 2.5, 0.06, -2.3 + i * 0.766, 1.45, 0, U, 0)), B("dark", 4.7, 0.08, 0.1, 0, 2.74, 0.02), B("glow", 4.4, 0.025, 0.03, 0, 2.68, 0.06, U, 0), B("steel", 1.8, 0.03, 0.28, -1.0, 1.55, 0.15, U, 0), B("steel", 1.8, 0.03, 0.28, -1.0, 2.0, 0.15, U, 0), ...range(8).map((i) => B((["blue", "paper", "red", "olive"] as PropRole[])[i % 4], 0.06, 0.28, 0.2, -1.75 + i * 0.075, 1.71, 0.15, U, 0)), C("concrete", 0.08, 0.14, -0.4, 1.64, 0.15, U, 1.2, 12), B("dark", 0.26, 0.2, 0.18, -1.2, 2.12, 0.15, U, 0.02), B("red", 0.3, 0.12, 0.2, -0.5, 2.08, 0.15, U, 0.02), B("dark", 1.3, 0.78, 0.04, 1.15, 1.9, 0.05), B("screen", 1.22, 0.7, 0.006, 1.15, 1.9, 0.073, U, 0)], 17, 0, 0.16);
  pon("entrada", [B("rubber", 5.4, 0.014, 2.2, 0, 0.032, 0, U, 0), ...range(26).map((i) => B("dark", 5.2, 0.008, 0.03, 0, 0.041, -1.02 + i * 0.082, U, 0)), ...[-1, 1].map((s) => B("steel", 5.4, 0.016, 0.05, 0, 0.034, s * 1.1, U, 0))], 0, 0, 3.0);
  { const f = FIJOS.find((q) => q.id === "directorio")!, filas = ZONAS_NOMBRE.map((q) => [q.clave, q.color, q.flecha] as const);
    const { tx, da } = lamina(0.72, 1.56, 384, (c, W, h) => { c.fillStyle = "#0d1216"; c.fillRect(0, 0, W, h); c.textBaseline = "middle"; const a = h / filas.length; filas.forEach(([k, col, fl], i) => { const y = a * (i + 0.5); c.fillStyle = col; c.fillRect(20, y - a * 0.32, 8, a * 0.64); c.font = "bold 66px sans-serif"; c.textAlign = "center"; c.fillText(fl, 78, y); c.fillStyle = "#e6ebee"; c.textAlign = "left"; let q = 46; const s = t(k); c.font = `bold ${q}px monospace`; while (c.measureText(s).width > W - 146 && q > 18) c.font = `bold ${--q}px monospace`; c.fillText(s, 126, y); if (i) { c.fillStyle = "rgba(255,255,255,.1)"; c.fillRect(20, a * i, W - 40, 2); } }); }); onLang(da);
    const m = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.56), new THREE.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.55, roughness: 0.4 })); m.position.set(f.x + Math.sin(f.yaw) * 0.066, 1.24, f.z + Math.cos(f.yaw) * 0.066); m.rotation.y = f.yaw; m.userData.noMerge = true; out.push(m); }
  void PUESTOS;
}
/** Bastidor colgado: largueros en celosía, travesaños, varillas al techo y una bandeja de cables por el centro. */
function techoBastidor(pon: Pon, zona: ZonaId, q: { x: number; z: number; w: number; d: number; y: number }, nz: number, nx: number) {
  const P: PropPart[] = []; for (let i = 0; i < nx; i++) { const x = -q.w / 2 + (i * q.w) / (nx - 1); P.push(B("dark", 0.08, 0.05, q.d, x, 0.3, 0, U, 0), B("dark", 0.08, 0.05, q.d, x, 0, 0, U, 0)); const n = Math.round(q.d / 0.9); for (let k = 0; k < n; k++) P.push(B("metal", 0.03, 0.4, 0.03, x, 0.15, -q.d / 2 + (k + 0.5) * (q.d / n), [k % 2 ? 0.75 : -0.75, 0, 0], 0)); }
  for (let k = 0; k <= nz; k++) { const z = -q.d / 2 + (k * q.d) / nz; P.push(B("dark", q.w, 0.07, 0.07, 0, 0.16, z, U, 0)); for (const x of [-q.w / 2, 0, q.w / 2]) P.push(C("steel", 0.01, H - q.y - 0.35, x, 0.32 + (H - q.y - 0.35) / 2, z, U, 1, 6)); }
  for (const s of [-1, 1]) P.push(B("steel", 0.02, 0.09, q.d, q.w / 4 + s * 0.17, 0.39, 0, U, 0)); for (let k = 0; k < q.d / 0.5; k++) P.push(B("steel", 0.34, 0.012, 0.03, q.w / 4, 0.355, -q.d / 2 + 0.2 + k * 0.5, U, 0)); (["rubber", "blue", "red", "rubber"] as PropRole[]).forEach((r, i) => P.push(C(r, 0.028, q.d, q.w / 4 - 0.1 + i * 0.065, 0.385, 0, X90, 1, 6)));
  pon(zona, P, q.x, q.y, q.z);
}

/** Luminarias de cada zona: frías y bajas en la armería, campanas naranjas en la forja, cálidas en el estar, industriales en el almacén. */
function luces(lum: LumBatch, low: boolean) {
  const todo = [{ s0: -23.7, s1: 23.7, t0: 0.4, t1: BACK - 0.4 }];
  const una = (kind: Parameters<LumBatch["put"]>[0], opt: Parameters<LumBatch["put"]>[1], x: number, y: number, z: number, yaw: number, tint: number, k: number, charco: number) => { const o = { tint, k }, { at, half } = lum.put(kind, { ...opt, low }, x, y, z, yaw, o); if (charco) lum.pool(at, half, Math.abs(Math.sin(yaw)) < 0.5, 0.036, todo, charco, o); };
  const L = Math.PI / 2, a = TECHOS.armeria, o = TECHOS.operaciones, e = TECHOS.estar;
  for (const z of [3.4, 7.2, 11.4, 15.4]) for (const x of [a.x - 2.9, a.x + 2.2]) una("tubes", { L: 2.2 }, x, a.y, z, L, 0xcfe4ff, 0.95, 9);
  for (const [x, z] of [[-20.6, 21.4], [-16.9, 21.3], [-19.2, 25.8]]) una("bell", { drop: H - (z > 23 ? 3.9 : 4.4) }, x, H, z, 0, 0xff9a4e, 0.95, 12);
  for (const z of [-0.33, 0, 0.33]) una("bar", { L: 2.6 }, e.x - 2.4, e.y + 0.02, e.z + z * e.d, 0, 0xffc98a, 0.62, 6), una("bar", { L: 2.6 }, e.x + 2.4, e.y + 0.02, e.z + z * e.d, 0, 0xffc98a, 0.62, 6);
  for (const x of [-20.6, -19.3, -18]) una("pendant", { drop: H - 2.55 }, x, H, BACK - 0.95, 0, 0xffbe78, 0.8, 5);
  for (const [x, z] of [[10.5, 36.2], [15.5, 36.2], [20.2, 33.2], [13, 31]]) una("bell", { drop: H - 4.7 }, x, H, z, 0, 0xfff0cf, 1, 13);
  for (const z of [8, 12.4, 22, 26]) for (const x of [o.x - 2.2, o.x + 2.2]) una("louver", { L: 2.2 }, x, o.y, z, L, 0xffe2b4, 0.8, 8);
  // Eje: campanas altas con su charco cada seis metros, y luz rebotada en la cubierta para que se lea la estructura
  for (const z of CAMPANAS) una("bell", { drop: H - 5.75 }, 0, H, z, 0, 0xfff0d8, 1, 0), [1.95, 1.6].forEach((h, i) => lum.pool(new THREE.Vector3(0, h, z), 0.2, true, 0.04 + i * 0.004, todo, 9, { tint: 0xffe9c8, k: 1 })); // (el charco multiplica el suelo, y la rejilla es muy oscura: dos capas, y de noche el resplandor de hallcentro)
  for (const [z, k] of [[2.2, 0.5], [9, 0.55], [17, 0.5], [25, 0.45], [33, 0.35]]) for (const x of [-9, 0, 9]) lum.pool(new THREE.Vector3(x, H - 2.2, z), 1.6, true, H - 0.045, todo, 7 * k, { tint: 0xdfe6ee, k });
  for (const [x, z, c] of [[-8.2, 13.6, 0xe9f1ff], [7.2, 12.4, 0xffe6c0], [7.9, 19.4, 0xffe6c0]]) for (const h of [1.95, 1.6]) lum.pool(new THREE.Vector3(x, h, z), 0.4, false, 0.034 + h * 0.002, todo, 9, { tint: c, k: 1 });
  for (const x of [-1.9, 1.9]) una("flood", {}, x, 5.7, 35.2, Math.PI, 0xffd9a0, 0.9, 0);
  una("louver", { L: 3 }, 17, 3.6, 1.6, 0, 0xf4f1e6, 0.85, 9); una("louver", { L: 2.4 }, -8.6, 3.6, 1.2, 0, 0xf4f1e6, 0.7, 7);
}
