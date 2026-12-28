// Piezas propias de los niveles a mano (armarios de servidores, cápsulas de inmersión, tornos, columna del núcleo, calderas…) y
// el vestido de la obra: pilares, zócalos, cornisas, marcos, puertas, escaleras, barandillas, bandejas y conductos. Mismo sistema
// que el atrezo (props/detail.ts): datos en metros, frente a +Z, suelo en y = 0. `rack` y `rackTras` son láminas (texturas.ts).
import * as F from "./piezasfundicion";
import { piezaArchivo } from "./piezasarchivo";
import { B, bolts, C, K, louvre, put, range, T, V3, W, X90, Z90 } from "../props/detail";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PropPart, PropRole } from "../props/catalog";
import type { PiezaId } from "../../data/niveles/tipos";

/** Caja de choque local: centro en x, base en y, centro en z y medidas. */
export interface Bulto { x: number; y: number; z: number; w: number; h: number; d: number }
export interface Pieza { partes: PropPart[]; bultos: Bulto[]; /** Metal, goma… (sonido del impacto). */ suena?: string }
export { B };
const lam = (id: "rack" | "rackTras" | "cartuchos") => id as unknown as PropRole;
const CORTEZA = "corteza" as unknown as PropRole, TIERRA = "tierra" as unknown as PropRole, HOJA = "hoja" as unknown as PropRole, SECO = HOJA;
export const bulto = (w: number, h: number, d: number, x = 0, y = 0, z = 0): Bulto => ({ x, y, z, w, h, d });
const tubo = (role: PropRole, r: number, ...p: V3[]) => W(role, r, ...p);

const HIELO = "hielo" as unknown as PropRole, LATON = "laton" as unknown as PropRole, NOGAL = "nogal" as unknown as PropRole;
/** Estufa industrial de resistencias: bastidor con patas, reflector y reja. Las resistencias van aparte (se encienden). */
const estufa = (): PropPart[] => [
  B("dark", 0.9, 0.05, 0.5, 0, 0.025, 0), ...[-1, 1].flatMap((s) => [B("metal", 0.07, 1.02, 0.36, s * 0.4, 0.55, 0, undefined, 0.015), B("steel", 0.03, 0.9, 0.03, s * 0.36, 0.56, 0.2, undefined, 0)]), B("steel", 0.74, 0.74, 0.03, 0, 0.62, -0.09), B("metal", 0.88, 0.07, 0.4, 0, 1.09, 0, undefined, 0.02), B("metal", 0.76, 0.16, 0.3, 0, 0.16, 0),
  ...range(7).map((i) => B("dark", 0.012, 0.76, 0.012, -0.3 + i * 0.1, 0.62, 0.2, undefined, 0)), ...[0.27, 0.62, 0.97].map((y) => B("dark", 0.74, 0.014, 0.014, 0, y, 0.205, undefined, 0)), B("yellow", 0.3, 0.05, 0.004, 0, 1.09, 0.203, undefined, 0), C("dark", 0.035, 0.03, 0.26, 0.16, 0.16, X90), tubo("rubber", 0.022, [-0.3, 0.14, -0.2], [-0.42, 0.05, -0.34], [-0.7, 0.03, -0.4]),
];
/** Las tres resistencias de una estufa, en una malla. */
export const resistencias = () => mergeGeometries([-0.2, 0, 0.2].map((y) => new THREE.CylinderGeometry(0.024, 0.024, 0.7, 8).rotateZ(Math.PI / 2).translate(0, 0.62 + y, 0.08)))!;
/** Nodo de enlace: bancada con su armario de mando y, encima, un haz de fibras que baja del techo entre cuatro nervios. Solo luce el tramo de arriba: abajo está apagado. */
const FIBRAS = range(9).map((i): [number, number] => [Math.sin((i * Math.PI * 2) / 9) * 0.27, Math.cos((i * Math.PI * 2) / 9) * 0.27]);
const nodo = (): PropPart[] => [
  B("dark", 3.0, 0.24, 3.0, 0, 0.12, 0, undefined, 0.03), B("steel", 2.8, 0.05, 2.8, 0, 0.265, 0), ...range(4).flatMap((i) => put([B("metal", 1.2, 0.07, 0.04, 0, 0.18, 1.5, undefined, 0.01), ...louvre("dark", 4, 0.5, -1.0, 0.07, 0.04, 1.505), ...louvre("dark", 4, 0.5, 1.0, 0.07, 0.04, 1.505), B("metal", 0.26, 0.26, 0.44, 0, 0.4, 0.8, [-0.35, 0, 0], 0.03), tubo("rubber", 0.05, [0.3, 0.32, 1.3], [0.32, 0.42, 0.95], [0.3, 0.9, 0.46]), tubo("blue", 0.035, [-0.3, 0.32, 1.3], [-0.32, 0.42, 0.95], [-0.3, 0.9, 0.46])], 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2)),
  B("metal", 0.62, 0.62, 0.62, 0, 0.6, 0, undefined, 0.03), ...range(4).flatMap((i) => put([...louvre("dark", 5, 0.4, 0, 0.42, 0.07, 0.32)], 0, 0, 0, (i * Math.PI) / 2)), C("dark", 0.4, 0.14, 0, 0.98, 0, undefined, 0.9, 20), T("steel", 0.38, 0.025, 0, 1.05, 0, X90),
  C("dark", 0.17, 6.4, 0, 4.5, 0, undefined, 1, 12), ...FIBRAS.flatMap(([x, z], i) => [C("blue", 0.034, 4.1, x, 3.35, z, undefined, 1, 8), C(i % 3 ? "accent" : "glow", 0.04, 2.3, x, 6.55, z, undefined, 1, 8)]), ...range(2).map((k) => T("accent", 0.39, 0.02, 0, 6.1 + k * 1.05, 0, X90)), ...range(12).map((k) => C("dark", 0.34, 0.06, 0, 1.6 + k * 0.52, 0, undefined, 1, 16)),
  ...range(4).flatMap((i) => put([B("dark", 0.09, 7.0, 0.1, 0, 4.4, 0.44, undefined, 0.02), B("steel", 0.03, 6.8, 0.02, 0, 4.4, 0.5, undefined, 0), ...range(6).map((k) => B("metal", 0.14, 0.09, 0.15, 0, 1.9 + k * 1.05, 0.45, undefined, 0.02))], 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2)), ...range(6).map((k) => T("steel", 0.44, 0.025, 0, 1.9 + k * 1.05, 0, X90)),
  C("dark", 0.62, 0.3, 0, 7.75, 0, undefined, 1.15, 20), ...range(4).map((i) => { const a = (i * Math.PI) / 2; return tubo("pipe", 0.07, [Math.sin(a) * 0.5, 7.4, Math.cos(a) * 0.5], [Math.sin(a) * 1.0, 7.55, Math.cos(a) * 1.0], [Math.sin(a) * 1.3, 7.95, Math.cos(a) * 1.3]); }),
];
/** Las mismas fibras, encendidas. */
const nodoLuz = (): PropPart[] => [...FIBRAS.map(([x, z], i) => C(i % 3 ? "accent" : "glow", 0.042, 6.4, x, 4.5, z, undefined, 1, 8)), ...range(6).map((k) => T("accent", 0.39, 0.02, 0, 1.9 + k * 1.05, 0, X90)), ...range(4).flatMap((i) => put([B("accent", 1.2, 0.02, 0.012, 0, 0.225, 1.525, undefined, 0)], 0, 0, 0, Math.PI / 4 + (i * Math.PI) / 2))];
/** Ramal de la columna: un paño de fibras que sube por la pared, en su bastidor. De alto `h`. */
const ramal = (h: number): PropPart[] => [
  B("dark", 1.8, h, 0.16, 0, h / 2, -0.17, undefined, 0), B("metal", 1.8, 0.5, 0.5, 0, 0.25, 0, undefined, 0.03), ...louvre("dark", 5, 1.3, 0, 0.12, 0.06, 0.255), B("accent", 1.2, 0.02, 0.01, 0, 0.45, 0.254, undefined, 0), ...[-1, 1].flatMap((s) => [B("metal", 0.2, h, 0.44, s * 0.8, h / 2, 0, undefined, 0.02), B("steel", 0.04, h - 0.3, 0.03, s * 0.8, h / 2, 0.23, undefined, 0), tubo("rubber", 0.035, [s * 0.64, 0.5, 0.02], [s * 0.64, h / 2, 0.05], [s * 0.64, h, 0.02])]),
  ...range(9).map((i) => C(i % 3 === 1 ? "glow" : "accent", i % 3 === 1 ? 0.05 : 0.034, h - 0.7, -0.5 + i * 0.125, 0.5 + (h - 0.7) / 2, i % 2 ? 0.04 : 0, undefined, 1, 8)), ...range(Math.floor((h - 0.8) / 0.62)).flatMap((k) => [B("dark", 1.36, 0.07, 0.24, 0, 1.0 + k * 0.62, 0.02, undefined, 0), B("steel", 1.42, 0.03, 0.02, 0, 1.0 + k * 0.62, 0.15, undefined, 0)]), B("metal", 1.8, 0.24, 0.5, 0, h - 0.12, 0, undefined, 0.02),
];
/** Marco de la compuerta estanca, pegado al muro: jambas de acero con junta, dintel con los motores y las botellas de aire a los lados. */
const marcoEstanco = (): PropPart[] => [
  ...[-1, 1].flatMap((s) => [B("metal", 0.5, 3.5, 0.42, s * 1.8, 1.75, 0.21, undefined, 0.03), B("rubber", 0.07, 3.24, 0.1, s * 1.52, 1.62, 0.38, undefined, 0.02), B("steel", 0.05, 3.2, 0.03, s * 1.68, 1.7, 0.43, undefined, 0), ...range(5).map((i) => B("dark", 0.2, 0.3, 0.05, s * 1.87, 0.5 + i * 0.66, 0.43, undefined, 0.012)), ...range(5).map((i) => C("steel", 0.03, 0.05, s * 1.87, 0.83 + i * 0.66, 0.43, X90, 1, 8)), B("accent", 0.022, 2.6, 0.012, s * 1.61, 1.7, 0.426, undefined, 0),
    C("white", 0.15, 1.5, s * 2.26, 1.02, 0.2, undefined, 1, 16), C("steel", 0.06, 0.16, s * 2.26, 1.84, 0.2, undefined, 0.7, 10), B("dark", 0.36, 0.07, 0.2, s * 2.22, 0.62, 0.1), B("dark", 0.36, 0.07, 0.2, s * 2.22, 1.4, 0.1), tubo("pipe", 0.025, [s * 2.26, 1.92, 0.2], [s * 2.24, 2.4, 0.22], [s * 2.0, 2.7, 0.3])]),
  B("metal", 4.1, 0.56, 0.48, 0, 3.52, 0.24, undefined, 0.03), B("rubber", 3.1, 0.08, 0.1, 0, 3.22, 0.38, undefined, 0.02), ...[-1.1, 1.1].flatMap((x) => [...louvre("dark", 4, 0.8, x, 3.4, 0.07, 0.485), C("dark", 0.17, 0.7, x, 3.92, 0.2, Z90, 1, 16), C("steel", 0.18, 0.05, x, 3.92, 0.2, Z90, 1, 16)]), B("dark", 0.9, 0.26, 0.03, 0, 3.52, 0.49), tubo("pipe", 0.04, [-0.75, 3.92, 0.2], [0, 3.98, 0.2], [0.75, 3.92, 0.2]),
  B("steel", 3.0, 0.02, 0.5, 0, 0.01, 0.2, undefined, 0), ...range(9).map((i) => B("dark", 0.2, 0.006, 0.4, -1.28 + i * 0.32, 0.022, 0.2, undefined, 0)),
];
/** Escarcha en grumos al pie de algo de ancho `w`, por la cara `s`, y carámbanos colgando de `y`. */
const helado = (w: number, y: number, z: number, v: number): PropPart[] => [-1, 1].flatMap((s) => [...range(4).map((i) => K(HIELO, 0.3 + ((i * 3 + v) % 3) * 0.09, 0.05 + ((i * 5 + v) % 4) * 0.015, 0.1, -w / 2 + 0.2 + (i * (w - 0.4)) / 3, 0.03, s * (z + 0.03), [0, (i + v) * 0.2, 0])), ...range(9).map((i): PropPart => C(HIELO, 0.013, 0.05 + ((i * 5 + v * 3) % 4) * 0.035, -w / 2 + 0.12 + (i * (w - 0.24)) / 8 + ((i * 3) % 4) * 0.02, y - 0.025 - ((i * 5 + v * 3) % 4) * 0.0175, s * (z + 0.02), [Math.PI, 0, 0], 0.1, 5))]);
/** Armario frío: dos columnas de equipos por cara, con sus pilotos, entre los dos intercambiadores que los enfrían. */
const armarioFrio = (v: boolean, hielo = true): PropPart[] => [
  B("dark", 2.0, 0.12, 0.7, 0, 0.06, 0, undefined, 0), B("dark", 1.9, 2.28, 0.56, 0, 1.26, 0, undefined, 0), B("metal", 2.02, 0.1, 0.72, 0, 2.45, 0), B("dark", 1.1, 0.06, 0.3, 0, 2.53, 0, undefined, 0),
  ...[-1, 1].flatMap((s) => [B(lam("rack"), 1.2, 2.28, 0.02, 0, 1.26, s * 0.29, undefined, 0), ...[-0.6, 0, 0.6].map((x) => B("metal", 0.05, 2.3, 0.07, x, 1.26, s * 0.31, undefined, 0)), ...[-1, 1].flatMap((q) => [B("metal", 0.38, 2.28, 0.04, q * 0.81, 1.26, s * 0.31, undefined, 0.01), ...louvre("dark", 7, 0.24, q * 0.81, 0.36, 0.07, s * 0.335), ...louvre("dark", 5, 0.24, q * 0.81, 1.86, 0.07, s * 0.335), B("steel", 0.02, 0.3, 0.03, q * 0.68, 1.3, s * 0.345, undefined, 0), C("white", 0.075, 0.02, q * 0.84, 1.34, s * 0.335, X90, 1, 14), B("accent", 0.1, 0.02, 0.008, q * 0.84, 1.58, s * 0.334, undefined, 0)])]),
  ...[-1, 1].flatMap((q) => [tubo("pipe", 0.05, [q * 0.81, 2.5, 0.12], [q * 0.81, 2.62, 0.12], [q * 0.4, 2.66, 0.12]), tubo("blue", 0.035, [q * 0.81, 2.5, -0.12], [q * 0.81, 2.6, -0.12], [q * 0.4, 2.64, -0.12])]), C("pipe", 0.05, 0.84, 0, 2.66, 0.12, Z90, 1, 10), C("blue", 0.035, 0.84, 0, 2.64, -0.12, Z90, 1, 10), ...(hielo ? helado(2.0, 2.4, 0.35, v ? 1 : 0) : []),
];
/** Bancada criogénica: cuba baja de acero con los módulos de pie dentro, a la vista tras la tapa, y sus mangueras de frío. */
const criobancada = (v: boolean): PropPart[] => [
  B("dark", 2.0, 0.1, 0.92, 0, 0.05, 0, undefined, 0), B("metal", 2.1, 0.86, 1.0, 0, 0.53, 0, undefined, 0.03), ...[-1, 1].flatMap((s) => [B(lam("rack"), 1.2, 0.5, 0.012, 0, 0.55, s * 0.503, undefined, 0), ...[-0.62, 0.62].map((x) => B("steel", 0.04, 0.6, 0.03, x, 0.55, s * 0.51, undefined, 0)), ...[-1, 1].flatMap((q) => [...louvre("dark", 4, 0.28, q * 0.84, 0.36, 0.08, s * 0.505), B("accent", 0.12, 0.018, 0.006, q * 0.84, 0.76, s * 0.503, undefined, 0)]), B("steel", 2.14, 0.05, 0.05, 0, 0.94, s * 0.5, undefined, 0.01)]),
  ...(v ? [B("white", 2.1, 0.14, 1.0, 0, 1.03, 0, undefined, 0.04), ...[-0.6, 0, 0.6].map((x) => B("steel", 0.06, 0.03, 0.98, x, 1.105, 0, undefined, 0)), ...[-0.3, 0.3].map((x) => B("dark", 0.26, 0.03, 0.05, x, 1.11, 0.36))]
    : [B("dark", 1.98, 0.02, 0.88, 0, 0.965, 0, undefined, 0), ...range(15).map((i) => B(i % 5 === 2 ? "steel" : "dark", 0.045, 0.08, 0.74, -0.84 + i * 0.12, 1.01, 0, undefined, 0)), ...range(15).map((i) => B("accent", 0.012, 0.012, 0.6, -0.78 + i * 0.12, 0.982, 0, undefined, 0)), B("glass", 1.98, 0.012, 0.88, 0, 1.075, 0, undefined, 0), ...[-1, 1].flatMap((s) => [B("steel", 2.1, 0.14, 0.06, 0, 1.03, s * 0.47, undefined, 0.012), B("steel", 0.06, 0.14, 0.92, s * 1.02, 1.03, 0, undefined, 0.012)]), B("steel", 0.4, 0.05, 0.92, 0, 1.085, 0, undefined, 0.012)]),
  ...[-1, 1].flatMap((s) => [C("steel", 0.06, 0.12, s * 1.08, 0.66, 0.2, Z90, 1, 12), C("steel", 0.06, 0.12, s * 1.08, 0.66, -0.2, Z90, 1, 12)]), tubo("rubber", 0.045, [1.12, 0.66, 0.2], [1.3, 0.6, 0.22], [1.34, 0.12, 0.3], [1.2, 0.05, 0.5]), tubo("blue", 0.04, [1.12, 0.66, -0.2], [1.28, 0.58, -0.22], [1.3, 0.12, -0.26], [1.14, 0.05, -0.5]), ...helado(2.0, 0.92, 0.5, v ? 1 : 0),
];
/** Techo de cristal de un pasillo frío, a 2,6 m entre dos filas de armarios: bastidor, paños y una tira de luz a cada lado. Dos metros a lo largo de Z y `w` de ancho. */
const cubierta = (w: number): PropPart[] => [
  ...[-1, 1].flatMap((s) => [B("steel", 0.07, 0.12, 2.0, (s * w) / 2, 2.64, 0, undefined, 0.01), B("accent", 0.03, 0.014, 1.9, s * (w / 2 - 0.05), 2.578, 0, undefined, 0), B("dark", w, 0.09, 0.06, 0, 2.66, s * 0.97, undefined, 0.01)]), B("dark", 0.05, 0.08, 1.9, 0, 2.66, 0, undefined, 0), ...[-1, 1].map((s) => B("glass", w / 2 - 0.08, 0.012, 1.86, (s * w) / 4, 2.68, 0, undefined, 0)), ...[-1, 1].flatMap((s) => [-1, 1].map((q) => B("dark", 0.02, 0.62, 0.02, s * (w / 2 - 0.2), 3.0, q * 0.8, undefined, 0))),
];
/** Tapón de hielo de un vano: bloques irregulares con carámbanos y la puerta que hay debajo asomando. */
const tapon = (w: number, h: number): PropPart[] => [
  B("metal", w, h, 0.1, 0, h / 2, 0, undefined, 0), ...[-1, 1].flatMap((s) => [B("dark", 0.05, h * 0.9, 0.12, s * 0.06, h / 2, 0, undefined, 0), ...range(5).flatMap((i) => range(3).map((j): PropPart => K(HIELO, w * (0.36 + ((i * 7 + j * 3) % 5) * 0.03), h * 0.27, 0.26 + ((i * 5 + j) % 4) * 0.06, -w / 2 + ((j + 0.5) * w) / 3 + ((i % 2) - 0.5) * 0.16, 0.12 + i * h * 0.215, s * (0.08 + ((i + j * 2) % 3) * 0.035), [0.1 * j, i * 1.7 + j, 0.2 * i])))]),
  ...[-1, 1].flatMap((s) => range(7).map((i): PropPart => ({ ...C(HIELO, 0.045, 0.34 + ((i * 5) % 4) * 0.14, -w / 2 + 0.14 + (i * (w - 0.28)) / 6, h - 0.26 - ((i * 5) % 4) * 0.07, s * 0.3, [Math.PI, 0, 0], 0.15, 6) }))),
];
/** Grupo compresor de frío: depósito tumbado, motor con aletas, cabezal y tubería con escarcha. */
const compresor = (): PropPart[] => [
  B("dark", 3.3, 0.12, 1.7, 0, 0.06, 0), ...[-1.3, -0.1, 1.2].map((x) => B("dark", 0.14, 0.24, 1.3, x, 0.22, 0)), C("white", 0.58, 1.9, -0.6, 0.86, 0, Z90, 1, 22), ...[-1.58, 0.38].map((x) => C("white", 0.52, 0.12, x, 0.86, 0, Z90, 1, 20)), ...[-1.2, -0.6, 0].map((x) => C("steel", 0.595, 0.045, x, 0.86, 0, Z90, 1, 22)),
  C("blue", 0.42, 0.9, 1.1, 0.78, 0, Z90, 1, 18), ...range(7).map((i) => C("blue", 0.47, 0.03, 0.72 + i * 0.12, 0.78, 0, Z90, 1, 18)), C("dark", 0.44, 0.1, 1.6, 0.78, 0, Z90, 0.9, 18), B("dark", 0.34, 0.2, 0.3, 1.1, 1.3, 0), B("metal", 0.7, 0.5, 0.62, -0.75, 1.66, 0, undefined, 0.04), ...louvre("dark", 4, 0.5, -0.75, 1.52, 0.09, 0.32), ...[-1, 1].map((s) => C("steel", 0.1, 0.4, -0.75 + s * 0.2, 2.02, 0)),
  W("pipe", 0.07, [-0.95, 2.1, 0], [-0.95, 2.36, 0], [-1.35, 2.42, -0.3], [-1.4, 2.42, -0.72]), W(HIELO, 0.1, [-0.55, 2.1, 0], [-0.52, 2.34, 0.1], [0.3, 2.38, 0.3], [0.5, 1.5, 0.45], [0.5, 0.5, 0.5]), K(HIELO, 0.4, 0.3, 0.34, 0.5, 0.42, 0.5), K(HIELO, 0.3, 0.26, 0.3, 0.3, 2.36, 0.3, [0.4, 0.8, 0]), B("white", 0.26, 0.18, 0.012, -0.6, 0.9, 0.59, undefined, 0), C("dark", 0.08, 0.05, -0.2, 1.55, 0.3, X90, 1, 14),
];
/** Módulo de cuatro armarios (2,4 m): frentes con equipos a un lado, chapa perforada al otro, zócalo, corona con cables. */
function rack(): PropPart[] {
  return [
    B("dark", 2.5, 0.1, 1.06, 0, 0.05, 0, undefined, 0), B("dark", 2.46, 2.3, 0.94, 0, 1.25, 0, undefined, 0), B(lam("rack"), 2.4, 2.3, 0.02, 0, 1.25, 0.475, undefined, 0), B(lam("rackTras"), 2.4, 2.3, 0.02, 0, 1.25, -0.475, undefined, 0),
    ...range(5).flatMap((i) => [B("metal", 0.036, 2.34, 0.05, -1.2 + i * 0.6, 1.26, 0.5, undefined, 0), B("metal", 0.036, 2.34, 0.05, -1.2 + i * 0.6, 1.26, -0.5, undefined, 0)]),
    ...[-1, 1].flatMap((s) => [B("metal", 0.04, 2.36, 1.0, s * 1.245, 1.27, 0), B("dark", 0.012, 1.5, 0.6, s * 1.27, 1.3, 0, undefined, 0), B("steel", 0.02, 0.16, 0.03, s * 1.28, 1.2, 0.36), ...range(5).map((i) => B("metal", 0.014, 0.03, 0.56, s * 1.278, 0.75 + i * 0.28, 0, undefined, 0))]),
    B("metal", 2.54, 0.09, 1.08, 0, 2.46, 0), B("dark", 2.3, 0.05, 0.34, 0, 2.53, -0.1, undefined, 0), ...range(4).map((i) => B("paper", 0.16, 0.05, 0.006, -0.9 + i * 0.6, 2.46, 0.544, undefined, 0)),
    tubo("blue", 0.018, [-1.1, 2.57, -0.05], [-0.4, 2.6, -0.12], [0.3, 2.57, -0.04], [1.1, 2.59, -0.1]), tubo("rubber", 0.026, [-1.1, 2.575, -0.18], [0, 2.6, -0.2], [1.1, 2.575, -0.16]), tubo("yellow", 0.012, [-1.1, 2.58, 0.02], [0.2, 2.61, 0.03], [1.1, 2.58, 0]),
  ];
}
/** Cápsula de inmersión: camilla inclinada bajo una cúpula abierta, con columna de vida al lado. */
function capsula(abierta: boolean): PropPart[] {
  const g = (p: PropPart[]) => p.map((q): PropPart => ({ ...q, grp: { at: [0, 0.55, -0.15], rot: [-0.18, 0, 0] } }));
  return [
    B("dark", 1.08, 0.16, 2.2, 0, 0.08, 0), B("metal", 0.8, 0.34, 1.8, 0, 0.32, 0, undefined, 0.05, 0.9), ...[-1, 1].flatMap((s) => [...louvre("steel", 4, 0.02, s * 0.41, 0.24, 0.05, 0.4), B("steel", 0.05, 0.2, 0.3, s * 0.4, 0.36, -0.6)]),
    ...g([B("white", 1.02, 0.16, 2.1, 0, 0, 0, undefined, 0.07), B("dark", 0.82, 0.06, 1.9, 0, 0.09, 0, undefined, 0.03), ...[-0.72, -0.22, 0.28, 0.74].map((z, i) => B("rubber", 0.66 - (i === 0 ? 0.24 : 0), 0.1, 0.44, 0, 0.14, z, undefined, 0.045)), ...[-1, 1].flatMap((s) => [B("white", 0.12, 0.26, 2.1, s * 0.5, 0.14, 0, undefined, 0.05), B("accent", 0.012, 0.02, 1.5, s * 0.435, 0.24, 0.1, undefined, 0), B("dark", 0.03, 0.05, 0.36, s * 0.38, 0.2, -0.1), tubo("rubber", 0.012, [s * 0.4, 0.2, -0.75], [s * 0.3, 0.42, -0.8], [s * 0.1, 0.3, -0.82])])]),
    ...(abierta ? [-1, 1].map((s) => B("steel", 0.05, 0.05, 0.7, s * 0.48, 1.12, -0.72, [-0.9, 0, 0])) : []),
    ...(() => { const y = abierta ? 1.52 : 0.98, z = abierta ? -0.62 : 0, rot: V3 = abierta ? [-0.95, 0, 0] : [-0.18, 0, 0], t = (p: PropPart): PropPart => ({ ...p, grp: { at: [0, y, z], rot } }); return [t(B("white", 1.04, 0.07, 0.24, 0, 0.0, 0.93, undefined, 0.03)), t(B("white", 1.04, 0.1, 0.5, 0, 0.04, -0.75, undefined, 0.04)), ...[-1, 1].map((s) => t(B("white", 0.1, 0.09, 1.9, s * 0.47, 0, 0, undefined, 0.035))), t(B("glass", 0.86, 0.02, 1.3, 0, 0.06, 0.16, undefined, 0)), t(B("steel", 0.3, 0.03, 0.05, 0, 0.05, 1.05)), t(B("dark", 0.5, 0.05, 0.2, 0, 0.1, -0.75))]; })(),
    B("metal", 0.34, 1.5, 0.3, 0.86, 0.75, -0.8, undefined, 0.03), B("dark", 0.3, 0.05, 0.34, 0.86, 1.52, -0.8), B("dark", 0.28, 0.34, 0.03, 0.86, 1.24, -0.64), B("screen", 0.24, 0.29, 0.01, 0.86, 1.24, -0.622, undefined, 0), ...range(4).map((i) => C(i === 1 ? "red" : "steel", 0.014, 0.02, 0.77 + i * 0.06, 0.99, -0.645, X90)), ...louvre("dark", 5, 0.2, 0.86, 0.3, 0.05, -0.645), C("steel", 0.02, 0.9, 0.98, 1.98, -0.86), tubo("steel", 0.012, [0.98, 2.42, -0.86], [0.92, 2.46, -0.8], [0.84, 2.42, -0.8]), B("glass", 0.12, 0.2, 0.05, 0.84, 2.28, -0.8, undefined, 0.02), tubo("rubber", 0.008, [0.84, 2.18, -0.8], [0.7, 1.6, -0.75], [0.46, 1.0, -0.7]),
    tubo("rubber", 0.03, [0.7, 0.2, -0.85], [0.5, 0.08, -1.05], [0.2, 0.05, -1.12]), tubo("rubber", 0.03, [0.86, 0.12, -0.96], [0.86, 0.06, -1.1], [0.5, 0.04, -1.14]),
  ];
}
/** Mostrador de recepción en U ancha, con hueco para sentarse detrás (frente a +Z). */
function mostrador(): PropPart[] {
  return [
    B("dark", 4.6, 0.1, 0.62, 0, 0.05, 0.5, undefined, 0), B("wood", 4.7, 0.92, 0.12, 0, 0.58, 0.76, undefined, 0.02), B("concrete", 4.9, 0.09, 0.62, 0, 1.1, 0.62, undefined, 0.02), B("dark", 4.7, 0.05, 0.14, 0, 0.12, 0.8), B("accent", 4.4, 0.016, 0.012, 0, 0.165, 0.834, undefined, 0),
    ...range(8).map((i) => B("dark", 0.014, 0.84, 0.01, -2.05 + i * 0.586, 0.6, 0.822, undefined, 0)), B("steel", 4.72, 0.02, 0.02, 0, 1.035, 0.82, undefined, 0),
    B("wood", 4.5, 0.04, 0.66, 0, 0.74, 0.36), ...[-1, 1].flatMap((s) => [B("wood", 0.12, 1.02, 1.5, s * 2.34, 0.56, 0.1, undefined, 0.02), B("concrete", 0.4, 0.09, 1.62, s * 2.3, 1.1, 0.06, undefined, 0.02), B("wood", 0.6, 0.04, 1.0, s * 2.0, 0.74, -0.2), B("metal", 0.42, 0.6, 0.5, s * 1.9, 0.4, -0.36), ...range(3).map((i) => B("dark", 0.16, 0.02, 0.02, s * 1.9, 0.26 + i * 0.18, -0.62))]),
    ...[-1.1, 0.35].flatMap((x, i) => [B("dark", 0.62, 0.38, 0.045, x, 1.12, 0.3, [0, i ? 0.2 : -0.1, 0]), B("screen", 0.56, 0.32, 0.01, x, 1.125, 0.272, [0, (i ? 0.2 : -0.1), 0], 0), B("dark", 0.05, 0.2, 0.05, x, 0.86, 0.32), B("dark", 0.26, 0.02, 0.18, x, 0.77, 0.32), B("dark", 0.44, 0.02, 0.15, x, 0.772, 0.06)]),
    B("dark", 0.2, 0.05, 0.24, 1.35, 0.785, 0.2, [0.1, 0.3, 0]), tubo("dark", 0.02, [1.28, 0.83, 0.12], [1.3, 0.87, 0.2], [1.36, 0.83, 0.3]), C("white", 0.04, 0.1, -0.4, 0.81, 0.16), B("paper", 0.21, 0.02, 0.29, 0.95, 0.77, 0.16, [0, 0.4, 0], 0), B("paper", 0.21, 0.006, 0.29, 0.72, 1.148, 0.6, [0, -0.3, 0], 0), C("steel", 0.035, 0.03, 1.5, 1.16, 0.62),
  ];
}
/** Torno de control: cuerpo con cristal que se esconde. */
function torno(): PropPart[] {
  return [B("steel", 0.26, 0.05, 1.5, 0, 0.025, 0, undefined, 0), B("metal", 0.22, 0.94, 1.42, 0, 0.5, 0, undefined, 0.05), B("dark", 0.24, 0.05, 1.46, 0, 0.99, 0, undefined, 0.02), ...[-1, 1].flatMap((s) => [B("dark", 0.012, 0.5, 0.9, s * 0.112, 0.5, 0, undefined, 0), B("screen", 0.13, 0.008, 0.2, 0, 1.018, s * 0.5, undefined, 0), B("accent", 0.014, 0.42, 0.014, s * 0.112, 0.52, 0.56, undefined, 0), B("steel", 0.012, 0.1, 0.16, s * 0.114, 0.2, -0.5)])];
}
/** Columna del núcleo: base con refrigeración, cuatro nervios que suben hasta el techo y el corazón de datos dentro. */
function columna(h: number): PropPart[] {
  const aro = (y: number, r: number, g: number, role: PropRole = "steel") => ({ ...T(role, r, g, 0, y, 0, X90) }), n = 8;
  return [
    C("dark", 1.95, 0.3, 0, 0.15, 0, undefined, 1, 24), C("metal", 1.7, 0.7, 0, 0.6, 0, undefined, 0.86, 24), aro(0.32, 1.86, 0.05), aro(0.97, 1.47, 0.045), C("dark", 1.36, 0.16, 0, 1.03, 0, undefined, 1, 24),
    ...range(n).flatMap((i) => { const a = (i * Math.PI * 2) / n; return put([B("metal", 0.34, 0.56, 0.16, 0, 0.56, 1.6, [-0.2, 0, 0]), ...louvre("dark", 5, 0.26, 0, 0.42, 0.07, 1.7), B("accent", 0.26, 0.022, 0.02, 0, 0.88, 1.56, undefined, 0), tubo("rubber", 0.055, [0.3, 0.16, 1.78], [0.32, 0.5, 1.72], [0.3, 0.98, 1.3])], 0, 0, 0, a); }),
    C("dark", 0.3, h - 3.4, 0, 1.1 + (h - 3.4) / 2, 0, undefined, 1, 12), ...range(9).map((i) => { const a = (i * Math.PI * 2) / 9; return C(i % 3 ? "accent" : "glow", i % 3 ? 0.05 : 0.075, h - 3.4, Math.sin(a) * 0.46, 1.1 + (h - 3.4) / 2, Math.cos(a) * 0.46, undefined, 1, 8); }), ...range(Math.floor((h - 3.4) / 0.55)).map((k) => C("dark", 0.56, 0.07, 0, 1.4 + k * 0.55, 0, undefined, 1, 18)), // (un haz de fibras alrededor de un alma oscura, con sus separadores)
    C("glass", 1.0, h - 3.4, 0, 1.1 + (h - 3.4) / 2, 0, undefined, 1, 24),
    ...range(4).flatMap((i) => { const a = (i * Math.PI) / 2 + Math.PI / 4; return put([B("dark", 0.36, h - 1.0, 0.3, 0, 1 + (h - 1) / 2, 1.18, undefined, 0.05), B("steel", 0.08, h - 1.2, 0.05, 0, 1 + (h - 1) / 2, 1.35, undefined, 0), ...range(Math.floor((h - 2.4) / 1.1)).map((k) => B("metal", 0.44, 0.13, 0.38, 0, 1.7 + k * 1.1, 1.18, undefined, 0.03)), tubo("rubber", 0.04, [0.24, 1.0, 1.24], [0.24, h / 2, 1.27], [0.24, h - 0.4, 1.24]), tubo("blue", 0.03, [-0.24, 1.0, 1.24], [-0.24, h / 2, 1.27], [-0.24, h - 0.4, 1.24])], 0, 0, 0, a); }),
    ...range(Math.floor((h - 3.4) / 1.1)).flatMap((k) => [aro(1.7 + k * 1.1, 1.02, 0.05, k % 2 ? "steel" : "dark"), aro(1.7 + k * 1.1, 0.62, 0.035, "accent")]),
    C("dark", 1.4, 0.5, 0, h - 2.05, 0, undefined, 1.16, 24), C("metal", 1.75, 0.7, 0, h - 1.45, 0, undefined, 1.1, 24), aro(h - 1.8, 1.72, 0.05), C("dark", 2.1, 1.1, 0, h - 0.55, 0, undefined, 1.0, 24), ...range(6).map((i) => { const a = (i * Math.PI) / 3; return tubo("pipe", 0.11, [Math.sin(a) * 1.9, h - 0.9, Math.cos(a) * 1.9], [Math.sin(a) * 2.6, h - 0.75, Math.cos(a) * 2.6], [Math.sin(a) * 3.0, h - 0.2, Math.cos(a) * 3.0]); }),
  ];
}
/** Cuadro general: tres armarios eléctricos con barras a la vista, seccionador grande y manguera. */
function cuadro(): PropPart[] {
  return [
    B("dark", 3.1, 0.14, 0.74, 0, 0.07, 0, undefined, 0), ...[-1.02, 0, 1.02].flatMap((x, i) => [B("metal", 1.0, 2.1, 0.66, x, 1.19, 0, undefined, 0.02), B("metal", 0.9, 1.92, 0.03, x, 1.17, 0.345), ...louvre("dark", 6, 0.5, x, 0.34, 0.045, 0.365), B("steel", 0.03, 0.22, 0.04, x + 0.38, 1.15, 0.38), ...bolts(0.366, 0.01, [x - 0.41, 2.06], [x + 0.41, 2.06], [x - 0.41, 0.28], [x + 0.41, 0.28]), ...(i === 1 ? [] : [B("dark", 0.46, 0.34, 0.02, x, 1.72, 0.366), B("screen", 0.4, 0.28, 0.01, x, 1.72, 0.378, undefined, 0), ...range(5).map((k) => C(k === 2 ? "red" : k === 4 ? "yellow" : "steel", 0.02, 0.03, x - 0.17 + k * 0.085, 1.44, 0.37, X90)), B("yellow", 0.16, 0.16, 0.006, x, 1.05, 0.366, [0, 0, 0.785], 0)])]),
    B("dark", 0.7, 1.05, 0.05, 0, 1.4, 0.37), B("yellow", 0.76, 0.04, 0.06, 0, 1.95, 0.37), B("yellow", 0.76, 0.04, 0.06, 0, 0.85, 0.37), ...range(3).map((i) => B("rust", 0.05, 0.8, 0.02, -0.2 + i * 0.2, 1.42, 0.4, undefined, 0)), ...range(6).map((i) => C("white", 0.035, 0.05, -0.2 + (i % 3) * 0.2, i < 3 ? 1.78 : 1.06, 0.42, X90)),
    ...[-0.9, -0.5, 0.5, 0.9].map((x) => C("dark", 0.06, 1.2, x, 2.84, -0.1)), tubo("rubber", 0.07, [1.45, 0.25, 0.2], [1.75, 0.1, 0.3], [2.1, 0.07, 0.1]), tubo("rubber", 0.05, [1.45, 0.4, 0.1], [1.8, 0.12, 0.0], [2.1, 0.06, -0.1]),
  ];
}
/** Grupo electrógeno grande: motor, alternador, radiador con rejilla, escape que sube y bancada con barandilla. */
function caldera(): PropPart[] {
  return [
    B("concrete", 4.4, 0.18, 2.1, 0, 0.09, 0, undefined, 0.02), ...[-0.72, 0.72].map((z) => B("dark", 4.0, 0.16, 0.18, 0, 0.26, z)), B("blue", 2.0, 1.05, 1.1, -0.35, 0.95, 0, undefined, 0.06), B("metal", 1.7, 0.42, 0.7, -0.35, 1.66, 0, undefined, 0.05), ...range(6).flatMap((i) => [B("steel", 0.2, 0.16, 0.5, -1.05 + i * 0.28, 1.9, 0, undefined, 0.03), C("steel", 0.035, 0.12, -1.05 + i * 0.28, 1.32, 0.6, X90, 1, 8)]),
    ...[-1, 1].flatMap((s) => [tubo("rust", 0.07, [-1.1, 1.62, s * 0.44], [-0.4, 1.66, s * 0.52], [0.55, 1.62, s * 0.44]), B("dark", 0.5, 0.36, 0.05, 0.25, 0.8, s * 0.57), ...range(4).map((i) => C("steel", 0.022, 0.03, 0.08 + i * 0.12, 0.6, s * 0.57, X90, 1, 6))]),
    C("blue", 0.62, 1.2, 1.35, 1.0, 0, Z90, 1, 20), ...range(6).map((i) => C("dark", 0.64, 0.035, 0.88 + i * 0.18, 1.0, 0, Z90, 1, 20)), C("metal", 0.5, 0.12, 1.98, 1.0, 0, Z90, 1, 20), B("metal", 0.5, 0.46, 0.7, 1.4, 1.76, 0, undefined, 0.03), B("dark", 0.4, 0.3, 0.02, 1.4, 1.78, 0.36), B("screen", 0.34, 0.22, 0.01, 1.4, 1.79, 0.372, undefined, 0),
    B("dark", 0.28, 1.7, 1.7, -1.72, 1.2, 0, undefined, 0.03), ...range(12).map((i) => B("steel", 0.02, 0.05, 1.5, -1.87, 0.5 + i * 0.125, 0, [0, 0, 0.5], 0)), C("steel", 0.5, 0.04, -1.55, 1.2, 0, Z90, 1, 20),
    C("rust", 0.13, 2.6, -0.35, 3.1, 0.0, undefined, 1, 12), C("steel", 0.2, 0.7, -0.35, 2.4, 0, undefined, 1, 14), ...[2.06, 2.74].map((y) => T("steel", 0.19, 0.02, -0.35, y, 0, X90)), tubo("rubber", 0.05, [-1.6, 0.6, 0.5], [-1.2, 0.36, 0.78], [-0.8, 0.5, 0.56]), tubo("red", 0.03, [0.6, 0.5, 0.6], [1.0, 0.34, 0.8], [1.5, 0.36, 0.7]),
  ];
}
/** Bancada de espera: cuatro asientos sobre viga. */
const bancos = (roto: boolean): PropPart[] => [B("dark", 2.4, 0.07, 0.09, 0, 0.36, 0), ...[-0.9, 0.9].flatMap((x) => [B("metal", 0.07, 0.36, 0.09, x, 0.18, 0), B("metal", 0.08, 0.03, 0.5, x, 0.02, 0)]), ...range(4).filter((i) => !roto || i !== 2).flatMap((i) => { const x = -0.9 + i * 0.6; return [B("dark", 0.52, 0.05, 0.46, x, 0.43, 0.02, [0.06, 0, 0], 0.02), B("dark", 0.52, 0.44, 0.045, x, 0.7, -0.25, [-0.2, 0, 0], 0.02), B("steel", 0.03, 0.14, 0.03, x - 0.28, 0.5, 0), B("steel", 0.04, 0.03, 0.34, x - 0.28, 0.6, 0)]; }), ...(roto ? [B("dark", 0.52, 0.05, 0.46, 0.5, 0.04, 0.5, [0, 0.5, 0.05], 0.02)] : [])];
/** Cama de enfermería con barandas, almohada y colchoneta. */
const cama = (usada: boolean): PropPart[] => [...[-0.85, 0.85].flatMap((z) => [-0.36, 0.36].flatMap((x) => [C("steel", 0.02, 0.5, x, 0.3, z), C("rubber", 0.05, 0.035, x, 0.05, z, Z90)])), B("metal", 0.84, 0.07, 1.96, 0, 0.52, 0), B("white", 0.8, 0.14, 1.9, 0, 0.63, 0, undefined, 0.05), B("white", 0.52, 0.1, 0.34, 0, 0.74, -0.74, [0.08, usada ? 0.2 : 0, 0], 0.045), B("metal", 0.84, 0.5, 0.05, 0, 0.8, -0.98, undefined, 0.02), B("metal", 0.84, 0.3, 0.05, 0, 0.7, 0.98, undefined, 0.02), ...[-1, 1].flatMap((s) => [C("steel", 0.012, 0.9, s * 0.43, 0.86, -0.1, X90), C("steel", 0.012, 0.9, s * 0.43, 0.74, -0.1, X90), ...[-0.5, -0.1, 0.32].map((z) => C("steel", 0.01, 0.26, s * 0.43, 0.75, z))]), ...(usada ? [B("blue", 0.86, 0.05, 1.0, 0.06, 0.72, 0.42, [0, 0.12, 0.04], 0.02), B("blue", 0.3, 0.4, 0.04, 0.46, 0.5, 0.5, [0, 0.12, 0.1], 0.015)] : [B("blue", 0.83, 0.04, 1.1, 0, 0.715, 0.38, undefined, 0.02)])];
/** Botiquín de pared. */
const botiquin = (): PropPart[] => [B("white", 0.6, 0.62, 0.2, 0, 0, 0.1, undefined, 0.02), B("dark", 0.62, 0.02, 0.22, 0, 0.32, 0.1), B("red", 0.24, 0.07, 0.012, 0, 0.04, 0.206, undefined, 0), B("red", 0.07, 0.24, 0.013, 0, 0.04, 0.206, undefined, 0), B("steel", 0.14, 0.03, 0.03, 0, -0.22, 0.21), B("accent", 0.4, 0.018, 0.012, 0, 0.26, 0.206, undefined, 0)];
/** Ventilador de pared con marco y rejilla. */
const ventilador = (): PropPart[] => [B("dark", 1.5, 1.5, 0.12, 0, 0, 0.06, undefined, 0.03), C("dark", 0.66, 0.1, 0, 0, 0.09, X90, 1, 24), T("steel", 0.67, 0.035, 0, 0, 0.14), ...range(6).map((i) => B("metal", 0.17, 0.6, 0.02, Math.sin(i * 1.047) * 0.34, Math.cos(i * 1.047) * 0.34, 0.12, [0.3, 0, -i * 1.047], 0)), C("steel", 0.12, 0.08, 0, 0, 0.13, X90, 1, 12), ...range(5).map((i) => T("steel", 0.12 + i * 0.12, 0.006, 0, 0, 0.17)), ...range(4).map((i) => B("steel", 1.3, 0.014, 0.01, 0, 0, 0.17, [0, 0, (i * Math.PI) / 4], 0)), ...bolts(0.125, 0.018, [-0.68, 0.68], [0.68, 0.68], [-0.68, -0.68], [0.68, -0.68])];
/** Cajas de repuesto apiladas (plástico técnico con tapa y etiqueta). */
function cajas(v: boolean): PropPart[] {
  const c = (w: number, h: number, d: number, r: PropRole): PropPart[] => [B(r, w, h, d, 0, h / 2, 0, undefined, 0.03), B("dark", w + 0.03, 0.05, d + 0.03, 0, h - 0.04, 0, undefined, 0.012), ...[-1, 1].flatMap((s) => [B("steel", 0.09, 0.1, 0.02, s * w * 0.3, h - 0.07, d / 2 + 0.014), B("dark", 0.02, 0.09, 0.24, s * (w / 2 + 0.006), h * 0.55, 0), B(r, 0.05, h - 0.12, 0.02, s * (w / 2 - 0.05), h / 2 - 0.03, d / 2 + 0.006, undefined, 0)]), B("paper", w * 0.3, h * 0.24, 0.006, 0, h * 0.42, d / 2 + 0.004, undefined, 0)];
  return v ? [...c(1.2, 0.72, 0.8, "metal"), ...put(c(0.8, 0.5, 0.6, "olive"), -0.12, 0.73, 0.02, 0.16)] : [...c(1.2, 0.72, 0.8, "olive"), ...put(c(1.2, 0.72, 0.8, "metal"), 0.03, 0.73, 0, -0.05), ...put(c(0.6, 0.4, 0.5, "yellow"), 1.0, 0, 0.12, 0.5)];
}
/** Mesa de mando de seguridad: tablero en arco con seis monitores. */
function mesaMando(): PropPart[] {
  const tramo = (x: number, z: number, a: number, on: number): PropPart[] => put([B("dark", 1.36, 0.7, 0.05, 0, 0.36, -0.2), B("metal", 1.4, 0.06, 0.8, 0, 0.74, 0.1, undefined, 0.015), B("rubber", 1.4, 0.05, 0.05, 0, 0.74, 0.5), B("metal", 1.4, 0.34, 0.1, 0, 0.94, -0.26, [-0.25, 0, 0]), ...range(9).map((i) => B(i % 4 === on ? "accent" : i % 3 ? "steel" : "red", 0.05, 0.03, 0.02, -0.56 + i * 0.14, 0.9, -0.195, [-0.25, 0, 0], 0)), ...range(2).flatMap((i) => [B("dark", 0.64, 0.42, 0.05, -0.34 + i * 0.68, 1.34, -0.22, [-0.08, 0, 0]), B("screen", 0.58, 0.36, 0.01, -0.34 + i * 0.68, 1.342, -0.192, [-0.08, 0, 0], 0), B("dark", 0.06, 0.2, 0.05, -0.34 + i * 0.68, 1.08, -0.27)]), B("dark", 0.46, 0.02, 0.16, -0.1, 0.785, 0.22), ...range(3).map((i) => B("rubber", 0.42, 0.012, 0.03, -0.1, 0.8, 0.17 + i * 0.045, undefined, 0))], x, 0, z, a);
  return [...tramo(0, 0, 0, 1), ...tramo(-1.36, 0.32, 0.45, 2), ...tramo(1.36, 0.32, -0.45, 0)];
}
const archivador = (abierto: boolean): PropPart[] => [B("metal", 0.5, 1.34, 0.58, 0, 0.69, 0, undefined, 0.015), B("dark", 0.5, 0.04, 0.56, 0, 0.02, 0), ...range(4).flatMap((i) => { const z = abierto && i === 2 ? 0.52 : 0.3, y = 0.2 + i * 0.32; return [B("metal", 0.44, 0.29, 0.02, 0, y, z), B("steel", 0.16, 0.025, 0.03, 0, y + 0.03, z + 0.02), B("paper", 0.1, 0.045, 0.006, 0, y + 0.09, z + 0.012, undefined, 0), ...(abierto && i === 2 ? [B("dark", 0.42, 0.24, 0.24, 0, y - 0.01, 0.4, undefined, 0), B("paper", 0.34, 0.03, 0.2, 0, y + 0.12, 0.4, undefined, 0)] : [])]; })];
/** Maleta de herramientas abierta. */
const maleta = (): PropPart[] => [B("red", 0.56, 0.16, 0.34, 0, 0.08, 0, undefined, 0.02), B("dark", 0.5, 0.02, 0.28, 0, 0.16, 0, undefined, 0), B("red", 0.56, 0.32, 0.05, 0, 0.32, -0.2, [-0.25, 0, 0], 0.02), ...range(5).map((i) => C(i % 2 ? "steel" : "yellow", 0.014, 0.2, -0.2 + i * 0.09, 0.18, 0, [Math.PI / 2, 0, 0.2 * i], 1, 6)), C("steel", 0.02, 0.34, 0.5, 0.03, 0.24, [Math.PI / 2, 0, 0.7], 1, 6)];
/** Arco detector del control de acceso. */
const arco = (): PropPart[] => [...[-1, 1].flatMap((s) => [B("metal", 0.2, 2.3, 0.5, s * 0.85, 1.15, 0, undefined, 0.04), B("dark", 0.02, 1.7, 0.3, s * 0.745, 1.2, 0, undefined, 0), B("accent", 0.012, 1.5, 0.03, s * 0.735, 1.2, 0.12, undefined, 0), B("dark", 0.26, 0.06, 0.56, s * 0.85, 0.03, 0)]), B("metal", 1.9, 0.26, 0.5, 0, 2.42, 0, undefined, 0.04), B("dark", 0.6, 0.13, 0.02, 0, 2.42, 0.255), B("screen", 0.52, 0.08, 0.01, 0, 2.42, 0.268, undefined, 0)];
/** Valla de obra plegable. */
const vallado = (): PropPart[] => [...[-0.9, 0.9].flatMap((x) => [B("yellow", 0.05, 1.0, 0.05, x, 0.5, 0), B("dark", 0.08, 0.05, 0.56, x, 0.03, 0)]), ...[0.35, 0.92].map((y) => B("yellow", 1.8, 0.09, 0.03, 0, y, 0.02)), ...range(5).map((i) => B("dark", 0.13, 0.092, 0.034, -0.72 + i * 0.36, 0.92, 0.021, [0, 0, 0], 0)), ...range(8).map((i) => B("steel", 0.02, 0.5, 0.02, -0.7 + i * 0.2, 0.63, 0.02, undefined, 0))];
const cascotes = (): PropPart[] => [...range(11).map((i) => K(i % 4 ? "concrete" : "rust", 0.3 - i * 0.018, 0.2 - i * 0.01, 0.26 - i * 0.014, Math.sin(i * 2.4) * 0.12 * Math.sqrt(i) * 1.8, 0.06, Math.cos(i * 2.4) * 0.1 * Math.sqrt(i) * 1.8, [0, i, 0])), B("white", 0.6, 0.02, 0.58, 0.3, 0.1, 0.2, [0.3, 0.5, 0.1]), B("white", 0.4, 0.02, 0.5, -0.5, 0.04, -0.2, [0.05, 0.9, 0.08])];
/** Bolsa de cadáver / manta sobre alguien en el suelo. */
const manta = (): PropPart[] => [B("blue", 0.62, 0.26, 1.72, 0, 0.13, 0, [0, 0.06, 0], 0.11), B("blue", 0.36, 0.3, 0.36, 0, 0.15, -0.72, undefined, 0.12), B("blue", 0.4, 0.2, 0.4, 0.03, 0.12, 0.7, undefined, 0.09), B("dark", 0.2, 0.1, 0.12, -0.12, 0.05, 0.98, [0.3, 0.1, 0], 0.04), B("dark", 0.2, 0.1, 0.12, 0.14, 0.05, 1.0, [0.3, -0.3, 0], 0.04)];

/** Puesto de oficina: mampara en L tapizada, mesa, cajonera, monitor y silla. Se sienta uno por +Z. */
function puesto(v: boolean): PropPart[] {
  return [
    ...[[1.8, 0, -0.46, 0], [1.3, -0.9, 0.18, Math.PI / 2]].flatMap(([l, x, z, a]) => put([B("cloth", l - 0.06, 1.12, 0.05, 0, 0.74, 0, undefined, 0.012), B("dark", l, 0.05, 0.07, 0, 1.33, 0, undefined, 0.01), B("dark", l, 0.05, 0.06, 0, 0.16, 0, undefined, 0), ...[-1, 1].map((s) => B("dark", 0.05, 1.34, 0.07, s * (l / 2 - 0.02), 0.67, 0, undefined, 0.01)), B("paper", 0.2, 0.28, 0.006, l * 0.22, 1.02, 0.03, [0, 0, 0.05], 0), B("yellow", 0.075, 0.075, 0.006, -l * 0.1, 1.06, 0.03, [0, 0, -0.1], 0), B("paper", 0.075, 0.075, 0.006, -l * 0.1 - 0.1, 1.0, 0.03, undefined, 0)], x, 0, z, a)),
    B("white", 1.68, 0.035, 0.72, 0, 0.74, -0.06, undefined, 0.01), B("steel", 0.05, 0.72, 0.05, 0.78, 0.36, 0.24), B("steel", 0.05, 0.72, 0.05, 0.78, 0.36, -0.36), B("metal", 0.4, 0.56, 0.52, -0.6, 0.38, -0.08, undefined, 0.012), ...range(3).map((i) => B("dark", 0.16, 0.018, 0.02, -0.6, 0.22 + i * 0.17, 0.19, undefined, 0)),
    ...(v ? [B("dark", 0.62, 0.38, 0.04, 0.28, 0.79, 0.0, [-1.45, 0.2, 0], 0.012), B("dark", 0.44, 0.02, 0.15, -0.3, 0.77, 0.16, [0, 0.7, 0], 0), ...range(5).map((i) => B("paper", 0.21, 0.004, 0.29, -0.3 + i * 0.34, 0.012 + i * 0.002, 0.75 + (i % 2) * 0.35, [0, i * 1.3, 0], 0))]
      : [B("dark", 0.66, 0.4, 0.035, 0.1, 1.06, -0.26, undefined, 0.012), B("screen", 0.6, 0.34, 0.008, 0.1, 1.065, -0.238, undefined, 0), B("dark", 0.05, 0.14, 0.05, 0.1, 0.82, -0.28), B("dark", 0.24, 0.015, 0.17, 0.1, 0.765, -0.26, undefined, 0), B("dark", 0.44, 0.02, 0.15, 0.1, 0.77, 0.08, undefined, 0), B("dark", 0.06, 0.02, 0.1, 0.42, 0.77, 0.1, undefined, 0), C("red", 0.04, 0.1, 0.62, 0.81, -0.1, undefined, 1, 10), B("paper", 0.21, 0.02, 0.29, -0.55, 0.768, -0.05, [0, 0.2, 0], 0)]),
    ...put(silla(), v ? 0.75 : 0.12, v ? 0.3 : 0, v ? 1.05 : 0.62, v ? 0.6 : Math.PI + 0.3).map((p) => (v ? { ...p, grp: { at: [0, 0, 0] as V3, rot: [0, 0, 0] as V3 } } : p)),
  ];
}
/** Silla de oficina con ruedas (respaldo hacia −Z). */
const silla = (): PropPart[] => [...range(5).map((i) => { const a = (i * Math.PI * 2) / 5; return B("dark", 0.05, 0.035, 0.3, Math.sin(a) * 0.15, 0.09, Math.cos(a) * 0.15, [0, a, 0], 0.01); }), ...range(5).map((i) => { const a = (i * Math.PI * 2) / 5; return C("rubber", 0.03, 0.035, Math.sin(a) * 0.29, 0.03, Math.cos(a) * 0.29, Z90, 1, 8); }), C("steel", 0.025, 0.34, 0, 0.27, 0, undefined, 1, 8), B("dark", 0.5, 0.08, 0.48, 0, 0.47, 0, undefined, 0.03), B("dark", 0.46, 0.5, 0.06, 0, 0.82, -0.24, [-0.12, 0, 0], 0.03), B("steel", 0.05, 0.3, 0.03, 0, 0.6, -0.26), ...[-1, 1].flatMap((s) => [B("dark", 0.05, 0.03, 0.26, s * 0.27, 0.68, -0.02, undefined, 0.01), B("steel", 0.025, 0.2, 0.03, s * 0.27, 0.57, -0.04)])];
const sofa = (): PropPart[] => [B("dark", 1.96, 0.1, 0.8, 0, 0.12, 0), ...[-1, 1].flatMap((s) => [B("wood", 0.06, 0.1, 0.06, s * 0.9, 0.05, 0.33), B("wood", 0.06, 0.1, 0.06, s * 0.9, 0.05, -0.33), B("cloth", 0.2, 0.46, 0.86, s * 0.94, 0.4, 0, undefined, 0.05), B("cloth", 0.84, 0.2, 0.7, s * 0.42, 0.33, 0.06, undefined, 0.06), B("cloth", 0.84, 0.44, 0.2, s * 0.42, 0.62, -0.3, [-0.16, 0, 0], 0.06)]), B("cloth", 1.96, 0.62, 0.12, 0, 0.44, -0.4, undefined, 0.04), B("red", 0.42, 0.36, 0.12, -0.55, 0.58, -0.08, [-0.4, 0.3, 0.1], 0.05)];
/** Mesa de juntas con ocho sillas, teléfono de sala y papeles que nadie recogió. */
const mesaJuntas = (): PropPart[] => [B("wood", 3.8, 0.06, 1.3, 0, 0.75, 0, undefined, 0.02), B("dark", 3.6, 0.03, 1.1, 0, 0.705, 0, undefined, 0), ...[-1.2, 1.2].flatMap((x) => [B("dark", 0.12, 0.66, 0.7, x, 0.36, 0), B("dark", 0.5, 0.05, 0.95, x, 0.03, 0)]), B("dark", 1.1, 0.008, 0.2, 0, 0.784, 0, undefined, 0), ...[-1, 0, 1].map((i) => B("steel", 0.1, 0.012, 0.1, i * 0.36, 0.786, 0, undefined, 0)), C("dark", 0.13, 0.05, 0.9, 0.805, 0.05, undefined, 0.8, 14), ...range(7).map((i) => B("paper", 0.21, 0.006, 0.29, -1.5 + i * 0.48, 0.786, (i % 2 ? 1 : -1) * 0.34, [0, i * 0.9, 0], 0)), ...[-1.3, 0.35, 1.2].map((x, i) => C("white", 0.036, 0.09, x, 0.83, i % 2 ? 0.28 : -0.25, undefined, 1, 10)), ...range(4).flatMap((i) => [...(i === 2 ? [] : put(silla(), -1.38 + i * 0.92, 0, 0.86, Math.PI + (i - 1) * 0.12)), ...put(silla(), -1.38 + i * 0.92, 0, -0.86, (i - 2) * 0.1)])];
const seca = (x: number, z: number, h: number, n: number): PropPart[] => range(n).map((i) => { const a = i * 2.4 + x * 3, q = h * (0.6 + ((i * 7) % 5) * 0.1); return tubo(SECO, 0.008, [x, 0, z], [x + Math.sin(a) * q * 0.18, q * 0.6, z + Math.cos(a) * q * 0.18], [x + Math.sin(a) * q * 0.42, q, z + Math.cos(a) * q * 0.42]); });
/** Jardinera corrida de hormigón: tapa a quien se agache detrás. */
const jardinera = (): PropPart[] => [B("concrete", 3.0, 0.72, 0.9, 0, 0.4, 0, undefined, 0.03), B("dark", 2.9, 0.08, 0.8, 0, 0.04, 0), B(TIERRA, 2.78, 0.04, 0.68, 0, 0.75, 0, undefined, 0), ...[-1, 1].flatMap((s) => [B("concrete", 3.04, 0.12, 0.12, 0, 0.8, s * 0.41, undefined, 0.02), B("concrete", 0.12, 0.12, 0.94, s * 1.46, 0.8, 0, undefined, 0.02)]), ...range(5).flatMap((i) => put(seca(0, 0, 0.62 + (i % 3) * 0.14, 6), -1.15 + i * 0.56, 0.76, (i % 2 ? 1 : -1) * 0.12, i)), ...range(9).map((i) => K(HOJA, 0.07, 0.02, 0.05, -1.3 + i * 0.32, 0.78, Math.sin(i * 5) * 0.25, [0, i, 0]))];
/** Árbol seco en su alcorque redondo, con banco alrededor. */
function arbol(v: boolean): PropPart[] {
  const h = v ? 4.6 : 5.6, rama = (y: number, a: number, l: number, g: number): PropPart[] => { const s = Math.sin(a), c = Math.cos(a), p = (k: number, dy: number, da = 0): V3 => [Math.sin(a + da) * l * k + s * 0.06, y + dy, Math.cos(a + da) * l * k + c * 0.06]; return [tubo(CORTEZA, g, p(0, 0), p(0.4, l * 0.32, 0.1), p(0.8, l * 0.75, -0.1), p(1, l * 1.05)), tubo(CORTEZA, g * 0.5, p(0.4, l * 0.32, 0.1), p(0.75, l * 0.42, 0.5), p(1.05, l * 0.72, 0.62)), tubo(CORTEZA, g * 0.4, p(0.7, l * 0.62, -0.05), p(0.85, l * 0.72, -0.45), p(1.1, l * 1.1, -0.6)), ...range(3).map((i) => tubo(CORTEZA, g * 0.2, p(0.8 + i * 0.1, l * (0.75 + i * 0.13), 0), p(1.0 + i * 0.1, l * (0.9 + i * 0.1), 0.3 - i * 0.3), p(1.2, l * (1.0 + i * 0.14), 0.4 - i * 0.4)))]; };
  return [C("concrete", 1.2, 0.5, 0, 0.27, 0, undefined, 1, 20), C("dark", 1.12, 0.08, 0, 0.04, 0, undefined, 1, 20), C(TIERRA, 0.92, 0.04, 0, 0.53, 0, undefined, 1, 18), T("wood", 1.08, 0.075, 0, 0.55, 0, X90), tubo(CORTEZA, 0.15, [0, 0.4, 0], [0.06, 1.3, 0.03], [-0.05, 2.3, 0.08], [0.04, 3.0, 0]), tubo(CORTEZA, 0.1, [0.04, 2.9, 0], [0.12, h * 0.62, -0.06], [0.0, h * 0.72, 0.03]), tubo(CORTEZA, 0.055, [0.02, h * 0.7, 0.02], [0.1, h * 0.84, 0.1], [-0.06, h * 0.96, 0.04]), tubo(CORTEZA, 0.025, [-0.04, h * 0.94, 0.05], [0.02, h * 1.03, 0], [0.12, h * 1.1, -0.06]), ...range(5).flatMap((i) => rama(2.1 + i * 0.42, i * 2.45 + (v ? 1 : 0), 1.7 - i * 0.16, 0.06 - i * 0.006)), ...range(10).map((i) => K(HOJA, 0.09, 0.02, 0.06, Math.sin(i * 2.4) * 0.7, 0.56, Math.cos(i * 2.4) * 0.7, [0, i, 0]))];
}
/** Barra del comedor: mostrador con vitrina, cafetera y bandejas. */
const barra = (): PropPart[] => [B("white", 4.2, 0.92, 0.66, 0, 0.5, 0, undefined, 0.02), B("dark", 4.2, 0.08, 0.6, 0, 0.04, 0.02), B("steel", 4.3, 0.05, 0.76, 0, 0.98, 0, undefined, 0.012), ...range(6).map((i) => B("wood", 0.62, 0.7, 0.02, -1.75 + i * 0.7, 0.52, 0.336, undefined, 0)), B("steel", 4.2, 0.03, 0.24, 0, 0.86, 0.5), ...range(5).map((i) => B("steel", 0.03, 0.03, 0.2, -1.8 + i * 0.9, 0.84, 0.42)), ...[-0.95, 0.95].map((x) => B("dark", 0.03, 0.42, 0.44, x - 0.55, 1.21, 0, undefined, 0)), B("glass", 1.84, 0.4, 0.02, -0.55, 1.2, 0.22, [-0.25, 0, 0], 0), B("glass", 1.84, 0.02, 0.36, -0.55, 1.42, 0, undefined, 0), ...range(3).map((i) => B("metal", 0.5, 0.05, 0.34, -1.15 + i * 0.6, 1.03, 0, undefined, 0)), ...range(4).map((i) => K("warm", 0.13, 0.07, 0.1, -1.2 + i * 0.4, 1.09, 0.02, [0, i, 0])),
  B("dark", 0.62, 0.52, 0.44, 1.3, 1.27, -0.04, undefined, 0.03), B("steel", 0.64, 0.05, 0.46, 1.3, 1.55, -0.04), B("steel", 0.5, 0.03, 0.2, 1.3, 1.04, 0.2), ...[-0.14, 0.14].flatMap((x) => [C("steel", 0.03, 0.09, 1.3 + x, 1.22, 0.2, undefined, 1, 8), C("white", 0.035, 0.07, 1.3 + x, 1.09, 0.2, undefined, 1, 10)]), B("screen", 0.2, 0.08, 0.01, 1.3, 1.42, 0.185, undefined, 0), ...range(4).map((i) => C("white", 0.04, 0.045, 1.8, 1.03 + i * 0.045, 0, undefined, 1, 10)), B("red", 0.3, 0.02, 0.4, 0.62, 1.015, 0.02, [0, 0.1, 0], 0)];
/** Mesa de comedor redonda con tres taburetes; la 1, con uno por el suelo. */
const mesaComer = (v: boolean): PropPart[] => [C("white", 0.5, 0.035, 0, 0.74, 0, undefined, 1, 22), T("steel", 0.5, 0.012, 0, 0.74, 0, X90), C("steel", 0.035, 0.72, 0, 0.37, 0, undefined, 1, 10), C("dark", 0.28, 0.03, 0, 0.02, 0, undefined, 1, 18), ...range(3).flatMap((i) => { const a = i * 2.09 + 0.4, x = Math.sin(a) * 0.82, z = Math.cos(a) * 0.82, t: PropPart[] = [C("cloth", 0.18, 0.06, 0, 0.47, 0, undefined, 1, 14), C("steel", 0.022, 0.44, 0, 0.23, 0, undefined, 1, 8), C("dark", 0.17, 0.025, 0, 0.015, 0, undefined, 1, 14)]; return v && i === 1 ? t.map((p): PropPart => ({ ...p, grp: { at: [x, 0.18, z], rot: [Math.PI / 2, 0, a] } })) : put(t, x, 0, z); }), C("white", 0.036, 0.08, 0.16, 0.8, 0.1, undefined, 1, 10), ...(v ? [C("white", 0.036, 0.08, -0.2, 0.795, -0.1, Z90, 1, 10), B("paper", 0.21, 0.004, 0.29, 0, 0.762, -0.22, [0, 0.6, 0], 0)] : [B("red", 0.32, 0.015, 0.24, -0.18, 0.766, 0, [0, 0.5, 0], 0)])];
function libros(w: number, y: number, z: number, s: number): PropPart[] { const l: PropPart[] = [], R: PropRole[] = ["red", "blue", "paper", "olive", "dark", "warm"]; let x = -w / 2 + 0.03; for (let i = 0; x < w / 2 - 0.08; i++) { const q = (i * 7 + s * 5) % 11, g = 0.03 + (q % 4) * 0.012, h = 0.2 + (q % 5) * 0.02; if (q === 3) { x += 0.16; continue; } l.push(B(R[(q + s) % 6], g, h, 0.17, x + g / 2, y + h / 2, z, q === 7 ? [0, 0, 0.14] : undefined, 0)); x += g + 0.004; } return l; };
/** Librería de despacho llena. */
const libreria = (): PropPart[] => [B("wood", 1.9, 0.08, 0.36, 0, 0.04, 0), B("wood", 1.9, 0.05, 0.36, 0, 2.27, 0), B("dark", 1.84, 2.2, 0.02, 0, 1.16, -0.16, undefined, 0), ...[-0.93, 0, 0.93].map((x) => B("wood", 0.045, 2.2, 0.36, x, 1.16, 0)), ...range(5).map((i) => B("wood", 1.84, 0.03, 0.34, 0, 0.44 + i * 0.37, 0, undefined, 0)), ...range(6).flatMap((i) => [-0.465, 0.465].flatMap((x, j) => ((i * 2 + j) % 7 === 5 ? [] : libros(0.86, 0.08 + (i ? 0.007 : 0) + i * 0.37 + (i ? 0.0 : 0), 0.02, i * 2 + j).map((p) => ({ ...p, x: p.x + x })))))];
/** Cámara de vigilancia en su brazo (pegada a la pared, mira hacia +Z y abajo). */
const camara = (): PropPart[] => [B("metal", 0.14, 0.14, 0.03, 0, 0, 0.015), tubo("metal", 0.018, [0, 0, 0.02], [0, -0.04, 0.12], [0, -0.1, 0.18]), ...[B("white", 0.12, 0.11, 0.3, 0, 0, 0, undefined, 0.02), B("dark", 0.13, 0.015, 0.36, 0, 0.062, 0.02), C("dark", 0.045, 0.04, 0, 0, 0.16, X90, 1, 12), B("red", 0.02, 0.02, 0.01, 0.04, 0.035, 0.155, undefined, 0)].map((p): PropPart => ({ ...p, grp: { at: [0, -0.13, 0.26], rot: [0.42, 0, 0] } }))];
/** La cámara que barre (vigilancia.ts): el soporte de la pared y, aparte, la cabeza que gira y se rompe. */
export const camaraBase = (): PropPart[] => [B("metal", 0.2, 0.24, 0.04, 0, 0, 0.02, undefined, 0.01), tubo("dark", 0.028, [0, 0.02, 0.03], [0, 0.05, 0.18], [0, 0.03, 0.34]), C("dark", 0.05, 0.1, 0, -0.01, 0.34, undefined, 1, 12), tubo("rubber", 0.012, [0.06, -0.06, 0.03], [0.09, -0.12, 0.16], [0.03, -0.06, 0.3])];
export const camaraCabeza = (): PropPart[] => [B("white", 0.17, 0.16, 0.36, 0, 0, 0, undefined, 0.025), B("dark", 0.19, 0.02, 0.44, 0, 0.09, 0.03, undefined, 0.006), B("dark", 0.15, 0.14, 0.03, 0, 0, 0.185, undefined, 0.012), C("steel", 0.056, 0.03, 0, -0.005, 0.205, X90, 1, 16), C("dark", 0.045, 0.045, 0, -0.005, 0.205, X90, 1, 16), ...louvre("dark", 3, 0.1, 0, -0.03, 0.03, -0.182), B("dark", 0.05, 0.05, 0.05, 0.075, 0.075, 0.17, undefined, 0.01)];
/** Cabina de curación: nicho iluminado con brazalete, dos ampollas y pantalla. De espaldas a la pared (z = 0). Sus pilotos van aparte. */
const cabina = (): PropPart[] => [
  B("dark", 1.0, 0.1, 0.46, 0, 0.05, 0.23, undefined, 0), B("white", 1.0, 2.06, 0.1, 0, 1.11, 0.05, undefined, 0.01), ...[-1, 1].flatMap((s) => [B("white", 0.09, 2.06, 0.46, s * 0.455, 1.11, 0.25, undefined, 0.025), B("steel", 0.012, 1.9, 0.03, s * 0.408, 1.12, 0.46, undefined, 0)]),
  B("white", 1.0, 0.3, 0.5, 0, 2.0, 0.25, undefined, 0.03), B("dark", 0.8, 0.015, 0.36, 0, 1.845, 0.27, undefined, 0), B("glow", 0.68, 0.012, 0.05, 0, 1.835, 0.38, undefined, 0), B("red", 0.2, 0.06, 0.012, 0, 2.0, 0.503, undefined, 0), B("red", 0.06, 0.2, 0.013, 0, 2.0, 0.503, undefined, 0),
  B("white", 0.82, 0.74, 0.38, 0, 0.47, 0.24, undefined, 0.015), ...louvre("dark", 5, 0.5, 0, 0.2, 0.06, 0.435), B("steel", 0.18, 0.03, 0.03, 0, 0.66, 0.445), B("steel", 0.82, 0.04, 0.42, 0, 0.86, 0.26, undefined, 0.01), B("dark", 0.82, 0.92, 0.02, 0, 1.36, 0.11, undefined, 0),
  ...[-0.29, -0.15].flatMap((x) => [C("steel", 0.055, 0.05, x, 0.91, 0.24, undefined, 1, 14), C("accent", 0.044, 0.3, x, 1.085, 0.24, undefined, 1, 14), C("steel", 0.055, 0.06, x, 1.265, 0.24, undefined, 1, 14), tubo("rubber", 0.012, [x, 1.29, 0.24], [x + 0.1, 1.44, 0.22], [0.12, 1.3, 0.2], [0.2, 1.12, 0.22])]),
  B("dark", 0.3, 0.05, 0.3, 0.2, 0.9, 0.28, undefined, 0.012), T("dark", 0.085, 0.032, 0.2, 1.02, 0.24), T("steel", 0.085, 0.012, 0.2, 1.02, 0.285), B("dark", 0.4, 0.27, 0.03, 0.14, 1.58, 0.135, undefined, 0.01), B("screen", 0.35, 0.22, 0.008, 0.14, 1.58, 0.153, undefined, 0), B("dark", 0.34, 0.08, 0.02, -0.0, 0.76, 0.44, undefined, 0.006),
];
/** Pilotos de los usos que quedan, en una malla con el color por vértice. El origen es el del aparato (1,5 m sobre el suelo). */
export const CARAS_PILOTO = 24;
export function pilotosCabina(n: number): THREE.Mesh {
  const g = mergeGeometries(range(n).map((i) => new THREE.BoxGeometry(0.05, 0.1, 0.016).translate(0.2 + i * 0.085, 0.5, 0.54)))!; g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.getAttribute("position").count * 3), 3)); return new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
}
/** Armario de la reserva: hueco de chapa para un cofre, de espaldas a la pared (z = 0); la persiana va aparte y sube. */
export const RESERVA = { ancho: 1.86, alto: 1.5, fondo: 1.14 };
const reserva = (): PropPart[] => { const { ancho: w, alto: h, fondo: d } = RESERVA; return [
  B("dark", w, 0.02, d, 0, 0.01, d / 2, undefined, 0), B("dark", w, h + 0.2, 0.05, 0, (h + 0.2) / 2, 0.03, undefined, 0), ...[-1, 1].flatMap((s) => [B("metal", 0.09, h + 0.2, d, s * (w / 2 - 0.045), (h + 0.2) / 2, d / 2, undefined, 0.012), B("steel", 0.05, h, 0.03, s * (w / 2 - 0.115), h / 2, d - 0.02, undefined, 0), ...bolts(d + 0.002, 0.012, [s * (w / 2 - 0.045), 0.2], [s * (w / 2 - 0.045), h * 0.5], [s * (w / 2 - 0.045), h - 0.1])]),
  B("metal", w, 0.24, d, 0, h + 0.12, d / 2, undefined, 0.015), B("yellow", w - 0.3, 0.035, 0.008, 0, h + 0.06, d + 0.002, undefined, 0), ...louvre("dark", 3, 0.5, -0.5, h + 0.13, 0.035, d + 0.004), B("glow", 0.9, 0.012, 0.04, 0, h - 0.008, 0.72, undefined, 0), B("dark", 0.34, 0.12, 0.02, 0.5, h + 0.14, d, undefined, 0.006),
]; };
export const persiana = (): PropPart[] => { const { ancho: w, alto: h, fondo: d } = RESERVA, n = 11, k = h / n; return [...range(n).map((i) => B(i % 2 ? "metal" : "steel", w - 0.2, k - 0.014, 0.03, 0, (i + 0.5) * k, d - 0.05, undefined, 0.008)), B("dark", w - 0.2, h, 0.012, 0, h / 2, d - 0.066, undefined, 0), B("dark", 0.26, 0.16, 0.05, 0, k * 1.5, d - 0.015, undefined, 0.012), B("red", 0.1, 0.03, 0.01, 0, k * 1.5 + 0.03, d + 0.014, undefined, 0)]; };
const copiadora = (): PropPart[] => [B("white", 0.94, 0.86, 0.66, 0, 0.47, 0, undefined, 0.03), B("dark", 0.9, 0.08, 0.6, 0, 0.04, 0), ...range(3).map((i) => B("metal", 0.6, 0.2, 0.02, -0.1, 0.2 + i * 0.23, 0.336, undefined, 0.01)), ...range(3).map((i) => B("dark", 0.2, 0.025, 0.02, -0.1, 0.26 + i * 0.23, 0.35, undefined, 0)), B("dark", 0.96, 0.05, 0.68, 0, 0.92, 0, undefined, 0.012), B("white", 0.9, 0.1, 0.6, 0, 1.0, -0.02, undefined, 0.03), B("dark", 0.26, 0.03, 0.18, 0.3, 1.0, 0.36, [0.5, 0, 0], 0.01), B("screen", 0.2, 0.004, 0.12, 0.3, 1.02, 0.365, [0.5, 0, 0], 0), B("metal", 0.4, 0.02, 0.5, -0.66, 0.74, 0, [0, 0, 0.18], 0), ...range(3).map((i) => B("paper", 0.21, 0.004, 0.29, -0.66 - i * 0.03, 0.76 + i * 0.006, 0.04 * i, [0, i * 0.3, 0.18], 0))];

/** Bomba de agua vertical: caracol sobre bancada, motor encima, impulsión con bridas y caja de mandos. */
const bomba = (): PropPart[] => [
  B("concrete", 1.9, 0.22, 1.9, 0, 0.11, 0, undefined, 0.03), ...bolts(0.24, 0.03, [-0.8, 0], [0.8, 0]), C("blue", 0.72, 0.46, 0, 0.62, 0, undefined, 1, 24), T("blue", 0.68, 0.14, 0, 0.62, 0, X90), C("steel", 0.76, 0.05, 0, 0.36, 0, undefined, 1, 24), C("steel", 0.6, 0.05, 0, 0.88, 0, undefined, 1, 20),
  C("dark", 0.3, 0.3, 0, 1.05, 0, undefined, 1, 16), C("blue", 0.42, 0.86, 0, 1.62, 0, undefined, 1, 24), ...range(14).map((i) => { const a = (i * Math.PI) / 7; return B("dark", 0.025, 0.74, 0.05, Math.sin(a) * 0.435, 1.62, Math.cos(a) * 0.435, [0, a, 0], 0); }), C("dark", 0.46, 0.16, 0, 2.12, 0, undefined, 0.8, 24), B("metal", 0.26, 0.22, 0.16, 0, 1.66, 0.47, undefined, 0.02),
  tubo("blue", 0.21, [0.55, 0.62, 0.3], [1.05, 0.62, 0.3], [1.3, 0.8, 0.3], [1.35, 1.3, 0.3], [1.35, 3.1, 0.3]), ...[1.35, 2.35].map((y) => C("steel", 0.31, 0.06, 1.35, y, 0.3, undefined, 1, 18)), C("steel", 0.31, 0.06, 0.86, 0.62, 0.3, Z90, 1, 18), tubo("rust", 0.17, [-0.6, 0.5, -0.2], [-1.0, 0.45, -0.2], [-1.25, 0.2, -0.2], [-1.3, -0.1, -0.2]),
  T("red", 0.2, 0.022, 1.35, 1.85, 0.68, undefined), C("steel", 0.03, 0.3, 1.35, 1.85, 0.54, X90), ...range(3).map((i) => B("red", 0.36, 0.02, 0.02, 1.35, 1.85, 0.68, [0, 0, i * 1.047], 0)), C("white", 0.1, 0.04, 0.62, 1.02, 0.5, X90, 1, 16), B("red", 0.01, 0.08, 0.01, 0.62, 1.04, 0.525, [0, 0, 0.6], 0), tubo("rubber", 0.03, [0, 1.6, 0.55], [-0.3, 1.0, 0.8], [-0.7, 0.24, 0.8]),
];
/** Depósito de filtrado: cuerpo alto con zunchos, boca de hombre, tuberías y nivel. */
/** Armario de inmersión: cuatro caras de módulos encendidos en un bastidor estanco, con su cabezal, sus mangueras y el tubo de retorno. */
const sumergido = (v: boolean): PropPart[] => [
  B("concrete", 1.7, 0.14, 1.7, 0, 0.07, 0, undefined, 0.02), B("dark", 1.44, 0.14, 1.44, 0, 0.21, 0, undefined, 0.01), B("dark", 1.24, 2.0, 1.24, 0, 1.28, 0, undefined, 0),
  ...range(4).flatMap((i) => { const a = (i * Math.PI) / 2, s = Math.sin(a), c = Math.cos(a), R: V3 = [0, a, 0]; return [
    B(lam("rack"), 1.2, 2.0, 0.02, s * 0.635, 1.28, c * 0.635, R, 0), B("metal", 0.12, 2.2, 0.12, s * 0.7 + c * 0.7, 1.3, c * 0.7 - s * 0.7, R, 0.015), B("steel", 1.3, 0.05, 0.05, s * 0.72, 0.34, c * 0.72, R, 0.008), B("steel", 1.3, 0.05, 0.05, s * 0.72, 1.3, c * 0.72, R, 0.008), B("metal", 1.3, 0.1, 0.09, s * 0.7, 2.31, c * 0.7, R, 0.01), B("accent", 1.12, 0.03, 0.01, s * 0.75, 2.31, c * 0.75, R, 0), B("steel", 0.03, 1.9, 0.05, s * 0.72 + c * 0.0, 1.32, c * 0.72, R, 0)]; }),
  B("metal", 1.52, 0.12, 1.52, 0, 2.42, 0, undefined, 0.02), C("steel", 0.34, 0.14, 0, 2.54, 0, undefined, 1, 20), C("dark", 0.2, 0.1, 0, 2.64, 0, undefined, 1, 16), ...range(6).map((i) => C("dark", 0.025, 0.05, Math.cos(i * 1.047) * 0.27, 2.62, Math.sin(i * 1.047) * 0.27, undefined, 1, 6)),
  tubo("pipe", 0.09, [0.15, 2.58, 0], [0.7, 2.7, 0], [1.0, 2.6, 0], [1.02, 2.2, 0], [1.02, 0.1, 0]), ...[-1, 1].map((q) => tubo("blue", 0.055, [0.1 * q, 2.6, 0.12], [0.4 * q, 2.78, 0.4], [0.62 * q, 2.6, 0.74], [0.64 * q, 1.6, 0.82], [0.62 * q, 0.3, 0.78])), T("steel", 0.12, 0.014, 1.02, 1.1, 0, X90), ...(v ? [B("yellow", 0.4, 0.16, 0.008, 0, 2.2, 0.756, undefined, 0)] : [B("white", 0.3, 0.12, 0.008, -0.36, 2.2, 0.756, undefined, 0)]),
];
/** Armario de servidores tras un cristal, para las salas de oficina: marco de perfil, dos hojas y una tira de luz arriba. */
const vitrina = (): PropPart[] => [
  ...rack().map((p) => ({ ...p, z: (p.z ?? 0) - 0.12 })), B("metal", 2.74, 0.12, 1.42, 0, 0.06, 0, undefined, 0.01), B("metal", 2.74, 0.12, 1.42, 0, 2.74, 0, undefined, 0.01),
  ...[-1, 1].flatMap((s) => [B("metal", 0.1, 2.6, 0.1, s * 1.32, 1.4, 0.64, undefined, 0.01), B("steel", 0.06, 2.6, 1.3, s * 1.335, 1.4, -0.03, undefined, 0), B("glass", 1.24, 2.5, 0.012, s * 0.64, 1.4, 0.66, undefined, 0), B("steel", 0.025, 0.5, 0.03, s * 0.12, 1.25, 0.69, undefined, 0.006)]),
  B("metal", 0.05, 2.56, 0.05, 0, 1.4, 0.66, undefined, 0.006), B("accent", 2.4, 0.025, 0.03, 0, 2.66, 0.58, undefined, 0),
];
const tanque = (v: boolean): PropPart[] => { const r: PropRole = v ? "metal" : "white"; return [
  C("concrete", 1.05, 0.16, 0, 0.08, 0, undefined, 1, 24), ...range(4).map((i) => { const a = (i * Math.PI) / 2 + 0.78; return B("dark", 0.14, 0.5, 0.14, Math.sin(a) * 0.72, 0.38, Math.cos(a) * 0.72, [0, a, 0], 0.01); }), C(r, 0.86, 1.7, 0, 1.5, 0, undefined, 1, 28), C(r, 0.86, 0.3, 0, 2.5, 0, undefined, 0.62, 28), C(r, 0.55, 0.24, 0, 0.53, 0, undefined, 1.56, 28), C("steel", 0.24, 0.14, 0, 2.72, 0, undefined, 1, 16),
  ...[0.86, 1.5, 2.14].map((y) => T("dark", 0.87, 0.022, 0, y, 0, X90)), C("metal", 0.27, 0.1, 0, 1.3, 0.87, X90, 1, 20), ...range(8).map((i) => { const a = (i * Math.PI) / 4; return C("steel", 0.02, 0.04, Math.sin(a) * 0.22, 1.3 + Math.cos(a) * 0.22, 0.93, X90, 1, 6); }), B("glass", 0.07, 1.0, 0.03, 0.42, 1.5, 0.79, [0, 0.5, 0], 0), B("steel", 0.02, 1.06, 0.05, 0.36, 1.5, 0.8, [0, 0.5, 0], 0),
  tubo("pipe", 0.09, [0.2, 2.72, 0], [0.7, 2.82, 0], [1.0, 2.7, 0], [1.02, 2.2, 0], [1.02, 0.1, 0]), tubo("pipe", 0.09, [0, 0.5, -0.4], [0, 0.3, -0.9], [0, 0.1, -1.0]), T("red", 0.13, 0.016, 1.16, 1.1, 0, [0, Math.PI / 2, 0]), C("steel", 0.02, 0.16, 1.09, 1.1, 0, Z90),
]; };
/** Estantería de archivo: 2,6 m de largo y 4,7 de alto, con cajas de cartón y archivadores; faltan algunas. */
/** Baldas que caben bajo un techo a `alto` metros (cinco como mucho). */ const baldas = (alto: number) => Math.max(1, Math.min(5, Math.floor((alto - 0.25) / 0.9 + 1e-6)));
const estanteria = (v: boolean, n = 5): PropPart[] => {
  const H = 0.2 + n * 0.9;
  const out: PropPart[] = [B("dark", 2.6, 0.1, 0.96, 0, 0.05, 0, undefined, 0), B("metal", 2.66, 0.12, 0.98, 0, H - 0.04, 0, undefined, 0.01)];
  for (const x of [-1.29, 0, 1.29]) out.push(B("metal", 0.07, H - 0.1, 0.94, x, H / 2 - 0.01, 0, undefined, 0.01)); for (const x of [-1.33, 1.33]) out.push(B("dark", 0.012, H - 1.1, 0.6, x, H / 2 + 0.15, 0, undefined, 0));
  range(n).forEach((k) => { const y = 0.12 + k * 0.9; for (const [i, x] of [-0.645, 0.645].entries()) {
    const disco = (k * 2 + i + (v ? 3 : 0)) % 5 === 2; out.push(B("dark", 1.22, 0.86, 0.72, x, y + 0.45, 0, undefined, 0), B("metal", 1.24, 0.05, 0.92, x, y + 0.9, 0, undefined, 0));
    for (const s of [-1, 1]) out.push(B(lam(disco ? "rack" : "cartuchos"), 1.2, 0.82, 0.012, x < 0 ? -0.6 : 0.6, y + 0.45, s * 0.37, undefined, 0), B("accent", 1.0, 0.012, 0.012, x, y + 0.872, s * 0.45, undefined, 0), B("steel", 0.3, 0.03, 0.02, x, y + 0.06, s * 0.4, undefined, 0));
  } }); return out; };
/** Un módulo de servidor suelto: caja de chapa con su frente, asas y testigo, por los dos lados. */
const modulo = (w: number, h: number, d: number, x: number, y: number, z: number, g = 0): PropPart[] => put([B("metal", w, h, d, 0, h / 2, 0, undefined, 0.01), ...[-1, 1].flatMap((s) => [B("dark", w - 0.1, h - 0.05, 0.012, 0, h / 2, (s * d) / 2, undefined, 0), ...[-1, 1].map((q) => B("steel", 0.02, h * 0.62, 0.03, q * (w / 2 - 0.025), h / 2, s * (d / 2 + 0.012), undefined, 0)), B("steel", w * 0.42, h * 0.3, 0.008, -w * 0.12, h * 0.42, s * (d / 2 + 0.006), undefined, 0), B("accent", 0.05, 0.014, 0.008, w * 0.3, h * 0.68, s * (d / 2 + 0.007), undefined, 0), B("green", 0.014, 0.014, 0.008, w * 0.22, h * 0.68, s * (d / 2 + 0.007), undefined, 0)])], x, y, z, g);
/** Plataforma de transporte con módulos de servidor apilados y flejados. */
const pale = (v: boolean): PropPart[] => [B("dark", 1.16, 0.05, 1.02, 0, 0.125, 0, undefined, 0.01), ...range(3).map((i) => B("dark", 0.14, 0.1, 1.0, -0.48 + i * 0.48, 0.05, 0, undefined, 0.01)), ...range(v ? 4 : 6).flatMap((k) => { const y = 0.155 + k * 0.193; return k === 5 ? modulo(0.54, 0.185, 0.94, -0.27, y, 0) : [-0.275, 0.275].flatMap((x, i) => modulo(0.535, 0.185, 0.94, x, y, 0, ((k * 3 + i * 5) % 5 - 2) * 0.008)); }),
  ...[-0.27, 0.27].flatMap((x) => { const h = v ? 0.775 : x < 0 ? 1.16 : 0.968; return [B("rubber", 0.03, 0.01, 0.97, x, 0.155 + h, 0, undefined, 0), ...[-1, 1].map((s) => B("rubber", 0.03, h, 0.01, x, 0.15 + h / 2, s * 0.495, undefined, 0))]; })];
/** Boca de una cinta en el muro: caja de chapa con tiras de goma. */
const boca = (): PropPart[] => [B("steel", 0.3, 2.3, 0.9, -0.95, 1.15, 0, undefined, 0.02), B("steel", 0.3, 2.3, 0.9, 0.95, 1.15, 0, undefined, 0.02), B("steel", 2.2, 0.42, 0.9, 0, 2.09, 0, undefined, 0.02), B("dark", 1.62, 1.9, 0.04, 0, 0.95, -0.36, undefined, 0), ...range(7).map((i) => B("rubber", 0.21, 1.44, 0.02, -0.68 + i * 0.227, 1.17, 0.3 + (i % 2) * 0.03, [0.03 * ((i % 3) - 1), 0, 0], 0)), ...range(6).map((i) => B(i % 2 ? "dark" : "yellow", 0.33, 0.12, 0.02, -0.92 + i * 0.368, 1.96, 0.455, [0, 0, 0], 0)), C("red", 0.05, 0.08, 0.8, 2.38, 0.2, undefined, 1, 12)];
/** Pozo del montacargas (4 × 4 m): cuatro perfiles con sus guías, arriostrados, y la cabeza con el motor. */
const guias = (h: number): PropPart[] => [...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [B("metal", 0.2, h, 0.05, x * 2.12, h / 2, z * 2.2, undefined, 0), B("metal", 0.2, h, 0.05, x * 2.12, h / 2, z * 2.04, undefined, 0), B("metal", 0.04, h, 0.16, x * 2.12, h / 2, z * 2.12, undefined, 0)])), ...[-1, 1].flatMap((x) => [3.4, 7.1, h - 0.25].map((y) => B("metal", 0.12, 0.18, 4.2, x * 2.12, y, 0, undefined, 0))), ...[-1, 1].map((z) => B("metal", 4.2, 0.22, 0.16, 0, h - 0.25, z * 2.12, undefined, 0)), ...[-1, 1].map((x) => B("steel", 0.03, 5.3, 0.06, x * 2.12, 1.75, 0, [x * 0.9, 0, 0], 0)),
  B("dark", 1.5, 0.5, 0.9, 0, h - 0.6, 0, undefined, 0.03), C("steel", 0.34, 1.9, 0, h - 1.0, 0, Z90, 1, 20), ...[-0.7, 0.7].map((x) => C("red", 0.4, 0.06, x, h - 1.0, 0, Z90, 1, 20))];
/** Transpaleta manual. */
const transpaleta = (): PropPart[] => [...[-0.2, 0.2].map((x) => B("red", 0.16, 0.06, 1.15, x, 0.09, 0.25, undefined, 0.015)), B("red", 0.5, 0.36, 0.22, 0, 0.3, -0.4, undefined, 0.03), C("dark", 0.09, 0.1, 0, 0.09, -0.52, Z90, 1, 14), C("steel", 0.045, 0.34, 0, 0.52, -0.42, undefined, 1, 12), W("dark", 0.022, [0, 0.66, -0.46], [0, 1.0, -0.62], [0, 1.22, -0.76]), T("dark", 0.11, 0.018, 0, 1.3, -0.8, [-0.6, 0, 0]), ...[-0.2, 0.2].map((x) => C("rubber", 0.04, 0.1, x, 0.05, 0.74, Z90, 1, 10))];
/** Cinta transportadora de `l` m a lo largo de X: bastidor, rodillos en las puntas y banda (los travesaños que corren van aparte). */
export const cinta = (l: number, w: number, h: number): PropPart[] => [B("rubber", l, 0.05, w - 0.22, 0, h - 0.045, 0, undefined, 0), ...[-1, 1].flatMap((s) => [B("steel", l, 0.17, 0.07, 0, h - 0.06, s * (w / 2 - 0.05), undefined, 0.01), B("yellow", l, 0.03, 0.075, 0, h + 0.035, s * (w / 2 - 0.05), undefined, 0)]), ...range(Math.max(2, Math.round(l / 1.6) + 1)).flatMap((i, _, a) => [-1, 1].map((s) => B("dark", 0.08, h - 0.1, 0.06, -l / 2 + 0.15 + (i * (l - 0.3)) / (a.length - 1), (h - 0.1) / 2, s * (w / 2 - 0.08), undefined, 0))), ...range(Math.round(l / 0.4)).map((i) => C("steel", 0.045, w - 0.24, -l / 2 + 0.2 + i * 0.4, h - 0.12, 0, X90, 1, 8))];
/** Brazo de la cintoteca. Raíl (a lo largo de z, con sus varillas hasta el techo). */
export const railBrazo = (l: number, sube: number): PropPart[] => [B("metal", 0.16, 0.05, l, 0, 0.11, 0, undefined, 0), B("dark", 0.05, 0.12, l, 0, 0.05, 0, undefined, 0), B("metal", 0.2, 0.03, l, 0, -0.02, 0, undefined, 0), B("dark", 0.09, 0.1, l, 0.17, 0.12, 0, undefined, 0), ...[-1, 1].flatMap((s) => [B("yellow", 0.24, 0.2, 0.05, 0, 0.05, (s * l) / 2, undefined, 0.008), B("rubber", 0.1, 0.1, 0.07, 0, 0.05, s * (l / 2 - 0.05), undefined, 0)]), ...range(Math.round(l / 2.5) + 1).flatMap((i, _, a) => { const z = -l / 2 + 0.2 + (i * (l - 0.4)) / (a.length - 1); return [B("dark", 0.3, 0.05, 0.12, 0, 0.16, z, undefined, 0), ...[-0.12, 0.12].map((x) => C("steel", 0.012, sube - 0.16, x, 0.16 + (sube - 0.16) / 2, z, undefined, 1, 6))]; })];
/** Su carro: abraza el raíl y guía el mástil. */
export const carroBrazo = (): PropPart[] => [B("steel", 0.36, 0.26, 0.5, 0, -0.17, 0, undefined, 0.02), ...[-1, 1].flatMap((s) => [B("dark", 0.05, 0.34, 0.42, s * 0.17, 0.02, 0, undefined, 0.01), ...[-0.14, 0.14].map((z) => C("rubber", 0.045, 0.05, s * 0.12, 0.03, z, Z90, 1, 12))]), C("dark", 0.075, 0.26, 0.24, -0.16, 0.12, undefined, 1, 14), C("steel", 0.05, 0.03, 0.24, -0.02, 0.12, undefined, 1, 14), B("dark", 0.14, 0.2, 0.16, 0.23, -0.18, -0.13, undefined, 0.015), B("accent", 0.006, 0.02, 0.1, 0.302, -0.13, -0.13, undefined, 0), W("rubber", 0.02, [0.17, 0.12, -0.3], [0.32, 0.1, -0.28], [0.3, -0.08, -0.16])];
/** El mástil: sube y baja por dentro del carro. El origen, en la pinza. */
export const mastilBrazo = (h: number): PropPart[] => [B("metal", 0.12, h, 0.12, 0, 0.2 + h / 2, 0, undefined, 0.008), ...[-1, 1].map((s) => B("steel", 0.02, h - 0.1, 0.035, s * 0.068, 0.2 + h / 2, 0, undefined, 0)), ...range(Math.floor(h / 0.24)).map((i) => B("dark", 0.05, 0.05, 0.006, 0, 0.34 + i * 0.24, 0.061, undefined, 0)), B("yellow", 0.13, 0.06, 0.13, 0, 0.32, 0, undefined, 0), C("dark", 0.12, 0.14, 0, 0.17, 0, undefined, 1, 20), C("steel", 0.125, 0.025, 0, 0.11, 0, undefined, 1, 20)];
/** La muñeca, que gira bajo el mástil (la pinza sale hacia +Z). */
export const munecaBrazo = (): PropPart[] => [C("metal", 0.105, 0.09, 0, 0.055, 0, undefined, 1, 18), B("steel", 0.2, 0.05, 0.62, 0, 0, 0.18, undefined, 0.012), ...[-0.075, 0.075].map((x) => B("dark", 0.02, 0.05, 0.56, x, -0.045, 0.2, undefined, 0)), B("dark", 0.17, 0.12, 0.14, 0, 0.03, -0.19, undefined, 0.02), B("accent", 0.1, 0.012, 0.008, 0, 0.05, -0.262, undefined, 0), B("glow", 0.05, 0.016, 0.01, 0, 0.0, 0.492, undefined, 0)];
/** La pinza: corredera con dos dedos. */
export const pinzaBrazo = (): PropPart[] => [B("metal", 0.12, 0.035, 0.5, 0, -0.06, 0.24, undefined, 0.006), B("dark", 0.2, 0.09, 0.07, 0, -0.06, 0.48, undefined, 0.01), ...[-0.085, 0.085].flatMap((x) => [B("steel", 0.018, 0.075, 0.2, x, -0.06, 0.6, undefined, 0.004), B("rubber", 0.012, 0.07, 0.06, x * 0.86, -0.06, 0.67, undefined, 0)])];
/** Un cartucho cogido por la pinza. */
export const cartuchoBrazo = (): PropPart[] => [B("dark", 0.13, 0.11, 0.24, 0, -0.06, 0.7, undefined, 0.008), B("white", 0.09, 0.03, 0.004, 0, -0.04, 0.821, undefined, 0), B("accent", 0.1, 0.012, 0.005, 0, -0.09, 0.821, undefined, 0), B("blue", 0.134, 0.02, 0.2, 0, -0.06, 0.7, undefined, 0)];
export const travesano = (w: number): PropPart[] => [B("dark", 0.05, 0.02, w - 0.26, 0, 0.004, 0, undefined, 0)];
/** Bulto que viaja en la cinta: bastidor de aluminio con cuatro módulos de servidor (0,92 m de lado). */
export const bultoCinta = (): PropPart[] => [B("dark", 0.92, 0.07, 0.92, 0, 0.035, 0, undefined, 0.01), ...range(4).flatMap((k) => modulo(0.8, 0.19, 0.84, 0, 0.08 + k * 0.205, 0)), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => B("steel", 0.05, 0.93, 0.05, x * 0.435, 0.48, z * 0.435, undefined, 0.008))), ...[-1, 1].flatMap((s) => [B("steel", 0.92, 0.045, 0.05, 0, 0.925, s * 0.435, undefined, 0.008), B("steel", 0.05, 0.045, 0.92, s * 0.435, 0.925, 0, undefined, 0.008)])];
/** Suelo del montacargas, con reborde rayado y barandilla en los lados que se digan. */
export const plataforma = (w: number, d: number, lados: string): PropPart[] => [B("steel", w, 0.06, d, 0, -0.03, 0, undefined, 0.008), B("dark", w - 0.1, 0.14, d - 0.1, 0, -0.13, 0, undefined, 0.01), ...range(Math.round(w / 0.5)).flatMap((i) => range(Math.round(d / 0.5)).map((k) => B("metal", 0.2, 0.012, 0.03, -w / 2 + 0.25 + i * 0.5, 0.003, -d / 2 + 0.25 + k * 0.5, [0, (i + k) % 2 ? 0.78 : -0.78, 0], 0))),
  ...[-1, 1].flatMap((s) => range(Math.round(w / 0.25)).map((i) => B(i % 2 ? "dark" : "yellow", 0.25, 0.1, 0.02, -w / 2 + 0.125 + i * 0.25, -0.07, s * (d / 2 + 0.004), undefined, 0))),
  ...[...lados].flatMap((l) => { const x = l === "e" ? 1 : l === "o" ? -1 : 0, z = l === "s" ? 1 : l === "n" ? -1 : 0, L = x ? d : w; return [0.55, 1.05].map((y) => C("yellow", 0.025, L, x * (w / 2 - 0.05), y, z * (d / 2 - 0.05), x ? X90 : Z90, 1, 8)).concat(range(4).map((i) => { const a = -L / 2 + 0.05 + (i * (L - 0.1)) / 3; return C("yellow", 0.025, 1.05, x ? x * (w / 2 - 0.05) : a, 0.525, x ? a : z * (d / 2 - 0.05), undefined, 1, 8); })); })];
/** Anillo de túnel (3 m a lo largo de X, 12 de ancho y 6,4 de alto): dovelas que redondean el techo, nervio, canaleta y los haces de cables en sus ménsulas. */
const dovela = (seco: boolean): PropPart[] => {
  const G = Math.PI / 4, out: PropPart[] = [B("concrete", 0.36, 0.26, 7.5, -1.32, 6.29, 0, undefined, 0.03)];
  for (const s of [-1, 1]) {
    for (const a of [-1, 1]) for (const k of [-1, 1]) out.push(B("concrete", 1.42, 0.12, 1.6, a * 0.735 + 0.03, 5.25 + k * 0.575, s * (4.85 - k * 0.575), [s * G, 0, 0], 0.03), C("dark", 0.06, 0.05, a * 0.735 + 0.5, 5.25 + k * 0.575 - 0.05, s * (4.85 - k * 0.575 - 0.05), [s * G, 0, 0], 1, 8));
    out.push(B("concrete", 0.36, 0.26, 3.4, -1.32, 5.2, s * 4.8, [s * G, 0, 0], 0.03), B("concrete", 0.36, 4.3, 0.26, -1.32, 2.15, s * 5.87, undefined, 0.03), B("concrete", 3, 0.24, 0.3, 0, 0.12, s * 5.85, undefined, 0.02), ...range(4).map((i) => B("dark", 0.68, 0.02, 0.24, -1.12 + i * 0.75, 0.245, s * 5.85, undefined, 0)));
    // Ménsulas y cables, con la panza de su peso entre una y otra
    for (const x of [-0.7, 0.8]) out.push(B("steel", 0.05, 1.7, 0.05, x, 2.75, s * 5.95, undefined, 0), ...range(4).map((i) => B("steel", 0.05, 0.04, 0.34, x, 2.05 + i * 0.44, s * 5.8, undefined, 0)));
    for (const i of range(4)) for (const j of range(i % 2 ? 1 : 2)) { const y = 2.13 + i * 0.44, z = s * (5.72 + j * 0.13), r = i % 2 ? 0.05 : 0.036, sag = 0.02 + ((i + j) % 3) * 0.012; out.push({ ...W(i % 2 === 0 ? (j ? "glow" : "accent") : "rubber", r, [-1.5, y - sag * 0.6, z], [-0.7, y, z], [0.05, y - sag, z], [0.8, y, z], [1.5, y - sag * 0.6, z]), seg: 6 }); }
  }
  if (seco) out.push(B("dark", 1.1, 0.7, 0.24, 0, 1.25, 5.84, undefined, 0.02), B("steel", 0.9, 0.5, 0.02, 0, 1.25, 5.71, undefined, 0.01), W("rubber", 0.03, [0.3, 1.6, 5.86], [0.34, 1.9, 5.9], [0.3, 2.1, 5.8]));
  return out;
};
/** Raíl de mantenimiento de `l` m a lo largo de X: dos carriles hundidos en el suelo técnico y, entre ellos, la canaleta de la fibra guía. */
export const via = (l: number): PropPart[] => [...[-0.72, 0.72].flatMap((z) => [B("dark", l, 0.012, 0.3, 0, 0.006, z, undefined, 0), B("steel", l, 0.05, 0.065, 0, 0.03, z, undefined, 0), ...[-1, 1].map((s) => B("metal", l, 0.022, 0.03, 0, 0.012, z + s * 0.15, undefined, 0))]), B("dark", l, 0.014, 0.16, 0, 0.007, 0, undefined, 0), B("accent", l, 0.012, 0.03, 0, 0.018, 0, undefined, 0), ...range(Math.round(l / 1.5)).flatMap((i, _, a) => { const x = -l / 2 + ((i + 0.5) * l) / a.length; return [B("metal", 0.12, 0.02, 0.2, x, 0.014, 0, undefined, 0), ...[-0.72, 0.72].map((z) => B("metal", 0.16, 0.03, 0.26, x, 0.018, z, undefined, 0))]; })];
/** Final de vía: bastidor con dos topes y tablón a rayas (mira hacia −X). */
const topera = (): PropPart[] => [...[-0.72, 0.72].flatMap((z) => [B("metal", 0.14, 1.1, 0.14, 0.1, 0.55, z, undefined, 0.01), B("metal", 1.0, 0.12, 0.12, 0.45, 0.5, z, [0, 0, -0.95], 0), C("dark", 0.17, 0.05, -0.36, 0.72, z, Z90, 1, 16), C("steel", 0.07, 0.34, -0.17, 0.72, z, Z90, 1, 10)]), B("red", 0.09, 0.34, 2.1, 0, 1.0, 0, undefined, 0.01), ...range(4).map((i) => B("white", 0.012, 0.35, 0.26, -0.05, 1.0, -0.8 + i * 0.53, [0.5, 0, 0], 0)), B("metal", 0.12, 0.14, 1.6, 0.1, 0.72, 0, undefined, 0)];
/** Carrete técnico de metal con fibra (eje en Z), en su cuna; la punta suelta luce. */
const bobina = (): PropPart[] => [...[-0.37, 0.37].flatMap((z) => [C("metal", 0.6, 0.035, 0, 0.64, z, X90, 1, 26), T("steel", 0.6, 0.022, 0, 0.64, z), C("dark", 0.13, 0.06, 0, 0.64, z, X90, 1, 14), ...range(5).map((i) => C("dark", 0.1, 0.042, Math.cos(i * 1.2566 + 0.3) * 0.36, 0.64 + Math.sin(i * 1.2566 + 0.3) * 0.36, z, X90, 1, 12))]), C("dark", 0.47, 0.68, 0, 0.64, 0, X90, 1, 24), ...range(8).map((i) => T(i % 4 === 2 ? "accent" : "blue", 0.475, 0.04, 0, 0.64, -0.29 + i * 0.083)), ...[-0.42, 0.42].flatMap((x) => [B("dark", 0.1, 0.24, 0.8, x, 0.12, 0, [0, 0, x > 0 ? 0.5 : -0.5], 0.01)]), B("dark", 0.9, 0.05, 0.8, 0, 0.025, 0, undefined, 0.01), W("blue", 0.035, [0.3, 1.0, 0.1], [0.6, 0.9, 0.16], [0.7, 0.45, 0.2], [0.66, 0.1, 0.24]), C("accent", 0.028, 0.07, 0.655, 0.06, 0.245)];
// ---------- Donde esconderse, y lo que hace ruido ----------
/** Armario técnico vacío en el que cabe una persona: 1,3 × 0,95 × 2,2 m. Las dos hojas van aparte (se abren). */
const ropero = (): PropPart[] => [
  ...[-1, 1].flatMap((s) => [B("metal", 0.05, 2.12, 0.93, s * 0.625, 1.1, 0, undefined, 0.006), ...[-0.3, 0.26].map((z) => B("steel", 0.022, 1.96, 0.05, s * 0.585, 1.06, z, undefined, 0)), ...range(5).map((i) => B("dark", 0.012, 0.03, 0.56, s * 0.655, 0.75 + i * 0.28, 0, undefined, 0))]),
  B("dark", 1.24, 2.1, 0.03, 0, 1.1, -0.455, undefined, 0), B("metal", 1.36, 0.08, 0.98, 0, 2.18, 0.01, undefined, 0.01), B("dark", 1.24, 0.012, 0.9, 0, 0.008, 0, undefined, 0), B("dark", 1.0, 0.05, 0.3, 0, 2.245, -0.1, undefined, 0), B("dark", 1.12, 0.09, 0.4, 0, 1.98, -0.24, undefined, 0.006), ...range(6).map((i) => B("steel", 0.012, 0.05, 0.01, -0.45 + i * 0.18, 1.98, -0.03, undefined, 0)),
  tubo("rubber", 0.013, [-0.5, 2.02, -0.36], [-0.52, 1.5, -0.4], [-0.44, 0.9, -0.4], [-0.5, 0.3, -0.38]), tubo("blue", 0.01, [-0.42, 2.02, -0.36], [-0.44, 1.3, -0.41], [-0.36, 0.72, -0.38]), tubo("yellow", 0.008, [0.5, 2.02, -0.36], [0.52, 1.4, -0.4], [0.46, 1.0, -0.39]),
];
/** Media puerta, con la bisagra en el origen y hacia +X: abajo ciega, arriba de lamas (por ellas se ve). */
export const hojaRopero = (): PropPart[] => [...[0.03, 0.575].map((x) => B("metal", 0.06, 2.06, 0.035, x, 1.08, 0, undefined, 0.006)), ...[0.09, 1.06, 2.07].map((y) => B("metal", 0.6, 0.1, 0.033, 0.303, y, 0, undefined, 0.006)), B("dark", 0.5, 0.88, 0.016, 0.303, 0.57, 0, undefined, 0), ...range(15).map((i) => B("dark", 0.5, 0.046, 0.009, 0.303, 1.15 + i * 0.061, 0, [0.62, 0, 0], 0)), B("steel", 0.03, 0.22, 0.03, 0.56, 1.06, 0.03, undefined, 0.006), B("dark", 0.045, 0.3, 0.012, 0.56, 1.06, 0.02, undefined, 0), B("paper", 0.16, 0.05, 0.006, 0.3, 2.07, 0.02, undefined, 0)];
/** Bancada de baterías: bastidor abierto de dos pisos con seis módulos por piso, sus puentes de cobre y los pilotos de carga (2,4 × 1,55 × 0,9). Se ve por las dos caras. */
const baterias = (v: boolean): PropPart[] => [
  ...[-1.17, 0, 1.17].flatMap((x) => [-0.4, 0.4].map((z) => B("blue", 0.07, 1.5, 0.07, x, 0.75, z, undefined, 0.004))), ...[0.14, 0.82].flatMap((y) => [B("dark", 2.38, 0.05, 0.84, 0, y, 0, undefined, 0), ...[-0.42, 0.42].map((z) => B("blue", 2.4, 0.08, 0.05, 0, y, z, undefined, 0.004))]), ...[-0.4, 0.4].map((z) => B("blue", 2.4, 0.06, 0.06, 0, 1.51, z, undefined, 0.004)),
  ...[0.165, 0.845].flatMap((y, p) => range(6).flatMap((i): PropPart[] => { const x = -0.975 + i * 0.39; return [B(v ? "metal" : "dark", 0.34, 0.4, 0.74, x, y + 0.2, 0, undefined, 0.012), B("steel", 0.35, 0.03, 0.75, x, y + 0.415, 0, undefined, 0), ...[-1, 1].flatMap((s) => [B("steel", 0.24, 0.1, 0.012, x, y + 0.27, s * 0.374, undefined, 0), B((i + p) % 5 === 3 ? "yellow" : "green", 0.1, 0.014, 0.006, x - 0.05, y + 0.12, s * 0.375, undefined, 0), B("paper", 0.05, 0.05, 0.004, x + 0.1, y + 0.12, s * 0.375, undefined, 0)]),
    C("red", 0.025, 0.05, x - 0.08, y + 0.45, 0.2, undefined, 1, 8), C("rubber", 0.025, 0.05, x + 0.08, y + 0.45, -0.2, undefined, 1, 8), ...(i < 5 ? [B(LATON, 0.24, 0.012, 0.05, x + 0.195, y + 0.475, i % 2 ? 0.2 : -0.2, undefined, 0)] : [])]; })),
  tubo("red", 0.024, [-1.06, 1.3, 0.2], [-1.2, 1.44, 0.2], [-1.24, 1.0, 0.24], [-1.24, 0.1, 0.24]), tubo("rubber", 0.024, [1.06, 1.3, -0.2], [1.2, 1.44, -0.2], [1.24, 1.0, -0.24], [1.24, 0.1, -0.24]),
];
/** La misma bancada después de reventar: bastidor torcido, módulos negros fuera de su sitio y cables colgando. */
const bateriasRotas = (v: boolean): PropPart[] => [
  ...[-1.12, 0.06, 1.1].flatMap((x, i) => [-0.4, 0.4].map((z) => B("dark", 0.07, 1.36 - i * 0.12, 0.07, x, 0.66, z, [z * 0.5, 0, (v ? -1 : 1) * (0.1 + i * 0.08)], 0.004))), ...[-0.42, 0.42].flatMap((z) => [B("blue", 2.36, 0.08, 0.05, 0, 0.16, z, [0, 0, 0.03], 0.004), B("dark", 1.3, 0.08, 0.05, -0.5, 0.78, z, [0, 0.1, -0.2], 0.004), B("blue", 1.2, 0.06, 0.05, 0.52, 1.02, z, [0.1, -0.1, v ? 0.34 : -0.42], 0.004)]), B("dark", 2.3, 0.04, 0.8, 0, 0.14, 0, undefined, 0),
  ...range(6).map((i) => K("dark", 0.35, 0.36, 0.72, -0.95 + i * 0.38, 0.34, (i % 3) * 0.05 - 0.04, [0.06 * (i % 3), 0.12 * ((i * 5) % 4) - 0.2, 0.2 * ((i * 7) % 3) - 0.18])), ...range(4).map((i) => K(i % 2 ? "metal" : "dark", 0.34, 0.36, 0.7, -0.8 + i * 0.42 + (i > 1 ? 0.2 : 0), 0.76 - i * 0.05, 0.06, [0.3 * (i % 2), 0.3 * i, 0.35 - i * 0.22])), K("metal", 0.36, 0.34, 0.6, v ? 0.7 : -0.6, 0.18, 0.62, [0.4, 0.8, 0.2]),
  ...[-0.8, -0.1, 0.6].map((x, i) => tubo(i === 1 ? "red" : "rubber", 0.022, [x, 1.0, 0.36], [x + 0.14, 0.7, 0.52], [x + 0.3, 0.3, 0.54], [x + 0.62, 0.03, 0.72])),
];
/** Transformador de potencia: cuba con radiadores de aletas, depósito de aceite encima y tres aisladores que suben a las barras (3,2 × 2,0 m). */
const transformador = (): PropPart[] => [
  B("concrete", 3.4, 0.2, 2.2, 0, 0.1, 0, undefined, 0.02), ...[-0.5, 0.5].map((z) => B("dark", 2.6, 0.14, 0.16, 0, 0.27, z, undefined, 0)), B("metal", 2.1, 1.6, 1.0, 0, 1.14, 0, undefined, 0.03), B("steel", 2.2, 0.07, 1.1, 0, 1.96, 0, undefined, 0.008),
  ...[-1, 1].flatMap((s) => range(3).flatMap((k) => { const x = -0.7 + k * 0.7; return [...range(6).map((i) => B("metal", 0.024, 1.2, 0.36, x - 0.25 + i * 0.1, 1.1, s * 0.76, undefined, 0)), ...[0.6, 1.62].map((y) => C("steel", 0.04, 0.6, x, y, s * 0.62, Z90, 1, 8))]; })),
  ...range(3).flatMap((i) => { const x = -0.62 + i * 0.5; return [C("rust", 0.09, 0.5, x, 2.24, 0.1, undefined, 0.75, 12), ...range(4).map((k) => C("rust", 0.14 - k * 0.012, 0.03, x, 2.08 + k * 0.11, 0.1, undefined, 0.85, 14)), C(LATON, 0.026, 0.22, x, 2.58, 0.1, undefined, 1, 8)]; }),
  C("metal", 0.24, 1.0, 0.72, 2.42, -0.28, X90, 1, 18), ...[-0.6, 0.06].map((z) => B("dark", 0.06, 0.4, 0.06, 0.72, 2.12, z, undefined, 0)), tubo("pipe", 0.04, [0.72, 2.2, 0.16], [0.5, 2.1, 0.3], [0.3, 1.98, 0.3]),
  ...[-1, 1].flatMap((s) => [B("dark", 0.05, 0.7, 0.62, s * 1.09, 1.3, 0, undefined, 0.01), B("yellow", 0.012, 0.3, 0.3, s * 1.12, 1.35, 0, undefined, 0), B("dark", 0.014, 0.2, 0.05, s * 1.127, 1.35, 0, [0.5, 0, 0], 0), C("steel", 0.06, 0.03, s * 1.12, 0.92, 0.2, Z90, 1, 12)]),
];
/** Tres barras de cobre desnudas en sus aisladores, colgadas del techo. De largo `l` (a lo largo de X). */
export const barras = (l: number, techo: number): PropPart[] => [...[-0.22, 0, 0.22].map((z) => B(LATON, l, 0.1, 0.022, 0, 0, z, undefined, 0)), ...range(Math.max(2, Math.round(l / 2.6) + 1)).flatMap((i, _, a) => { const x = -l / 2 + 0.3 + (i * (l - 0.6)) / (a.length - 1); return [B("dark", 0.06, 0.05, 0.7, x, 0.26, 0, undefined, 0), ...[-0.22, 0, 0.22].map((z) => C("rust", 0.04, 0.16, x, 0.14, z, undefined, 0.8, 8)), ...[-0.31, 0.31].map((z) => B("steel", 0.022, Math.max(0.05, techo - 0.28), 0.022, x, 0.28 + (techo - 0.28) / 2, z, undefined, 0))]; })];
/** Soporte magnético con su marco amarillo (donde se pone la carga) y, con `puesta`, la carga dentro. Va en la cara de algo. */
const carga = (puesta: boolean): PropPart[] => [...(puesta ? [B("dark", 0.44, 0.3, 0.13, 0, 0, 0.09, undefined, 0.015), ...[-0.12, 0, 0.12].map((x) => C("rust", 0.05, 0.27, x, 0, 0.16, undefined, 1, 10)), B("dark", 0.4, 0.05, 0.02, 0, 0.07, 0.215, undefined, 0), B("dark", 0.4, 0.05, 0.02, 0, -0.07, 0.215, undefined, 0), B("dark", 0.14, 0.1, 0.05, 0.1, 0, 0.22, undefined, 0.008), B("red", 0.09, 0.03, 0.008, 0.1, 0.012, 0.247, undefined, 0), tubo("red", 0.008, [0.06, 0.05, 0.22], [-0.04, 0.16, 0.22], [-0.12, 0.13, 0.17]), tubo("yellow", 0.008, [0.14, 0.05, 0.22], [0.16, 0.17, 0.2], [0.12, 0.13, 0.17])] : [B("dark", 0.56, 0.42, 0.02, 0, 0, 0.01, undefined, 0), ...[-1, 1].flatMap((s) => [B("yellow", 0.6, 0.035, 0.03, 0, s * 0.21, 0.02, undefined, 0), B("yellow", 0.035, 0.42, 0.03, s * 0.285, 0, 0.02, undefined, 0)])])];
/** Bloque de techo caído con su ferralla. */
const cascote = (v: boolean): PropPart[] => [K("concrete", 0.9, 0.62, 0.8, 0, 0.28, 0, [0.2, 0.5, 0.1]), K("concrete", 0.62, 0.42, 0.56, 0.7, 0.18, 0.3, [0.1, 1.2, 0.2]), K("concrete", 0.5, 0.34, 0.46, -0.66, 0.14, 0.32, [0, 0.4, 0.3]), B("concrete", 1.5, 0.16, 0.9, v ? -0.2 : 0.25, 0.62, -0.15, [0.12, v ? 0.5 : -0.3, v ? -0.4 : 0.32], 0.01), ...range(5).map((i) => tubo("rust", 0.011, [-0.4 + i * 0.2, 0.6, 0.2], [-0.46 + i * 0.24, 0.9, 0.36], [-0.56 + i * 0.3, 0.98 + (i % 2) * 0.12, 0.62])), ...range(7).map((i) => K("concrete", 0.2 - i * 0.014, 0.13, 0.17, Math.sin(i * 2.3) * 0.95, 0.05, 0.3 + Math.cos(i * 2.3) * 0.7, [0, i, 0]))];
/** Un dieciseisavo del muro redondo de la base del núcleo, a 12,5 m del centro (que es el origen de la pieza): chapas con nervios, zócalo, cornisa y ranura de luz. */
const RN = 12.45;
const panelNucleo = (h: number, v: boolean): PropPart[] => [-1, 0, 1].flatMap((k) => { const a = (k * Math.PI) / 24, H = h; return put([
  B("blue", 1.66, H, 0.12, 0, H / 2, 0, undefined, 0), B("dark", 1.66, 0.5, 0.2, 0, 0.25, 0.04, undefined, 0), B("metal", 1.52, 1.7, 0.05, 0, 1.45, 0.07, undefined, 0.012), B("metal", 1.52, 1.1, 0.05, 0, 3.0, 0.07, undefined, 0.012), B("dark", 1.66, 0.3, 0.42, 0, 3.86, 0.14, undefined, 0.02), B(k || v ? "steel" : "accent", 1.3, 0.05, 0.03, 0, 3.67, 0.2, undefined, 0),
  ...(k ? [] : louvre("dark", 7, 1.0, 0, 1.0, 0.09, 0.09)), ...(H > 5 ? [B("dark", 1.66, 0.2, 0.3, 0, H - 0.6, 0.08, undefined, 0.01), ...[-0.5, 0, 0.5].map((x) => C("pipe", 0.06, H - 4.6, x, 4 + (H - 4.6) / 2, 0.12, undefined, 1, 8))] : []),
], Math.sin(a) * RN, 0, -Math.cos(a) * RN, -a); }).concat([-1, 1].flatMap((s) => { const a = (s * Math.PI) / 16.6; return put([B("dark", 0.3, h, 0.34, 0, h / 2, 0.06, undefined, 0.02), B("steel", 0.06, h - 0.4, 0.05, 0, h / 2, 0.25, undefined, 0)], Math.sin(a) * RN, 0, -Math.cos(a) * RN, -a); }));
/** Pilar de la base del núcleo: fuste ochavado con su collar de aisladores a la altura del pecho, de donde salta el arco. */
const pilarNucleo = (h: number): PropPart[] => [C("concrete", 0.6, h, 0, h / 2, 0, [0, Math.PI / 8, 0], 1, 8), C("dark", 0.74, 0.4, 0, 0.2, 0, [0, Math.PI / 8, 0], 0.9, 8), C("metal", 0.66, 1.1, 0, 2.7, 0, [0, Math.PI / 8, 0], 1, 8), C("dark", 0.7, 0.12, 0, 1.12, 0, [0, Math.PI / 8, 0], 1, 8), C(LATON, 0.665, 0.09, 0, 1.5, 0, undefined, 1, 20), ...[1.32, 1.68].map((y) => C("rust", 0.7, 0.07, 0, y, 0, undefined, 0.95, 20)), C("dark", 0.7, 0.12, 0, 1.88, 0, [0, Math.PI / 8, 0], 1, 8), ...range(4).map((i) => { const a = (i * Math.PI) / 2 + Math.PI / 4; return C("pipe", 0.05, h - 3.3, Math.sin(a) * 0.62, 3.3 + (h - 3.3) / 2, Math.cos(a) * 0.62, undefined, 1, 8); }), C("dark", 0.72, 0.5, 0, h - 0.25, 0, [0, Math.PI / 8, 0], 1.12, 8)];
/** Rejilla de suelo por la que sale el vapor (1,7 m). */
const rejilla = (): PropPart[] => [...[-0.82, 0.82].flatMap((s) => [B("yellow", 1.7, 0.03, 0.07, 0, 0.015, s, undefined, 0), B("yellow", 0.07, 0.03, 1.7, s, 0.015, 0, undefined, 0)]), B("dark", 1.6, 0.008, 1.6, 0, 0.005, 0, undefined, 0), ...range(13).map((i) => B("steel", 1.58, 0.022, 0.035, 0, 0.016, -0.72 + i * 0.12, undefined, 0)), B("steel", 0.05, 0.026, 1.58, 0, 0.015, 0, undefined, 0)];
/** Muro de bloques con grietas, listo para reventar, y lo que queda cuando se cae el techo en un paso (de ancho `w` y alto `h`). */
const muro = (w: number, h: number): PropPart[] => [B("concrete", w, h, 0.3, 0, h / 2, 0, undefined, 0), ...[-1, 1].flatMap((s) => [...range(Math.round(h / 0.42)).map((i) => B("dark", w, 0.012, 0.006, 0, 0.42 * (i + 1), s * 0.151, undefined, 0)), ...range(Math.round(h / 0.42)).flatMap((i) => range(3).map((k) => B("dark", 0.012, 0.4, 0.006, -w / 2 + ((k + (i % 2 ? 0.25 : 0.75)) * w) / 3, 0.42 * i + 0.22, s * 0.151, undefined, 0))), tubo("dark", 0.014, [-w * 0.3, h * 0.92, s * 0.15], [-w * 0.05, h * 0.66, s * 0.152], [-w * 0.16, h * 0.42, s * 0.152], [w * 0.12, h * 0.16, s * 0.15]), tubo("dark", 0.01, [-w * 0.05, h * 0.66, s * 0.15], [w * 0.2, h * 0.58, s * 0.152], [w * 0.36, h * 0.4, s * 0.15])])];
const escombros = (w: number, h: number): PropPart[] => [B("dark", w, h * 0.96, 0.08, 0, h * 0.48, 0, undefined, 0), ...[-1, 1].flatMap((s) => [...range(4).flatMap((j) => range(4).map((i): PropPart => K("concrete", w * (0.34 + ((i * 5 + j * 3) % 4) * 0.03), h * 0.3, 0.5 + ((i + j) % 3) * 0.12, -w / 2 + ((i + 0.5) * w) / 4 + (j % 2 ? 0.1 : -0.08), h * 0.12 + j * h * 0.245, s * (0.42 - j * 0.09), [0.2 * i, 0.7 * j + i, 0.15 * j]))), B("concrete", w * 0.8, 0.16, 0.9, w * 0.05, h * 0.5, s * 0.45, [s * 0.7, 0.1, 0.35], 0.01), B("metal", w * 0.9, 0.12, 0.14, -w * 0.05, h * 0.72, s * 0.5, [0.1, 0.12, -0.5], 0), ...range(6).map((i) => tubo("rust", 0.012, [-w * 0.4 + i * w * 0.16, h * (0.3 + (i % 3) * 0.2), s * 0.5], [-w * 0.38 + i * w * 0.15, h * (0.34 + (i % 3) * 0.2), s * 0.8], [-w * 0.3 + i * w * 0.14, h * (0.24 + (i % 3) * 0.2), s * 0.95]))])];
/** Carro de diagnóstico: monitor grande sobre un mástil, teclado y equipo debajo (la imagen va aparte: solo cuando se enciende). */
const carro = (): PropPart[] => [
  ...[-0.42, 0.42].flatMap((x) => [-0.24, 0.24].map((z) => C("rubber", 0.06, 0.04, x, 0.06, z, Z90, 1, 12))), B("metal", 0.98, 0.05, 0.6, 0, 0.14, 0, undefined, 0.01), B("metal", 0.98, 0.04, 0.6, 0, 0.88, 0, undefined, 0.01), ...[-0.44, 0.44].flatMap((x) => [-0.25, 0.25].map((z) => B("steel", 0.035, 0.74, 0.035, x, 0.51, z, undefined, 0.004))),
  B("dark", 0.7, 0.18, 0.5, -0.04, 0.26, 0, undefined, 0.01), B("dark", 0.7, 0.18, 0.5, -0.04, 0.46, 0, undefined, 0.01), ...[0.26, 0.46].flatMap((y) => [B("accent", 0.05, 0.012, 0.006, -0.3, y, 0.253, undefined, 0), B("green", 0.012, 0.012, 0.006, 0.2, y, 0.253, undefined, 0)]), B("dark", 0.46, 0.025, 0.16, -0.05, 0.915, 0.17, undefined, 0.006),
  B("steel", 0.06, 0.6, 0.05, 0, 1.18, -0.12, undefined, 0), B("dark", 1.24, 0.72, 0.05, 0, 1.3, -0.01, undefined, 0.012), B("dark", 0.5, 0.36, 0.05, 0, 1.3, -0.06, undefined, 0.01), W("rubber", 0.012, [0.3, 1.1, -0.06], [0.44, 0.8, -0.2], [0.3, 0.5, -0.26]), W("blue", 0.009, [0.2, 1.05, -0.06], [0.5, 0.7, -0.3], [0.62, 0.1, -0.34], [0.9, 0.02, -0.3]),
];
/** Lo que choca de un ropero abierto por delante: fondo, dos costados y techo. */
export const huecoRopero = (): Bulto[] => [bulto(1.3, 2.2, 0.06, 0, 0, -0.445), bulto(0.06, 2.2, 0.95, -0.62), bulto(0.06, 2.2, 0.95, 0.62), bulto(1.3, 0.1, 0.95, 0, 2.1)];
/** Cadena con candado que cruza una puerta de dos metros. */
const cadena = (): PropPart[] => [...range(26).map((i): PropPart => { const t = i / 25, x = -0.95 + t * 1.9; return { ...T("steel", 0.034, 0.009, x, 0.12 - 0.5 * Math.sin(t * Math.PI) * 0.5, 0.1), rot: i % 2 ? [0, 0, 0] : [Math.PI / 2, 0, 0] }; }), ...range(26).map((i): PropPart => { const t = i / 25, x = -0.95 + t * 1.9; return { ...T("steel", 0.034, 0.009, x, -0.16 + 0.24 * Math.sin(t * Math.PI), 0.12), rot: i % 2 ? [0, 0, 0] : [Math.PI / 2, 0, 0] }; }), B(LATON, 0.1, 0.11, 0.045, 0, -0.06, 0.16, undefined, 0.012), T("steel", 0.034, 0.008, 0, 0.01, 0.16), ...[-1, 1].map((s) => B("steel", 0.1, 0.42, 0.05, s * 0.99, -0.02, 0.07, undefined, 0.01))];

/** Banco de empalmar (2,8 × 0,9 m): dos caballetes sujetan un cable grueso abierto por la mitad, con sus hilos a la vista, y alrededor las herramientas. */
const mesaEmpalme = (): PropPart[] => [
  B("steel", 2.8, 0.05, 0.9, 0, 0.86, 0, undefined, 0.01), B("dark", 2.7, 0.1, 0.8, 0, 0.79, 0, undefined, 0.01), ...[-1.28, 1.28].flatMap((x) => [-0.36, 0.36].map((z) => B("dark", 0.07, 0.76, 0.07, x, 0.38, z, undefined, 0.01))), B("metal", 2.6, 0.03, 0.74, 0, 0.24, 0, undefined, 0), B("metal", 0.5, 0.26, 0.36, -0.8, 0.39, 0, undefined, 0.01), C("rubber", 0.2, 0.2, 0.7, 0.36, 0.02, undefined, 1, 18), T("rubber", 0.19, 0.03, 0.7, 0.47, 0.02, X90),
  ...[-0.62, 0.62].flatMap((x) => [B("yellow", 0.07, 0.22, 0.2, x, 0.99, 0, undefined, 0.012), B("steel", 0.09, 0.04, 0.24, x, 1.13, 0, undefined, 0.008), C("steel", 0.012, 0.16, x, 1.2, 0.08)]), W("blue", 0.055, [-1.75, 0.5, 0.05], [-1.42, 0.92, 0.02], [-1.0, 1.06, 0], [-0.34, 1.06, 0]), W("accent", 0.045, [0.34, 1.06, 0], [1.0, 1.06, 0], [1.42, 0.95, 0.03], [1.7, 0.55, 0.12]),
  ...(["red", "blue", "yellow", "white", "steel", "red"] as PropRole[]).map((c, i) => { const g = i * 1.047; return { ...W(c, 0.012, [-0.36, 1.06, 0], [-0.12, 1.06 + Math.sin(g) * 0.075, Math.cos(g) * 0.09], [0.12, 1.06 + Math.sin(g + 0.5) * 0.075, Math.cos(g + 0.5) * 0.09], [0.36, 1.06, 0]), seg: 8 }; }),
  B("red", 0.44, 0.2, 0.22, -1.08, 0.985, -0.26, undefined, 0.02), C("dark", 0.012, 0.36, -1.08, 1.12, -0.26, Z90, 1, 8), B("dark", 0.16, 0.05, 0.12, 0.9, 0.91, -0.26, [0, 0.4, 0], 0.01), W("steel", 0.012, [0.3, 0.9, 0.3], [0.46, 0.9, 0.24], [0.62, 0.9, 0.32]), C("steel", 0.03, 0.02, 1.2, 0.9, -0.3), W("dark", 0.016, [1.2, 0.9, -0.3], [1.24, 1.42, -0.32], [0.9, 1.62, -0.14]), C("dark", 0.1, 0.12, 0.86, 1.58, -0.12, [0.3, 0, 0.5], 0.5, 14),
];
/** Vagoneta de mantenimiento (5,2 × 2,2 m; su suelo es y = 0): escudo delante, faros, batería detrás y, la de quien juega, mando. */
export const vagon = (v: 0 | 1): PropPart[] => [
  B("steel", 5.2, 0.05, 2.2, 0, -0.025, 0, undefined, 0.01), ...[-0.95, 0.95].map((z) => B("dark", 5.0, 0.17, 0.16, 0, -0.13, z, undefined, 0.01)), ...range(5).map((i) => B("dark", 0.12, 0.13, 1.8, -2.2 + i * 1.1, -0.115, 0, undefined, 0)), ...range(9).flatMap((i) => range(4).map((k) => B("metal", 0.2, 0.012, 0.03, -2 + i * 0.5, 0.003, -0.75 + k * 0.5, [0, (i + k) % 2 ? 0.78 : -0.78, 0], 0))),
  ...[-1, 1].flatMap((s) => range(21).map((i) => B(i % 2 ? "dark" : "yellow", 0.2476, 0.08, 0.02, -2.476 + i * 0.2476, -0.05, s * 1.105, undefined, 0))),
  ...[-1.6, 1.6].flatMap((x) => [B("dark", 0.5, 0.12, 1.5, x, -0.24, 0, undefined, 0.01), ...[-0.72, 0.72].flatMap((z) => [C("steel", 0.19, 0.1, x, -0.19, z, X90, 1, 20), C("dark", 0.225, 0.025, x, -0.175, z - Math.sign(z) * 0.06, X90, 1, 20)])]),
  // Escudo: chapa gruesa con nervios, remaches y visera
  B("metal", 0.07, 1.14, 2.14, 2.42, 0.57, 0, undefined, 0.015), B("steel", 0.13, 0.06, 2.2, 2.42, 1.15, 0, undefined, 0.01), ...[-1, -0.33, 0.33, 1].map((z) => B("dark", 0.06, 1.1, 0.09, 2.36, 0.56, z, undefined, 0.01)), ...[-0.86, 0.86].map((z) => B("dark", 0.75, 0.07, 0.07, 2.12, 0.36, z, [0, 0, 0.82], 0)), B("yellow", 0.012, 0.12, 2.1, 2.46, 0.95, 0, undefined, 0), ...range(8).flatMap((i) => [0.12, 0.76].map((y) => C("steel", 0.018, 0.02, 2.46, y, -0.98 + i * 0.28, Z90, 1, 6))),
  ...[-0.68, 0.68].flatMap((z) => [C("dark", 0.17, 0.16, 2.52, 0.42, z, Z90, 1, 18), C("glow", 0.135, 0.02, 2.605, 0.42, z, Z90, 1, 18), ...[-0.05, 0.05].map((y) => B("dark", 0.012, 0.012, 0.3, 2.62, 0.42 + y, z, undefined, 0))]), B("dark", 0.2, 0.22, 0.5, 2.66, -0.12, 0, undefined, 0.02),
  // Batería y cola
  B("dark", 0.62, 0.33, 1.5, -2.2, 0.165, 0, undefined, 0.02), B("metal", 0.66, 0.05, 1.54, -2.2, 0.355, 0, undefined, 0.01), ...range(4).flatMap((i) => [C("rubber", 0.05, 0.05, -2.2, 0.4, -0.54 + i * 0.36, undefined, 1, 10)]), W("rubber", 0.028, [-2.2, 0.41, -0.54], [-2.0, 0.5, -0.2], [-2.2, 0.41, 0.18]), W("red", 0.028, [-2.2, 0.41, -0.18], [-2.38, 0.48, 0.1], [-2.2, 0.41, 0.54]),
  // Estribo de atrás: se sube andando, y de ahí a la batería o a los pasillos de los lados
  B("steel", 0.4, 0.04, 1.86, -2.8, -0.04, 0, undefined, 0.01), ...range(6).map((i) => B("dark", 0.03, 0.012, 1.8, -2.96 + i * 0.065, -0.016, 0, undefined, 0)), ...[-0.8, 0, 0.8].map((z) => B("dark", 0.4, 0.09, 0.05, -2.79, -0.1, z, undefined, 0.01)), B("yellow", 0.014, 0.05, 1.86, -3.0, -0.045, 0, undefined, 0), W("rubber", 0.03, [-1.9, 0.3, -0.7], [-1.4, 0.04, -0.98], [1.4, 0.04, -1.0], [1.9, 0.2, -0.86]), ...[-0.8, 0.8].map((z) => C("glow", 0.05, 0.03, -2.54, 0.2, z * 0.85, Z90, 1, 12)),
  ...(v ? [B("metal", 3.4, 0.72, 0.05, 0.3, 0.38, -1.06, undefined, 0.012), B("steel", 3.44, 0.05, 0.09, 0.3, 0.75, -1.06, undefined, 0.008), ...range(4).map((i) => B("dark", 0.07, 0.7, 0.05, -1.3 + i * 1.07, 0.36, -1.02, undefined, 0))]
    : [B("dark", 0.42, 0.92, 0.36, 1.98, 0.46, -0.78, undefined, 0.03), B("metal", 0.46, 0.06, 0.42, 1.96, 0.95, -0.78, [0, 0, 0.25], 0.012), B("screen", 0.012, 0.16, 0.24, 1.76, 0.72, -0.78, undefined, 0), C("steel", 0.018, 0.34, 1.9, 1.12, -0.7, [0, 0, 0.4], 1, 8), C("red", 0.04, 0.07, 1.83, 1.28, -0.7, [0, 0, 0.4], 1, 12), C("green", 0.022, 0.02, 1.84, 0.98, -0.88, undefined, 1, 10)]),
];
export const bultosVagon = (v: 0 | 1): Bulto[] => [bulto(0.14, 1.16, 2.18, 2.42), bulto(0.66, 0.38, 1.54, -2.2), bulto(0.42, 0.1, 1.9, -2.8, -0.12), v ? bulto(3.44, 0.76, 0.1, 0.3, 0, -1.06) : bulto(0.44, 0.95, 0.4, 1.98, 0, -0.78)];
/** Repetidor: armario de radio con sus paneles y, arriba, el núcleo dentro de una jaula (el núcleo va aparte: se apaga al reventar). */
export const repetidor = (): PropPart[] => [
  B("dark", 1.1, 0.12, 0.9, 0, 0.06, 0, undefined, 0.02), B("metal", 0.74, 1.5, 0.56, 0, 0.87, 0, undefined, 0.025), ...louvre("dark", 7, 0.5, 0, 0.36, 0.07, 0.29), B("steel", 0.56, 0.42, 0.02, 0, 1.24, 0.285, undefined, 0.01), ...[0.08, -0.08].map((x) => C("steel", 0.025, 0.02, x, 1.24, 0.3, X90, 1, 8)), B("yellow", 0.76, 0.05, 0.58, 0, 1.6, 0, undefined, 0),
  ...[-1, 1].flatMap((s) => [B("white", 0.05, 1.15, 0.3, s * 0.52, 1.35, 0.04, [0, s * 0.35, 0], 0.02), B("dark", 0.14, 0.05, 0.05, s * 0.43, 1.7, 0, undefined, 0), B("dark", 0.14, 0.05, 0.05, s * 0.43, 1.0, 0, undefined, 0), W("rubber", 0.022, [s * 0.5, 0.8, 0], [s * 0.46, 0.4, 0.06], [s * 0.3, 0.14, 0.1])]),
  C("dark", 0.3, 0.12, 0, 1.68, 0, undefined, 1, 20), C("dark", 0.3, 0.08, 0, 2.56, 0, undefined, 0.7, 20), ...range(6).map((i) => C("steel", 0.022, 0.84, Math.cos(i * 1.047) * 0.27, 2.14, Math.sin(i * 1.047) * 0.27, undefined, 1, 8)), ...[1.96, 2.32].map((y) => T("steel", 0.27, 0.016, 0, y, 0, X90)), C("steel", 0.02, 0.8, 0.1, 2.96, 0), C("steel", 0.014, 0.6, -0.1, 2.86, 0),
];
/** Rueda de una válvula (mira hacia +Y). */
export const rueda = (): PropPart[] => [T("red", 0.36, 0.028, 0, 0, 0, X90), C("steel", 0.07, 0.09, 0, 0, 0, undefined, 1, 12), ...range(3).map((i) => B("red", 0.7, 0.03, 0.045, 0, 0, 0, [0, i * 1.047, 0], 0))];

export function pieza(id: PiezaId, variante = 0, alto = 9): Pieza {
  const v = variante === 1;
  switch (id) {
    case "rack": return { partes: rack(), bultos: [bulto(2.5, 2.5, 1.06)], suena: "metal" };
    case "capsula": return { partes: capsula(!v), bultos: [bulto(1.06, 0.8, 2.2), bulto(0.36, 1.5, 0.34, 0.86, 0, -0.8)], suena: "metal" };
    case "mostrador": return { partes: mostrador(), bultos: [bulto(4.9, 1.14, 0.62, 0, 0, 0.62), bulto(0.4, 1.14, 1.6, -2.3, 0, 0.06), bulto(0.4, 1.14, 1.6, 2.3, 0, 0.06)], suena: "madera" };
    case "torno": return { partes: torno(), bultos: [bulto(0.24, 1.02, 1.46)], suena: "metal" };
    case "columna": return { partes: columna(alto), bultos: [bulto(3.0, 1.1, 3.0), bulto(2.5, alto - 1, 2.5, 0, 1)], suena: "metal" };
    case "cuadro": return { partes: cuadro(), bultos: [bulto(3.1, 2.25, 0.74)], suena: "metal" };
    case "caldera": return { partes: caldera(), bultos: [bulto(4.0, 1.9, 1.7), bulto(4.4, 0.18, 2.1)], suena: "metal" };
    case "bancos": return { partes: bancos(v), bultos: [bulto(2.4, 0.5, 0.5)], suena: "metal" };
    case "cama": return { partes: cama(v), bultos: [bulto(0.86, 0.75, 2.0)], suena: "metal" };
    case "botiquin": return { partes: botiquin(), bultos: [] };
    case "ventilador": return { partes: ventilador(), bultos: [] };
    case "cajas": return { partes: cajas(v), bultos: v ? [bulto(1.2, 1.22, 0.8)] : [bulto(1.24, 1.45, 0.82), bulto(0.6, 0.4, 0.5, 1.0, 0, 0.12)], suena: "plastico" };
    case "mesaMando": return { partes: mesaMando(), bultos: [bulto(4.0, 0.78, 0.9, 0, 0, 0.16), bulto(4.0, 1.5, 0.2, 0, 0, -0.1)], suena: "metal" };
    case "archivador": return { partes: archivador(v), bultos: [bulto(0.5, 1.36, 0.6)], suena: "metal" };
    case "maleta": return { partes: maleta(), bultos: [] };
    case "arco": return { partes: arco(), bultos: [bulto(0.22, 2.3, 0.5, -0.85), bulto(0.22, 2.3, 0.5, 0.85)], suena: "metal" };
    case "vallado": return { partes: vallado(), bultos: [bulto(1.85, 1.0, 0.16)], suena: "metal" };
    case "cascotes": return { partes: cascotes(), bultos: [] };
    case "puesto": return { partes: puesto(v), bultos: [bulto(1.84, 1.36, 0.1, 0, 0, -0.46), bulto(0.1, 1.36, 1.3, -0.9, 0, 0.18), bulto(1.7, 0.78, 0.7, 0, 0, -0.08)], suena: "madera" };
    case "silla": return { partes: silla(), bultos: [] };
    case "sofa": return { partes: sofa(), bultos: [bulto(2.08, 0.78, 0.9)], suena: "madera" };
    case "mesaJuntas": return { partes: mesaJuntas(), bultos: [bulto(3.8, 0.8, 1.3), bulto(3.3, 0.6, 2.2)], suena: "madera" };
    case "jardinera": return { partes: jardinera(), bultos: [bulto(3.04, 0.95, 0.94)], suena: "hormigon" };
    case "arbol": return { partes: arbol(v), bultos: [bulto(2.2, 0.62, 2.2), bulto(0.34, 3, 0.34)], suena: "hormigon" };
    case "barra": return { partes: barra(), bultos: [bulto(4.3, 1.02, 0.78)], suena: "madera" };
    case "mesaComer": return { partes: mesaComer(v), bultos: [bulto(0.94, 0.78, 0.94)], suena: "madera" };
    case "libreria": return { partes: libreria(), bultos: [bulto(1.9, 2.3, 0.38)], suena: "madera" };
    case "camara": return { partes: camara(), bultos: [] };
    case "cabina": return { partes: cabina(), bultos: [bulto(1.0, 2.15, 0.5, 0, 0, 0.25)], suena: "metal" };
    case "reserva": return { partes: reserva(), bultos: [bulto(RESERVA.ancho, RESERVA.alto + 0.24, RESERVA.fondo, 0, 0, RESERVA.fondo / 2)], suena: "metal" };
    case "copiadora": return { partes: copiadora(), bultos: [bulto(0.98, 1.06, 0.7)], suena: "plastico" };
    case "bomba": return { partes: bomba(), bultos: [bulto(1.9, 0.24, 1.9), bulto(1.5, 2.2, 1.5), bulto(0.6, 3, 0.7, 1.35, 0, 0.35)], suena: "metal" };
    case "vitrina": return { partes: vitrina(), bultos: [bulto(2.74, 2.8, 1.42)], suena: "metal" };
    case "sumergido": return { partes: sumergido(v), bultos: [bulto(1.75, 2.7, 1.75), bulto(0.3, 2.8, 0.3, 1.02)], suena: "metal" };
    case "tanque": return { partes: tanque(v), bultos: [bulto(1.75, 2.7, 1.75), bulto(0.3, 2.8, 0.3, 1.02)], suena: "metal" };
    case "estanteria": return { partes: estanteria(v, baldas(alto)), bultos: [bulto(2.62, 0.2 + 0.9 * baldas(alto), 0.9)], suena: "metal" };
    case "pale": return { partes: pale(v), bultos: [bulto(1.12, v ? 0.92 : 1.3, 1.02)], suena: "metal" };
    case "boca": return { partes: boca(), bultos: [bulto(0.3, 2.3, 0.9, -0.95), bulto(0.3, 2.3, 0.9, 0.95), bulto(2.2, 2.3, 0.1, 0, 0, -0.36)], suena: "metal" };
    case "guias": return { partes: guias(alto), bultos: [-1, 1].flatMap((x) => [-1, 1].map((z) => bulto(0.2, alto, 0.2, x * 2.12, 0, z * 2.12))), suena: "metal" };
    case "transpaleta": return { partes: transpaleta(), bultos: [bulto(0.55, 0.5, 1.2)], suena: "metal" };
    case "estufa": return { partes: estufa(), bultos: [bulto(0.9, 1.15, 0.5)], suena: "metal" };
    case "nodo": return { partes: nodo(), bultos: [bulto(3.0, 0.3, 3.0), bulto(1.0, 7.5, 1.0, 0, 0.3)], suena: "metal" };
    case "nodoLuz": return { partes: nodoLuz(), bultos: [] };
    case "ramal": return { partes: ramal(alto), bultos: [bulto(1.8, alto, 0.5)], suena: "metal" };
    case "marcoEstanco": return { partes: marcoEstanco(), bultos: [bulto(0.92, 3.6, 0.44, -2.0, 0, 0.21), bulto(0.92, 3.6, 0.44, 2.0, 0, 0.21)], suena: "metal" };
    case "cubierta": return { partes: cubierta(v ? 2.48 : 2.88), bultos: [] };
    case "compresor": return { partes: compresor(), bultos: [bulto(3.3, 0.24, 1.7), bulto(1.9, 2.1, 1.35, -0.6), bulto(1.1, 1.3, 1.0, 1.05)], suena: "metal" };
    case "criobancada": return { partes: criobancada(v), bultos: [bulto(2.1, 1.12, 1.0)], suena: "metal" };
    case "armario": return { partes: armarioFrio(v, false), bultos: [bulto(2.0, 2.5, 0.72)], suena: "metal" };
    case "armarioFrio": return { partes: armarioFrio(v), bultos: [bulto(2.0, 2.5, 0.72)], suena: "metal" };
    case "dovela": return { partes: dovela(v), bultos: [] };
    case "baterias": return { partes: baterias(v), bultos: [bulto(2.42, 1.55, 0.9)], suena: "metal" };
    case "bateriasRotas": return { partes: bateriasRotas(v), bultos: [] };
    case "transformador": return { partes: transformador(), bultos: [bulto(3.4, 0.2, 2.2), bulto(2.3, 2.0, 1.9), bulto(1.6, 0.7, 0.4, -0.12, 2.0, 0.1)], suena: "metal" };
    case "carga": return { partes: carga(v), bultos: [] };
    case "panelNucleo": return { partes: panelNucleo(v ? Math.min(alto, 3.95) : alto, v), bultos: range(7).map((i) => { const a = ((i - 3) * Math.PI) / 56; return bulto(0.44, v ? 3.95 : alto, 0.06, Math.sin(a) * 12.78, 0, -Math.cos(a) * 12.78); }), suena: "metal" };
    case "pilarNucleo": return { partes: pilarNucleo(alto), bultos: [bulto(1.1, alto, 1.1)], suena: "hormigon" };
    case "rejilla": return { partes: rejilla(), bultos: [] };
    case "derrumbe": return { partes: escombros(2, 2.6), bultos: [bulto(2, 2.6, 0.9)], suena: "hormigon" };
    case "cascote": return { partes: cascote(v), bultos: [bulto(1.6, 0.8, 1.1)], suena: "hormigon" };
    case "carro": return { partes: carro(), bultos: [bulto(0.98, 0.95, 0.6), bulto(1.24, 1.66, 0.12)], suena: "metal" };
    case "ropero": return { partes: ropero(), bultos: [bulto(1.3, 2.2, 0.95)], suena: "ropero" };
    case "cadena": return { partes: cadena(), bultos: [] };
    case "mesaEmpalme": return { partes: mesaEmpalme(), bultos: [bulto(2.8, 0.9, 0.9)], suena: "metal" };
    case "topera": return { partes: topera(), bultos: [bulto(0.9, 1.15, 2.1)], suena: "metal" };
    case "bobina": return { partes: bobina(), bultos: [bulto(1.26, 1.26, 0.86)], suena: "metal" };
    case "chatarra": return { partes: F.chatarra(v), bultos: [bulto(4.7, 0.8, 3.7), bulto(3.4, 0.8, 2.6, v ? 0.2 : -0.2, 0.8), bulto(1.9, 0.7, 1.4, v ? 0.3 : -0.3, 1.6)], suena: "metal" };
    case "pacas": return { partes: F.pacas(v), bultos: [bulto(3.2, 2.05, 1.56)], suena: "metal" };
    case "cuba": return { partes: F.cuba(), bultos: [bulto(6.1, 2.25, 2.46)], suena: "metal" };
    case "chasis": return { partes: F.chasis(), bultos: [bulto(2.6, 0.35, 11)], suena: "metal" };
    case "vagonBajo": return { partes: F.vagonBajo(v), bultos: [bulto(9.1, 1.05, 2.5)], suena: "metal" };
    case "cizalla": return { partes: F.cizalla(), bultos: [bulto(8.4, 0.3, 3.8), bulto(5.6, 2.35, 2.8, -1.1), bulto(1.7, 5.2, 3.5, 2.4)], suena: "metal" };
    case "coches": return { partes: F.coches(v), bultos: [bulto(4.2, 2.1, 1.75)], suena: "metal" };
    case "mastil": return { partes: F.mastil(), bultos: [bulto(0.9, 9, 0.9)], suena: "metal" };
    case "ventanal": return { partes: F.ventanal(v), bultos: [] };
    case "calderoFrio": return { partes: F.calderoFrio(), bultos: [bulto(2.7, 2.7, 2.8)], suena: "metal" };
    case "horno": return { partes: F.horno(), bultos: [bulto(7.6, 0.3, 7.2), bulto(6.3, 3.9, 4.4), bulto(4.4, 3.9, 6.3), bulto(1.1, 5.6, 1.9, -3.95), bulto(1.3, 5.6, 1.3, 4.1, 0.3, -0.86), bulto(1.6, 1.3, 1.1, 0, 0.3, 3.4)], suena: "metal" };
    case "cuchara": return { partes: F.cuchara(v), bultos: [bulto(4.4, 0.36, 1.5), bulto(2.9, 3.1, 2.9, 0, 0.34), bulto(4.4, 2.3, 0.9)], suena: "metal" };
    case "cucharaColgada": return { partes: F.cucharaColgada(), bultos: [bulto(2.9, 3, 2.9, 0, 0.45), bulto(4, 0.4, 0.5, 0, 2.2)], suena: "metal" };
    case "caballete": return { partes: F.caballete(), bultos: [bulto(0.55, 2.3, 1.1, -2), bulto(0.55, 2.3, 1.1, 2)], suena: "metal" };
    case "cestaGrafito": return { partes: F.cestaGrafito(), bultos: [bulto(3.2, 1.15, 1.5)], suena: "metal" };
    case "canal": return { partes: F.canal(), bultos: [bulto(1.4, 0.64, 4)], suena: "hormigon" };
    case "artesa": return { partes: F.artesa(), bultos: [bulto(1.8, 3.4, 0.5, 0, 0, 2.95), bulto(1.8, 3.4, 0.5, 0, 0, -2.95), bulto(1.8, 1.2, 5.3, 0, 2.7)], suena: "metal" };
    case "mirador": return { partes: F.mirador(), bultos: [] };
    case "tensor": return { partes: F.tensor(), bultos: [bulto(2.2, 1.75, 1.2)], suena: "metal" };
    case "tornoTaller": return { partes: F.tornoTaller(), bultos: [bulto(4.9, 1.05, 1.0), bulto(1.1, 1.75, 1.0, -1.85), bulto(4.9, 1.9, 0.1, 0, 0, -0.52)], suena: "metal" };
    case "taladro": return { partes: F.taladro(), bultos: [bulto(0.8, 2.3, 0.95)], suena: "metal" };
    case "fogones": return { partes: F.fogones(), bultos: [bulto(1.84, 1.25, 0.9)], suena: "metal" };
    case "mesaAcero": return { partes: F.mesaAcero(v), bultos: [bulto(2, 0.95, 0.8)], suena: "metal" };
    case "nevera": return { partes: F.nevera(), bultos: [bulto(1.38, 2, 0.84)], suena: "metal" };
    case "lavadora": return { partes: F.lavadora(), bultos: [bulto(0.98, 1.5, 0.98)], suena: "metal" };
    case "bobinaAcero": return { partes: F.bobinaAcero(v ?? 0), bultos: [bulto(2.0, 2.1, 1.74)], suena: "metal" };
    case "botonera": return { partes: F.botonera(), bultos: [bulto(0.36, 1.6, 0.3)], suena: "metal" };
    case "hornoAlto": return { partes: F.hornoAlto(), bultos: [bulto(8.4, 9, 5.2), bulto(5.2, 9, 8.4), bulto(7, 9, 7)], suena: "metal" };
    case "viaducto": { const { y, l } = F.VIADUCTO, p = l / 2 - 0.5; return { partes: F.viaducto(), bultos: [...[-p, p].flatMap((x) => [-1.75, 1.75].map((z) => bulto(0.6, y - 1.3, 0.6, x, 0, z))), { x: 0, y: y - 1.3, z: 0, w: l, h: 1.3, d: 3.8 }], suena: "metal" }; }
    case "calderoVia": return { partes: [...F.vagonEscoria(), ...put(F.cubaEscoria(), 0, 2.05, 0)], bultos: [bulto(7.6, 1.2, 1.9), bulto(3, 3.1, 2.8)], suena: "metal" };
    case "lobo": return { partes: F.lobo(v ?? 0), bultos: [bulto(2.5, 1.85, 2.5)], suena: "hormigon" };
    case "escombro": return { partes: F.escombro(v ?? 0), bultos: [bulto(4.9, 1.3, 4.1), bulto(3, 2.5, 2.6)], suena: "hormigon" };
    case "agujas": return { partes: F.agujas(), bultos: [bulto(1.8, 1.0, 0.9)], suena: "metal" };
    case "tolva": return { partes: F.tolva(), bultos: [bulto(2, 1.5, 2)], suena: "metal" };
    case "ducha": return { partes: F.ducha(), bultos: [bulto(0.08, 1.9, 1.22, -0.55), bulto(0.08, 1.9, 1.22, 0.55)], suena: "plastico" };
    case "campana": return { partes: F.campana(), bultos: [bulto(0.9, 1.75, 0.6)], suena: "metal" };
    case "rodillo": return { partes: F.rodillo(), bultos: [bulto(1.7, 0.75, 0.7)], suena: "metal" };
    case "barras": return { partes: F.barras(), bultos: [bulto(3.4, 1.5, 0.8)], suena: "metal" };
    case "cajaGrua": return { partes: F.cajaGrua(), bultos: [bulto(1.7, 1.9, 0.8, 0, 0, 0.4)], suena: "metal" };
    case "filtroMangas": return { partes: F.filtroMangas(v), bultos: [bulto(4.4, 7.6, 3.4)], suena: "metal" };
    case "chimeneaMetal": return { partes: F.chimeneaMetal(), bultos: [bulto(1.5, 5, 1.5)], suena: "metal" };
    case "manta": return { partes: manta(), bultos: [] };
    default: return piezaArchivo(id, v) ?? { partes: [], bultos: [] };
  }
}

// ---------- Vestido de la obra ----------
/** Pilar adosado a un muro de alto `h` (sale 0,16 m). */
export function pilar(h: number, tipo: string): PropPart[] {
  if (tipo === "hormigon") return [B("concrete", 0.5, h, 0.2, 0, h / 2, 0.1, undefined, 0.03), B("yellow", 0.505, 0.5, 0.012, 0, 0.45, 0.202, undefined, 0), ...range(4).map((i) => B("dark", 0.1, 0.5, 0.004, -0.18 + i * 0.125, 0.45, 0.209, undefined, 0)), B("steel", 0.56, 0.05, 0.25, 0, 0.72, 0.11)];
  if (tipo === "azulejo" || tipo === "alicatado") return [B("white", 0.12, h, 0.05, 0, h / 2, 0.025, undefined, 0.015)];
  if (tipo === "madera" || tipo === "yeso") return [B(tipo === "yeso" ? "white" : "dark", 0.3, h, 0.12, 0, h / 2, 0.06, undefined, 0.02), B("dark", 0.34, 0.14, 0.15, 0, 0.07, 0.075, undefined, 0.012), B("steel", 0.012, h - 0.3, 0.01, 0.1, h / 2, 0.122, undefined, 0)];
  const n = tipo === "nucleo" || tipo === "tecnico";
  return [B(n ? "dark" : "metal", 0.36, h, 0.14, 0, h / 2, 0.07, undefined, 0.03), B("dark", 0.44, 0.34, 0.2, 0, 0.17, 0.1, undefined, 0.03), B("dark", 0.44, 0.16, 0.2, 0, h - 0.08, 0.1, undefined, 0.02), B("dark", 0.05, h - 0.9, 0.02, 0, h / 2, 0.142, undefined, 0), ...bolts(0.21, 0.014, [-0.16, 0.27], [0.16, 0.27], [-0.16, 0.08], [0.16, 0.08]), ...(n ? [B("steel", 0.02, h - 0.8, 0.03, -0.12, h / 2, 0.15, undefined, 0), B("steel", 0.02, h - 0.8, 0.03, 0.12, h / 2, 0.15, undefined, 0)] : [])];
}
/** Zócalo, listón de golpes y cornisa de un paño de largo `l` y alto `h`. */
export function molduras(l: number, h: number, tipo: string, llega: boolean): PropPart[] {
  const out: PropPart[] = [B("dark", l, 0.13, 0.05, 0, 0.065, 0.025, undefined, 0.012)];
  if (tipo === "alicatado") return out;
  if (tipo === "azulejo") return [...out, B("steel", l, 0.05, 0.035, 0, 1.12, 0.018, undefined, 0.008), ...(llega ? [B("white", l, 0.07, 0.05, 0, h - 0.035, 0.025, undefined, 0.01)] : [])];
  if (tipo === "madera") return [...out, ...(llega ? [B("dark", l, 0.1, 0.07, 0, h - 0.05, 0.035, undefined, 0.012)] : [])];
  if (tipo === "yeso") return [...out, B("wood", l, 0.07, 0.035, 0, 1.2, 0.018, undefined, 0.01), ...(llega ? [B("dark", l, 0.05, 0.05, 0, h - 0.06, 0.025, undefined, 0)] : [])];
  if (tipo === "hormigon" || tipo === "chapa") return [...out, ...(llega ? [B("dark", l, 0.16, 0.1, 0, h - 0.08, 0.05, undefined, 0.02)] : [])];
  out.push(B("dark", l, 0.1, 0.06, 0, 1.2, 0.03, undefined, 0.015), B("steel", l, 0.018, 0.012, 0, 1.2, 0.064, undefined, 0));
  if (llega) out.push(B("dark", l, 0.22, 0.13, 0, h - 0.11, 0.065, undefined, 0.03), B("metal", l, 0.05, 0.17, 0, h - 0.245, 0.085, undefined, 0.012));
  return out;
}
/** Marco de vano (ancho × alto) en un muro de grueso `g`; centrado, a lo largo de X. */
export function marco(w: number, h: number, g: number, peligro = false, madera = false): PropPart[] {
  if (madera) return [...[-1, 1].flatMap((s) => [B(NOGAL, 0.07, h, g + 0.04, s * (w / 2 - 0.02), h / 2, 0, undefined, 0), ...[-1, 1].flatMap((z) => [B(NOGAL, 0.15, h + 0.14, 0.05, s * (w / 2 + 0.05), (h + 0.14) / 2, z * (g / 2 + 0.02), undefined, 0.012), B(NOGAL, 0.05, h + 0.14, 0.03, s * (w / 2 + 0.1), (h + 0.14) / 2, z * (g / 2 + 0.05), undefined, 0.01)])]), B(NOGAL, w, 0.05, g + 0.04, 0, h - 0.01, 0, undefined, 0), B(LATON, w, 0.01, 0.12, 0, 0.005, 0, undefined, 0), ...[-1, 1].map((z) => B(NOGAL, w + 0.3, 0.16, 0.07, 0, h + 0.09, z * (g / 2 + 0.03), undefined, 0.014))];
  const d = g + 0.14, out: PropPart[] = [];
  for (const s of [-1, 1]) { out.push(B("metal", 0.09, h, d - 0.1, s * (w / 2 - 0.035), h / 2, 0, undefined, 0)); for (const z of [-1, 1]) out.push(B("dark", 0.24, h + 0.12, 0.08, s * (w / 2 + 0.06), (h + 0.12) / 2, z * (g / 2 + 0.03), undefined, 0.02), B("steel", 0.03, h - 0.2, 0.02, s * (w / 2 + 0.06), h / 2, z * (g / 2 + 0.076), undefined, 0), ...[0.3, h - 0.3].map((y) => C("steel", 0.02, 0.02, s * (w / 2 + 0.12), y, z * (g / 2 + 0.072), X90, 1, 6))); }
  out.push(B("metal", w, 0.06, d - 0.1, 0, h - 0.02, 0, undefined, 0), B("steel", w, 0.012, g, 0, 0.006, 0, undefined, 0)); for (const z of [-1, 1]) out.push(B("dark", w + 0.36, 0.26, 0.1, 0, h + 0.1, z * (g / 2 + 0.035), undefined, 0.025), ...(peligro ? range(Math.floor(w / 0.24)).map((i) => B("yellow", 0.11, 0.2, 0.006, -w / 2 + 0.12 + i * 0.24, h + 0.1, z * (g / 2 + 0.088), [0, 0, 0.5], 0)) : []));
  return out;
}
/** Media hoja de puerta corredera (la izquierda; la otra es su espejo): ocupa de x = −w/2 a 0. */
export function hoja(w: number, h: number, tipo: string): PropPart[] {
  const a = w / 2, c = -a / 2;
  if (tipo === "cristal") return [B("glass", a - 0.12, h - 0.24, 0.02, c, h / 2, 0, undefined, 0), B("dark", 0.07, h - 0.04, 0.07, -0.035, h / 2, 0), B("dark", 0.07, h - 0.04, 0.07, -a + 0.035, h / 2, 0), B("dark", a, 0.14, 0.08, c, 0.08, 0), B("dark", a, 0.1, 0.08, c, h - 0.06, 0), B("steel", 0.03, 0.5, 0.12, -0.11, 1.1, 0), B("steel", a - 0.14, 0.012, 0.024, c, 1.25, 0, undefined, 0), B("steel", a - 0.14, 0.012, 0.024, c, 1.32, 0, undefined, 0)];
  if (tipo === "estanca") return [ // (hoja gruesa de sala limpia: bastidor de acero, dos lunas y la junta donde se tocan)
    ...[[-0.14, 0.28], [-a + 0.14, 0.28]].map(([x, q]) => B("metal", q, h - 0.03, 0.3, x, h / 2, 0, undefined, 0.02)), B("metal", a, 0.5, 0.3, c, 0.27, 0, undefined, 0.02), B("metal", a, 0.36, 0.3, c, h - 0.2, 0, undefined, 0.02), B("metal", a, 0.12, 0.26, c, 1.62, 0, undefined, 0.02), B("rubber", 0.04, h - 0.05, 0.34, -0.02, h / 2, 0, undefined, 0),
    ...[-1, 1].flatMap((z) => [B("glass", a - 0.5, h - 0.8, 0.02, c, h / 2 + 0.05, z * 0.1, undefined, 0), B("rubber", a - 0.5, 0.03, 0.03, c, 0.53, z * 0.13, undefined, 0), B("rubber", a - 0.5, 0.03, 0.03, c, h - 0.39, z * 0.13, undefined, 0), ...[-0.29, -a + 0.29].map((x) => B("rubber", 0.03, h - 0.9, 0.03, x, h / 2 + 0.05, z * 0.13, undefined, 0)), ...louvre("dark", 4, a - 0.6, c, 0.16, 0.07, z * 0.155), B("steel", 0.05, 0.7, 0.05, -0.14, 1.3, z * 0.19), ...[1.02, 1.58].map((y) => B("steel", 0.04, 0.04, 0.06, -0.14, y, z * 0.165, undefined, 0)), B("dark", 0.16, 0.24, 0.02, -0.14, 2.1, z * 0.155), B("accent", 0.1, 0.02, 0.006, -0.14, 2.14, z * 0.168, undefined, 0), ...[0.5, h - 0.4].map((y) => B("dark", 0.2, 0.16, 0.05, -a + 0.14, y, z * 0.16, undefined, 0.01))])];
  if (tipo === "carga") return [B("metal", a, h - 0.04, 0.16, c, h / 2, 0, undefined, 0.02), ...range(5).flatMap((i) => [-1, 1].map((z) => B(i === 2 ? "yellow" : "dark", a - 0.1, 0.14, 0.05, c, 0.35 + (i * (h - 0.7)) / 4, z * 0.1, undefined, 0.02))), ...[-1, 1].map((z) => B("yellow", 0.08, h - 0.1, 0.02, -0.05, h / 2, z * 0.09, undefined, 0))];
  if (tipo === "ascensor") return [B("steel", a, h - 0.03, 0.06, c, h / 2, 0, undefined, 0.01), ...[-1, 1].flatMap((z) => [B("metal", 0.02, h - 0.2, 0.01, -a + 0.2, h / 2, z * 0.033, undefined, 0), B("metal", 0.02, h - 0.2, 0.01, -0.2, h / 2, z * 0.033, undefined, 0)])];
  if (tipo === "cuarto") return [B(NOGAL, a, h - 0.03, 0.07, c, h / 2, 0, undefined, 0.008), ...[-1, 1].flatMap((z) => [B(NOGAL, a - 0.2, 0.86, 0.018, c, 0.62, z * 0.038, undefined, 0.012), B(NOGAL, a - 0.2, 0.98, 0.018, c, 1.76, z * 0.038, undefined, 0.012), B(LATON, 0.035, 0.36, 0.022, -0.1, 1.14, z * 0.052, undefined, 0.008), B("dark", 0.012, h - 0.05, 0.006, -0.008, h / 2, z * 0.036, undefined, 0)])];
  return [B("metal", a, h - 0.03, 0.09, c, h / 2, 0, undefined, 0.012), B("dark", 0.05, h - 0.05, 0.11, -0.025, h / 2, 0, undefined, 0), ...[-1, 1].flatMap((z) => [B("metal", a - 0.2, 0.8, 0.02, c, 0.62, z * 0.05, undefined, 0.012), B("metal", a - 0.2, 0.62, 0.02, c, 1.96, z * 0.05, undefined, 0.012), B("dark", a - 0.12, 0.24, 0.02, c, 1.3, z * 0.05, undefined, 0.01), B("steel", 0.05, 0.3, 0.03, -0.14, 1.3, z * 0.07), ...bolts(z * 0.056, 0.012, [-a + 0.07, 0.1], [-a + 0.07, h - 0.12], [-0.09, 0.1], [-0.09, h - 0.12])])];
}
/** Las dos hojas de una puerta ya en su sitio y hacia dónde se aparta cada una: siempre a esconderse en su lado del muro. Al girar la
 * puerta un cuarto de vuelta (muro de x fija) la hoja izquierda cae en +Z: el recorrido sale de la misma matriz, no del eje. */
export function hojasDe(d: { x: number; y: number; z: number; ancho: number; alto: number; eje: "x" | "z"; tipo?: string; aspecto?: string }): { partes: PropPart[]; M: THREE.Matrix4; va: THREE.Vector3 }[] {
  const M = new THREE.Matrix4().makeRotationY(d.eje === "x" ? 0 : Math.PI / 2).setPosition(d.x, d.y, d.z), h = hoja(d.ancho, d.alto, d.aspecto === "cuarto" ? "cuarto" : d.tipo ?? "doble"), corre = d.ancho / 2 - 0.04;
  return [-1, 1].map((s) => ({ partes: s < 0 ? h : put(h, 0, 0, 0, Math.PI), M, va: new THREE.Vector3(s * corre, 0, 0).transformDirection(M).multiplyScalar(corre) }));
}
/** Le escribe a una pieza de la puerta su recorrido, para mover todas las de un material en una sola malla. */
export function recorre(q: THREE.BufferGeometry, va: THREE.Vector3) { const o = new Float32Array(q.attributes.position.count * 3); for (let i = 0; i < o.length; i += 3) { o[i] = va.x; o[i + 1] = va.y; o[i + 2] = va.z; } q.morphAttributes.position = [new THREE.BufferAttribute(o, 3)]; q.morphTargetsRelative = true; return q; }
/** Une esas piezas. (`mergeGeometries` olvida que el recorrido es relativo y, al abrir, la puerta entera se iba al origen del mundo.) */
export function unePuerta(l: THREE.BufferGeometry[]) { const g = mergeGeometries(l)!; g.morphTargetsRelative = true; return g; }
/** Escalera de casa: peldaños de madera con alfombra, zancas cerradas y pasamanos torneado. */
export function escaleraCasa(n: number, dy: number, w: number): PropPart[] {
  const L = n * 0.3, H = n * dy, a = Math.atan2(H, L), out: PropPart[] = [];
  for (const i of range(n)) { const y = (i + 1) * dy, z = i * 0.3 + 0.15; out.push(B(NOGAL, w - 0.1, 0.04, 0.33, 0, y - 0.02, z - 0.01, undefined, 0.012), B(NOGAL, w - 0.12, dy, 0.02, 0, y - dy / 2 - 0.02, z - 0.13, undefined, 0), B("olive", w * 0.56, 0.012, 0.31, 0, y + 0.004, z - 0.01, undefined, 0), B("olive", w * 0.56, dy, 0.012, 0, y - dy / 2 - 0.02, z - 0.145, undefined, 0)); }
  for (const s of [-1, 1]) { out.push(B(NOGAL, 0.07, 0.42, Math.hypot(L, H), s * (w / 2 - 0.035), H / 2 - 0.02, L / 2, [-a, 0, 0], 0.01), B(NOGAL, 0.075, 0.06, Math.hypot(L, H), s * (w / 2 - 0.035), H / 2 + 1.05, L / 2, [-a, 0, 0], 0.02));
    for (const i of range(n)) out.push(B(NOGAL, 0.032, 0.98, 0.032, s * (w / 2 - 0.035), i * dy + dy / 2 + 0.56, i * 0.3 + 0.15, undefined, 0)); out.push(B(NOGAL, 0.13, 1.3, 0.13, s * (w / 2 - 0.035), 0.65, 0.03, undefined, 0.02), K(NOGAL, 0.16, 0.16, 0.16, s * (w / 2 - 0.035), 1.36, 0.03)); }
  return out;
}
/** Barandilla de madera de `l` metros (a lo largo de X, centrada). */
export const barandaCasa = (l: number): PropPart[] => [B(NOGAL, l, 0.06, 0.09, 0, 1.05, 0, undefined, 0.02), B(NOGAL, l, 0.07, 0.07, 0, 0.08, 0, undefined, 0.01), ...range(Math.max(1, Math.round(l / 0.17))).map((i, _, q) => B(NOGAL, 0.032, 0.95, 0.032, -l / 2 + ((i + 0.5) * l) / q.length, 0.56, 0, undefined, 0)), ...range(Math.max(2, Math.round(l / 3) + 1)).map((i, _, q) => B(NOGAL, 0.11, 1.12, 0.11, -l / 2 + 0.055 + (i * (l - 0.11)) / (q.length - 1), 0.56, 0, undefined, 0.015))];
/** Zancas y pisas de una escalera de `n` peldaños que sube hacia +Z desde el origen. */
export function escalera(n: number, dy: number, w: number, maciza: boolean): PropPart[] {
  const L = n * 0.3, H = n * dy, out: PropPart[] = [];
  for (const i of range(n)) { const y = (i + 1) * dy, z = i * 0.3 + 0.15; if (maciza) out.push(B("concrete", w, dy, L - i * 0.3, 0, y - dy / 2, (L + i * 0.3) / 2, undefined, 0), B("yellow", w, 0.012, 0.04, 0, y - 0.004, i * 0.3 + 0.025, undefined, 0)); else out.push(B("metal", w - 0.08, 0.035, 0.29, 0, y - 0.018, z, undefined, 0), B("yellow", w - 0.08, 0.037, 0.025, 0, y - 0.017, z - 0.135, undefined, 0), B("dark", w - 0.08, 0.05, 0.02, 0, y - 0.05, z - 0.13, undefined, 0)); }
  if (!maciza) for (const s of [-1, 1]) out.push(B("dark", 0.05, 0.26, Math.hypot(L, H), s * (w / 2 - 0.025), H / 2 - 0.02, L / 2, [-Math.atan2(H, L), 0, 0], 0));
  const a = Math.atan2(H, L); for (const s of [-1, 1]) { for (const k of [1, 0.55]) out.push(C("yellow", k === 1 ? 0.024 : 0.016, Math.hypot(L, H), s * (w / 2 - 0.03), H / 2 + k + 0.05, L / 2, [Math.PI / 2 - a, 0, 0], 1, 8)); const p = Math.max(2, Math.round(L / 1.3)); for (const i of range(p + 1)) { const t = i / p; out.push(C("yellow", 0.02, 1.05, s * (w / 2 - 0.03), t * H + 0.52, Math.min(L - 0.03, Math.max(0.03, t * L)), undefined, 1, 8)); } }
  return out;
}
/** Barandilla de largo `l` a lo largo de X. */
export function baranda(l: number, cristal = false): PropPart[] {
  const n = Math.max(1, Math.round(l / 1.5)), out: PropPart[] = [C(cristal ? "steel" : "yellow", 0.026, l, 0, 1.06, 0, Z90, 1, 8), B("dark", l, 0.12, 0.012, 0, 0.07, 0, undefined, 0)];
  if (cristal) out.push(B("glass", l - 0.06, 0.78, 0.014, 0, 0.56, 0, undefined, 0), B("steel", l, 0.04, 0.04, 0, 0.15, 0, undefined, 0)); else out.push(C("yellow", 0.016, l, 0, 0.58, 0, Z90, 1, 6));
  for (const i of range(n + 1)) { const x = -l / 2 + (i * l) / n; out.push(B(cristal ? "steel" : "yellow", 0.045, 1.06, 0.045, Math.max(-l / 2 + 0.03, Math.min(l / 2 - 0.03, x)), 0.53, 0, undefined, 0.008)); }
  return out;
}
/** Bastidor de una pasarela (la rejilla va aparte): largueros, travesaños y zapatas. */
export function pasarela(w: number, d: number): PropPart[] {
  const largoX = w >= d, l = largoX ? w : d, a = largoX ? d : w, n = Math.max(1, Math.round(l / 1.2)), out: PropPart[] = [];
  for (const s of [-1, 1]) out.push(B("dark", l, 0.2, 0.07, 0, -0.12, s * (a / 2 - 0.035), undefined, 0), B("dark", l, 0.02, 0.12, 0, -0.21, s * (a / 2 - 0.05), undefined, 0));
  for (const i of range(n + 1)) out.push(B("dark", 0.06, 0.1, a - 0.1, -l / 2 + 0.04 + (i * (l - 0.08)) / n, -0.09, 0, undefined, 0));
  return largoX ? out : put(out, 0, 0, 0, Math.PI / 2);
}
/** Puntal de pasarela, de alto `h`. */
export const puntal = (h: number): PropPart[] => [B("dark", 0.16, h, 0.16, 0, h / 2, 0, undefined, 0.02), B("steel", 0.36, 0.03, 0.36, 0, 0.015, 0), B("yellow", 0.17, 0.4, 0.17, 0, 0.9, 0, undefined, 0.02), B("dark", 0.5, 0.06, 0.12, 0, h - 0.05, 0, undefined, 0), ...bolts(0.09, 0.016, [0, 0.12])];
/** Bandeja de cables colgada, a lo largo de X. */
export function bandeja(l: number, sube: number, n = 4): PropPart[] {
  const out: PropPart[] = [], cols: PropRole[] = ["rubber", "blue", "rubber", "yellow", "rubber", "red"]; for (const s of [-1, 1]) out.push(B("steel", l, 0.08, 0.015, 0, 0.04, s * 0.2, undefined, 0)); const k = Math.max(1, Math.round(l / 0.6)); for (const i of range(k + 1)) out.push(B("steel", 0.03, 0.012, 0.4, -l / 2 + (i * l) / k, 0.006, 0, undefined, 0));
  for (const i of range(n)) { const z = -0.14 + (i * 0.28) / Math.max(1, n - 1), m = Math.max(2, Math.round(l / 1.6)); out.push({ ...W(cols[i % 6], 0.016 + ((i * 7) % 3) * 0.008, ...range(m + 1).map((j): V3 => [-l / 2 + (j * l) / m, 0.035 + ((i + j) % 2) * 0.02, z + Math.sin(i * 3 + j * 1.7) * 0.03])), seg: m * 2 }); }
  if (sube > 0.1) for (const i of range(Math.max(2, Math.round(l / 2.2)))) { const x = -l / 2 + ((i + 0.5) * l) / Math.max(2, Math.round(l / 2.2)); for (const s of [-1, 1]) out.push(B("steel", 0.012, sube, 0.012, x, sube / 2, s * 0.21, undefined, 0)); }
  return out;
}
/** Bandeja con un haz de fibra que luce, a lo largo de X: `n` mazos en su canal, con abrazaderas. */
export function fibra(l: number, sube: number, n = 3): PropPart[] {
  const k = Math.max(1, Math.round(l / 1.2)), out: PropPart[] = [-1, 1].map((s) => B("metal", l, 0.07, 0.016, 0, 0.03, s * (0.045 * n + 0.05), undefined, 0));
  for (const i of range(n)) out.push(C(i % 3 === 1 ? "glow" : "accent", i % 3 === 1 ? 0.022 : 0.028, l, 0, 0.04, (i - (n - 1) / 2) * 0.09, Z90, 1, 6)); for (const i of range(k + 1)) out.push(B("dark", 0.06, 0.1, 0.09 * n + 0.14, -l / 2 + 0.05 + (i * (l - 0.1)) / k, 0.03, 0, undefined, 0.01));
  if (sube > 0.1) for (const i of range(Math.max(2, Math.round(l / 2.4)))) { const x = -l / 2 + ((i + 0.5) * l) / Math.max(2, Math.round(l / 2.4)); for (const s of [-1, 1]) out.push(B("steel", 0.012, sube, 0.012, x, sube / 2, s * (0.045 * n + 0.055), undefined, 0)); }
  return out;
}
/** Conducto de ventilación rectangular con bridas y rejillas por debajo. */
export function conducto(l: number, r: number, sube: number): PropPart[] {
  const n = Math.max(1, Math.round(l / 1.2)), out: PropPart[] = [B("steel", l, r * 1.1, r * 2, 0, 0, 0, undefined, 0.012)]; for (const i of range(n + 1)) out.push(B("metal", 0.05, r * 1.1 + 0.07, r * 2 + 0.07, -l / 2 + (i * l) / n, 0, 0, undefined, 0));
  for (const i of range(Math.floor(n / 2))) out.push(B("dark", 0.5, 0.03, r * 1.2, -l / 2 + 1.2 + i * 2.4 + 0.6, -r * 0.55 - 0.01, 0, undefined, 0), ...range(5).map((k) => B("metal", 0.46, 0.012, 0.05, -l / 2 + 1.8 + i * 2.4, -r * 0.55 - 0.03, (k - 2) * r * 0.22, [0.5, 0, 0], 0)));
  if (sube > 0.1) for (const i of range(n)) if (i % 2 === 0) for (const s of [-1, 1]) out.push(B("dark", 0.02, sube + r, 0.02, -l / 2 + ((i + 0.5) * l) / n, (sube + r) / 2 - r * 0.4, s * (r + 0.02), undefined, 0)); return out;
}
/** Haz de tuberías paralelas a lo largo de X (con bridas y abrazaderas). */
export function tubos(l: number, r: number, n: number): PropPart[] {
  const out: PropPart[] = [], cols: PropRole[] = ["pipe", "rust", "pipe", "red", "pipe"]; let z = 0; for (const i of range(n)) { const q = r * [1, 0.7, 0.55, 0.45, 0.8][i % 5]; z += i ? q + 0.05 : 0; out.push(C(cols[i % 5], q, l, 0, 0, z, Z90, 1, 10)); const m = Math.max(1, Math.round(l / 2.6)); for (const k of range(m)) out.push(C("steel", q * 1.4, 0.07, -l / 2 + ((k + 0.35 + i * 0.13) * l) / m, 0, z, Z90, 1, 10)); z += q; }
  const m = Math.max(1, Math.round(l / 2.4)); for (const k of range(m + 1)) out.push(B("dark", 0.06, 0.05, z + r + 0.12, -l / 2 + 0.05 + (k * (l - 0.1)) / m, -r - 0.03, z / 2 - r * 0.4, undefined, 0)); return out;
}
/** Viga de techo de largo `l` a lo largo de X (cuelga desde y = 0). */
export const viga = (l: number, h = 0.36): PropPart[] => [B("dark", l, 0.05, 0.3, 0, -0.025, 0, undefined, 0), B("dark", l, h, 0.07, 0, -h / 2, 0, undefined, 0), B("dark", l, 0.05, 0.3, 0, -h + 0.025, 0, undefined, 0), ...range(Math.max(1, Math.round(l / 1.5))).map((i) => B("dark", 0.03, h - 0.06, 0.26, -l / 2 + ((i + 0.5) * l) / Math.max(1, Math.round(l / 1.5)), -h / 2, 0, undefined, 0))];
/** Aparatos de pared y de mano: lo que se usa con la tecla. */
/** Mango del interruptor general (gira sobre su eje). */
export const manivela = (): PropPart[] => [C("steel", 0.035, 0.42, 0, 0, 0, Z90), B("steel", 0.05, 0.05, 0.3, -0.18, 0, 0.15), B("steel", 0.05, 0.05, 0.3, 0.18, 0, 0.15), C("red", 0.032, 0.42, 0, 0, 0.3, Z90)];
export function aparato(forma: string, w = 2, h = 2.4): PropPart[] {
  switch (forma) {
    case "hielo": return tapon(w, h);
    case "detonador": return [B("dark", 0.46, 0.05, 0.34, 0, 0.0, 0.17, undefined, 0.01), B("yellow", 0.4, 0.11, 0.28, 0, 0.08, 0.17, undefined, 0.015), B("dark", 0.36, 0.02, 0.24, 0, 0.142, 0.17, undefined, 0), ...[-0.12, 0, 0.12].map((x) => B("red", 0.04, 0.02, 0.02, x, 0.156, 0.08, undefined, 0)), B("steel", 0.1, 0.03, 0.12, 0.02, 0.16, 0.2, undefined, 0.006), C("red", 0.032, 0.05, 0.02, 0.19, 0.2, undefined, 0.9, 14), C("steel", 0.02, 0.05, -0.12, 0.17, 0.22, undefined, 1, 10), tubo("rubber", 0.012, [0.2, 0.06, 0.1], [0.32, 0.0, 0.05], [0.34, -0.4, 0.02], [0.34, -0.88, 0.02])];
    case "muro": return muro(w, h);
    case "escombros": return escombros(w, h);
    case "llave": return [T(LATON, 0.05, 0.012, 0, 0.012, -0.09, X90), C(LATON, 0.013, 0.2, 0, 0.012, 0.05, X90), B(LATON, 0.05, 0.012, 0.02, 0.028, 0.012, 0.13, undefined, 0), B(LATON, 0.036, 0.012, 0.018, 0.02, 0.012, 0.095, undefined, 0), B("red", 0.05, 0.008, 0.09, 0.05, 0.008, -0.17, [0, 0.5, 0], 0)];
    case "cadena": return cadena();
    case "cizalla": return [...[-1, 1].flatMap((s) => [C("red", 0.017, 0.44, -0.17, 0.03, s * 0.065, [0, 0, Math.PI / 2], 1, 10), C("rubber", 0.022, 0.15, -0.35, 0.03, s * 0.085, Z90, 1, 10), B("steel", 0.15, 0.03, 0.045, 0.12, 0.03, s * 0.035, [0, s * 0.3, 0], 0.006), B("dark", 0.1, 0.034, 0.03, 0.22, 0.03, s * 0.016, [0, -s * 0.22, 0], 0.004)]), C("steel", 0.016, 0.06, 0.08, 0.035, 0.03, undefined, 1, 10), C("steel", 0.016, 0.06, 0.08, 0.035, -0.03, undefined, 1, 10)];
    case "bateria": return [B("yellow", 0.34, 0.4, 0.22, 0, 0.22, 0, undefined, 0.02), B("dark", 0.36, 0.06, 0.24, 0, 0.05, 0), B("dark", 0.36, 0.06, 0.24, 0, 0.42, 0), ...[-0.09, 0.09].map((x) => C("steel", 0.03, 0.06, x, 0.48, 0)), W("dark", 0.018, [-0.14, 0.45, 0], [-0.12, 0.56, 0], [0.12, 0.56, 0], [0.14, 0.45, 0]), B("white", 0.2, 0.12, 0.006, 0, 0.24, 0.112, undefined, 0)];
    case "pared": return [B("dark", 0.62, 0.46, 0.08, 0, 0, 0.04, undefined, 0.02), B("screen", 0.52, 0.32, 0.01, 0, 0.03, 0.084, undefined, 0), B("metal", 0.66, 0.05, 0.14, 0, -0.24, 0.07), ...range(5).map((i) => B(i === 2 ? "accent" : "steel", 0.05, 0.02, 0.05, -0.2 + i * 0.1, -0.205, 0.1, undefined, 0)), tubo("rubber", 0.018, [0.2, 0.2, 0.04], [0.24, 0.6, 0.03], [0.2, 1.1, 0.02])];
    case "palanca": return [B("yellow", 0.5, 0.8, 0.1, 0, 0, 0.05, undefined, 0.02), B("dark", 0.38, 0.66, 0.03, 0, 0, 0.11), B("steel", 0.06, 0.5, 0.02, 0, 0, 0.13, undefined, 0)];
    case "tarjetaV": return aparato("tarjeta").map((p) => (p.role === "red" ? { ...p, role: "green" as const } : p));
    case "tarjeta": return [B("white", 0.086, 0.005, 0.054, 0, 0.004, 0, undefined, 0), B("red", 0.086, 0.006, 0.014, 0, 0.0045, -0.018, undefined, 0), B("dark", 0.02, 0.007, 0.024, -0.025, 0.0045, 0.008, undefined, 0), tubo("blue", 0.006, [0.043, 0.006, 0], [0.12, 0.006, 0.06], [0.2, 0.006, 0.0], [0.14, 0.006, -0.08], [0.05, 0.006, -0.01])];
    case "botiquin": return botiquin();
    case "valvula": return [C("dark", 0.34, 0.08, 0, 0.04, 0, undefined, 1, 20), C("yellow", 0.17, 0.78, 0, 0.47, 0, undefined, 0.8, 18), ...bolts(0.09, 0.02, [-0.24, 0], [0.24, 0]), C("steel", 0.2, 0.06, 0, 0.88, 0, undefined, 1, 18), C("steel", 0.035, 0.26, 0, 1.0, 0, undefined, 1, 10), B("white", 0.18, 0.1, 0.012, 0, 0.62, 0.16, undefined, 0)];
    case "volante": return [...put(rueda().map((p) => ({ ...p, grp: { at: [0, 0, 0.07] as V3, rot: [Math.PI / 2, 0, 0] as V3 } })), 0, 0, 0), C("steel", 0.02, 0.12, 0, 0.3, 0.05, X90, 1, 8)];
    case "armario": return put(rack().filter((p) => p.role !== lam("rack") && p.role !== lam("rackTras")).map((p) => ({ ...p })), 0, 0, 0.5); // (apagado: sin su lámina de pilotos)
    case "libreria": return put(libreria().map((p) => ({ ...p })), 0, 0, 0.16);
    case "panel": return [B("dark", 1.98, 2.27, 0.05, 0, 1.135, 0, undefined, 0), ...[-0.49, 0.49].flatMap((x) => [B("metal", 0.96, 2.18, 0.06, x, 1.13, 0.04, undefined, 0.012), ...bolts(0.076, 0.02, [x - 0.42, 0.12], [x + 0.42, 0.12], [x - 0.42, 2.12], [x + 0.42, 2.12]), ...louvre("dark", 8, 0.7, x, 0.3, 0.08, 0.07), B("yellow", 0.2, 0.2, 0.006, x, 1.66, 0.076, [0, 0, 0.785], 0)]), B("steel", 0.05, 0.22, 0.05, 0.1, 1.15, 0.09)];
    default: return [];
  }
}
