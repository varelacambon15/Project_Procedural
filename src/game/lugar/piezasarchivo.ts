// Muebles de la etapa 3 (archivo): nogal, latón, papel y cristal verde. Datos en metros, frente a +Z, suelo en y = 0.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PropPart, PropRole } from "../props/catalog";
import { B, C, put, range, T, V3, W, X90 } from "../props/detail";

const R = (s: string) => s as unknown as PropRole, LATON = R("laton"), NOGAL = R("nogal"), ROBLE = R("roble"), GRANATE = R("granate"), LOMOS: PropRole[] = ["rust", "olive", GRANATE, "dark", "blue", ROBLE, "cloth", "paper"];
/** Un libro que asoma de la fila, o se ha quedado tumbado delante: rompe la lámina de lomos. */
const suelto = (x: number, y: number, z: number, k: number, s: number): PropPart => (k % 3 ? B(LOMOS[k % 7], 0.034 + (k % 4) * 0.008, 0.25 + (k % 3) * 0.03, 0.2, x, y + 0.14, z + s * 0.035, undefined, 0) : B(LOMOS[k % 7], 0.24, 0.04, 0.17, x, y + 0.035, z + s * 0.045, [0, 0.2 - (k % 5) * 0.1, 0], 0));
/** Cuerpo de librería de seis baldas de 40 cm (la lámina de lomos las lleva a ese paso, centradas en `yc`), con una cara o con dos. */
const cuerpo = (w: number, d: number, yc: number, caras: number[], montantes: number[], semilla: number): PropPart[] => [
  ...caras.map((s) => B(R("lomos"), w - 0.08, 2.4, 0.01, 0, yc, s * (d / 2 - 0.055), undefined, 0)), ...montantes.map((x) => B(NOGAL, Math.abs(x) > 0.1 && Math.abs(x) > w / 2 - 0.1 ? 0.07 : 0.045, 2.42, d, x, yc, 0, undefined, 0)),
  ...caras.flatMap((s) => range(7).map((i) => B(NOGAL, w - 0.06, 0.028, 0.085, 0, yc - 1.2 + i * 0.4, s * (d / 2 - 0.045), undefined, 0))), ...caras.flatMap((s) => range(5).map((i) => { const k = i * 5 + semilla * 3 + (s > 0 ? 2 : 0); return suelto(-w / 2 + 0.25 + ((k * 0.37) % 1) * (w - 0.5), yc - 1.2 + ((k * 3) % 6) * 0.4, s * (d / 2 - 0.13), k, s); })),
];
/** Estantería de sala, de dos caras y 3,1 m de alto. Con `escala`, la escalera corredera apoyada en su raíl. */
const estante = (escala: boolean): PropPart[] => {
  const W0 = 3.2, H = 3.1, D = 0.76, out: PropPart[] = [B(NOGAL, W0 + 0.08, 0.28, D + 0.08, 0, 0.14, 0, undefined, 0.02), B(NOGAL, W0 + 0.16, 0.07, D + 0.16, 0, H - 0.035, 0, undefined, 0.02), B(NOGAL, W0 + 0.05, 0.3, D + 0.05, 0, H - 0.2, 0, undefined, 0.02), B(LATON, W0 - 0.3, 0.014, D + 0.062, 0, H - 0.29, 0, undefined, 0), ...cuerpo(W0, D, 1.53, [-1, 1], [-W0 / 2 + 0.035, 0, W0 / 2 - 0.035], escala ? 1 : 2)];
  for (const s of [-1, 1]) out.push(B(NOGAL, 0.012, 2.1, D - 0.2, s * (W0 / 2 + 0.006), 1.5, 0, undefined, 0), B(LATON, 0.016, 0.13, 0.22, s * (W0 / 2 + 0.014), 1.62, 0, undefined, 0), B("paper", 0.018, 0.09, 0.18, s * (W0 / 2 + 0.015), 1.62, 0, undefined, 0));
  if (escala) { const z0 = D / 2 + 0.52, a = Math.atan2(0.46, H - 0.5); out.push(C(LATON, 0.018, W0, 0, H - 0.36, D / 2 + 0.05, [0, 0, Math.PI / 2], 1, 8)); for (const s of [-1, 1]) out.push(B(NOGAL, 0.05, H - 0.42, 0.07, 0.75 + s * 0.22, (H - 0.42) / 2, z0 - 0.23, [-a, 0, 0], 0.01), C("dark", 0.05, 0.03, 0.75 + s * 0.22, 0.05, z0, [0, 0, Math.PI / 2], 1, 10)); for (const i of range(9)) { const y = 0.3 + i * 0.27; out.push(B(NOGAL, 0.42, 0.028, 0.09, 0.75, y, z0 - 0.02 - y * Math.tan(a), undefined, 0)); } }
  return out;
};
/** Librería de pared, de una cara: 1,92 m por 2,66 de alto. Espalda en z = −0,19. */
const librero = (v: boolean): PropPart[] => [B(NOGAL, 1.96, 0.14, 0.42, 0, 0.07, 0, undefined, 0.014), B(NOGAL, 2.0, 0.12, 0.46, 0, 2.6, 0, undefined, 0.018), B(NOGAL, 1.9, 2.4, 0.02, 0, 1.34, -0.17, undefined, 0), ...cuerpo(1.94, 0.38, 1.34, [1], [-0.935, 0, 0.935], v ? 4 : 0)];
const sillaLeer = (): PropPart[] => [B(NOGAL, 0.44, 0.045, 0.42, 0, 0.45, 0, undefined, 0.012), B(GRANATE, 0.38, 0.035, 0.36, 0, 0.485, 0, undefined, 0.015), ...[-1, 1].flatMap((s) => [B(NOGAL, 0.04, 0.45, 0.04, s * 0.19, 0.225, 0.17, undefined, 0.006), B(NOGAL, 0.04, 0.98, 0.04, s * 0.19, 0.49, -0.19, [-0.05, 0, 0], 0.006)]), B(NOGAL, 0.4, 0.13, 0.025, 0, 0.88, -0.215, [-0.05, 0, 0], 0.01), ...[-0.1, 0, 0.1].map((x) => B(NOGAL, 0.035, 0.32, 0.016, x, 0.67, -0.205, [-0.05, 0, 0], 0))];
/** Lámpara de banquero: pie de latón y pantalla de vidrio verde. Se ve encendida (la luz la pone el nivel). */
const banquero = (x: number, y: number, z: number): PropPart[] => [C(LATON, 0.09, 0.025, x, y + 0.012, z, undefined, 0.85, 16), W(LATON, 0.012, [x, y + 0.02, z], [x, y + 0.2, z], [x, y + 0.36, z]), B("green", 0.34, 0.06, 0.1, x, y + 0.37, z, undefined, 0.028), B("green", 0.36, 0.035, 0.17, x, y + 0.335, z, undefined, 0.014), B("glow", 0.3, 0.012, 0.12, x, y + 0.314, z, undefined, 0)];
/** Mesa de lectura de seis puestos: tablero, cuero, mampara central baja con sus lámparas, y las sillas como quedaron. */
const mesa = (v: boolean): PropPart[] => [B(NOGAL, 4.6, 0.06, 1.56, 0, 0.75, 0, undefined, 0.018), B(NOGAL, 4.4, 0.12, 1.36, 0, 0.66, 0, undefined, 0.01), ...[-1.5, 0, 1.5].flatMap((x) => [-0.42, 0.42].map((z) => B("olive", 0.98, 0.006, 0.5, x, 0.783, z, undefined, 0))), ...[-1, 1].flatMap((s) => [B(NOGAL, 0.16, 0.66, 1.2, s * 1.95, 0.35, 0, undefined, 0.02), B(NOGAL, 0.24, 0.07, 1.36, s * 1.95, 0.035, 0, undefined, 0.015)]), B(NOGAL, 3.7, 0.1, 0.08, 0, 0.2, 0, undefined, 0.01),
  B(NOGAL, 4.36, 0.4, 0.05, 0, 0.97, 0, undefined, 0.008), B(LATON, 4.4, 0.022, 0.07, 0, 1.18, 0, undefined, 0.006), ...banquero(-1.12, 0.775, 0.17), ...banquero(1.12, 0.775, -0.17),
  ...[[-1.5, 0.45, 0.1], [0.2, 0.5, -0.3], [1.6, -0.42, 0.2], [-0.2, -0.46, 0.05]].flatMap(([x, z, g], i): PropPart[] => ((i + (v ? 1 : 0)) % 3 === 0 ? [B("paper", 0.42, 0.02, 0.29, x, 0.797, z, [0, g, 0], 0), B(GRANATE, 0.44, 0.012, 0.31, x, 0.79, z, [0, g, 0], 0)] : range(3).map((k) => B(LOMOS[(i * 3 + k) % 7], 0.24 - k * 0.02, 0.045, 0.31, x, 0.81 + k * 0.046, z, [0, g + k * 0.16, 0], 0.004)))),
  ...[[-1.5, 1.02, 0], [0, 1.1, 0.25], [1.5, 0.98, 0], [-1.5, -0.98, Math.PI], [0, -1.02, Math.PI], [1.5, -1.24, Math.PI + 0.5]].filter((_, i) => i !== (v ? 1 : 5)).flatMap(([x, z, g]) => put(sillaLeer(), x, 0, z, g + Math.PI))];
/** Fichero de latón y nogal: treinta cajones con su tirador y su ficha. */
const fichero = (abierto: boolean): PropPart[] => [B(NOGAL, 1.96, 0.14, 0.56, 0, 0.07, 0, undefined, 0.012), B(NOGAL, 1.9, 1.3, 0.46, 0, 0.79, -0.02, undefined, 0.01), B(NOGAL, 1.98, 0.06, 0.58, 0, 1.47, 0, undefined, 0.016), ...range(30).flatMap((k) => { const i = k % 6, j = Math.floor(k / 6), x = -0.775 + i * 0.31, y = 0.27 + j * 0.25, sale = abierto && (k === 15 || k === 9) ? 0.3 : 0; return [B(ROBLE, 0.285, 0.225, 0.02 + sale, x, y, 0.22 + sale / 2, undefined, 0), B(LATON, 0.13, 0.062, 0.006, x, y + 0.045, 0.232 + sale, undefined, 0), B("paper", 0.11, 0.042, 0.008, x, y + 0.045, 0.233 + sale, undefined, 0), B(LATON, 0.045, 0.022, 0.03, x, y - 0.045, 0.245 + sale, undefined, 0), ...(sale ? [B("paper", 0.24, 0.17, sale - 0.05, x, y + 0.05, 0.22 + sale / 2, undefined, 0)] : [])]; })];
/** Mostrador central: ocho paños de nogal en corro, tablero corrido y, en medio, la prensa del sello. */
const sello = (): PropPart[] => { const r = 1.62; return [
  ...range(8).flatMap((i) => { const a = (i * Math.PI) / 4, w = 2 * r * Math.tan(Math.PI / 8); return put([B(NOGAL, w, 1.02, 0.09, 0, 0.51, 0, undefined, 0.01), B(ROBLE, w - 0.34, 0.6, 0.03, 0, 0.56, 0.05, undefined, 0.02), B(LATON, w - 0.2, 0.03, 0.02, 0, 0.94, 0.052, undefined, 0), B("dark", w, 0.12, 0.12, 0, 0.06, 0, undefined, 0), B(NOGAL, w + 0.2, 0.06, 0.62, 0, 1.06, -0.16, undefined, 0.014)], Math.sin(a) * r, 0, Math.cos(a) * r, a); }),
  C("dark", 0.55, 0.9, 0, 0.45, 0, undefined, 1, 20), C(NOGAL, 0.66, 0.06, 0, 0.93, 0, undefined, 1, 24), ...prensa(0.96), ...banquero(-1.15, 1.09, 0.75), ...banquero(1.15, 1.09, -0.75), ...range(4).map((k) => B(LOMOS[k + 1], 0.3, 0.05, 0.22, 1.18, 1.115 + k * 0.05, 0.6, [0, 0.3 + k * 0.2, 0], 0.004)), B("paper", 0.3, 0.05, 0.42, -0.9, 1.11, -1.05, [0, 0.7, 0], 0)]; };
/** Prensa de sellar: base, columna, husillo con volante y el sello. */
const prensa = (y: number): PropPart[] => [B("dark", 0.5, 0.06, 0.6, 0, y + 0.03, 0, undefined, 0.015), B("paper", 0.24, 0.012, 0.32, 0, y + 0.067, 0.06, undefined, 0), ...[-1, 1].map((s) => B("dark", 0.07, 0.56, 0.1, s * 0.18, y + 0.33, -0.02, undefined, 0.012)), B("dark", 0.48, 0.12, 0.16, 0, y + 0.62, -0.02, undefined, 0.025), C("steel", 0.03, 0.5, 0, y + 0.6, -0.02, undefined, 1, 12), C(LATON, 0.1, 0.08, 0, y + 0.3, -0.02, undefined, 0.8, 18), T(LATON, 0.2, 0.017, 0, y + 0.86, -0.02, X90), B("steel", 0.38, 0.02, 0.025, 0, y + 0.86, -0.02, undefined, 0), B("steel", 0.025, 0.02, 0.38, 0, y + 0.86, -0.02, undefined, 0)];
/** Reloj de sala de 2,6 m: esfera, doce trazos, agujas a punto de dar la hora y su campana debajo. */
const reloj = (): PropPart[] => [C(NOGAL, 1.42, 0.16, 0, 0, 0.08, X90, 1, 48), T(LATON, 1.3, 0.055, 0, 0, 0.17), C("paper", 1.27, 0.02, 0, 0, 0.165, X90, 1, 48), ...range(12).map((i) => { const a = (i * Math.PI) / 6; return B("dark", i % 3 ? 0.035 : 0.075, i % 3 ? 0.15 : 0.26, 0.012, Math.sin(a) * 1.07, Math.cos(a) * 1.07, 0.182, [0, 0, -a], 0); }), ...([[0.84, 0.05, -0.06], [0.56, 0.075, 5.72]] as const).map(([l, w, a], i) => B("dark", w, l, 0.012, Math.sin(a) * l * 0.42, Math.cos(a) * l * 0.42, 0.2 + i * 0.014, [0, 0, -a], 0)), C(LATON, 0.07, 0.05, 0, 0, 0.215, X90, 1, 16),
  W("dark", 0.03, [0, -1.36, 0.1], [0, -1.5, 0.22], [0, -1.62, 0.26]), C(LATON, 0.12, 0.1, 0, -1.68, 0.26, undefined, 1, 20), C(LATON, 0.3, 0.3, 0, -1.86, 0.26, undefined, 0.45, 24), T(LATON, 0.3, 0.022, 0, -2.01, 0.26, X90), C("dark", 0.05, 0.08, 0, -2.03, 0.26, undefined, 1, 10)];
/** Puerta de la bóveda, de canto en su marco: disco de 5 m con doce bulones y volante. */
const boveda = (): PropPart[] => [B("metal", 6.4, 6.0, 0.4, 0, 3.0, -0.1, undefined, 0.06), T("steel", 2.72, 0.16, 0, 3, 0.16), C("steel", 2.58, 0.3, 0, 3, 0.2, X90, 1, 64), C("metal", 2.1, 0.06, 0, 3, 0.38, X90, 1, 56), T(LATON, 2.12, 0.04, 0, 3, 0.4), ...range(12).flatMap((i) => { const a = (i * Math.PI) / 6, s = Math.sin(a), c = Math.cos(a); return [C(LATON, 0.13, 0.5, s * 2.34, 3 + c * 2.34, 0.4, [0, 0, -a], 1, 14), C("dark", 0.09, 0.1, s * 1.78, 3 + c * 1.78, 0.42, X90, 1, 12)]; }), C("dark", 0.5, 0.22, 0, 3, 0.5, X90, 1, 32), T(LATON, 0.92, 0.06, 0, 3, 0.68), ...range(6).map((i) => B(LATON, 0.06, 0.86, 0.06, Math.sin((i * Math.PI) / 3) * 0.46, 3 + Math.cos((i * Math.PI) / 3) * 0.46, 0.66, [0, 0, (-i * Math.PI) / 3], 0.01)), ...[1.4, 4.6].map((y) => B("steel", 0.5, 0.7, 0.4, -2.75, y, 0.24, undefined, 0.04))];
/** Medidor de ruido de pared: caja de nogal, escala de latón y ocho pilotos (los enciende silencio.ts). */
export const MEDIDOR = {
  partes: (): PropPart[] => [B(NOGAL, 0.34, 2.16, 0.1, 0, 1.08, 0.05, undefined, 0.02), B(LATON, 0.26, 2.04, 0.02, 0, 1.08, 0.102, undefined, 0.006), B("dark", 0.16, 1.8, 0.02, 0, 1.08, 0.112, undefined, 0), ...range(9).map((i) => B(LATON, i % 4 ? 0.03 : 0.06, 0.008, 0.006, 0.108, 0.2 + i * 0.22, 0.115, undefined, 0)), C("dark", 0.1, 0.06, 0, 2.22, 0.07, X90, 1, 18), ...range(3).map((i) => T(LATON, 0.03 + i * 0.03, 0.005, 0, 2.22, 0.102))],
  pilotos: () => mergeGeometries(range(8).map((i) => new THREE.BoxGeometry(0.12, 0.17, 0.024).translate(0, 0.31 + i * 0.22, 0.13)))!,
};
/** Cuerpo de fichero de dos caras (2,4 × 2,8 × 1,7 m): la lámina `gavetas` le pone cajones con el canto de arriba a 0,7, 1,3 y 1,9 (a un salto cada uno). */
const cajonera = (): PropPart[] => [B(NOGAL, 2.4, 0.12, 1.64, 0, 0.06, 0, undefined, 0), B(NOGAL, 2.42, 0.08, 1.84, 0, 2.76, 0, undefined, 0.02), B(NOGAL, 2.4, 0.22, 1.74, 0, 2.63, 0, undefined, 0), ...[-1, 1].flatMap((s) => [B(R("gavetas"), 2.4, 2.4, 0.01, 0, 1.32, s * 0.845, undefined, 0), B(NOGAL, 0.05, 2.4, 0.03, -1.18, 1.32, s * 0.855, undefined, 0), B(NOGAL, 0.05, 2.4, 0.03, 1.18, 1.32, s * 0.855, undefined, 0), B(NOGAL, 0.02, 2.4, 1.68, s * 1.19, 1.32, 0, undefined, 0), B(LATON, 0.012, 0.16, 0.4, s * 1.206, 1.9, 0, undefined, 0), B("paper", 0.014, 0.12, 0.36, s * 1.207, 1.9, 0, undefined, 0)])];
/** Gaveta que se saca (1,14 × 0,56 × 1,5 m, frente en +Z): caja, fichas por tandas y tarjetero. */
const gaveta = (): PropPart[] => [B(ROBLE, 1.14, 0.56, 0.045, 0, 0.28, 0.75, undefined, 0.01), B(LATON, 0.4, 0.17, 0.012, 0, 0.41, 0.775, undefined, 0), B("paper", 0.36, 0.13, 0.014, 0, 0.41, 0.777, undefined, 0), W(LATON, 0.018, [-0.17, 0.2, 0.775], [-0.13, 0.17, 0.84], [0.13, 0.17, 0.84], [0.17, 0.2, 0.775]), ...[-1, 1].map((s) => B(NOGAL, 0.03, 0.44, 1.46, s * 0.53, 0.25, 0, undefined, 0)), B(NOGAL, 1.06, 0.03, 1.46, 0, 0.04, 0, undefined, 0), B(NOGAL, 1.06, 0.44, 0.03, 0, 0.25, -0.73, undefined, 0), ...[-0.26, 0.26].flatMap((x) => range(6).map((i) => B(i % 3 === 1 ? ROBLE : "paper", 0.46, 0.37 + (i % 2) * 0.035, 0.19, x, 0.24, -0.6 + i * 0.235 + (x > 0 ? 0.03 : 0), [0.05 - (i % 3) * 0.05, 0, 0], 0)))];
/** Armario compacto de 6 m de largo (en z) por 1 de ancho y 2,8 de alto, con sus testeros. Rueda por raíles a lo largo de x. */
const compacto = (v: boolean): PropPart[] => [B("dark", 0.96, 0.16, 5.96, 0, 0.12, 0, undefined, 0), B("metal", 0.98, 0.12, 6, 0, 2.74, 0, undefined, 0), ...[-1, 1].flatMap((s) => [...[-1.8, 0.6].map((z) => B(R("carpetas"), 0.01, 2.4, 2.4, s * 0.44, 1.42, z, undefined, 0)), B(R("carpetas"), 0.01, 2.4, 1.2, s * 0.44, 1.42, 2.4, undefined, 0), ...[-2.97, -1.8, -0.6, 0.6, 1.8, 2.97].map((z) => B("metal", 0.05, 2.5, 0.05, s * 0.47, 1.42, z, undefined, 0)), ...range(5).map((i) => B("metal", 0.05, 0.03, 5.94, s * 0.47, 0.23 + i * 0.6, 0, undefined, 0)), B("yellow", 0.02, 0.06, 5.9, s * 0.49, 0.1, 0, undefined, 0)]),
  ...[-1, 1].flatMap((s) => [B(R(v ? "pizarra" : "olive"), 0.96, 2.56, 0.04, 0, 1.44, s * 3, undefined, 0.008), B("steel", 0.3, 0.2, 0.02, 0, 2.2, s * 3.025, undefined, 0), B("paper", 0.26, 0.16, 0.022, 0, 2.2, s * 3.027, undefined, 0)]), ...[-2.4, 0, 2.4].flatMap((z) => [-0.32, 0.32].map((x) => C("steel", 0.07, 0.06, x, 0.07, z, X90, 1, 10)))];
/** Cuatro metros de los dos raíles por los que corren (a lo largo de x), embutidos en el suelo. */
const railes = (): PropPart[] => [-2.4, 0, 2.4].flatMap((z) => [B("dark", 4, 0.012, 0.16, 0, 0.006, z, undefined, 0), B("steel", 4, 0.03, 0.045, 0, 0.012, z, undefined, 0)]);
export type PiezaArchivo = "cajonera" | "gaveta" | "compacto" | "railes" | "mesaLectura" | "estanteSala" | "librero" | "fichero" | "mostradorSello" | "relojSala" | "bovedaPuerta" | "medidorRuido";
interface P { partes: PropPart[]; bultos: { x: number; y: number; z: number; w: number; h: number; d: number }[]; suena?: string }
export function piezaArchivo(id: string, v: boolean): P | null {
  const b = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => ({ x, y, z, w, h, d });
  switch (id as PiezaArchivo) {
    case "mesaLectura": return { partes: mesa(v), bultos: [b(4.6, 0.78, 1.56), b(4.36, 1.19, 0.1)], suena: "madera" };
    case "estanteSala": return { partes: estante(v), bultos: [b(3.3, 3.1, 0.84)], suena: "madera" };
    case "librero": return { partes: librero(v), bultos: [b(1.96, 2.66, 0.42)], suena: "madera" };
    case "cajonera": return { partes: cajonera(), bultos: [b(2.42, 2.8, 1.72)], suena: "madera" };
    case "gaveta": return { partes: gaveta(), bultos: [b(1.14, 0.56, 1.54)], suena: "madera" };
    case "compacto": return { partes: compacto(v), bultos: [b(0.98, 2.8, 6.04)], suena: "metal" };
    case "railes": return { partes: railes(), bultos: [] };
    case "fichero": return { partes: fichero(v), bultos: [b(1.96, 1.5, 0.58)], suena: "madera" };
    case "mostradorSello": return { partes: sello(), bultos: [b(3.5, 1.09, 1.5), b(1.5, 1.09, 3.5), b(2.7, 1.09, 2.7)], suena: "madera" };
    case "relojSala": return { partes: reloj(), bultos: [] };
    case "bovedaPuerta": return { partes: boveda(), bultos: [] };
    case "medidorRuido": return { partes: MEDIDOR.partes(), bultos: [] };
    default: return null;
  }
}
export type { V3 };
