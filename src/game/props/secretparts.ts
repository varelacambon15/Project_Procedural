// Piezas de la sala secreta, el atajo y los retos (secretplan.ts). Datos puros con las formas del atrezo (shapes.ts).
// Puertas y mecanismos: origen al pie del vano, en la cara de la pared; X a lo largo de ella y +Z hacia la sala. Cada tema
// tiene su puerta, su pista y su mecanismo: no hay dos iguales.
import type { PropKind, PropPart, PropRole } from "./catalog";

type V3 = [number, number, number];
const X90: V3 = [Math.PI / 2, 0, 0], Z90: V3 = [0, 0, Math.PI / 2];
const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, c = 0, rot?: V3, k?: number): PropPart => ({ shape: "box", role, w, h, d, x, y, z, c, rot, k });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: V3, seg = 10, k?: number): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot, seg, k });
const T = (role: PropRole, r: number, r2: number, x: number, y: number, z: number, rot?: V3): PropPart => ({ shape: "torus", role, r, r2, x, y, z, rot });
const W = (role: PropRole, r: number, pts: V3[], seg = 8): PropPart => ({ shape: "tube", role, r, pts, seg, x: 0, y: 0, z: 0 });
const row = <R>(n: number, f: (i: number) => R | R[]): R[] => Array.from({ length: n }, (_, i) => f(i)).flat() as R[];
/** Azar fijo por índice (la misma puerta siempre igual). */
const h1 = (i: number) => { const s = Math.sin(i * 127.1 + 3.7) * 43758.5; return s - Math.floor(s); };
const bolts = (w: number, h: number, x: number, y: number, z: number, r = 0.016) => [-1, 1].flatMap((a) => [-1, 1].map((b) => C("steel", r, 0.016, x + a * (w / 2 - 0.05), y + b * (h / 2 - 0.05), z, X90, 6)));
const louver = (w: number, x: number, y: number, z: number, n: number, gap: number) => row(n, (i) => B("dark", w, 0.02, 0.04, x, y + i * gap, z, 0, [0.55, 0, 0]));
const chevrons = (w: number, x: number, y: number, z: number, n: number, hh = 0.12) => row(n, (i) => B(i % 2 ? "dark" : "yellow", w / n, hh, 0.012, x - w / 2 + (w / n) * (i + 0.5), y, z, 0));

/** Qué hace la pieza móvil del mecanismo al usarlo o dispararle. */
export type TriggerAnim = "pull" | "push" | "turn" | "spin" | "tilt" | "book" | "flip" | "fall" | "burst";
export interface SecretLook {
  /** Hoja (1,7 × 2,5 m), delante del hueco. */ leaf: PropPart[];
  /** Cerco y pistas fijas: roces en el suelo, juntas. */ frame: PropPart[];
  /** Mecanismo en la pared, en su propio origen (a `y` m de alto). */ trigger: PropPart[]; y: number;
  /** Parte que se mueve y su eje. */ move: PropPart[]; at: V3; anim: TriggerAnim;
  /** Del mecanismo a la puerta: canalización o cadena que delata que van juntos (x = 0 en el mecanismo, `L` hasta el cerco). */ link: (L: number) => PropPart[];
  /** Escondite: lo que hay dentro junto a las paredes laterales. */ inside: readonly [PropKind, PropKind];
  /** Luz que se cuela por las juntas. */ glow: number;
}
const leafBase = (role: PropRole, z = -0.13, c = 0.02) => B(role, 1.68, 2.48, 0.14, 0, 1.25, z, c);
/** Cerco: jambas y dintel finos, en el tono del tema. */
const cerco = (role: PropRole, z = -0.02): PropPart[] => [...[-1, 1].map((s) => B(role, 0.07, 2.56, 0.1, s * 0.885, 1.28, z, 0.01)), B(role, 1.84, 0.07, 0.1, 0, 2.535, z, 0.01)];
/** Roces en el suelo: marcas rectas (corredera) o en arco (batiente). */
const scrape = (dx: number): PropPart[] => row(5, (i) => B("dark", 0.5 + h1(i) * 0.7, 0.004, 0.018, dx * (0.5 + h1(i + 9) * 0.9), 0.006, 0.05 + i * 0.06, 0));
const arc = (n = 9): PropPart[] => [1.05, 1.32, 1.5].flatMap((r, k) => row(n, (i) => { const a = 0.12 + (i / n) * 1.25; return B("dark", 0.02, 0.004, (r * 1.25) / n + 0.02, -0.85 + Math.cos(a) * r, 0.006 + k * 0.001, Math.sin(a) * r, 0, [0, -a, 0]); }));
const conduit = (role: PropRole, r: number, y = 0): ((L: number) => PropPart[]) => (L) => [W(role, r, [[0, y - 0.24, 0.04], [0, y - 0.42, 0.05], [Math.sign(L) * 0.14, y - 0.5, 0.05], [L * 0.6, y - 0.5, 0.05], [L, y - 0.5, 0.02]]), ...[0.35, 0.75].map((k) => B("steel", 0.05, r * 2 + 0.05, 0.05, L * k, y - 0.5, 0.045, 0.006))];

export const SECRET_LOOKS: Record<string, SecretLook> = {
  // Centro de datos: un armario de servidores que no zumba; el servidor del piloto ámbar está medio sacado
  datacore: {
    leaf: [leafBase("dark"), ...[-0.56, 0, 0.56].flatMap((x, k) => [B("metal", 0.03, 2.4, 0.05, x - 0.265, 1.25, -0.05, 0.004), B("metal", 0.03, 2.4, 0.05, x + 0.265, 1.25, -0.05, 0.004), ...row(11, (i) => { const y = 0.2 + i * 0.21, s = k * 11 + i; return [B(h1(s) > 0.3 ? "metal" : "steel", 0.49, 0.17, 0.05, x, y, -0.055, 0.008), B("dark", 0.2, 0.09, 0.012, x + 0.1, y, -0.028, 0), B(h1(s + 50) > 0.8 ? "warm" : h1(s + 50) > 0.4 ? "green" : "accent", 0.025, 0.02, 0.012, x - 0.18, y + 0.03, -0.026, 0), B("steel", 0.03, 0.12, 0.03, x - 0.225, y, -0.02, 0)]; })])],
    frame: [...cerco("metal"), ...scrape(-1)],
    trigger: [B("dark", 0.62, 0.74, 0.12, 0, 0, 0.06, 0.02), ...[-0.22, 0.22].map((y) => B("metal", 0.52, 0.16, 0.04, 0, y, 0.13, 0.01)), ...[-0.22, 0.22].flatMap((y) => [B("green", 0.03, 0.02, 0.01, -0.2, y, 0.155), B("dark", 0.24, 0.08, 0.01, 0.08, y, 0.153)]), ...bolts(0.62, 0.74, 0, 0, 0.125)], y: 1.25,
    move: [B("steel", 0.52, 0.17, 0.2, 0, 0, 0, 0.012), B("tint", 0.44, 0.018, 0.012, 0, -0.066, 0.102), B("yellow", 0.05, 0.05, 0.012, 0.2, 0.04, 0.102), ...[-0.12, 0.12].map((x) => C("dark", 0.014, 0.08, x, 0, 0.14, X90, 8)), C("red", 0.02, 0.3, 0, 0, 0.18, Z90, 10)], at: [0, 0, 0.09], anim: "pull",
    link: conduit("rubber", 0.03), inside: ["server", "terminal"], glow: 0x8fd8ff,
  },
  // Fundición: plancha remachada sobre guías; la válvula de presión de al lado silba
  foundry: {
    leaf: [leafBase("rust"), ...[0.12, 0.85, 1.6, 2.38].map((y) => B("dark", 1.6, 0.13, 0.05, 0, y, -0.045, 0.012)), ...[-0.5, 0.5].map((x) => B("metal", 0.6, 0.56, 0.03, x * 0.8, 1.22, -0.05, 0.02)), ...row(28, (i) => C("steel", 0.022, 0.02, -0.72 + (i % 7) * 0.24, [0.12, 0.85, 1.6, 2.38][Math.floor(i / 7)], -0.014, X90, 6)), ...chevrons(1.5, 0, 0.32, -0.05, 10, 0.14), T("dark", 0.09, 0.02, 0, 2.05, -0.03), B("red", 0.4, 0.2, 0.012, 0, 1.92, -0.05)],
    frame: [...cerco("dark"), ...[-1, 1].map((s) => B("steel", 0.05, 2.5, 0.05, s * 0.86, 1.25, 0.05, 0.008)), ...row(6, (i) => B("dark", 0.14 + h1(i) * 0.2, 0.004, 0.1, -0.7 + i * 0.27, 0.005, 0.06 + h1(i + 4) * 0.08))],
    trigger: [C("pipe", 0.09, 1.15, 0, -0.68, 0.14, undefined, 14), C("pipe", 0.09, 0.9, 0, 0.72, 0.14, undefined, 14), C("red", 0.16, 0.36, 0, 0, 0.14, undefined, 16), C("steel", 0.18, 0.04, 0, -0.2, 0.14, undefined, 14), C("steel", 0.18, 0.04, 0, 0.2, 0.14, undefined, 14), ...row(6, (i) => { const a = (i / 6) * 6.283; return [-0.2, 0.2].map((y) => C("dark", 0.02, 0.07, Math.sin(a) * 0.145, y, 0.14 + Math.cos(a) * 0.145, undefined, 6)); }), C("dark", 0.1, 0.06, 0.02, 0.42, 0.26, X90, 16), C("white", 0.085, 0.01, 0.02, 0.42, 0.296, X90, 16), B("red", 0.012, 0.075, 0.006, 0.045, 0.44, 0.304, 0, [0, 0, -0.75]), B("steel", 0.3, 0.05, 0.1, 0, 1.0, 0.05, 0.01), B("steel", 0.3, 0.05, 0.1, 0, -0.95, 0.05, 0.01), B("yellow", 0.3, 0.12, 0.01, 0, -0.42, 0.245)], y: 1.3,
    move: [T("yellow", 0.15, 0.022, 0, 0, 0), C("steel", 0.04, 0.05, 0, 0, 0, X90, 10), ...row(3, (i) => C("yellow", 0.013, 0.28, 0, 0, 0, [0, 0, (i * Math.PI) / 3], 6))], at: [0, 0, 0.36], anim: "spin",
    link: (L) => [W("pipe", 0.05, [[0, 0.9, 0.14], [L * 0.3, 1.02, 0.12], [L * 0.8, 1.02, 0.1], [L * 1.1, 1.02, 0.04]]), C("steel", 0.075, 0.04, L * 0.55, 1.02, 0.11, Z90, 12)], inside: ["barrel", "pallet"], glow: 0xffa050,
  },
  // Laberinto: una losa con la junta limpia y sin musgo; a su lado, un sillar hundido
  labyrinth: {
    leaf: [leafBase("concrete", -0.13, 0.03), ...[0.62, 1.24, 1.86].map((y) => B("dark", 1.62, 0.025, 0.01, 0, y, -0.058)), ...[[-0.3, 0.31], [0.35, 0.93], [-0.2, 1.55], [0.3, 2.17]].map(([x, y]) => B("dark", 0.025, 0.6, 0.01, x, y, -0.058)), ...row(7, (i) => B("concrete", 0.14 + h1(i) * 0.3, 0.08 + h1(i + 7) * 0.1, 0.03, -0.62 + h1(i + 3) * 1.24, 0.2 + i * 0.32, -0.055, 0.02)), T("dark", 0.3, 0.018, 0, 1.55, -0.055), T("dark", 0.18, 0.014, 0, 1.55, -0.055), ...row(8, (i) => B("dark", 0.02, 0.1, 0.012, Math.sin(i * 0.785) * 0.24, 1.55 + Math.cos(i * 0.785) * 0.24, -0.055, 0, [0, 0, -i * 0.785]))],
    frame: [...cerco("concrete"), ...row(9, (i) => B("concrete", 0.04 + h1(i) * 0.07, 0.025, 0.05, -0.8 + i * 0.2, 0.013, 0.06 + h1(i + 2) * 0.12, 0.008, [0, h1(i) * 3, 0]))],
    trigger: [...[[0, 0.27, 0.62, 0.1], [0, -0.27, 0.62, 0.1], [-0.26, 0, 0.1, 0.44], [0.26, 0, 0.1, 0.44]].map(([x, y, w, h]) => B("concrete", w, h, 0.12, x, y, 0.05, 0.02)), ...row(4, (i) => B("dark", 0.07, 0.02, 0.01, -0.18 + i * 0.12, 0.27, 0.112)), ...row(4, (i) => B("dark", 0.07, 0.02, 0.01, -0.18 + i * 0.12, -0.27, 0.112))], y: 1.2,
    move: [B("concrete", 0.4, 0.42, 0.1, 0, 0, 0, 0.025), T("dark", 0.12, 0.014, 0, 0, 0.052), C("tint", 0.035, 0.012, 0, 0, 0.052, X90, 10)], at: [0, 0, 0.06], anim: "push",
    link: (L) => row(4, (i) => B("dark", Math.abs(L) / 4 - 0.03, 0.016, 0.01, (L / 4) * (i + 0.5), 0.02 * (i % 2 ? 1 : -1), 0.006, 0, [0, 0, i % 2 ? 0.07 : -0.07])), inside: ["cot", "shelf"], glow: 0xffe2a8,
  },
  // Arena: el portón de un túnel de vestuarios tapado con una valla publicitaria; encima del cartel, una diana
  arena: {
    leaf: [leafBase("wood"), ...row(8, (i) => B("wood", 0.19, 2.44, 0.03, -0.735 + i * 0.21, 1.25, -0.045, 0.006)), ...[0.35, 2.15].map((y) => B("dark", 1.62, 0.12, 0.03, 0, y, -0.02, 0.008)), ...row(8, (i) => [0.35, 2.15].map((y) => C("steel", 0.02, 0.016, -0.735 + i * 0.21, y, -0.002, X90, 6))), B("red", 1.3, 0.62, 0.014, 0, 1.25, -0.022), B("white", 1.18, 0.08, 0.008, 0, 1.43, -0.012), B("white", 0.8, 0.08, 0.008, -0.19, 1.27, -0.012), B("white", 1.0, 0.08, 0.008, -0.09, 1.09, -0.012)],
    frame: [...cerco("red"), ...chevrons(1.7, 0, 2.62, 0.04, 12, 0.1), ...scrape(0.4)],
    trigger: [B("dark", 0.66, 0.66, 0.05, 0, 0, 0.03, 0.02), ...[-1, 1].map((s) => B("steel", 0.05, 0.16, 0.12, s * 0.25, -0.33, 0.09, 0.01)), C("steel", 0.02, 0.6, 0, -0.33, 0.13, Z90, 8), ...bolts(0.66, 0.66, 0, 0, 0.058)], y: 1.85,
    move: [C("white", 0.29, 0.03, 0, 0.3, 0, X90, 24), C("red", 0.225, 0.034, 0, 0.3, 0.001, X90, 22), C("white", 0.155, 0.038, 0, 0.3, 0.002, X90, 20), C("red", 0.085, 0.042, 0, 0.3, 0.003, X90, 16), B("steel", 0.06, 0.3, 0.02, 0, 0.06, -0.02, 0.004)], at: [0, -0.32, 0.13], anim: "tilt",
    link: (L) => [W("rubber", 0.022, [[0, -0.36, 0.05], [0, -0.55, 0.06], [L * 0.5, -0.66, 0.06], [L, -0.5, 0.03]]), B("steel", 0.06, 0.06, 0.05, L * 0.5, -0.65, 0.04, 0.008)], inside: ["locker", "ammocrate"], glow: 0xffd27a,
  },
  // Laboratorio: un módulo sellado con junta de goma por el que se escapa frío; se abre con el volante manual
  biolab: {
    leaf: [leafBase("white"), T("rubber", 0.24, 0.03, 0, 1.75, -0.055), C("glass", 0.22, 0.02, 0, 1.75, -0.055, X90, 20), C("green", 0.2, 0.01, 0, 1.75, -0.062, X90, 20), ...[[0, 2.42, 1.6, 0.05], [0, 0.08, 1.6, 0.05]].map(([x, y, w, h]) => B("rubber", w, h, 0.03, x, y, -0.05, 0.006)), ...[-0.8, 0.8].map((x) => B("rubber", 0.05, 2.36, 0.03, x, 1.25, -0.05, 0.006)), B("steel", 1.1, 0.5, 0.03, 0, 0.72, -0.05, 0.012), ...louver(0.9, 0, 0.56, -0.03, 6, 0.065), ...bolts(1.1, 0.5, 0, 0.72, -0.03), B("yellow", 0.34, 0.2, 0.01, 0.5, 1.28, -0.056), B("dark", 0.26, 0.03, 0.006, 0.5, 1.3, -0.05), B("dark", 0.18, 0.03, 0.006, 0.5, 1.24, -0.05)],
    frame: [...cerco("steel"), ...scrape(-1), ...row(6, (i) => B("white", 0.2 + h1(i) * 0.2, 0.005, 0.12, -0.7 + i * 0.28, 0.007, 0.08 + h1(i + 1) * 0.06))],
    trigger: [B("white", 0.54, 0.62, 0.1, 0, 0, 0.05, 0.03), C("steel", 0.07, 0.08, 0, 0, 0.13, X90, 14), ...bolts(0.54, 0.62, 0, 0, 0.105), B("green", 0.1, 0.03, 0.01, 0, 0.25, 0.103), B("dark", 0.22, 0.04, 0.008, 0, -0.25, 0.103), ...[-1, 1].map((s) => C("pipe", 0.035, 0.7, s * 0.18, 0.62, 0.06, undefined, 10))], y: 1.2,
    move: [T("red", 0.19, 0.022, 0, 0, 0), C("steel", 0.045, 0.05, 0, 0, 0, X90, 10), ...row(3, (i) => C("red", 0.014, 0.36, 0, 0, 0, [0, 0, (i * Math.PI) / 3], 6)), C("dark", 0.028, 0.07, 0.19, 0, 0.035, X90, 8)], at: [0, 0, 0.2], anim: "turn",
    link: conduit("pipe", 0.035), inside: ["plant", "console"], glow: 0xa8ffd8,
  },
  // Archivo: una estantería que no llega al suelo; un libro rojo asoma más que los demás
  archive: {
    leaf: [B("wood", 1.68, 2.48, 0.05, 0, 1.25, -0.3, 0.008), ...[-0.815, 0.815].map((x) => B("wood", 0.05, 2.48, 0.34, x, 1.25, -0.16, 0.01)), ...row(6, (i) => B("wood", 1.62, 0.045, 0.32, 0, 0.09 + i * 0.468, -0.16, 0.008)), ...row(5, (k) => { const out: PropPart[] = []; let x = -0.77; for (let i = 0; x < 0.7 && i < 22; i++) { const s = k * 31 + i, w = 0.04 + h1(s) * 0.05, h = 0.26 + h1(s + 5) * 0.12; if (h1(s + 11) < 0.1) { x += 0.09; continue; } out.push(B((["paper", "red", "blue", "olive", "warm", "cloth"] as const)[Math.floor(h1(s + 2) * 6)], w * 0.92, h, 0.2 + h1(s + 8) * 0.04, x + w / 2, 0.115 + k * 0.468 + h / 2, -0.15, 0, h1(s + 21) > 0.9 ? [0, 0, 0.13] : undefined)); x += w; } return out; })],
    frame: [...cerco("wood"), ...arc()],
    trigger: [B("wood", 0.7, 0.04, 0.24, 0, -0.2, 0.12, 0.008), ...[-0.33, 0.33].map((x) => B("wood", 0.04, 0.48, 0.24, x, 0.02, 0.12, 0.008)), B("wood", 0.7, 0.04, 0.24, 0, 0.25, 0.12, 0.008), ...[-0.26, -0.2, -0.13, -0.07].map((x, i) => B((["olive", "paper", "blue", "warm"] as const)[i], 0.052, 0.31 + (i % 2) * 0.04, 0.18, x, -0.02 + (i % 2) * 0.02, 0.1, 0)), ...[0.1, 0.165, 0.23, 0.285].map((x, i) => B((["cloth", "blue", "paper", "olive"] as const)[i], 0.052, 0.34 - (i % 2) * 0.05, 0.18, x, -(i % 2) * 0.025, 0.1, 0)), C("steel", 0.012, 0.18, 0.02, 0.38, 0.12, [0, 0, 0.6], 6)], y: 1.3,
    move: [B("red", 0.075, 0.36, 0.2, 0, 0.18, 0, 0.008), B("yellow", 0.078, 0.02, 0.202, 0, 0.3, 0), B("yellow", 0.078, 0.02, 0.202, 0, 0.07, 0), B("yellow", 0.03, 0.09, 0.004, 0, 0.19, 0.102)], at: [0.015, -0.18, 0.17], anim: "book",
    link: (L) => [B("wood", Math.abs(L), 0.05, 0.05, L / 2, -0.2, 0.03, 0.008)], inside: ["shelf", "desk"], glow: 0xffc88a,
  },
  // Reactor: blindaje de plomo con el rótulo raspado; el armario de fusibles de al lado aún tiene corriente
  reactor: {
    leaf: [leafBase("metal", -0.14, 0.03), ...[-0.42, 0.42].flatMap((x) => [0.65, 1.85].map((y) => B("steel", 0.72, 1.04, 0.04, x, y, -0.05, 0.03))), ...[-0.42, 0.42].flatMap((x) => [0.65, 1.85].flatMap((y) => bolts(0.72, 1.04, x, y, -0.024, 0.024))), ...chevrons(1.6, 0, 1.25, -0.045, 12, 0.13), C("yellow", 0.2, 0.012, 0, 1.92, -0.02, X90, 20), C("dark", 0.045, 0.016, 0, 1.92, -0.016, X90, 10), ...row(3, (i) => B("dark", 0.1, 0.11, 0.012, Math.sin(i * 2.094) * 0.11, 1.92 + Math.cos(i * 2.094) * 0.11, -0.014, 0, [0, 0, -i * 2.094]))],
    frame: [...cerco("yellow"), ...[-1, 1].map((s) => C("pipe", 0.04, 2.5, s * 0.99, 1.25, 0.05, undefined, 10))],
    trigger: [B("blue", 0.52, 0.78, 0.16, 0, 0, 0.08, 0.025), B("dark", 0.2, 0.42, 0.02, 0.1, 0.02, 0.165, 0.008), B("yellow", 0.13, 0.13, 0.008, -0.14, 0.2, 0.166, 0, [0, 0, Math.PI / 4]), B("dark", 0.024, 0.07, 0.006, -0.14, 0.205, 0.172, 0, [0, 0, -0.3]), ...row(3, (i) => [C("white", 0.022, 0.1, -0.17 + i * 0.035 * 1.4, -0.18, 0.18, undefined, 8), B("warm", 0.03, 0.02, 0.02, -0.17 + i * 0.049, -0.27, 0.17)]), ...bolts(0.52, 0.78, 0, 0, 0.165), ...[-0.12, 0.12].map((x) => C("pipe", 0.03, 0.8, x, 0.78, 0.08, undefined, 8))], y: 1.25,
    move: [C("steel", 0.04, 0.1, 0, 0, 0, Z90, 10), B("steel", 0.04, 0.3, 0.03, 0, 0.15, 0.04, 0.006), C("red", 0.03, 0.18, 0, 0.31, 0.05, Z90, 10)], at: [0.1, 0.02, 0.18], anim: "flip",
    link: conduit("yellow", 0.028, 0.05), inside: ["generator", "barrel"], glow: 0xfff0a0,
  },
  // Azoteas: rejilla de ventilación de un casetón de máquinas; la cierra una caja con un candado oxidado
  skyline: {
    leaf: [leafBase("dark", -0.16), ...[-0.8, 0.8].map((x) => B("steel", 0.08, 2.46, 0.08, x, 1.25, -0.06, 0.01)), ...[0.06, 1.25, 2.44].map((y) => B("steel", 1.6, 0.08, 0.08, 0, y, -0.06, 0.01)), ...louver(1.5, 0, 0.18, -0.06, 14, 0.072), ...louver(1.5, 0, 1.38, -0.06, 14, 0.072), B("yellow", 0.4, 0.22, 0.01, 0.45, 1.25, -0.014), B("dark", 0.28, 0.03, 0.006, 0.45, 1.28, -0.007), B("dark", 0.2, 0.03, 0.006, 0.45, 1.22, -0.007)],
    frame: [...cerco("steel"), ...scrape(1), ...row(3, (i) => B("rust", 0.05, 0.5 - i * 0.1, 0.004, -0.6 + i * 0.5, 2.8 - i * 0.05, 0.004))],
    trigger: [B("metal", 0.44, 0.56, 0.16, 0, 0, 0.08, 0.02), B("steel", 0.38, 0.5, 0.02, 0, 0, 0.17, 0.008), B("rust", 0.2, 0.16, 0.006, -0.06, 0.12, 0.182), B("yellow", 0.12, 0.12, 0.006, 0.08, 0.14, 0.184, 0, [0, 0, Math.PI / 4]), ...[-0.2, 0.2].map((y) => C("steel", 0.02, 0.12, -0.2, y, 0.17, undefined, 8)), B("dark", 0.09, 0.05, 0.03, 0.15, -0.04, 0.185, 0.004), C("rubber", 0.03, 1.2, -0.08, 0.86, 0.07, undefined, 8), C("rubber", 0.03, 1.2, 0.06, 0.86, 0.07, undefined, 8)], y: 1.35,
    move: [B("rust", 0.12, 0.11, 0.05, 0, -0.08, 0, 0.012), T("steel", 0.042, 0.012, 0, -0.005, 0), C("dark", 0.013, 0.01, 0, -0.08, 0.027, X90, 8), B("yellow", 0.03, 0.03, 0.004, 0.035, -0.045, 0.026)], at: [0.15, -0.05, 0.215], anim: "fall",
    link: conduit("rubber", 0.026), inside: ["fieldbed", "ammocrate"], glow: 0xbfe0ff,
  },
  // Nexo: un paño de baldosas que parpadea a destiempo; el nodo que flota delante lo mantiene en pie
  nexus: {
    leaf: [leafBase("dark", -0.14), ...row(24, (i) => { const c = i % 4, r = Math.floor(i / 4), k = h1(i + 40); return [B(k > 0.86 ? "tint" : k > 0.5 ? "metal" : "blue", 0.38, 0.38, 0.05, -0.6 + c * 0.4, 0.24 + r * 0.405, -0.05 + (k - 0.5) * 0.02, 0.02), B("accent", 0.05, 0.012, 0.01, -0.6 + c * 0.4 - 0.13, 0.24 + r * 0.405 - 0.13, -0.018)]; }), ...row(5, (i) => B("tint", 1.6, 0.012, 0.012, 0, 0.445 + i * 0.405, -0.045))],
    frame: [...cerco("blue"), ...[-1, 1].flatMap((s) => row(6, (i) => B("tint", 0.03, 0.14, 0.012, s * 0.96, 0.3 + i * 0.4, 0.008)))],
    trigger: [C("dark", 0.17, 0.05, 0, 0, 0.03, X90, 18), T("metal", 0.17, 0.02, 0, 0, 0.055), C("tint", 0.07, 0.02, 0, 0, 0.06, X90, 14), ...row(3, (i) => { const a = i * 2.094 + 0.5; return W("steel", 0.013, [[Math.sin(a) * 0.15, Math.cos(a) * 0.15, 0.05], [Math.sin(a) * 0.24, Math.cos(a) * 0.24, 0.2], [Math.sin(a) * 0.19, Math.cos(a) * 0.19, 0.33]]); })], y: 1.55,
    move: [{ shape: "box", role: "accent", w: 0.17, h: 0.17, d: 0.17, x: 0, y: 0, z: 0, c: 0.02, rot: [0.6, 0.78, 0] }, T("tint", 0.17, 0.008, 0, 0, 0, [0.5, 0.3, 0]), T("tint", 0.2, 0.006, 0, 0, 0, [1.3, 0, 0.5]), ...row(4, (i) => B("glow", 0.035, 0.035, 0.035, Math.sin(i * 1.57 + 0.4) * 0.18, Math.cos(i * 1.57 + 0.4) * 0.18, 0, 0, [0.5, i, 0]))], at: [0, 0, 0.34], anim: "burst",
    link: (L) => row(7, (i) => B("tint", 0.07, 0.022, 0.01, L * ((i + 0.8) / 7.4), 0, 0.006)), inside: ["terminal", "halfrender"], glow: 0x9ff0ff,
  },
  // Ciudadela: un rastrillo tapiado por dentro; su contrapeso cuelga de una cadena
  citadel: {
    leaf: [leafBase("dark", -0.18), ...row(6, (i) => B("metal", 0.09, 2.46, 0.09, -0.7 + i * 0.28, 1.27, -0.055, 0.02)), ...[0.3, 0.95, 1.6, 2.25].map((y) => B("steel", 1.62, 0.09, 0.05, 0, y, -0.035, 0.012)), ...row(24, (i) => C("dark", 0.024, 0.02, -0.7 + (i % 6) * 0.28, [0.3, 0.95, 1.6, 2.25][Math.floor(i / 6)], -0.004, X90, 6)), ...row(6, (i) => B("metal", 0.07, 0.1, 0.07, -0.7 + i * 0.28, 0.05, -0.055, 0, [0, Math.PI / 4, 0], 0.4))],
    frame: [...cerco("metal"), ...row(6, (i) => B("dark", 0.1, 0.006, 0.1, -0.7 + i * 0.28, 0.006, 0.0)), ...[-1, 1].map((s) => B("steel", 0.16, 0.2, 0.12, s * 0.9, 2.5, 0.03, 0.02))],
    trigger: [B("metal", 0.34, 0.26, 0.2, 0, 0.62, 0.1, 0.03), C("steel", 0.12, 0.09, 0, 0.62, 0.22, X90, 18), C("dark", 0.04, 0.12, 0, 0.62, 0.23, X90, 10), ...bolts(0.34, 0.26, 0, 0.62, 0.205), ...[-0.24, 0.24].map((x) => B("steel", 0.04, 2.1, 0.05, x, -0.7, 0.05, 0.008)), ...row(4, (i) => B("dark", 0.52, 0.03, 0.03, 0, -1.6 + i * 0.5, 0.03))], y: 1.75,
    move: [...row(5, (i) => T("steel", 0.032, 0.01, 0, 0.42 - i * 0.06, 0, i % 2 ? [0, Math.PI / 2, 0] : undefined)), C("dark", 0.13, 0.3, 0, -0.03, 0, undefined, 14), C("yellow", 0.134, 0.06, 0, 0.0, 0, undefined, 14), C("dark", 0.08, 0.07, 0, 0.15, 0, undefined, 12, 0.6), C("steel", 0.1, 0.03, 0, -0.19, 0, undefined, 12)], at: [0, 0, 0.23], anim: "fall",
    link: (L) => row(9, (i) => T("steel", 0.032, 0.01, (L * (i + 1.4)) / 10, 0.74 - 0.05 * Math.sin((i / 8) * Math.PI), 0.2 - i * 0.014, i % 2 ? [Math.PI / 2, 0, 0] : undefined)), inside: ["locker", "ammocrate"], glow: 0xcfe6ff,
  },
};
export const secretLook = (theme: string): SecretLook => SECRET_LOOKS[theme] ?? SECRET_LOOKS.citadel;

/** Placas a los lados del vano: visten el trozo de pared liso y no dejan que la puerta sea lo único que resalta. */
export const flankParts = (): PropPart[] => [B("metal", 0.72, 1.3, 0.03, 0, 1.45, 0.015, 0.01), ...bolts(0.72, 1.3, 0, 1.45, 0.034), B("dark", 0.72, 0.04, 0.05, 0, 0.72, 0.025, 0.008), ...louver(0.5, 0, 1.0, 0.04, 5, 0.06), B("paper", 0.24, 0.14, 0.006, -0.14, 1.85, 0.033), B("dark", 0.16, 0.02, 0.004, -0.14, 1.88, 0.038), B("dark", 0.1, 0.02, 0.004, -0.14, 1.83, 0.038)];

/** Palanca del atajo: caja en la pared (origen en la pared, a la altura de la mano; mira a +Z). La palanca va aparte. */
export const latchParts = (): PropPart[] => [B("dark", 0.46, 0.7, 0.05, 0, 0, 0.025, 0.015), B("yellow", 0.4, 0.62, 0.12, 0, 0, 0.1, 0.025), B("dark", 0.14, 0.42, 0.02, 0.06, 0.02, 0.165, 0.008), ...bolts(0.4, 0.62, 0, 0, 0.162), B("paper", 0.09, 0.2, 0.006, -0.12, 0.1, 0.163), ...row(3, (i) => B("dark", 0.06, 0.012, 0.004, -0.12, 0.15 - i * 0.045, 0.168)), W("rubber", 0.022, [[-0.1, 0.34, 0.08], [-0.1, 0.8, 0.07], [-0.02, 1.4, 0.05], [0, 2.2, 0.04]]), W("rubber", 0.018, [[0.08, 0.34, 0.08], [0.1, 0.9, 0.06], [0.05, 2.2, 0.04]])];

/** Poste del reto: atril con pantalla, aro de color y pulsador. Mira a +Z; 1,25 m. */
export const dareParts = (): PropPart[] => [C("dark", 0.34, 0.06, 0, 0.03, 0, undefined, 18), C("metal", 0.28, 0.05, 0, 0.08, 0, undefined, 18), T("tint", 0.31, 0.012, 0, 0.066, 0, X90), B("metal", 0.2, 0.86, 0.16, 0, 0.52, -0.02, 0.03, undefined, 0.8), B("dark", 0.05, 0.7, 0.02, 0, 0.5, 0.055, 0.006), B("tint", 0.018, 0.6, 0.012, 0, 0.5, 0.066),
  B("dark", 0.62, 0.42, 0.07, 0, 1.12, 0.02, 0.025, [-0.45, 0, 0]), B("screen", 0.52, 0.3, 0.012, 0, 1.135, 0.056, 0, [-0.45, 0, 0]), ...[-1, 1].map((s) => B("steel", 0.04, 0.44, 0.1, s * 0.32, 1.12, 0.02, 0.012, [-0.45, 0, 0])), C("steel", 0.06, 0.03, 0, 0.91, 0.13, [1.12, 0, 0], 14), C("red", 0.045, 0.045, 0, 0.918, 0.14, [1.12, 0, 0], 14),
  W("rubber", 0.016, [[-0.08, 0.9, -0.09], [-0.12, 0.5, -0.16], [-0.1, 0.12, -0.18], [-0.26, 0.05, -0.2]]), W("rubber", 0.016, [[0.08, 0.9, -0.09], [0.13, 0.55, -0.15], [0.08, 0.1, -0.18]]), ...[-1, 1].map((s) => B("yellow", 0.12, 0.03, 0.05, s * 0.27, 0.075, 0.12, 0.006, [0, s * 0.7, 0]))];
/** Blanco del reto: placa hexagonal con cerco (mira a +Z, centro en el origen; 0,62 m). */
export const plateParts = (): PropPart[] => [C("dark", 0.33, 0.05, 0, 0, -0.02, X90, 6), C("steel", 0.29, 0.05, 0, 0, -0.005, X90, 6), C("dark", 0.25, 0.05, 0, 0, 0.004, X90, 6), ...row(6, (i) => C("steel", 0.016, 0.02, Math.sin(i * 1.047) * 0.3, Math.cos(i * 1.047) * 0.3, 0.012, X90, 6)), C("dark", 0.05, 0.12, 0, 0, -0.1, X90, 8), ...[-1, 1].map((s) => B("metal", 0.2, 0.05, 0.03, s * 0.36, 0, -0.03, 0.008))];
