// Piezas de la etapa 2, la fundición: chatarra, vagones, puente grúa, cizalla y lo que alumbra el parque. Mismo sistema que piezas.ts
// (datos en metros, frente a +Z, suelo en y = 0). Los montones salen de una cuenta con semilla: siempre los mismos.
import type { PropPart, PropRole } from "../props/catalog";
import { B, bolts, C, K, put, range, T, V3, W, X90, Z90 } from "../props/detail";

const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
const PINTADA: PropRole[] = ["rust", "rust", "metal", "rust", "dark", "steel", "rust", "metal", "rust", "dark", "steel", "rust", "rust", "metal", "dark", "rust", "olive", "rust", "steel", "blue", "metal", "rust", "red", "dark"];
/** Un trozo de chatarra: viga, chapa doblada, tubo, llanta, muelle o perfil. */
function trozo(a: () => number, x: number, y: number, z: number, k = 1): PropPart[] {
  const r = PINTADA[Math.floor(a() * PINTADA.length)], g: V3 = [(a() - 0.5) * 1.5, a() * 6.3, (a() - 0.5) * 1.5], t = a(), l = (0.45 + a() * a() * 1.7) * k;
  if (t < 0.2) return [B(r, l * 1.2, 0.03, 0.16, x, y + 0.08, z, g, 0), B(r, l * 1.2, 0.17, 0.03, x, y, z, g, 0), B(r, l * 1.2, 0.03, 0.16, x, y - 0.08, z, g, 0)]; // (perfil en H, a ojo: las tres chapas giran juntas en torno a su centro)
  if (t < 0.5) return [B(r, l * 0.8, 0.025, l * 0.55, x, y, z, g, 0), B(r, l * 0.8, 0.025, l * 0.3, x, y + 0.1, z + 0.1, [g[0] + 0.7, g[1], g[2]], 0)];
  if (t < 0.72) return [C(r, 0.045 + a() * 0.08, l * 1.3, x, y, z, [g[0] + 1.2, g[1], g[2]], 1, 10)];
  if (t < 0.84) return [T("rubber", 0.27, 0.09, x, y, z, [g[0] + 1.2, 0, g[2]]), C("steel", 0.17, 0.12, x, y, z, [g[0] - 0.37, 0, g[2]], 1, 12)];
  if (t < 0.93) return [B(r, l * 0.5, l * 0.4, l * 0.45, x, y, z, g, 0.03), B("dark", l * 0.36, l * 0.41, l * 0.3, x, y, z, g, 0)];
  return [W(r, 0.02, [x - 0.4, y, z], [x - 0.1, y + 0.35, z + 0.2], [x + 0.3, y + 0.1, z - 0.1], [x + 0.6, y + 0.4, z + 0.1])];
}
/** Montón de chatarra de 5 × 4 m y dos y medio de alto. */
export function chatarra(v: 0 | 1 | boolean): PropPart[] {
  const a = azar(v ? 7331 : 1877), W2 = 2.5, D2 = 2, H = 2.35, o: PropPart[] = [K("rust", 4.4, 1.3, 3.4, 0, 0.35, 0), K("dark", 3.1, 1.7, 2.3, v ? 0.35 : -0.3, 0.95, 0.1, [0, 0.6, 0]), K("rust", 1.7, 1.3, 1.4, v ? 0.4 : -0.4, 1.6, 0, [0.2, 1.4, 0])];
  for (let i = 0; i < 150; i++) { const w = i * 2.39996, r = Math.sqrt((i + 0.6) / 150), y = H * (1 - Math.pow(r, 1.25)) + 0.1 + (a() - 0.5) * 0.18; o.push(...trozo(a, Math.cos(w) * r * W2 * 0.9 + (v ? 0.35 : -0.3) * (1 - r), Math.max(0.1, y), Math.sin(w) * r * D2 * 0.9, 1 - r * 0.25)); }
  // Lo que asoma: una viga y un guardabarros grandes que le dan silueta
  o.push(B("rust", 3.4, 0.26, 0.04, v ? -0.9 : 0.8, 1.7, 0.3, [0.1, 0.5, v ? -0.62 : 0.62], 0), ...[-0.13, 0.13].map((s) => B("rust", 3.4, 0.035, 0.22, (v ? -0.9 : 0.8) + s * (v ? 0.58 : -0.58), 1.7 + s * 0.8, 0.3, [0.1, 0.5, v ? -0.62 : 0.62], 0)));
  return o;
}
/** Paca prensada: un cubo de chapa arrugada con sus flejes. */
const paca = (a: () => number, w: number, h: number, d: number): PropPart[] => [
  B("metal", w * 0.95, h * 0.95, d * 0.95, 0, h / 2, 0, undefined, 0.05), ...range(64).map((i) => { const c = Math.floor(a() * 5), u = a() - 0.5, v = a(), r = PINTADA[Math.floor(a() * PINTADA.length)], p = 0.12 + a() * 0.3, q = 0.05 + a() * 0.2, g = (a() - 0.5) * 0.34, k = 0.02 + a() * 0.05; void i; return c === 4 ? B(r, p * 1.3, k, q * 1.4, u * w * 0.75, h - 0.02, (a() - 0.5) * d * 0.7, [g, a() * 3, g], 0.01) : c < 2 ? B(r, p * 1.2, q, k, u * w * 0.72, 0.14 + v * (h - 0.28), (c ? 1 : -1) * (d / 2 - 0.03), [g, g, g * 3], 0.01) : B(r, k, q, p * 1.2, (c === 2 ? 1 : -1) * (w / 2 - 0.03), 0.14 + v * (h - 0.28), u * d * 0.72, [g * 3, g, g], 0.01); }),
  ...[-0.27, 0.27].flatMap((x) => [B("steel", 0.045, h + 0.03, d + 0.05, x * w, h / 2, 0, undefined, 0)]),
];
export function pacas(v: 0 | 1 | boolean): PropPart[] { const a = azar(v ? 4242 : 911); return [...put(paca(a, 1.56, 1.02, 1.55), -0.8, 0, 0), ...put(paca(a, 1.58, 1.02, 1.5), 0.81, 0, 0.02), ...put(paca(a, 1.56, 1.04, 1.5), -0.72, 1.03, 0.03), ...put(paca(a, 1.5, 1.0, 1.46), 0.86, 1.03, -0.02)]; }
/** Cuba de chatarra: contenedor abierto de chapa con nervios, colmado. */
export function cuba(): PropPart[] {
  const a = azar(5150), L = 6, H = 2.1, D = 2.4, o: PropPart[] = [B("dark", L, 0.16, D, 0, 0.12, 0, undefined, 0.02), ...[-1, 1].flatMap((s) => [B("blue", L, H - 0.2, 0.05, 0, H / 2 + 0.1, s * (D / 2 - 0.03), undefined, 0.01), B("blue", L + 0.06, 0.12, 0.14, 0, H - 0.02, s * (D / 2 - 0.05), undefined, 0.02), ...range(11).map((i) => B("blue", 0.1, H - 0.24, 0.09, -L / 2 + 0.25 + i * 0.55, H / 2 + 0.08, s * (D / 2 + 0.01), undefined, 0.015)), B("rust", L * 0.96, 0.22, 0.02, 0, 0.3, s * (D / 2 + 0.005), undefined, 0), B("yellow", 1.5, 0.3, 0.012, -1.65, 1.35, s * (D / 2 + 0.062), undefined, 0)]),
    ...[-1, 1].flatMap((s) => [B("blue", 0.05, H - 0.2, D, s * (L / 2 - 0.03), H / 2 + 0.1, 0, undefined, 0.01), B("blue", 0.14, 0.12, D, s * (L / 2 - 0.05), H - 0.02, 0, undefined, 0.02), ...range(4).map((i) => B("blue", 0.09, H - 0.24, 0.1, s * (L / 2 + 0.01), H / 2 + 0.08, -0.85 + i * 0.567, undefined, 0.015)), C("steel", 0.05, D * 0.92, s * (L / 2 + 0.07), 0.5, 0, X90, 1, 12), ...[-1, 1].flatMap((z) => [C("steel", 0.1, 0.12, s * (L / 2 - 0.5), 0.08, z * (D / 2 - 0.12), X90, 1, 14), B("steel", 0.16, 0.34, 0.06, s * (L / 2 - 0.2), H + 0.02, z * (D / 2 - 0.02), undefined, 0.02)])]),
    K("rust", L * 0.94, 0.9, D * 0.9, 0, H - 0.36, 0)];
  for (let i = 0; i < 80; i++) o.push(...trozo(a, (a() - 0.5) * L * 0.84, H - 0.06 + a() * 0.18, (a() - 0.5) * D * 0.62, 0.7)); return o;
}
/** Chasis de vagón sin ruedas, de once metros: largueros, travesaños y chapa estriada. Hace de puente. */
export const chasis = (): PropPart[] => [
  B("metal", 2.5, 0.06, 11, 0, 0.32, 0, undefined, 0.01), ...[-1.22, 1.22].flatMap((x) => [B("rust", 0.09, 0.33, 11, x, 0.165, 0, undefined, 0.012), B("yellow", 0.1, 0.05, 11, x, 0.335, 0, undefined, 0), ...range(18).map((i) => C("steel", 0.02, 0.02, x + Math.sign(x) * 0.05, 0.2, -5.1 + i * 0.6, Z90, 1, 6))]), ...[-0.4, 0.4].map((x) => B("rust", 0.14, 0.26, 10.9, x, 0.16, 0, undefined, 0)), ...range(12).map((i) => B("dark", 2.4, 0.2, 0.1, 0, 0.18, -5.2 + i * 0.945, undefined, 0)),
  ...range(30).flatMap((i) => range(5).map((k) => B("steel", 0.16, 0.01, 0.028, -0.96 + k * 0.48, 0.352, -5.3 + i * 0.365, [0, (i + k) % 2 ? 0.78 : -0.78, 0], 0))), ...[-1, 1].flatMap((s) => [B("dark", 2.3, 0.3, 0.12, 0, 0.17, s * 5.46, undefined, 0.02), ...[-0.75, 0.75].flatMap((x) => [C("steel", 0.17, 0.03, x, 0.17, s * 5.58, X90, 1, 18), C("dark", 0.08, 0.12, x, 0.17, s * 5.52, X90, 1, 12)])]), ...[-0.7, 0.3].map((x, i) => B("rust", 0.5 + i * 0.3, 0.008, 1.3 + i, x, 0.353, -2 + i * 4.3, [0, 0.3, 0], 0)),
];
/** Vagón bajo en su vía, de nueve metros: bogies, topes y un poco de carga suelta. */
export function vagonBajo(v: 0 | 1 | boolean): PropPart[] {
  const a = azar(v ? 660 : 271), o: PropPart[] = [B("rust", 9, 0.12, 2.5, 0, 0.98, 0, undefined, 0.02), ...[-1.2, 1.2].flatMap((z) => [B("rust", 9, 0.32, 0.12, 0, 0.84, z, undefined, 0.02), ...range(9).map((i) => B("dark", 0.08, 0.3, 0.05, -4 + i, 0.84, z + Math.sign(z) * 0.07, undefined, 0))]), B("dark", 8.6, 0.2, 0.5, 0, 0.78, 0, undefined, 0.02)];
  for (const x of [-3, 3]) { o.push(B("dark", 2.3, 0.18, 1.5, x, 0.62, 0, undefined, 0.03)); for (const z of [-0.98, 0.98]) o.push(B("metal", 2.1, 0.24, 0.12, x, 0.5, z, undefined, 0.04), ...[-0.4, 0, 0.4].map((k) => C("steel", 0.07, 0.24, x + k * 0.7, 0.62, z, undefined, 1, 10)), ...[-0.72, 0.72].map((k) => B("dark", 0.26, 0.26, 0.18, x + k, 0.46, z, undefined, 0.03))); for (const k of [-0.72, 0.72]) { o.push(C("steel", 0.06, 1.8, x + k, 0.46, 0, X90, 1, 10)); for (const z of [-0.72, 0.72]) o.push(C("steel", 0.42, 0.1, x + k, 0.46, z, X90, 1, 26), C("dark", 0.47, 0.03, x + k, 0.46, z - Math.sign(z) * 0.06, X90, 1, 26)); } }
  for (const s of [-1, 1]) { o.push(B("rust", 0.14, 0.42, 2.5, s * 4.5, 0.86, 0, undefined, 0.02), B("dark", 0.5, 0.16, 0.16, s * 4.75, 0.72, 0, undefined, 0.03)); for (const z of [-0.85, 0.85]) o.push(C("dark", 0.09, 0.4, s * 4.72, 0.9, z, Z90, 1, 12), C("steel", 0.2, 0.05, s * 4.94, 0.9, z, Z90, 1, 18)); }
  for (let i = 0; i < 46; i++) o.push(...trozo(a, (a() - 0.5) * 7.6, 1.1 + a() * 0.12, (a() - 0.5) * 1.7, 0.62)); return o;
}
/** Cizalla hidráulica: la boca que corta la chatarra, con su artesa y los cilindros. */
export const cizalla = (): PropPart[] => [
  B("concrete", 8.4, 0.3, 3.8, 0, 0.15, 0, undefined, 0.03), B("yellow", 1.5, 4.3, 0.55, 2.4, 2.4, -1.45, undefined, 0.06), B("yellow", 1.5, 4.3, 0.55, 2.4, 2.4, 1.45, undefined, 0.06), B("yellow", 1.7, 0.95, 3.5, 2.4, 4.75, 0, undefined, 0.07), B("dark", 0.5, 1.5, 2.3, 2.4, 3.5, 0, undefined, 0.03), B("steel", 0.14, 0.42, 2.3, 2.2, 2.6, 0, [0.06, 0, 0], 0), B("steel", 0.6, 0.22, 2.35, 2.35, 1.0, 0, undefined, 0.02),
  ...[-0.7, 0.7].flatMap((z) => [C("dark", 0.36, 1.2, 2.4, 5.7, z, undefined, 1, 24), C("steel", 0.4, 0.09, 2.4, 6.33, z, undefined, 1, 24), C("steel", 0.17, 1.0, 2.4, 4.3, z, undefined, 1, 18), ...range(8).map((i) => C("steel", 0.03, 0.05, 2.4 + Math.cos(i * 0.785) * 0.34, 6.4, z + Math.sin(i * 0.785) * 0.34, undefined, 1, 6)), W("rubber", 0.05, [2.05, 5.9, z], [1.2, 6.2, z], [0.4, 4.4, z * 1.6], [-0.6, 3.1, z * 2.1])]),
  B("metal", 5.4, 0.16, 2.3, -1.1, 0.86, 0, undefined, 0.01), ...[-1.2, 1.2].flatMap((z) => [B("rust", 5.4, 1.5, 0.14, -1.1, 1.5, z, undefined, 0.02), B("yellow", 5.5, 0.14, 0.26, -1.1, 2.28, z, undefined, 0.03), ...range(6).map((i) => B("rust", 0.16, 1.4, 0.16, -3.5 + i * 0.98, 1.5, z + Math.sign(z) * 0.12, undefined, 0.02))]), ...range(4).map((i) => B("dark", 0.3, 0.6, 2.6, -3.3 + i * 1.5, 0.55, 0, undefined, 0.02)), B("rust", 0.3, 1.2, 2.1, -3.2, 1.55, 0, undefined, 0.04), C("steel", 0.14, 1.1, -3.85, 1.5, 0, Z90, 1, 18),
  B("metal", 1.6, 1.7, 0.7, -2.6, 1.15, 1.9 - 0.36, undefined, 0.03), B("dark", 1.2, 0.6, 0.02, -2.6, 1.5, 1.9, undefined, 0), B("yellow", 1.4, 0.1, 0.02, -2.6, 0.62, 1.9, undefined, 0), ...bolts(1.905, 0.02, [-3.3, 1.9], [-1.9, 1.9], [-3.3, 0.4], [-1.9, 0.4]), ...bolts(1.735, 0.045, ...range(5).flatMap((i): [number, number][] => [[1.85, 0.8 + i * 0.8], [2.95, 0.8 + i * 0.8]])),
  ...range(9).map((i) => B(i % 2 ? "dark" : "red", 0.19, 0.16, 0.02, 1.64 + i * 0.19, 4.4, 1.755, undefined, 0)), ...(() => { const a = azar(88); return range(20).flatMap(() => trozo(a, -3 + a() * 4.4, 1.15 + a() * 0.5, (a() - 0.5) * 1.5, 0.8)); })(),
];
/** Tres coches aplastados, uno encima de otro. */
export function coches(v: 0 | 1 | boolean): PropPart[] {
  const col: PropRole[] = v ? ["metal", "rust", "olive"] : ["blue", "rust", "dark"], a = azar(v ? 31 : 77);
  return range(3).flatMap((k) => { const y = k * 0.72, c = col[k], g = (a() - 0.5) * 0.16; return put([
    B(c, 4.1, 0.24, 1.66, 0, 0.36, 0, undefined, 0.06), B(c, 1.15, 0.13, 1.56, 1.42, 0.53, 0, [0, 0, -0.05], 0.04), B(c, 0.75, 0.13, 1.54, -1.62, 0.53, 0, [0, 0, 0.07], 0.04), B("dark", 1.9, 0.16, 1.45, -0.2, 0.55, 0, undefined, 0.05), B(c, 1.55, 0.05, 1.4, -0.25, 0.67, 0, [0.03, 0, 0.03], 0.02), B("dark", 3.7, 0.16, 1.4, 0, 0.18, 0, undefined, 0.02),
    ...[-0.72, 0.72].flatMap((z) => [-0.95, -0.2, 0.62].map((x) => B(c, 0.07, 0.2, 0.06, x, 0.58, z, [0, 0, 0.6 - a() * 1.2], 0))), ...[-0.8, 0.8].flatMap((z) => [B("dark", 0.02, 0.2, 0.012, 0.25, 0.37, z * 1.045, undefined, 0), ...[-1.28, 1.32].flatMap((x) => a() < 0.55 ? [C("rubber", 0.27, 0.19, x, 0.27, z * 0.94, X90, 1, 18), C("steel", 0.15, 0.2, x, 0.27, z * 0.945, X90, 1, 12)] : [C("dark", 0.27, 0.03, x, 0.3, z * 1.02, X90, 1, 18)])]),
    B("dark", 0.05, 0.12, 1.4, 2.06, 0.4, 0, undefined, 0.01), ...[-0.58, 0.58].map((z) => C("steel", 0.09, 0.04, 2.08, 0.44, z, Z90, 1, 14)), B("steel", 0.09, 0.1, 1.6, 2.12, 0.24, 0, [0, 0.04, 0.1], 0.02), B("steel", 0.09, 0.1, 1.6, -2.1, 0.26, 0, [0, -0.05, 0], 0.02),
  ], (a() - 0.5) * 0.3, y, (a() - 0.5) * 0.14, g); });
}
/** Mástil de focos de nueve metros, celosía y cuatro proyectores. */
export const mastil = (): PropPart[] => [
  B("concrete", 1.1, 0.5, 1.1, 0, 0.25, 0, undefined, 0.04), ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => B("steel", 0.07, 8.4, 0.07, x * 0.24, 4.7, z * 0.24, undefined, 0)), ...range(13).flatMap((i) => [0, 1].map((k) => B("metal", 0.035, 0.8, 0.035, k ? 0.24 : 0, 0.85 + i * 0.63, k ? 0 : 0.24, k ? [i % 2 ? 0.68 : -0.68, 0, 0] : [0, 0, i % 2 ? 0.68 : -0.68], 0)).concat([0, 1].map((k) => B("metal", 0.035, 0.8, 0.035, k ? -0.24 : 0, 0.85 + i * 0.63, k ? 0 : -0.24, k ? [i % 2 ? -0.68 : 0.68, 0, 0] : [0, 0, i % 2 ? -0.68 : 0.68], 0)))),
  B("steel", 2.5, 0.09, 0.5, 0, 8.95, 0, undefined, 0.01), ...range(4).flatMap((i) => { const x = -0.96 + i * 0.64; return [B("dark", 0.5, 0.42, 0.24, x, 9.3, 0.12, [0.62, 0, 0], 0.03), B("glow", 0.42, 0.34, 0.02, x, 9.22, 0.235, [0.62, 0, 0], 0), ...range(4).map((k) => B("dark", 0.44, 0.03, 0.08, x, 9.26 + k * 0.08, -0.06 - k * 0.02, [0.62, 0, 0], 0))]; }), B("dark", 0.3, 0.5, 0.2, 0, 1.4, 0.34, undefined, 0.02), W("rubber", 0.022, [0.1, 1.6, 0.36], [0.18, 3, 0.3], [0.2, 6, 0.28], [0.15, 8.9, 0.24]),
];
/** Ventanal de nave encendido por dentro, de 5 × 3,4: cristales sucios, uno roto y alguno tapado con chapa. */
export const ventanal = (v: 0 | 1 | boolean): PropPart[] => [B("dark", 5.1, 3.5, 0.04, 0, 1.75, 0, undefined, 0), ...range(6).flatMap((i) => range(4).filter((k) => (i * 7 + k * 5 + Number(v) * 3) % 11 > 1).map((k) => B((i * 5 + k * 3 + Number(v)) % 7 === 0 ? "warm" : "accent", 0.76, 0.77, 0.012, -2.08 + i * 0.832, 0.46 + k * 0.85, 0.03, undefined, 0))), ...range(7).map((i) => B("dark", 0.06, 3.5, 0.1, -2.5 + i * 0.833, 1.75, 0.05, undefined, 0)), ...range(5).map((k) => B("dark", 5.1, 0.06, 0.1, 0, 0.03 + k * 0.86, 0.05, undefined, 0)), B("metal", 5.4, 0.14, 0.24, 0, -0.06, 0.1, undefined, 0.02), B("metal", 5.4, 0.12, 0.3, 0, 3.55, 0.12, undefined, 0.02)];
/** Cuchara vieja, volcada y fría: refractario roto por dentro. */
export const calderoFrio = (): PropPart[] => [C("rust", 1.35, 2.5, 0, 1.4, 0, Z90, 0.88, 32), C("concrete", 1.14, 0.03, 1.255, 1.4, 0, Z90, 1, 32), C("dark", 0.98, 0.05, 1.26, 1.4, 0, Z90, 1, 28), ...[-0.8, 0, 0.95].map((x) => T("dark", 1.33 + x * 0.06, 0.06, x, 1.4, 0, [0, Math.PI / 2, 0])), ...[-1, 1].flatMap((s) => [C("steel", 0.24, 0.5, 0.1, 1.4, s * 1.5, X90, 1, 20), C("dark", 0.42, 0.12, 0.1, 1.4, s * 1.34, X90, 1, 20)]), ...[-0.75, 0.75].map((x) => B("wood", 0.24, 0.24, 2.4, x, 0.12, 0, undefined, 0.02)), K("concrete", 0.7, 0.4, 0.8, 1.7, 0.15, 0.2), K("concrete", 0.4, 0.25, 0.4, 2.1, 0.1, -0.5)];

// ---------- Nave de hornos ----------
/** Horno eléctrico de arco: cuba de paneles refrigerados sobre su cuna, bóveda con tres agujeros, codo de humos, puerta de escoria (+Z) y pico de colada (−Z). */
export const horno = (): PropPart[] => {
  const o: PropPart[] = [
    B("concrete", 7.6, 0.3, 7.2, 0, 0.15, 0, undefined, 0.04), C("rust", 2.75, 0.5, 0, 0.75, 0, undefined, 1.09, 48), C("metal", 3.0, 2.05, 0, 2.03, 0, undefined, 1, 48), C("dark", 2.86, 0.22, 0, 3.15, 0, undefined, 1, 40), T("steel", 3.03, 0.07, 0, 1.02, 0, X90), T("dark", 3.04, 0.09, 0, 3.05, 0, X90),
    C("metal", 3.06, 0.2, 0, 3.36, 0, undefined, 1, 48), C("concrete", 3.0, 0.52, 0, 3.72, 0, undefined, 0.46, 48), T("steel", 1.38, 0.09, 0, 3.98, 0, X90), T("steel", 3.08, 0.06, 0, 3.47, 0, X90),
  ];
  // Paneles de agua: tiras verticales con su codo, y el aro de tubería que las alimenta
  for (let i = 0; i < 26; i++) { const w = (i / 26) * 6.2832, x = Math.sin(w), z = Math.cos(w); if (z > 0.955 || z < -0.95) continue; o.push(B(i % 5 === 2 ? "rust" : "dark", 0.56, 1.72, 0.09, x * 3.03, 2.0, z * 3.03, [0, w, 0], 0.03), C("pipe", 0.05, 1.5, x * 3.12, 2.0, z * 3.12, undefined, 1, 8), B("steel", 0.2, 0.06, 0.07, x * 3.11, 1.3 + (i % 3) * 0.5, z * 3.11, [0, w, 0], 0)); }
  for (const y of [1.18, 2.88]) for (let i = 0; i < 24; i++) { const w = ((i + 0.5) / 24) * 6.2832; if (Math.cos(w) > 0.93 || Math.cos(w) < -0.93) continue; o.push(C("pipe", 0.075, 0.83, Math.sin(w) * 3.2, y, Math.cos(w) * 3.2, [0, w, Math.PI / 2], 1, 10)); }
  // Nervios de la bóveda y sus tubos
  for (let i = 0; i < 14; i++) { const w = (i / 14) * 6.2832 + 0.2; o.push(B("steel", 0.07, 0.11, 1.62, Math.sin(w) * 2.18, 3.76, Math.cos(w) * 2.18, [0.31, w, 0], 0.01)); }
  // Puerta de escoria: marco grueso con labio, mesa y chorretones
  o.push(...[-0.8, 0.8].map((x) => B("dark", 0.32, 1.35, 0.5, x, 2.0, 3.0, undefined, 0.04)), B("dark", 1.95, 0.34, 0.5, 0, 2.68, 3.0, undefined, 0.04), B("concrete", 1.5, 0.2, 1.1, 0, 1.5, 3.4, [0.1, 0, 0], 0.03), B("metal", 1.3, 0.75, 0.12, 0, 3.28, 3.2, undefined, 0.02), ...[-0.5, 0.5].map((x) => C("steel", 0.035, 1.1, x, 3.9, 3.2, undefined, 1, 8)), ...[-0.4, 0.05, 0.42].map((x, i) => B("dark", 0.16 + i * 0.05, 0.75 + i * 0.12, 0.06, x, 1.05, 3.5 - i * 0.04, [-0.06, 0, 0], 0.02)), ...[-0.62, 0.62].map((x) => B("steel", 0.1, 1.1, 0.16, x, 0.9, 3.75, undefined, 0.01)));
  // Pico de colada y su canal corto
  o.push(B("rust", 1.1, 0.7, 1.5, 0, 1.5, -3.5, [-0.12, 0, 0], 0.05), B("dark", 0.62, 0.3, 1.52, 0, 1.76, -3.52, [-0.12, 0, 0], 0), B("concrete", 0.3, 0.5, 1.5, -0.5, 1.75, -3.55, [-0.12, 0, 0], 0.04), B("concrete", 0.3, 0.5, 1.5, 0.5, 1.75, -3.55, [-0.12, 0, 0], 0.04));
  // Columna de los electrodos, a un lado, con su escalerilla, y el codo de humos al otro
  o.push(B("dark", 1.0, 5.4, 1.9, -3.95, 2.9, 0, undefined, 0.05), ...[-0.62, 0, 0.62].map((z) => C("steel", 0.12, 3.6, -3.72, 6.2, z, undefined, 1, 14)), B("yellow", 1.1, 0.14, 2.0, -3.95, 5.62, 0, undefined, 0.02), ...range(13).map((i) => C("steel", 0.02, 0.4, -4.5, 0.6 + i * 0.38, 0.5, X90, 1, 6)), ...[0.3, 0.7].map((z) => B("steel", 0.04, 5.0, 0.04, -4.5, 3, z, undefined, 0)), B("yellow", 0.03, 1.1, 1.0, -3.44, 1.4, 0, undefined, 0));
  o.push(W("metal", 0.52, [1.45, 3.7, -0.2], [1.75, 4.7, -0.3], [2.6, 5.35, -0.5], [3.7, 5.5, -0.8]), T("dark", 0.55, 0.08, 1.55, 4.1, -0.24, [Math.PI / 2 - 0.2, 0.2, 0]), T("dark", 0.55, 0.08, 3.3, 5.48, -0.68, [0, Math.PI / 2 + 0.2, 0]), C("metal", 0.6, 9, 4.1, 9.7, -0.86, undefined, 1, 24), ...[6.4, 8.8, 11.2, 13.6].map((y) => T("dark", 0.62, 0.05, 4.1, y, -0.86, X90)), B("metal", 1.4, 1.2, 1.4, 4.1, 5.3, -0.86, undefined, 0.06), ...[-0.5, 0.5].map((z) => B("dark", 0.12, 4.7, 0.12, 4.1, 2.4, -0.86 + z, undefined, 0)));
  // Cuna: dos sectores dentados que lo vuelcan
  for (const s of [-1, 1]) { o.push(B("yellow", 0.3, 0.7, 4.4, s * 2.4, 0.62, 0, undefined, 0.05), ...range(12).map((i) => B("steel", 0.34, 0.1, 0.16, s * 2.4, 0.34, -2 + i * 0.364, undefined, 0)), C("steel", 0.13, 1.4, s * 2.75, 0.9, 2.6, [0.5, 0, 0], 1, 14)); }
  return o;
};
/** Los tres electrodos con sus mordazas, brazos y cables: bajan a fundir y suben a la espera. */
export const electrodos = (): PropPart[] => ([[-0.52, 0.42], [0.55, 0], [-0.52, -0.42]] as const).flatMap(([x, z], i) => { const h = 5.7 + i * 0.04, zz = z * 1.48; return [
  C("dark", 0.25, 3.6, x, 5.0, z, undefined, 1, 22), T("metal", 0.255, 0.02, x, 4.6, z, X90), C("glow", 0.235, 0.06, x, 3.2, z, undefined, 0.8, 20), B("steel", 0.72, 0.42, 0.62, x, h, z, undefined, 0.05), ...[-0.2, 0.2].map((k) => C("yellow", 0.06, 0.66, x + k, h, z, X90, 1, 10)),
  B("metal", 3.0 + x, 0.26, 0.2, -1.95 + x / 2, h, (z + zz) / 2, [0, (zz - z) / 3, 0], 0.03), B("rust", 0.34, 0.5, 0.42, -3.72, h, zz, undefined, 0.03), ...[-0.07, 0.07].map((k) => W("rubber", 0.045, [-3.9, h + 0.1, zz + k], [-4.7, h - 0.4, zz + k], [-5.1, h - 1.7, zz + k], [-4.4, 3.4, zz * 0.6 + k]))]; });
/** Cuchara de colada en su apoyo. Llena (variante 1), con el caldo a la vista. */
export const cuchara = (v: 0 | 1 | boolean): PropPart[] => [
  C("steel", 1.42, 2.7, 0, 2.05, 0, undefined, 1.1, 44), C("concrete", 1.5, 0.05, 0, 3.4, 0, undefined, 1, 40), C(v ? "accent" : "dark", 1.32, 0.05, 0, v ? 3.41 : 3.405, 0, undefined, 1, 40), ...[1.0, 2.1, 3.2].map((y) => T("dark", 1.42 + (y - 0.7) * 0.052, 0.06, 0, y, 0, X90)), T("steel", 1.55, 0.09, 0, 3.42, 0, X90), ...range(14).map((i) => { const w = (i / 14) * 6.2832; return B("dark", 0.09, 2.2, 0.1, Math.sin(w) * 1.5, 2.1, Math.cos(w) * 1.5, [0, w, 0], 0.01); }),
  ...[-1, 1].flatMap((s) => [C("steel", 0.24, 0.62, s * 1.75, 2.45, 0, Z90, 1, 22), C("metal", 0.46, 0.16, s * 1.58, 2.45, 0, Z90, 1, 26), B("yellow", 0.36, 1.75, 0.9, s * 2.0, 1.0, 0, undefined, 0.04), B("yellow", 0.42, 0.42, 0.24, s * 2.0, 2.08, 0.34, undefined, 0.03), B("yellow", 0.42, 0.42, 0.24, s * 2.0, 2.08, -0.34, undefined, 0.03), B("dark", 0.7, 0.16, 1.5, s * 2.0, 0.08, 0, undefined, 0.02)]),
  B("dark", 4.4, 0.24, 0.5, 0, 0.2, 0, undefined, 0.02), B("rust", 0.42, 0.24, 0.5, 0.2, 0.62, 0.6, undefined, 0.03), ...(v ? [B("accent", 0.34, 0.03, 0.5, 0.3, 3.45, 1.35, [0.2, 0, 0], 0), ...[-0.9, 0.35, 1.0].map((x, i) => B("rust", 0.12 + i * 0.04, 0.8 + i * 0.3, 0.04, x, 2.9 - i * 0.12, Math.sqrt(2.36 - x * x), [0, Math.asin(x / 1.6), 0], 0.01))] : [K("concrete", 1.1, 0.24, 0.9, 0.2, 3.4, -0.1)]),
];
/** La cuchara sin sus apoyos: la que cuelga de la grúa. */
export const cucharaColgada = (): PropPart[] => cuchara(1).filter((q) => q.role !== "yellow" && !(q.role === "dark" && Math.abs(q.x) === 2));
/** Dos apoyos donde se posa una cuchara, con su placa y sus topes. */
export const caballete = (): PropPart[] => [B("dark", 5.6, 0.06, 2.6, 0, 0.03, 0, undefined, 0.01), ...[-1, 1].flatMap((s) => [B("yellow", 0.36, 1.75, 0.9, s * 2, 1.0, 0, undefined, 0.04), B("yellow", 0.42, 0.42, 0.24, s * 2, 2.08, 0.34, undefined, 0.03), B("yellow", 0.42, 0.42, 0.24, s * 2, 2.08, -0.34, undefined, 0.03), B("dark", 0.7, 0.16, 1.5, s * 2, 0.12, 0, undefined, 0.02), B("dark", 0.12, 1.5, 0.12, s * 2.3, 0.8, 0.5, [0.35, 0, 0], 0.01), B("dark", 0.12, 1.5, 0.12, s * 2.3, 0.8, -0.5, [-0.35, 0, 0], 0.01)])];
/** Percha del gancho: travesaño y dos garfios que bajan `l` metros hasta el eje de la cuchara (y = 0, la cara del imán). */
export const percha = (l: number): PropPart[] => [B("yellow", 5.3, 0.5, 0.5, 0, 0.36, 0, undefined, 0.04), B("dark", 5.0, 0.12, 0.62, 0, 0.12, 0, undefined, 0.02), ...[-1, 1].flatMap((s) => [B("steel", 0.16, l + 0.35, 0.34, s * 2.42, -l / 2 + 0.25, 0, undefined, 0.03), B("steel", 0.2, 0.2, 0.62, s * 2.42, -l - 0.28, 0, undefined, 0.05), B("steel", 0.2, 0.42, 0.16, s * 2.42, -l - 0.1, 0.3, undefined, 0.04), C("dark", 0.2, 0.3, s * 2.42, 0.34, 0, Z90, 1, 18)])];
/** Electrodos de recambio tumbados en su caballete. */
export const cestaGrafito = (): PropPart[] => [...[-1.15, 1.15].flatMap((x) => [B("yellow", 0.14, 0.14, 1.5, x, 0.07, 0, undefined, 0.02), ...[-0.68, 0.68].map((z) => B("yellow", 0.12, 1.15, 0.12, x, 0.6, z, undefined, 0.02))]), ...[[-0.42, 0.4], [0, 0.4], [0.42, 0.4], [-0.21, 0.76], [0.21, 0.76]].flatMap(([z, y], i) => [C("dark", 0.2, 3.1, (i % 2) * 0.12 - 0.06, y, z, Z90, 1, 22), C("metal", 0.12, 0.03, 1.56 + (i % 2) * 0.12 - 0.06, y, z, Z90, 1, 16), T("steel", 0.2, 0.012, 0.9, y, z, [0, Math.PI / 2, 0])])];
/** Canal de colada de cuatro metros, con el caldo corriendo por dentro. */
export const canal = (): PropPart[] => [B("concrete", 1.3, 0.34, 4, 0, 0.17, 0, undefined, 0.03), ...[-0.5, 0.5].map((x) => B("concrete", 0.32, 0.36, 4, x, 0.46, 0, undefined, 0.04)), B("accent", 0.7, 0.03, 4, 0, 0.42, 0, undefined, 0), ...range(5).map((i) => B("dark", 1.4, 0.36, 0.12, 0, 0.18, -1.8 + i * 0.9, undefined, 0.01)), ...range(5).map((i) => K("rust", 0.3, 0.12, 0.34, (i % 2 ? 0.44 : -0.46), 0.64, -1.6 + i * 0.8))];

// ---------- Laminación ----------
/** Caja de laminación sobre una mesa de `w` metros: dos castilletes, los rodillos grandes, los husillos y su motor. La plancha pasa por debajo (a lo largo de x). */
export const cajaLaminado = (w: number): PropPart[] => { const a = w / 2 + 0.75; return [
  ...[-1, 1].flatMap((s) => [B("dark", 3.4, 0.24, 1.7, 0, 0.12, s * a, undefined, 0.02), ...[-1, 1].map((e) => B("yellow", 0.72, 5.2, 1.1, e * 0.98, 2.7, s * a, undefined, 0.07)), B("yellow", 2.9, 0.9, 1.25, 0, 5.4, s * a, undefined, 0.08), B("yellow", 2.7, 0.5, 1.15, 0, 0.4, s * a, undefined, 0.05), B("metal", 1.1, 1.0, 0.9, 0, 1.35, s * a, undefined, 0.05), B("metal", 1.1, 1.1, 0.9, 0, 2.75, s * a, undefined, 0.05), C("steel", 0.2, 1.5, 0, 4.1, s * a, undefined, 1, 20), C("dark", 0.42, 0.5, 0, 6.05, s * a, undefined, 1, 24), C("steel", 0.5, 0.1, 0, 6.32, s * a, undefined, 1, 24),
    ...[-1, 1].flatMap((e) => range(5).map((i) => C("steel", 0.06, 0.06, e * 1.35, 0.9 + i * 0.95, s * a, Z90, 1, 6)))]),
  C("steel", 0.34, w + 0.5, 0, 0.94, 0, X90, 1, 32), C("steel", 0.62, w + 0.4, 0, 1.92, 0, X90, 1, 36), ...[-1, 1].flatMap((s) => [C("metal", 0.4, 0.14, 0, 0.94, s * (w / 2 - 0.1), X90, 1, 28), C("metal", 0.68, 0.14, 0, 1.92, s * (w / 2 - 0.1), X90, 1, 28)]),
  B("yellow", 1.5, 0.6, w + 1.2, 0, 5.4, 0, undefined, 0.05), B("dark", 0.5, 0.36, w + 0.6, -1.15, 3.35, 0, undefined, 0.03), B("dark", 0.5, 0.36, w + 0.6, 1.15, 3.35, 0, undefined, 0.03), ...range(7).map((i) => C("metal", 0.05, 0.4, -1.15, 3.05, -w / 2 + 0.4 + (i * (w - 0.8)) / 6, undefined, 1, 8)),
  B("metal", 1.7, 1.5, 1.5, 0, 0.98, -a - 2.1, undefined, 0.08), C("dark", 0.72, 1.9, 0, 1.3, -a - 3.7, X90, 1, 30), ...range(8).map((i) => T("steel", 0.73, 0.025, 0, 1.3, -a - 2.95 - i * 0.2)), B("dark", 1.8, 0.4, 4.2, 0, 0.2, -a - 2.8, undefined, 0.03), C("steel", 0.17, 1.1, 0, 0.94, -a - 0.95, X90, 1, 18), C("steel", 0.17, 1.1, 0, 1.66, -a - 0.95, X90, 1, 18), B("accent", 0.5, 0.24, 0.02, 0, 1.45, -a - 1.34, undefined, 0),
  W("rubber", 0.05, [1.3, 5.3, a], [2.0, 4.0, a + 0.3], [1.6, 1.0, a + 0.5]), W("rubber", 0.05, [-1.3, 5.3, a], [-1.9, 3.6, a + 0.3], [-1.6, 0.5, a + 0.5]),
]; };
/** Tramo de bastidor de la mesa: largueros, guías bajas y chapas entre rodillos. */
export const bastidorMesa = (l: number, w: number): PropPart[] => [B("dark", l, 0.04, w - 0.6, 0, 0.02, 0, undefined, 0), ...[-1, 1].flatMap((s) => [B("yellow", l - 0.04, 0.15, 0.34, 0, 0.075, s * (w / 2 - 0.17), undefined, 0.02), B("steel", l - 0.1, 0.05, 0.1, 0, 0.17, s * (w / 2 - 0.3), undefined, 0.01), ...range(Math.round(l / 0.9)).map((i, _, q) => C("dark", 0.09, 0.06, -l / 2 + ((i + 0.5) * l) / q.length, 0.155, s * (w / 2 - 0.12), undefined, 1, 10))])];
/** Boca del muro por la que entra o sale la plancha (mira a +X): marco, faldones y el resplandor de dentro. */
export const bocaTren = (w: number): PropPart[] => [B("dark", 0.1, 1.7, w, 0.06, 0.85, 0, undefined, 0), B("accent", 0.03, 0.5, w - 0.5, 0.13, 0.4, 0, undefined, 0), B("yellow", 0.4, 0.4, w + 1, 0.2, 1.9, 0, undefined, 0.04), ...[-1, 1].map((s) => B("yellow", 0.4, 1.9, 0.4, 0.2, 0.95, s * (w / 2 + 0.3), undefined, 0.04)), ...range(9).map((i) => B("rubber", 0.03, 0.95, w / 9 - 0.03, 0.3, 1.22, -w / 2 + (i + 0.5) * (w / 9), undefined, 0))];

// ---------- Colada continua ----------
/** Un molde de la cadena (avanza hacia +X; la cara que se pisa, en y = 0): bandeja de fundición con sus huecos, eslabones y rodillos. */
export const moldeColada = (w: number): PropPart[] => { const n = Math.max(3, Math.round((w - 0.4) / 0.95)), l = (w - 0.4) / n; return [
  B("dark", 1.5, 0.1, w - 0.3, 0, -0.24, 0, undefined, 0.02), ...[-0.68, 0.68].map((x) => B("rust", 0.16, 0.2, w - 0.3, x, -0.1, 0, undefined, 0.03)), ...range(n + 1).map((i) => B("dark", 1.3, 0.17, 0.1, 0, -0.095, -(w - 0.4) / 2 + i * l, undefined, 0.02)),
  ...[-1, 1].flatMap((s) => [B("steel", 1.62, 0.14, 0.07, 0, -0.2, s * (w / 2 - 0.09), undefined, 0.03), C("steel", 0.13, 0.13, -0.7, -0.22, s * (w / 2 - 0.04), X90, 1, 14), C("dark", 0.05, 0.2, 0.7, -0.22, s * (w / 2 - 0.04), X90, 1, 8)]), ...[-0.35, 0.35].map((x) => B("dark", 0.1, 0.1, w - 0.6, x, -0.33, 0, undefined, 0)),
]; };
/** Bastidor de una cadena de largo `l`: largueros con sus guías, ruedas dentadas en las puntas, motor y travesaños. */
export const bastidorCadena = (l: number, w: number): PropPart[] => [
  ...[-1, 1].flatMap((s) => [B("yellow", l - 0.4, 0.2, 0.12, 0, -0.14, s * (w / 2 + 0.07), undefined, 0.02), B("dark", l - 1.2, 0.34, 0.14, 0, -0.62, s * (w / 2 + 0.07), undefined, 0.01), B("dark", l - 1.2, 0.12, 0.14, 0, -1.86, s * (w / 2 + 0.07), undefined, 0.01), ...range(Math.max(2, Math.round(l / 5.5))).map((i, _, q) => B("metal", 0.26, 4, 0.26, -l / 2 + ((i + 0.5) * l) / q.length, -2, s * (w / 2 + 0.16), undefined, 0.02)),
    ...[-1, 1].flatMap((e) => [C("steel", 0.62, 0.1, e * (l / 2), -0.86, s * (w / 2 - 0.02), X90, 1, 26), C("dark", 0.2, 0.3, e * (l / 2), -0.86, s * (w / 2 + 0.06), X90, 1, 18), ...range(9).map((i) => B("steel", 0.12, 0.12, 0.1, e * (l / 2) + Math.cos(i * 0.698) * 0.66, -0.86 + Math.sin(i * 0.698) * 0.66, s * (w / 2 - 0.02), [0, 0, i * 0.698], 0))])]),
  C("steel", 0.13, w, l / 2, -0.86, 0, X90, 1, 14), C("steel", 0.13, w, -l / 2, -0.86, 0, X90, 1, 14), B("yellow", 0.9, 0.7, 0.8, l / 2 - 0.1, -0.86, w / 2 + 0.65, undefined, 0.06), C("metal", 0.3, 0.9, l / 2 - 0.1, -0.86, w / 2 + 1.35, X90, 1, 22), ...range(7).map((i) => T("dark", 0.31, 0.02, l / 2 - 0.1, -0.86, w / 2 + 1.05 + i * 0.1)),
];
/** Lingotes recién sacados, apilados y con un fleje: lo que tapa encima de la cadena. */
export const lingotes = (): PropPart[] => [...range(4).flatMap((k) => range(k % 2 ? 3 : 4).map((i) => k % 2 ? B(k === 1 && i === 1 ? "rust" : "metal", 0.36, 0.23, 1.96, -0.4 + i * 0.4, 0.13 + k * 0.255, 0, undefined, 0.05) : B(i === 2 && k ? "steel" : "metal", 1.18, 0.23, 0.44, 0, 0.13 + k * 0.255, -0.74 + i * 0.493, undefined, 0.05))), ...[-0.5, 0.5].map((z) => B("steel", 1.24, 1.04, 0.045, 0, 0.53, z, undefined, 0))];
/** Artesa: la cuna de refractario que llena los moldes, en un pórtico que salta la cadena (cinco metros de paso). El chorro cae en su centro. */
export const artesa = (): PropPart[] => [
  ...[-1, 1].flatMap((s) => [B("yellow", 0.34, 3.4, 0.34, -0.7, 1.7, s * 2.95, undefined, 0.03), B("yellow", 0.34, 3.4, 0.34, 0.7, 1.7, s * 2.95, undefined, 0.03), B("yellow", 1.8, 0.24, 0.4, 0, 2.7, s * 2.95, undefined, 0.02), B("dark", 1.9, 0.1, 0.7, 0, 0.05, s * 2.95, undefined, 0)]), B("metal", 1.7, 0.95, 5.2, 0, 3.35, 0, undefined, 0.08), B("concrete", 1.5, 0.12, 5.0, 0, 3.84, 0, undefined, 0.02), B("accent", 1.0, 0.04, 4.5, 0, 3.91, 0, undefined, 0), ...range(7).map((i) => B("dark", 1.8, 0.8, 0.1, 0, 3.34, -2.3 + i * 0.767, undefined, 0.01)),
  ...[-1.5, 0, 1.5].flatMap((z) => [C("concrete", 0.2, 0.36, 0, 2.72, z, undefined, 1.3, 18), C("dark", 0.13, 0.2, 0, 2.5, z, undefined, 1, 14), C("accent", 0.065, 2.45, 0, 1.22, z, undefined, 1, 12), C("accent", 0.22, 0.03, 0, 0.02, z, undefined, 1, 16)]), W("metal", 0.09, [0.9, 3.7, 2.2], [1.3, 3.2, 2.4], [1.3, 1.2, 3.0], [1.1, 0.1, 3.1]), B("rust", 0.5, 0.9, 0.06, 0.5, 3.1, 2.64, undefined, 0.01),
];
/** Ventana de la nave por la que se ve el horno alto, encendido, a lo lejos. */
export const mirador = (): PropPart[] => [
  B("blue", 4.2, 2.3, 0.02, 0, 1.15, 0.01, undefined, 0), B("dark", 0.72, 1.35, 0.01, 0.5, 0.75, 0.026, undefined, 0), C("dark", 0.36, 0.012, 0.5, 1.42, 0.03, X90, 1, 24), B("dark", 0.3, 0.5, 0.01, 0.5, 1.8, 0.027, undefined, 0), B("dark", 1.7, 0.1, 0.01, -0.36, 1.12, 0.027, [0, 0, 0.72], 0), ...[-1.1, -0.8, -0.5].map((x) => B("dark", 0.2, 0.9, 0.01, x, 0.45, 0.027, undefined, 0)), ...[-1.75, 1.6].map((x, i) => B("dark", 0.12, 1.6 + i * 0.3, 0.01, x, 0.8, 0.027, undefined, 0)), B("dark", 4.1, 0.34, 0.01, 0, 0.17, 0.029, undefined, 0),
  B("accent", 0.5, 0.13, 0.01, 0.5, 0.42, 0.034, undefined, 0), B("accent", 0.13, 0.26, 0.01, 0.5, 2.1, 0.034, undefined, 0), ...range(8).map((i) => B("glow", 0.05, 0.035, 0.01, 0.26 + (i % 4) * 0.16, 0.8 + Math.floor(i / 4) * 0.36, 0.034, undefined, 0)), ...range(6).map((i) => B("glow", 0.06, 0.05, 0.01, -1.9 + i * 0.62, 0.25, 0.036, undefined, 0)),
  ...range(5).map((i) => B("steel", 0.07, 2.4, 0.12, -2.1 + i * 1.05, 1.15, 0.06, undefined, 0.01)), ...[0, 1.15, 2.3].map((y) => B("steel", 4.3, 0.07, 0.12, 0, y, 0.06, undefined, 0.01)), B("dark", 4.5, 0.1, 0.24, 0, -0.06, 0.1, undefined, 0.01),
];
/** Tensor de la cadena, atascado: bancada con husillo, muelle, rueda y un lingote atravesado. */
export const tensor = (): PropPart[] => [B("concrete", 2.2, 0.3, 1.3, 0, 0.15, 0, undefined, 0.03), B("yellow", 0.3, 1.5, 1.0, -0.8, 1.0, -0.1, undefined, 0.04), B("yellow", 0.3, 1.5, 1.0, 0.8, 1.0, -0.1, undefined, 0.04), C("steel", 0.09, 1.7, 0, 1.25, -0.2, Z90, 1, 16), ...range(11).map((i) => T("dark", 0.19, 0.035, -0.55 + i * 0.11, 1.25, -0.2, [0, Math.PI / 2, 0.12])), C("steel", 0.42, 0.14, 0, 0.75, 0.25, X90, 1, 26), ...range(10).map((i) => B("steel", 0.11, 0.11, 0.14, Math.cos(i * 0.628) * 0.45, 0.75 + Math.sin(i * 0.628) * 0.45, 0.25, [0, 0, i * 0.628], 0)), B("rust", 1.5, 0.24, 0.3, 0.1, 1.05, 0.42, [0, 0.2, 0.5], 0.05), B("red", 0.5, 0.3, 0.02, -0.4, 0.42, 0.66, undefined, 0)];

// ---------- Puente grúa ----------
/** Poste del carril, de alma llena con alas, y su ménsula. */
export const posteGrua = (h: number, lado: number): PropPart[] => [B("concrete", 1.1, 0.35, 1.1, 0, 0.17, 0, undefined, 0.04), B("metal", 0.06, h - 0.35, 0.44, 0, h / 2 + 0.17, 0, undefined, 0), ...[-0.23, 0.23].map((z) => B("metal", 0.5, h - 0.35, 0.05, 0, h / 2 + 0.17, z, undefined, 0.008)), B("steel", 0.72, 0.05, 0.72, 0, 0.375, 0, undefined, 0.01), ...[[-0.28, 0.28], [0.28, 0.28], [-0.28, -0.28], [0.28, -0.28]].map(([x, z]) => C("steel", 0.035, 0.09, x, 0.43, z, undefined, 1, 6)), B("metal", 1.0, 0.1, 0.5, lado * 0.15, h - 0.05, 0, undefined, 0.01), ...range(7).map((i) => B(i % 2 ? "dark" : "yellow", 0.52, 0.2, 0.5, 0, 0.55 + i * 0.2, 0, undefined, 0))];
/** Viga carril entre postes, a lo largo de z. */
export const carrilGrua = (l: number): PropPart[] => [B("metal", 0.08, 0.72, l, 0, -0.45, 0, undefined, 0), B("metal", 0.46, 0.06, l, 0, -0.08, 0, undefined, 0), B("metal", 0.46, 0.06, l, 0, -0.82, 0, undefined, 0), B("steel", 0.09, 0.1, l, 0, 0, 0, undefined, 0.01), ...range(Math.max(2, Math.round(l / 1.6))).map((i, _, q) => B("dark", 0.4, 0.68, 0.03, 0, -0.45, -l / 2 + ((i + 0.5) * l) / q.length, undefined, 0))];
/** El puente: dos vigas cajón con su pasarela, testeros con ruedas y la línea de corriente. */
export const vigaGrua = (l: number): PropPart[] => [
  ...[-1.05, 1.05].flatMap((z) => [B("yellow", l - 0.7, 1.05, 0.42, 0, 0.72, z, undefined, 0.02), B("steel", l - 0.7, 0.09, 0.1, 0, 1.29, z, undefined, 0), ...range(Math.round(l / 2.6)).map((i, _, q) => B("dark", 0.05, 1.0, 0.47, -l / 2 + 0.6 + ((i + 0.5) * (l - 1.2)) / q.length, 0.72, z, undefined, 0))]), ...[-1, 1].flatMap((s) => [B("dark", 0.62, 0.62, 3.4, s * (l / 2), 0.46, 0, undefined, 0.04), ...[-1.3, 1.3].flatMap((z) => [C("steel", 0.27, 0.14, s * (l / 2), 0.32, z, Z90, 1, 22), B("rubber", 0.3, 0.3, 0.16, s * (l / 2), 0.5, z * 1.36, undefined, 0.05)])]),
  B("dark", l - 1.4, 0.04, 0.75, 0, 1.2, 1.7, undefined, 0), ...range(Math.round(l / 2.2)).map((i, _, q) => B("yellow", 0.04, 1.0, 0.04, -l / 2 + 0.9 + ((i + 0.5) * (l - 1.8)) / q.length, 1.72, 2.05, undefined, 0)), ...[1.75, 2.2].map((y) => B("yellow", l - 1.6, 0.04, 0.04, 0, y, 2.05, undefined, 0)), ...range(9).map((i) => B(i % 2 ? "dark" : "yellow", 0.55, 0.3, 0.02, -2.2 + i * 0.55, 0.55, 1.27, undefined, 0)), W("rubber", 0.05, ...range(9).map((i): V3 => [-l / 2 + 1.5 + (i * (l - 3)) / 8, i % 2 ? 0.05 : 0.5, -1.45])),
];
export const carroGrua = (): PropPart[] => [B("dark", 1.9, 0.3, 2.5, 0, 1.44, 0, undefined, 0.03), C("steel", 0.34, 1.4, 0, 1.75, 0.2, X90, 1, 24), ...range(9).map((i) => T("dark", 0.35, 0.02, 0, 1.75, -0.4 + i * 0.15)), B("yellow", 0.66, 0.5, 0.6, -0.55, 1.8, -0.85, undefined, 0.05), C("metal", 0.24, 0.7, 0.4, 1.8, -0.86, Z90, 1, 20), ...[-0.8, 0.8].flatMap((x) => [-1.05, 1.05].map((z) => C("steel", 0.16, 0.1, x, 1.36, z, X90, 1, 16))), B("dark", 1.0, 0.24, 1.0, 0, -0.02, 0, undefined, 0.04), ...[[-0.42, -0.42], [0.42, -0.42], [-0.42, 0.42], [0.42, 0.42]].map(([x, z]) => C("steel", 0.05, 1.3, x, 0.65, z, undefined, 1, 8)), ...[-1, 1].map((s) => C("glow", 0.12, 0.05, s * 0.32, -0.16, 0, undefined, 1, 16))];
/** El imán: un plato con aletas y su vuelta de cadenas. La cara de abajo, en y = 0. */
export const iman = (): PropPart[] => [C("dark", 0.95, 0.34, 0, 0.17, 0, undefined, 1, 40), C("steel", 0.82, 0.03, 0, 0.015, 0, undefined, 1, 36), C("metal", 0.8, 0.14, 0, 0.4, 0, undefined, 0.75, 36), ...range(16).map((i) => B("metal", 0.05, 0.3, 0.14, Math.cos(i * 0.3927) * 0.97, 0.19, Math.sin(i * 0.3927) * 0.97, [0, -i * 0.3927 + Math.PI / 2, 0], 0)), C("yellow", 0.3, 0.16, 0, 0.5, 0, undefined, 1, 20), W("rubber", 0.04, [0.3, 0.5, 0], [0.7, 0.62, 0.1], [0.42, 0.95, 0.3]), B("yellow", 1.05, 0.14, 1.05, 0, 0.55, 0, undefined, 0.04)];

// ---------- Taller mecánico (2-6) ----------
/** Torno de taller de casi cinco metros: bancada, cabezal con sus mandos, contrapunto, pantalla y bandeja de viruta. El plato y el carro van aparte (torno.ts). */
export function tornoTaller(): PropPart[] {
  return [
    B("olive", 1.1, 0.72, 0.86, -1.85, 0.36, 0, undefined, 0.03), B("olive", 0.7, 0.72, 0.8, 1.95, 0.36, 0, undefined, 0.03), B("dark", 2.6, 0.1, 0.92, 0.1, 0.3, 0, undefined, 0.01), B("dark", 2.6, 0.12, 0.04, 0.1, 0.39, 0.45, undefined, 0), B("dark", 2.6, 0.12, 0.04, 0.1, 0.39, -0.45, undefined, 0),
    B("olive", 4.7, 0.2, 0.62, 0, 0.82, 0, undefined, 0.02), ...[-0.22, 0.22].flatMap((z) => [B("steel", 3.5, 0.05, 0.07, 0.55, 0.945, z, undefined, 0.012), B("steel", 3.5, 0.025, 0.03, 0.55, 0.98, z, [Math.PI / 4, 0, 0], 0)]),
    // Cabezal: caja de velocidades, tapa, palancas, placa de roscas y botonera
    B("olive", 1.05, 0.82, 0.84, -1.85, 1.3, 0, undefined, 0.05), B("dark", 0.94, 0.05, 0.72, -1.85, 1.73, 0, undefined, 0.02), C("steel", 0.15, 0.12, -1.28, 1.2, 0, Z90, 1, 24), B("steel", 0.42, 0.2, 0.01, -1.62, 1.55, 0.424, undefined, 0.004), ...range(5).map((i) => B("dark", 0.36, 0.008, 0.012, -1.62, 1.48 + i * 0.034, 0.425, undefined, 0)),
    ...[-2.18, -1.95].flatMap((x, i) => [C("dark", 0.06, 0.05, x, 1.5, 0.44, X90, 1, 16), C("steel", 0.013, 0.17, x + 0.05, 1.57 - i * 0.1, 0.47, [0, 0, 0.6 + i * 1.2], 1, 8), C("red", 0.026, 0.05, x + (i ? 0.13 : -0.0), 1.64 - i * 0.18, 0.47, [0, 0, 0.6 + i * 1.2], 1, 10)]),
    B("dark", 0.3, 0.12, 0.03, -2.1, 1.12, 0.43, undefined, 0.01), ...(["green", "red", "yellow"] as PropRole[]).map((r, i) => C(r, 0.022, 0.03, -2.19 + i * 0.09, 1.12, 0.45, X90, 1, 12)), ...bolts(0.424, 0.013, [-2.3, 0.95], [-1.4, 0.95], [-2.3, 1.66], [-1.4, 1.66]),
    // Husillo de roscar, barra de cilindrar y contrapunto con su volante
    C("steel", 0.022, 3.2, 0.4, 0.78, 0.36, Z90, 1, 12), C("steel", 0.016, 3.2, 0.4, 0.68, 0.36, Z90, 1, 10), B("dark", 0.12, 0.24, 0.12, 2.02, 0.73, 0.35, undefined, 0.02),
    B("olive", 0.42, 0.1, 0.56, 1.42, 1.02, 0, undefined, 0.02), B("olive", 0.34, 0.26, 0.24, 1.44, 1.16, 0, undefined, 0.05), C("steel", 0.055, 0.5, 1.2, 1.2, 0, Z90, 1, 18), C("steel", 0.05, 0.14, 0.9, 1.2, 0, [0, 0, Math.PI / 2], 0.05, 16), T("steel", 0.12, 0.013, 1.72, 1.2, 0, [0, Math.PI / 2, 0]), C("dark", 0.028, 0.12, 1.68, 1.2, 0, Z90, 1, 12), C("steel", 0.01, 0.09, 1.77, 1.31, 0, Z90, 1, 8),
    // Pantalla de atrás, flexo, poste del piloto y tubo de taladrina
    B("olive", 4.7, 1.0, 0.025, 0, 1.4, -0.5, undefined, 0.008), ...range(6).map((i) => B("dark", 0.03, 0.98, 0.04, -2.1 + i * 0.84, 1.4, -0.48, undefined, 0)), C("dark", 0.016, 0.5, -2, 1.86, -0.1, undefined, 1, 8), W("rubber", 0.012, [0.2, 1.9, -0.47], [0.2, 2.06, -0.3], [0.1, 1.86, -0.05], [0, 1.62, 0.05]), C("white", 0.07, 0.14, -0.02, 1.56, 0.07, [0.4, 0, 0.2], 1.6, 16),
    // Viruta en la bandeja
    ...range(26).map((i) => W("steel", 0.005, [-1 + i * 0.09, 0.37, Math.sin(i * 3.1) * 0.3], [-0.95 + i * 0.09, 0.45 + (i % 4) * 0.02, Math.sin(i * 3.1) * 0.3 + 0.05], [-0.9 + i * 0.09, 0.38, Math.sin(i * 2.1) * 0.34])),
    B("yellow", 4.6, 0.05, 0.012, 0, 0.74, 0.312, undefined, 0),
  ];
}
/** Plato de tres garras (eje a lo largo de X, centro en el origen). */
export function platoTorno(): PropPart[] {
  return [C("steel", 0.29, 0.14, -0.02, 0, 0, Z90, 1, 36), C("dark", 0.3, 0.05, -0.08, 0, 0, Z90, 1, 36), C("dark", 0.09, 0.15, 0.0, 0, 0, Z90, 1, 20), ...range(3).flatMap((i) => { const a = (i * Math.PI * 2) / 3, c = Math.cos(a), s = Math.sin(a); return [B("steel", 0.1, 0.13, 0.055, 0.1, c * 0.225, s * 0.225, [a, 0, 0], 0.006), B("dark", 0.03, 0.2, 0.05, 0.05, c * 0.17, s * 0.17, [a, 0, 0], 0), C("dark", 0.018, 0.02, -0.02, Math.cos(a + 1) * 0.29, Math.sin(a + 1) * 0.29, [a + 1, 0, 0], 1, 8)]; })];
}
/** Carro con su torreta portaherramientas y volante. */
export function carroTorno(): PropPart[] {
  return [B("dark", 0.44, 0.09, 0.74, 0, 1.01, 0.02, undefined, 0.015), B("olive", 0.42, 0.34, 0.12, 0, 0.82, 0.38, undefined, 0.02), T("steel", 0.095, 0.011, -0.1, 0.82, 0.47, undefined), C("steel", 0.02, 0.06, -0.1, 0.82, 0.45, X90, 1, 10), C("dark", 0.012, 0.07, -0.02, 0.86, 0.5, X90, 1, 8), B("steel", 0.2, 0.07, 0.34, 0, 1.09, 0.22, undefined, 0.01), B("dark", 0.15, 0.12, 0.15, 0, 1.18, 0.29, undefined, 0.01), B("steel", 0.026, 0.026, 0.16, 0, 1.2, 0.2, undefined, 0), C("steel", 0.011, 0.14, 0.04, 1.27, 0.3, [0, 0, -0.8], 1, 8), C("red", 0.02, 0.04, 0.1, 1.31, 0.3, [0, 0, -0.8], 1, 10)];
}
/** Taladro de columna. */
export function taladro(): PropPart[] {
  return [B("olive", 0.62, 0.1, 0.8, 0, 0.05, 0, undefined, 0.02), C("steel", 0.07, 1.9, 0, 1, -0.24, undefined, 1, 20), B("steel", 0.46, 0.05, 0.42, 0, 0.92, 0.1, undefined, 0.01), ...[-0.12, 0.12].map((x) => B("dark", 0.025, 0.052, 0.36, x, 0.922, 0.1, undefined, 0)), C("dark", 0.1, 0.12, 0, 0.86, -0.24, undefined, 1, 18), B("olive", 0.34, 0.42, 0.72, 0, 1.92, 0, undefined, 0.05), B("dark", 0.3, 0.1, 0.64, 0, 2.17, -0.02, undefined, 0.03), C("steel", 0.045, 0.26, 0, 1.6, 0.2, undefined, 1, 16), C("dark", 0.036, 0.1, 0, 1.44, 0.2, undefined, 0.7, 14), C("steel", 0.009, 0.22, 0, 1.3, 0.2, undefined, 1, 8), C("dark", 0.13, 0.26, 0, 1.92, -0.45, undefined, 1, 18), ...range(3).flatMap((i) => { const a = 0.4 + (i * Math.PI * 2) / 3; return [C("steel", 0.009, 0.24, 0.2, 1.86 + Math.cos(a) * 0.12, 0.2 + Math.sin(a) * 0.12, [a, 0, 0], 1, 6), C("red", 0.02, 0.05, 0.2, 1.86 + Math.cos(a) * 0.25, 0.2 + Math.sin(a) * 0.25, [a, 0, 0], 1, 10)]; }), C("green", 0.02, 0.02, -0.06, 2, 0.37, X90, 1, 12), C("red", 0.024, 0.02, 0.06, 2, 0.37, X90, 1, 12), B("yellow", 0.24, 0.05, 0.01, 0, 1.8, 0.366, undefined, 0)];
}
/** Campana de bronce del comedor, en su soporte. */
export function campana(): PropPart[] {
  return [...[-0.4, 0.4].flatMap((x) => [B("wood", 0.08, 1.6, 0.1, x, 0.8, 0, undefined, 0.01), B("wood", 0.09, 0.08, 0.6, x, 0.04, 0, undefined, 0.01), B("wood", 0.05, 0.36, 0.05, x, 0.2, 0.14, [-0.6, 0, 0], 0)]), B("wood", 0.96, 0.1, 0.11, 0, 1.62, 0, undefined, 0.015), T("dark", 0.045, 0.014, 0, 1.55, 0, undefined), C("warm", 0.07, 0.06, 0, 1.49, 0, undefined, 1, 20), C("warm", 0.15, 0.1, 0, 1.42, 0, undefined, 0.55, 28), C("warm", 0.185, 0.2, 0, 1.27, 0, undefined, 0.82, 28), C("warm", 0.255, 0.12, 0, 1.11, 0, undefined, 0.73, 28), T("warm", 0.25, 0.018, 0, 1.06, 0, X90), T("warm", 0.19, 0.008, 0, 1.18, 0, X90), C("dark", 0.036, 0.06, 0, 1.03, 0, undefined, 1, 14), W("cloth", 0.008, [0, 1.01, 0], [0.01, 0.9, 0.02], [0, 0.78, 0])];
}
/** Rodillo de laminación gastado, en su cuna. */
export function rodillo(): PropPart[] {
  return [...[-0.5, 0.5].flatMap((x) => [B("wood", 0.16, 0.2, 0.7, x, 0.1, 0, undefined, 0.01), B("wood", 0.16, 0.16, 0.14, x, 0.27, 0.25, [0.5, 0, 0], 0.01), B("wood", 0.16, 0.16, 0.14, x, 0.27, -0.25, [-0.5, 0, 0], 0.01)]), C("steel", 0.24, 1.15, 0, 0.45, 0, Z90, 1, 36), C("dark", 0.15, 1.5, 0, 0.45, 0, Z90, 1, 24), C("steel", 0.1, 1.7, 0, 0.45, 0, Z90, 1, 20), ...[-0.3, 0.05, 0.31].map((x) => C("rust", 0.2412, 0.05, x, 0.45, 0, Z90, 1, 36)), ...[-0.42, 0.42].map((x) => T("yellow", 0.25, 0.014, x, 0.45, 0, [0, Math.PI / 2, 0]))];
}
/** Estante de barras de acero. */
export function barras(): PropPart[] {
  const a = azar(515); return [...[-1.4, 0, 1.4].flatMap((x) => [B("blue", 0.08, 1.5, 0.08, x, 0.75, -0.3, undefined, 0.01), B("blue", 0.09, 0.07, 0.8, x, 0.035, 0, undefined, 0.01), ...[0.35, 0.8, 1.22].flatMap((y) => [B("blue", 0.06, 0.06, 0.62, x, y, 0, undefined, 0.008), B("yellow", 0.06, 0.12, 0.02, x, y + 0.05, 0.32, undefined, 0)])]), ...[0.35, 0.8, 1.22].flatMap((y, f) => range(9 - f * 2).map((i) => { const r = 0.028 + a() * 0.03; return C(a() < 0.3 ? "rust" : a() < 0.5 ? "steel" : "metal", r, 2.9 + a() * 0.5, (a() - 0.5) * 0.3, y + 0.03 + r + (i % 2) * 0.045, -0.24 + i * (0.5 / (9 - f * 2)), Z90, 1, 12); }))];
}
/** Caja reductora del puente grúa, abierta por delante: donde se montan las tres piezas (de espaldas a la pared). */
export function cajaGrua(): PropPart[] {
  return [B("yellow", 1.7, 1.5, 0.08, 0, 0.95, 0.04, undefined, 0.01), ...[-0.81, 0.81].map((x) => B("yellow", 0.08, 1.5, 0.7, x, 0.95, 0.38, undefined, 0.015)), B("yellow", 1.7, 0.08, 0.7, 0, 1.68, 0.38, undefined, 0.015), B("yellow", 1.7, 0.2, 0.74, 0, 0.12, 0.38, undefined, 0.02), B("dark", 1.54, 1.3, 0.02, 0, 0.98, 0.09, undefined, 0),
    ...([[-0.4, 1.12, 0.3, 22], [0.12, 0.92, 0.22, 16], [0.48, 1.24, 0.24, 18]] as const).flatMap(([x, y, r, n], i) => [C(i === 1 ? "dark" : "steel", r, 0.1, x, y, 0.24 + (i % 2) * 0.12, X90, 1, 28), C("dark", r * 0.62, 0.11, x, y, 0.24 + (i % 2) * 0.12, X90, 1, 24), C("steel", 0.05, 0.4, x, y, 0.3, X90, 1, 14), ...range(n).map((k) => { const a = (k * Math.PI * 2) / n; return B(i === 1 ? "dark" : "steel", 0.04, 0.05, 0.1, x + Math.cos(a) * (r + 0.015), y + Math.sin(a) * (r + 0.015), 0.24 + (i % 2) * 0.12, [0, 0, a - Math.PI / 2], 0); })]),
    C("steel", 0.035, 1.5, 0, 0.45, 0.4, Z90, 1, 14), ...bolts(0.74, 0.02, [-0.74, 0.3], [0.74, 0.3], [-0.74, 1.6], [0.74, 1.6]), W("rubber", 0.03, [0.6, 1.7, 0.2], [0.6, 2.2, 0.1], [0.55, 3, 0.06]), B("red", 0.4, 0.14, 0.01, -0.5, 1.58, 0.085, undefined, 0)];
}

// ---------- Planta de humos (2-7) ----------
/** Aro y rejilla de un ventilador empotrado de radio R (en el plano XY, mira a +Z). */
export function bocaAire(R: number): PropPart[] {
  return [T("yellow", R + 0.09, 0.09, 0, 0, 0.05), C("dark", R + 0.1, 0.02, 0, 0, -0.0, X90, 1, 40), ...[0.3, 0.55, 0.8, 1].map((k) => T("steel", R * k, 0.012, 0, 0, 0.1)), ...range(8).map((i) => { const a = (i * Math.PI) / 4; return C("steel", 0.013, R, (Math.cos(a) * R) / 2, (Math.sin(a) * R) / 2, 0.1, [0, 0, a - Math.PI / 2], 1, 6); }), ...range(12).map((i) => { const a = (i * Math.PI) / 6 + 0.2; return C("steel", 0.025, 0.05, Math.cos(a) * (R + 0.13), Math.sin(a) * (R + 0.13), 0.13, X90, 1, 6); })];
}
/** Hélice de seis palas de radio R (gira en Z). */
export function aspas(R: number): PropPart[] {
  return [C("steel", R * 0.17, 0.08, 0, 0, 0.02, X90, 1, 20), ...range(6).flatMap((i) => { const a = (i * Math.PI) / 3; return [B("metal", R * 0.76, R * 0.26, 0.012, Math.cos(a) * R * 0.55, Math.sin(a) * R * 0.55, 0.02, [0.32, 0, a], 0)]; })];
}
/** Casa de mangas: el filtro de los humos, con sus tolvas, puertas, plataforma y colector. */
export function filtroMangas(v: 0 | 1 | boolean): PropPart[] {
  const c: PropRole = v ? "blue" : "metal"; return [...[-1.9, 1.9].flatMap((x) => [-1.4, 1.4].flatMap((z) => [B("steel", 0.2, 2.6, 0.2, x, 1.3, z, undefined, 0.01), B("dark", 0.4, 0.05, 0.4, x, 0.025, z, undefined, 0)])), ...[-1, 1].flatMap((s) => [C(c, 0.98, 1.5, s, 1.95, 0, [Math.PI, Math.PI / 4, 0], 0.26, 4), C("dark", 0.2, 0.5, s, 0.98, 0, undefined, 1, 16), B("yellow", 0.5, 0.06, 0.5, s, 1.24, 0, undefined, 0.01), C("rust", 0.34, 0.7, s, 0.35, 0, undefined, 1, 20)]),
    B(c, 4.1, 3.6, 3.1, 0, 4.4, 0, undefined, 0.03), ...range(9).flatMap((i) => [B(c, 0.07, 3.5, 0.07, -1.92 + i * 0.48, 4.4, 1.58, undefined, 0), B(c, 0.07, 3.5, 0.07, -1.92 + i * 0.48, 4.4, -1.58, undefined, 0)]), ...[-1.05, 1.05].flatMap((x) => [B("dark", 0.8, 1.7, 0.05, x, 4.4, 1.6, undefined, 0.02), B("steel", 0.05, 0.3, 0.07, x + 0.28, 4.4, 1.65, undefined, 0.01), B("yellow", 0.36, 0.12, 0.01, x, 5, 1.632, undefined, 0)]),
    B("steel", 4.2, 0.05, 0.9, 0, 3.4, 2, undefined, 0), ...range(6).map((i) => B("yellow", 0.04, 1, 0.04, -2.05 + i * 0.82, 3.9, 2.42, undefined, 0)), B("yellow", 4.14, 0.045, 0.045, 0, 4.4, 2.42, undefined, 0), B("yellow", 4.14, 0.035, 0.035, 0, 3.95, 2.42, undefined, 0), C("pipe", 0.55, 4.5, 0, 6.75, 0, Z90, 1, 24), ...[-1.3, 0, 1.3].map((x) => T("steel", 0.57, 0.03, x, 6.75, 0, [0, Math.PI / 2, 0])), ...range(8).map((i) => C("steel", 0.05, 0.3, -1.75 + i * 0.5, 6.3, 1.1, undefined, 1, 10)), C("steel", 0.08, 4, 0, 6.42, 1.35, Z90, 1, 14)];
}
/** Chimenea de chapa de azotea, con sus vientos y su sombrerete. */
export function chimeneaMetal(): PropPart[] {
  return [B("concrete", 1.5, 0.4, 1.5, 0, 0.2, 0, undefined, 0.02), C("metal", 0.5, 4.2, 0, 2.5, 0, undefined, 0.92, 26), ...[1, 2.2, 3.4].map((y) => T("rust", 0.5, 0.03, 0, y, 0, X90)), C("dark", 0.6, 0.25, 0, 4.95, 0, undefined, 0.3, 24), ...range(4).map((i) => { const a = (i * Math.PI) / 2 + 0.78; return C("steel", 0.015, 0.4, Math.cos(a) * 0.42, 4.7, Math.sin(a) * 0.42, undefined, 1, 6); }), ...range(12).map((i) => C("steel", 0.012, 0.34, 0, 0.7 + i * 0.32, 0.58, Z90, 1, 6)), ...[-0.17, 0.17].map((x) => C("steel", 0.014, 4, x, 2.5, 0.58, undefined, 1, 6))];
}
/** Palo de una manga de viento. */
export function palo(): PropPart[] { return [B("concrete", 0.5, 0.2, 0.5, 0, 0.1, 0, undefined, 0.02), C("white", 0.035, 3.9, 0, 2.1, 0, undefined, 0.8, 12), ...[0.9, 1.9, 2.9].map((y) => C("red", 0.037, 0.5, 0, y, 0, undefined, 0.95, 12)), T("steel", 0.17, 0.012, 0, 3.9, 0.05)]; }
/** Tramo i-ésimo de la manga (crece hacia +Z y se estrecha). */
export function tramoManga(i: number): PropPart[] { const r = 0.17 - i * 0.018; return [C(i % 2 ? "white" : "red", r, 0.36, 0, 0, 0.17, X90, (r - 0.018) / r, 18)]; }
/** Cocina industrial de cuatro fuegos con horno, ollas y campana. */
export function fogones(): PropPart[] {
  return [B("steel", 1.8, 0.78, 0.86, 0, 0.49, 0, undefined, 0.015), B("dark", 1.7, 0.1, 0.76, 0, 0.05, 0, undefined, 0), B("dark", 1.76, 0.03, 0.8, 0, 0.895, 0, undefined, 0.005), B("steel", 1.8, 0.16, 0.05, 0, 0.98, -0.4, undefined, 0.01),
    ...[-0.45, 0.45].flatMap((x) => [B("dark", 0.76, 0.44, 0.02, x, 0.38, 0.435, undefined, 0.01), B("glass", 0.5, 0.22, 0.012, x, 0.4, 0.45, undefined, 0), C("steel", 0.014, 0.62, x, 0.63, 0.49, Z90, 1, 10), ...[-0.29, 0.29].map((d) => B("steel", 0.02, 0.02, 0.05, x + d, 0.63, 0.465, undefined, 0))]), ...range(6).map((i) => C("dark", 0.027, 0.035, -0.7 + i * 0.28, 0.79, 0.445, X90, 0.85, 14)),
    ...[-0.6, -0.12, 0.36].flatMap((x) => [0.18, -0.2].flatMap((zz) => [T("dark", 0.12, 0.011, x, 0.925, zz, X90), ...[0, 1].map((k) => B("dark", 0.34, 0.016, 0.018, x, 0.935, zz, [0, k * 1.571, 0], 0))])), B("steel", 0.3, 0.03, 0.72, 0.72, 0.92, 0, undefined, 0.005),
    C("steel", 0.19, 0.3, -0.6, 1.1, -0.2, undefined, 1, 26), T("steel", 0.19, 0.009, -0.6, 1.25, -0.2, X90), C("steel", 0.2, 0.02, -0.6, 1.265, -0.2, undefined, 0.9, 26), T("dark", 0.035, 0.008, -0.6, 1.3, -0.2), ...[-1, 1].map((k) => T("steel", 0.04, 0.008, -0.6 + k * 0.2, 1.17, -0.2)), C("dark", 0.15, 0.06, 0.36, 0.975, 0.18, undefined, 1.15, 24), B("dark", 0.03, 0.02, 0.3, 0.36, 1, 0.45, undefined, 0.005), C("steel", 0.12, 0.17, -0.12, 1.03, -0.2, undefined, 1, 22), B("dark", 0.26, 0.02, 0.026, 0.1, 1.08, -0.2, undefined, 0.005),
    B("steel", 1.9, 0.09, 1, 0, 2.05, 0, undefined, 0.01), B("steel", 1.5, 0.3, 0.7, 0, 2.22, -0.08, undefined, 0.02), B("steel", 0.5, 0.7, 0.4, 0, 2.68, -0.16, undefined, 0.01), ...range(5).map((i) => B("dark", 0.3, 0.02, 0.8, -0.68 + i * 0.34, 2.0, 0, [0, 0, 0.25], 0))];
}
/** Mesa de acero de cocina con su balda, tabla, bandejas y cuchillos. */
export function mesaAcero(v: 0 | 1 | boolean): PropPart[] {
  return [B("steel", 2, 0.04, 0.8, 0, 0.9, 0, undefined, 0.01), B("steel", 1.9, 0.025, 0.7, 0, 0.26, 0, undefined, 0), ...[-0.93, 0.93].flatMap((x) => [-0.33, 0.33].flatMap((zz) => [C("steel", 0.022, 0.88, x, 0.45, zz, undefined, 1, 12), C("dark", 0.03, 0.03, x, 0.015, zz, undefined, 1, 12)])),
    ...(v ? [B("dark", 0.6, 0.02, 0.46, -0.5, 0.925, 0, undefined, 0), B("steel", 0.66, 0.03, 0.5, -0.5, 0.92, 0, undefined, 0.01), C("steel", 0.02, 0.32, -0.5, 1.07, -0.3, undefined, 1, 12), T("steel", 0.07, 0.014, -0.5, 1.23, -0.23, [0, 1.571, 0])] : [B("wood", 0.5, 0.035, 0.34, -0.5, 0.937, 0.06, [0, 0.1, 0], 0.01), B("steel", 0.22, 0.004, 0.045, -0.46, 0.958, 0.06, [0, 0.5, 0], 0), B("dark", 0.12, 0.02, 0.028, -0.61, 0.962, 0.145, [0, 0.5, 0], 0.005)]),
    ...range(5).map((i) => B("steel", 0.46, 0.012, 0.34, 0.35 + (i % 2) * 0.012, 0.935 + i * 0.03, -0.1, [0, 0.03 * i, 0], 0)), ...range(6).map((i) => C("white", 0.12, 0.012, 0.75, 0.93 + i * 0.014, 0.16, undefined, 1.08, 22)), ...[-0.6, -0.1].map((x) => C("steel", 0.17, 0.24, x, 0.4, 0, undefined, 1, 22)), B("blue", 0.5, 0.26, 0.36, 0.55, 0.41, 0, undefined, 0.02), B("dark", 0.44, 0.02, 0.3, 0.55, 0.54, 0, undefined, 0)];
}
/** Nevera industrial de dos puertas. */
export function nevera(): PropPart[] {
  return [B("steel", 1.36, 1.86, 0.78, 0, 1.07, 0, undefined, 0.015), B("dark", 1.3, 0.08, 0.7, 0, 0.1, 0, undefined, 0), ...[-0.6, 0.6].flatMap((x) => [-0.3, 0.3].map((zz) => C("dark", 0.045, 0.05, x, 0.045, zz, Z90, 1, 14))), ...[-0.335, 0.335].flatMap((x) => [B("rubber", 0.64, 1.5, 0.012, x, 0.93, 0.395, undefined, 0), B("steel", 0.625, 1.48, 0.045, x, 0.93, 0.42, undefined, 0.012), B("dark", 0.035, 0.42, 0.035, x * 0.24, 1.02, 0.46, undefined, 0.008), ...[0.32, 1.54].map((y) => B("steel", 0.05, 0.08, 0.03, x * 1.85, y, 0.44, undefined, 0.005))]),
    B("dark", 1.3, 0.2, 0.02, 0, 1.83, 0.395, undefined, 0.005), ...range(9).map((i) => B("steel", 0.5, 0.008, 0.012, -0.32, 1.755 + i * 0.018, 0.41, undefined, 0)), B("green", 0.12, 0.05, 0.008, 0.3, 1.84, 0.41, undefined, 0), B("white", 0.2, 0.28, 0.004, 0.36, 1.32, 0.445, [0, 0, 0.03], 0), B("red", 0.04, 0.04, 0.012, 0.36, 1.44, 0.45, undefined, 0.005)];
}
/** Lavadora industrial de ojo de buey. */
export function lavadora(): PropPart[] {
  return [B("dark", 0.98, 0.14, 0.96, 0, 0.07, 0, undefined, 0.01), B("white", 0.96, 1.36, 0.92, 0, 0.82, 0, undefined, 0.025), B("steel", 0.9, 0.9, 0.012, 0, 0.68, 0.465, undefined, 0.01), T("steel", 0.3, 0.035, 0, 0.7, 0.49), T("rubber", 0.255, 0.022, 0, 0.7, 0.5), C("glass", 0.25, 0.03, 0, 0.7, 0.5, X90, 0.9, 32), C("dark", 0.235, 0.01, 0, 0.7, 0.474, X90, 1, 32), B("steel", 0.05, 0.16, 0.05, -0.34, 0.7, 0.5, undefined, 0.01), B("dark", 0.035, 0.13, 0.04, 0.335, 0.7, 0.525, undefined, 0.01),
    B("dark", 0.9, 0.2, 0.012, 0, 1.33, 0.465, undefined, 0.005), C("steel", 0.045, 0.035, -0.28, 1.33, 0.485, X90, 0.85, 20), ...range(4).map((i) => C(i === 3 ? "red" : "white", 0.018, 0.02, -0.02 + i * 0.09, 1.33, 0.48, X90, 1, 12)), B("green", 0.03, 0.015, 0.008, 0.36, 1.36, 0.473, undefined, 0), W("rubber", 0.03, [0.3, 1.2, -0.46], [0.32, 1.5, -0.55], [0.3, 1.75, -0.5], [0.3, 2.1, -0.52])];
}
/** Ducha entre mamparas, contra la pared. */
export function ducha(): PropPart[] {
  return [...[-0.55, 0.55].flatMap((x) => [B("white", 0.04, 1.65, 1.2, x, 1.05, 0, undefined, 0.005), C("steel", 0.022, 2.05, x, 1.025, 0.6, undefined, 1, 12), C("steel", 0.04, 0.02, x, 0.01, 0.6, undefined, 1, 14)]), C("steel", 0.016, 1.14, 0, 2.03, 0.6, Z90, 1, 12), B("white", 1.06, 0.07, 1.16, 0, 0.035, 0, undefined, 0.015), C("steel", 0.06, 0.012, 0, 0.074, 0, undefined, 1, 18),
    C("steel", 0.014, 1.05, 0, 1.6, -0.57, undefined, 1, 12), W("steel", 0.014, [0, 2.1, -0.57], [0, 2.22, -0.5], [0, 2.2, -0.36], [0, 2.12, -0.3]), C("steel", 0.085, 0.05, 0, 2.1, -0.28, [0.35, 0, 0], 0.35, 22), C("steel", 0.045, 0.06, 0, 1.15, -0.55, X90, 1, 18), ...[0, 1].map((k) => B("steel", 0.13, 0.022, 0.022, 0, 1.15, -0.505, [0, 0, k * 1.571], 0.005)), B("steel", 0.22, 0.015, 0.1, 0.3, 1.3, -0.54, undefined, 0), C("blue", 0.028, 0.15, 0.26, 1.385, -0.54, undefined, 0.8, 14),
    ...range(9).map((i) => C(i % 2 ? "blue" : "white", 0.045, 1.5, -0.5 + i * 0.045, 1.24, 0.6 + (i % 2 ? 0.018 : -0.018), undefined, 1, 10))];
}
// ---------- Escombrera (2-8) ----------
/** Escoria ya parada en un hueco de w × h × d (y = 0, la cara de arriba): placas que no casan, bordes caídos y burbujas reventadas. */
export function losaEscoria(w: number, h: number, d: number): PropPart[] {
  const a = azar(Math.round(w * 131 + d * 977) + 5), tono = (): PropRole => (a() < 0.72 ? "concrete" : "dark");
  return [B("concrete", w, h, d, 0, -h / 2, 0, undefined, 0.05),
    // (burbujas reventadas y cantos sueltos: el dibujo de las placas lo pone la piel, en escoria.ts)
    ...range(Math.round(w * d * 0.55)).map(() => { const q = 0.16 + a() * a() * 0.5; return K(tono(), q, 0.05 + q * 0.09, q * (0.7 + a() * 0.5), (a() - 0.5) * (w - 0.5), 0.005, (a() - 0.5) * (d - 0.5), [0, a() * 6, 0]); }),
    // (coladas que se quedaron a medio caer por los costados)
    ...[-1, 1].flatMap((s) => [...range(Math.round(d / 0.7)).map((i) => K(tono(), 0.3, h * (0.35 + a() * 0.6), 0.5 + a() * 0.4, s * (w / 2 - 0.02), -h * (0.25 + a() * 0.25), -d / 2 + (i + 0.5) * 0.7, [0, 0, s * 0.06])), ...range(Math.round(w / 0.7)).map((i) => K(tono(), 0.5 + a() * 0.4, h * (0.35 + a() * 0.6), 0.3, -w / 2 + (i + 0.5) * 0.7, -h * (0.25 + a() * 0.25), s * (d / 2 - 0.02), [s * 0.06, 0, 0]))])];
}
const bogie = (x: number): PropPart[] => [B("dark", 1.5, 0.3, 1.1, x, 0.62, 0, undefined, 0.03), ...[-0.45, 0.45].flatMap((e) => [C("steel", 0.07, 1.7, x + e, 0.36, 0, X90, 1, 12), ...[-0.72, 0.72].flatMap((z) => [C("steel", 0.36, 0.12, x + e, 0.36, z, X90, 1, 26), C("dark", 0.39, 0.05, x + e, 0.36, z - Math.sign(z) * 0.07, X90, 1, 26), C("rust", 0.14, 0.18, x + e, 0.36, z, X90, 0.9, 14)])]), ...[-0.86, 0.86].flatMap((z) => [B("metal", 1.7, 0.2, 0.08, x, 0.5, z, undefined, 0.02), ...[-0.2, 0, 0.2].map((e) => C("dark", 0.05, 0.24, x + e, 0.55, z * 1.04, undefined, 1, 10))])];
/** Vagón de caldero, a lo largo de x: dos carretones, cunas para los muñones y el hueco del medio, por donde cae lo que vuelca. */
export const vagonEscoria = (): PropPart[] => [
  ...[-1, 1].flatMap((s) => [...bogie(s * 2.75), B("yellow", 1.9, 0.34, 1.3, s * 2.75, 0.94, 0, undefined, 0.04), B("yellow", 0.3, 1.15, 0.95, s * 1.98, 1.55, 0, undefined, 0.04), ...[-1, 1].map((z) => B("yellow", 0.34, 0.5, 0.2, s * 1.98, 2.2, z * 0.38, undefined, 0.03)), B("dark", 0.36, 0.1, 0.56, s * 1.98, 1.84, 0, undefined, 0.02),
    B("yellow", 0.12, 1.3, 0.14, s * 2.5, 1.55, 0.4, [0, 0, s * 0.62], 0.01), B("yellow", 0.12, 1.3, 0.14, s * 2.5, 1.55, -0.4, [0, 0, s * 0.62], 0.01), B("dark", 0.62, 0.5, 0.6, s * 2.9, 1.34, 0, undefined, 0.03), C("steel", 0.2, 0.3, s * 2.5, 2.05, 0, Z90, 1, 20), B("steel", 0.3, 0.16, 0.18, s * 3.82, 0.75, 0, undefined, 0.02), T("steel", 0.12, 0.035, s * 4.0, 0.75, 0, X90), B("red", 0.04, 0.2, 0.9, s * 3.72, 0.98, 0, undefined, 0.01)]),
  B("dark", 4.6, 0.26, 0.3, 0, 0.5, 0, undefined, 0.02),
];
/** Cuba de escoria, con el eje de vuelco en y = 0: cono de fundición con nervios, muñones y el borde comido por las coladas. */
export const cubaEscoria = (): PropPart[] => [
  C("rust", 1.05, 2.1, 0, -0.1, 0, undefined, 1.36, 40), C("rust", 0.72, 0.4, 0, -1.3, 0, undefined, 1.42, 32), T("steel", 1.47, 0.1, 0, 0.95, 0, X90), T("dark", 1.29, 0.05, 0, 0.1, 0, X90), C("dark", 1.3, 0.04, 0, 0.94, 0, undefined, 1, 36),
  ...range(12).map((i) => { const w = (i / 12) * 6.2832 + 0.26; return B("dark", 0.1, 1.9, 0.12, Math.sin(w) * 1.26, -0.08, Math.cos(w) * 1.26, [0.17 * Math.cos(w), w, -0.17 * Math.sin(w)], 0.01); }),
  ...[-1, 1].flatMap((s) => [C("steel", 0.17, 0.75, s * 1.68, 0, 0, Z90, 1, 20), C("metal", 0.4, 0.14, s * 1.36, 0, 0, Z90, 1, 24), ...[-0.7, 0.1, 0.8].map((x, i) => K("concrete", 0.24 + i * 0.05, 0.7 + i * 0.25, 0.1, x, 0.55 - i * 0.1, s * Math.sqrt(Math.max(0, 2 - x * x)) * 0.98, [s * -0.17, 0, 0]))]),
];
/** Alto del carril del viaducto y largo de cada tramo. */
export const VIADUCTO = { y: 7.4, l: 10 };
/** Tramo de viaducto del tren de escoria: dos vigas de celosía, traviesas con hueco en medio y un pórtico en cada extremo. */
export const viaducto = (): PropPart[] => { const { y, l } = VIADUCTO, h = 1.1; return [
  ...[-0.72, 0.72].flatMap((z) => [B("steel", l, 0.08, 0.08, 0, y - 0.04, z, undefined, 0), B("rust", l, 0.05, 0.34, 0, y - 0.1, z, undefined, 0)]),
  ...[-1.75, 1.75].flatMap((z) => [B("rust", l, 0.14, 0.26, 0, y - 0.19, z, undefined, 0), B("rust", l, 0.14, 0.26, 0, y - 0.19 - h, z, undefined, 0), ...range(8).flatMap((i) => { const x = -l / 2 + (i + 0.5) * (l / 8); return [B("rust", 0.09, Math.hypot(h, l / 8), 0.1, x, y - 0.19 - h / 2, z, [0, 0, (i % 2 ? 1 : -1) * Math.atan2(l / 8, h)], 0), B("dark", 0.12, h, 0.12, x - l / 16, y - 0.19 - h / 2, z, undefined, 0)]; }), B("yellow", l, 0.05, 0.05, 0, y + 0.95, z * 1.08, undefined, 0), B("yellow", l, 0.04, 0.04, 0, y + 0.5, z * 1.08, undefined, 0), ...range(5).map((i) => B("yellow", 0.05, 1.05, 0.05, -l / 2 + 1 + i * 2, y + 0.42, z * 1.08, undefined, 0))]),
  ...range(10).map((i) => B("dark", 0.2, 0.14, 3.8, -l / 2 + 0.5 + i, y - 0.2, 0, undefined, 0.01)),
  ...[-1, 1].flatMap((s) => [...[-1.75, 1.75].flatMap((z) => [B("concrete", 1, 0.5, 1, s * (l / 2 - 0.5), 0.25, z, undefined, 0.05), B("dark", 0.36, y - 1.8, 0.07, s * (l / 2 - 0.5), y / 2 - 0.65, z, undefined, 0), ...[-0.17, 0.17].map((e) => B("dark", 0.07, y - 1.8, 0.36, s * (l / 2 - 0.5) + e, y / 2 - 0.65, z, undefined, 0))]), B("dark", 0.3, 0.3, 4, s * (l / 2 - 0.5), y - 1.5, 0, undefined, 0.01), B("dark", 0.1, 5.4, 0.1, s * (l / 2 - 0.5), 3.4, 0, [0.62, 0, 0], 0), B("dark", 0.1, 5.4, 0.1, s * (l / 2 - 0.5), 3.4, 0, [-0.62, 0, 0], 0)]),
]; };
/** Lobo: el molde entero de una cuba, volcado y frío. Tapa como una roca. */
export function lobo(v: 0 | 1 | boolean): PropPart[] {
  const a = azar(v ? 733 : 271), t = (): PropRole => (a() < 0.6 ? "dark" : a() < 0.6 ? "concrete" : "rust"); return [C("dark", 1.46, 1.55, 0, 0.77, 0, undefined, 0.74, 22), C("concrete", 1.06, 0.4, 0, 1.68, 0, undefined, 0.5, 18), T("dark", 1.34, 0.06, 0, 0.5, 0, X90), ...range(26).map(() => { const w = a() * 6.3, y = a() * 1.5, r = 1.42 - y * 0.24; return K(t(), 0.3 + a() * 0.4, 0.2 + a() * 0.4, 0.2, Math.sin(w) * r, y + 0.1, Math.cos(w) * r, [0, w, 0]); }), ...range(9).map(() => { const w = a() * 6.3, r = 1.6 + a() * 0.7; return K(t(), 0.2 + a() * 0.35, 0.16 + a() * 0.2, 0.25 + a() * 0.2, Math.sin(w) * r, 0.08, Math.cos(w) * r, [0, a() * 6, 0]); }), ...(v ? [B("dark", 0.5, 1.5, 0.5, 0.5, 1.3, 0.6, [0.4, 0.3, 0.5], 0.05)] : [])];
}
/** Montón de escoria picada de 6 × 5 m y tres de alto, por tongadas. */
export function escombro(v: 0 | 1 | boolean): PropPart[] {
  const a = azar(v ? 8191 : 1733), t = (): PropRole => { const q = a(); return q < 0.55 ? "dark" : q < 0.82 ? "concrete" : "rust"; };
  return [C("dark", 2.75, 1.2, 0, 0.55, 0, undefined, 0.76, 18), C("dark", 2.0, 1.1, v ? 0.35 : -0.3, 1.6, 0.1, undefined, 0.6, 16), C("concrete", 1.15, 0.9, v ? 0.5 : -0.45, 2.45, 0.1, undefined, 0.3, 14), ...range(90).map(() => { const w = a() * 6.2832, y = a() * a() * 2.8, r = (2.75 - y * 0.86) * (0.92 + a() * 0.2), s = 0.22 + a() * a() * 0.75; return K(t(), s, s * (0.5 + a() * 0.5), s * (0.7 + a() * 0.6), Math.sin(w) * r * 1.08 + (v ? 0.12 : -0.1) * y, y + 0.05, Math.cos(w) * r * 0.9, [a() * 0.7, a() * 6.3, a() * 0.7]); })];
}
/** Accionamiento de agujas: cajón con motor, palanca de contrapeso, bielas y el farol de posición. */
export const agujas = (): PropPart[] => [
  B("concrete", 1.9, 0.16, 1.2, 0, 0.08, 0, undefined, 0.02), B("yellow", 1.25, 0.72, 0.74, -0.1, 0.52, -0.05, undefined, 0.05), B("dark", 1.3, 0.05, 0.8, -0.1, 0.9, -0.05, undefined, 0.02), ...bolts(0.33, 0.022, [-0.62, 0.26], [0.42, 0.26], [-0.62, 0.78], [0.42, 0.78]), B("dark", 0.5, 0.36, 0.03, -0.32, 0.52, 0.33, undefined, 0.01), C("steel", 0.05, 0.3, 0.72, 0.62, 0, Z90, 1, 14), C("dark", 0.17, 0.16, 0.8, 0.62, 0, Z90, 1, 20), B("steel", 0.07, 0.95, 0.09, 0.84, 1.02, 0.16, [0.36, 0, 0], 0.02), C("red", 0.05, 0.22, 0.84, 1.52, 0.34, [0.36, 0, 0], 1, 12), C("dark", 0.19, 0.16, 0.84, 0.44, -0.12, Z90, 1, 18),
  C("steel", 0.035, 2.4, 0.1, 0.24, 0.95, X90, 1, 10), C("steel", 0.035, 2.4, -0.4, 0.24, 0.95, X90, 1, 10), C("metal", 0.045, 1.5, -0.62, 1.6, -0.3, undefined, 1, 12), B("dark", 0.34, 0.42, 0.34, -0.62, 2.5, -0.3, undefined, 0.03), C("green", 0.11, 0.03, -0.62, 2.52, -0.12, X90, 1, 18), C("red", 0.11, 0.03, -0.44, 2.52, -0.3, Z90, 1, 18), T("dark", 0.13, 0.02, -0.62, 2.52, -0.1),
];
/** Tolva de techo (y = 0, la boca): embudo de chapa con compuerta de guillotina y su cilindro. */
export const tolva = (): PropPart[] => [...[0, 1, 2, 3].map((i) => { const w = i * Math.PI / 2; return B(i % 2 ? "rust" : "metal", 2.1, 1.25, 0.06, Math.sin(w) * 0.86, 0.86, Math.cos(w) * 0.86, [0.38, w, 0], 0); }), B("dark", 1.5, 0.22, 1.5, 0, 0.18, 0, undefined, 0.02), B("yellow", 1.9, 0.1, 0.2, 0.2, 0.3, 0.86, undefined, 0.01), B("yellow", 1.9, 0.1, 0.2, 0.2, 0.3, -0.86, undefined, 0.01), C("steel", 0.08, 1.1, 1.5, 0.2, 0, Z90, 1, 14), C("metal", 0.13, 0.7, 1.9, 0.2, 0, Z90, 1, 16), ...[-0.8, 0.8].flatMap((x) => [-0.8, 0.8].map((z) => B("dark", 0.08, 1.6, 0.08, x * 1.35, 1.2, z * 1.35, undefined, 0)))];
// ---------- Almacén de bobinas (2-9) ----------
/** Bobina de chapa de 20 toneladas, tumbada con el eje hacia z: vueltas a la vista en las dos caras, flejes, cuñas y etiqueta. Variante 1: la marcada, con banda naranja. */
export function bobinaAcero(v: 0 | 1 | boolean): PropPart[] {
  const r = 1.0, l = 1.7, y = r + 0.13, filos = [0.93, 0.8, 0.735, 0.6, 0.49];
  // (las caras son discos cada vez menores, medio milímetro más afuera: los finos y oscuros son las vueltas mal apretadas)
  return [C("steel", r, l, 0, y, 0, X90, 1, 36), ...[-1, 1].flatMap((s) => [...filos.flatMap((q, i) => [C(v && i === 0 ? "red" : "dark", q, 0.01, 0, y, s * (l / 2 + i * 0.004), X90, 1, 30), C("steel", q - (v && i === 0 ? 0.07 : 0.013), 0.01, 0, y, s * (l / 2 + i * 0.004 + 0.002), X90, 1, 30)]), C("dark", 0.34, 0.03, 0, y, s * (l / 2 + 0.012), X90, 1, 24)]),
    ...(v ? [-0.5, 0, 0.5] : [-0.45, 0.45]).map((z) => C(v ? "red" : "dark", r + 0.012, v ? 0.17 : 0.06, 0, y, z, X90, 1, 36)), ...(v ? [-1, 1].map((s) => B("accent", 0.34, 0.34, 0.02, 0, y, s * (l / 2 + 0.04), undefined, 0)) : [B("paper", 0.3, 0.2, 0.012, 0.42, y + 0.44, l / 2 + 0.024, undefined, 0)]),
    B("steel", 0.05, 0.02, 0.24, 0.32, y + 0.955, 0, [0, 0, -0.32], 0), ...[-1, 1].map((s) => B("wood", 0.34, 0.26, l - 0.2, s * 0.62, 0.13, 0, [0, 0, s * 0.34], 0.02)), B("dark", 1.7, 0.04, 0.16, 0, 0.02, 0.55, undefined, 0), B("dark", 1.7, 0.04, 0.16, 0, 0.02, -0.55, undefined, 0)];
}
/** Poste con botonera: pide la bobina que tiene al lado. */
export const botonera = (): PropPart[] => [B("dark", 0.42, 0.05, 0.42, 0, 0.025, 0, undefined, 0.01), ...bolts(0.12, 0.018), B("yellow", 0.13, 1.1, 0.13, 0, 0.58, -0.02, undefined, 0.01), B("yellow", 0.36, 0.5, 0.18, 0, 1.3, 0, undefined, 0.02), B("dark", 0.3, 0.42, 0.02, 0, 1.3, 0.09, undefined, 0.005), C("steel", 0.062, 0.02, 0, 1.38, 0.105, X90, 1, 18), C("red", 0.05, 0.05, 0, 1.38, 0.12, X90, 0.9, 18), ...[-0.07, 0.07].flatMap((x) => [C("steel", 0.032, 0.016, x, 1.2, 0.105, X90, 1, 14), C(x < 0 ? "accent" : "dark", 0.025, 0.03, x, 1.2, 0.112, X90, 1, 14)]), B("paper", 0.2, 0.05, 0.006, 0, 1.47, 0.103, undefined, 0), C("dark", 0.05, 0.12, 0, 1.6, 0, undefined, 1, 12), C("warm", 0.07, 0.12, 0, 1.7, 0, undefined, 0.8, 14), W("rubber", 0.018, [0.12, 1.06, -0.04], [0.2, 0.7, -0.1], [0.1, 0.3, -0.1], [0.12, 0.04, -0.1])];
// ---------- Horno alto (2-10) ----------
/** El horno alto: crisol, toberas con su anillo de viento, vientre remachado y piquera al rojo mirando al sur. La cuba sigue hacia arriba hasta perderse en el techo. */
export function hornoAlto(): PropPart[] {
  const giro = (n: number, f: (a: number, s: number, c: number) => PropPart[]) => range(n).flatMap((i) => { const a = (i + 0.5) * Math.PI * 2 / n; return f(a, Math.sin(a), Math.cos(a)); });
  return [C("concrete", 4.5, 0.5, 0, 0.25, 0, undefined, 1, 32), C("rust", 3.9, 3.3, 0, 2.1, 0, undefined, 1, 32), C("dark", 4.02, 0.22, 0, 3.8, 0, undefined, 1, 32), C("rust", 4.15, 2.4, 0, 5.1, 0, undefined, 0.9, 32), C("dark", 4.35, 0.26, 0, 6.4, 0, undefined, 1, 32), C("rust", 3.1, 11, 0, 12, 0, undefined, 1.34, 32), ...[8.6, 10.8, 13, 15.2].map((y) => C("dark", 4.2 - (y - 6.4) * 0.1, 0.16, 0, y, 0, undefined, 1, 32)),
    // (placas de refrigeración del crisol, con sus tubos)
    ...giro(20, (a, s, c) => (Math.abs(s) < 0.2 && c > 0 ? [] : [B("metal", 0.98, 2.3, 0.12, s * 3.94, 1.95, c * 3.94, [0, a, 0], 0.01), C("steel", 0.045, 2.5, s * 4.05, 1.95, c * 4.05, undefined, 1, 8)])),
    // Anillo de viento y toberas
    T("dark", 5.1, 0.46, 0, 6.6, 0, X90), ...giro(12, (a, s, c) => [W("dark", 0.2, [s * 5.1, 6.3, c * 5.1], [s * 5.15, 5.2, c * 5.15], [s * 4.6, 4.2, c * 4.6], [s * 4.05, 3.7, c * 4.05]), C("steel", 0.27, 0.12, s * 5.13, 5.5, c * 5.13, undefined, 1, 14), C("warm", 0.09, 0.05, s * 4.34, 3.95, c * 4.34, [Math.PI / 2, 0, -a], 1, 12)]), C("dark", 0.55, 7, 7.2, 7.4, -1.4, [0, 0, 1.2], 1, 18),
    // Pasarela de toberas
    ...giro(24, (a, s, c) => [B("metal", 1.55, 0.06, 1.2, s * 5.5, 7.5, c * 5.5, [0, a, 0], 0), B("yellow", 1.62, 0.05, 0.05, s * 6.1, 8.55, c * 6.1, [0, a, 0], 0), B("yellow", 0.05, 1.05, 0.05, s * 6.1, 8.03, c * 6.1, [0, a, 0], 0)]),
    // Piquera: el agujero por el que sale el caldo, con su marco de ladrillo y la máquina de taponar
    B("concrete", 2.3, 2.3, 0.7, 0, 1.9, 3.85, undefined, 0.05), C("dark", 0.72, 0.3, 0, 2.1, 4.12, X90, 1, 24), C("warm", 0.5, 0.32, 0, 2.1, 4.13, X90, 1, 22), T("steel", 0.72, 0.08, 0, 2.1, 4.27, [0, 0, 0]), B("rust", 1.1, 0.3, 0.7, 0, 1.45, 4.35, [0.3, 0, 0], 0.02), C("yellow", 0.2, 2.6, 2.7, 2.2, 4.1, [0, 0, 1.2], 1, 14), C("dark", 0.3, 2, 3.6, 1.1, 3.9, undefined, 1, 14)];
}
