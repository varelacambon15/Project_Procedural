// Diseño detallado de los objetos que se veían más sencillos (inventario en docs/props-detalle-informe.md). Mismo sistema de
// piezas que el catálogo, con chaflanes, tornillería, rejillas, cables y mecanismos. Frente a +Z, suelo en y = 0 y siempre
// dentro de la huella del catálogo (la colocación y la colisión no cambian). Tope: 3.000 triángulos por objeto.
import type { PropKind, PropPart, PropRole } from "./catalog";

export type V3 = [number, number, number];
export const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, rot?: V3, c?: number, k?: number): PropPart => ({ shape: "box", role, w, h, d, x, y, z, rot, c, k });
export const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: V3, k?: number, seg?: number): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot, k, seg });
export const T = (role: PropRole, r: number, r2: number, x: number, y: number, z: number, rot?: V3): PropPart => ({ shape: "torus", role, r, r2, x, y, z, rot });
export const W = (role: PropRole, r: number, ...pts: V3[]): PropPart => ({ shape: "tube", role, r, x: 0, y: 0, z: 0, pts });
export const K = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, rot?: V3): PropPart => ({ shape: "chunk", role, w, h, d, x, y, z, rot });
const L = (role: PropRole, w: number, len: number, drop: number, x: number, y: number, z: number, rot: V3): PropPart => ({ shape: "leaf", role, w, h: len, k: drop, x, y, z, rot });
export const X90: V3 = [Math.PI / 2, 0, 0], Z90: V3 = [0, 0, Math.PI / 2];
export const range = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Tornillos de cabeza hexagonal mirando a +Z. */
export const bolts = (z: number, r: number, ...at: [number, number][]) => at.map(([x, y]) => C("steel", r, 0.014, x, y, z, X90, 1, 6));
/** Rejilla: `n` lamas inclinadas mirando a +Z. */
export const louvre = (role: PropRole, n: number, w: number, x: number, y0: number, dy: number, z: number) => range(n).map((i) => B(role, w, 0.022, 0.016, x, y0 + i * dy, z, [0.5, 0, 0], 0));
/** Gira y desplaza un subconjunto en torno a Y. */
export const put = (parts: PropPart[], dx: number, dy: number, dz: number, ry = 0): PropPart[] => parts.map((p) => {
  const c = Math.cos(ry), s = Math.sin(ry), f = (x: number, y: number, z: number): V3 => [x * c + z * s + dx, y + dy, -x * s + z * c + dz];
  if (p.pts) return { ...p, pts: p.pts.map((a) => f(...a)) };
  const [x, y, z] = f(p.x, p.y, p.z);
  if (!ry) return { ...p, x, y, z };
  // (Euler XYZ: solo se giran en Y piezas sin giro propio o con giro solo en Y)
  return { ...p, x, y, z, rot: [p.rot?.[0] ?? 0, (p.rot?.[1] ?? 0) + ry, p.rot?.[2] ?? 0] };
});

// ---------- Taquilla doble ----------
const lockerDoor = (x: number): PropPart[] => [
  B("blue", 0.425, 1.72, 0.03, x, 1.03, 0.262), B("blue", 0.33, 1.02, 0.014, x, 0.98, 0.28, undefined, 0.006),
  ...louvre("dark", 5, 0.26, x, 1.6, 0.042, 0.281), ...louvre("dark", 4, 0.26, x, 0.27, 0.042, 0.281),
  B("steel", 0.05, 0.19, 0.02, x + (x < 0 ? 0.15 : -0.15), 1.05, 0.292), B("steel", 0.022, 0.1, 0.035, x + (x < 0 ? 0.15 : -0.15), 1.07, 0.306), C("dark", 0.012, 0.012, x + (x < 0 ? 0.15 : -0.15), 0.985, 0.304, X90),
  B("paper", 0.12, 0.05, 0.006, x, 1.52, 0.29, undefined, 0), ...[0.4, 1.03, 1.68].map((y) => C("steel", 0.013, 0.09, x + (x < 0 ? -0.215 : 0.215), y, 0.272)),
];
const lockerShell: PropPart[] = [
  B("dark", 0.9, 0.12, 0.48, 0, 0.06, -0.01), B("blue", 0.03, 1.82, 0.52, -0.445, 1.03, 0), B("blue", 0.03, 1.82, 0.52, 0.445, 1.03, 0), B("blue", 0.03, 1.8, 0.48, 0, 1.03, -0.02), B("dark", 0.88, 1.8, 0.02, 0, 1.03, -0.245),
  B("blue", 0.94, 0.05, 0.56, 0, 1.955, 0), B("blue", 0.92, 0.04, 0.52, 0, 0.14, 0), B("steel", 0.9, 0.02, 0.06, 0, 1.985, 0.2),
];
// ---------- Expendedora ----------
const can = (role: PropRole, x: number, y: number, z: number): PropPart => C(role, 0.034, 0.12, x, y, z, undefined, 0.92, 8);
const vendingParts = (broken: boolean): PropPart[] => {
  const col: PropRole[] = ["red", "white", "blue", "yellow", "olive"], body: PropRole = broken ? "metal" : "red";
  return [
    B(body, 0.05, 1.86, 0.78, -0.45, 1.0, 0), B(body, 0.05, 1.86, 0.78, 0.45, 1.0, 0), B(body, 0.95, 0.06, 0.8, 0, 1.94, 0), B("dark", 0.88, 1.84, 0.03, 0, 1.0, -0.37), B("dark", 0.9, 0.09, 0.72, 0, 0.045, 0),
    B(body, 0.95, 0.22, 0.05, 0, 1.8, 0.385), B(broken ? "dark" : "screen", 0.8, 0.14, 0.012, 0, 1.8, 0.415), B(body, 0.27, 1.42, 0.06, 0.315, 0.98, 0.38), B(body, 0.62, 0.42, 0.06, -0.14, 0.3, 0.38), B("dark", 0.5, 0.2, 0.02, -0.14, 0.33, 0.412), B("steel", 0.46, 0.03, 0.03, -0.14, 0.42, 0.42, [0.3, 0, 0]),
    B("steel", 0.62, 0.03, 0.04, -0.14, 0.53, 0.4), B("steel", 0.62, 0.03, 0.04, -0.14, 1.66, 0.4), B("steel", 0.03, 1.12, 0.04, -0.44, 1.1, 0.4), B("steel", 0.03, 1.12, 0.04, 0.165, 1.1, 0.4),
    ...range(4).flatMap((r) => [B("metal", 0.6, 0.015, 0.42, -0.14, 0.62 + r * 0.26, 0.15, undefined, 0), B("dark", 0.6, 0.03, 0.012, -0.14, 0.635 + r * 0.26, 0.365, undefined, 0), ...range(5).filter((i) => !broken || (i * 7 + r * 3) % 5 < 2).map((i) => can(col[(r + i * (r % 2 ? 1 : 2)) % 5], -0.38 + i * 0.12, 0.69 + r * 0.26, 0.29))]),
    ...(broken ? [B("glass", 0.2, 0.5, 0.01, -0.33, 0.85, 0.385, [0, 0, 0.5], 0), B("glass", 0.16, 0.3, 0.01, 0.06, 1.5, 0.385, [0, 0, -0.4], 0), can("red", 0.1, 0.04, 0.4), W("rubber", 0.012, [0.3, 0.9, 0.41], [0.36, 0.7, 0.42], [0.28, 0.55, 0.41])] : [B("glass", 0.58, 1.1, 0.01, -0.14, 1.1, 0.395, undefined, 0), B("glow", 0.56, 0.02, 0.02, -0.14, 1.635, 0.33, undefined, 0)]),
    B(broken ? "dark" : "screen", 0.18, 0.09, 0.01, 0.315, 1.5, 0.415), ...range(12).map((i) => B("steel", 0.035, 0.03, 0.014, 0.265 + (i % 3) * 0.05, 1.38 - Math.floor(i / 3) * 0.045, 0.416, undefined, 0)),
    B("dark", 0.14, 0.05, 0.012, 0.315, 1.12, 0.414), B("steel", 0.05, 0.09, 0.02, 0.315, 1.0, 0.416), B("dark", 0.006, 0.05, 0.022, 0.315, 1.0, 0.418, undefined, 0), B("paper", 0.15, 0.2, 0.006, 0.315, 0.78, 0.412, undefined, 0), C("steel", 0.022, 0.02, 0.41, 1.2, 0.414, X90),
    ...range(6).map((i) => B("dark", 0.012, 0.025, 0.4, 0.476, 0.3 + i * 0.05, -0.05, undefined, 0)), ...bolts(0.418, 0.009, [-0.42, 1.87], [0.42, 1.87], [-0.42, 0.12], [0.42, 0.12]),
  ];
};
// ---------- Consola de control ----------
const monitor = (on: boolean, w: number, h: number): PropPart[] => [B("dark", w, h, 0.05, 0, 0, 0), B(on ? "screen" : "dark", w - 0.05, h - 0.06, 0.008, 0, 0.008, 0.028, undefined, 0), B("dark", w * 0.6, h * 0.55, 0.05, 0, 0, -0.045), C(on ? "accent" : "dark", 0.006, 0.01, w / 2 - 0.04, -h / 2 + 0.014, 0.028, X90)];
const consoleParts = (on: boolean): PropPart[] => [
  ...[-0.62, 0.62].flatMap((x) => [B("metal", 0.2, 0.72, 0.62, x, 0.42, -0.02), B("dark", 0.22, 0.07, 0.68, x, 0.035, -0.02), ...louvre("dark", 5, 0.13, x, 0.25, 0.045, 0.297), ...bolts(0.293, 0.009, [x - 0.075, 0.74], [x + 0.075, 0.74], [x - 0.075, 0.13], [x + 0.075, 0.13])]),
  B("dark", 1.06, 0.6, 0.04, 0, 0.42, -0.22), B("dark", 1.5, 0.08, 0.66, 0, 0.8, 0), B("metal", 1.54, 0.05, 0.5, 0, 0.9, 0.13, [0.22, 0, 0]), B("rubber", 1.54, 0.03, 0.04, 0, 0.835, 0.385), B("metal", 1.5, 0.24, 0.16, 0, 0.95, -0.24),
  ...range(24).map((i) => B((i * 5) % 7 === 0 && on ? "accent" : (i * 3) % 11 === 0 ? "red" : "dark", 0.035, 0.018, 0.028, -0.68 + (i % 8) * 0.055, 0.945 - Math.floor(i / 8) * 0.012, 0.05 + Math.floor(i / 8) * 0.055, [0.22, 0, 0], 0)),
  B("dark", 0.44, 0.02, 0.17, 0.02, 0.93, 0.13, [0.22, 0, 0]), ...range(30).map((i) => B("rubber", 0.034, 0.012, 0.034, -0.16 + (i % 10) * 0.04, 0.954 - Math.floor(i / 10) * 0.0095, 0.085 + Math.floor(i / 10) * 0.043, [0.22, 0, 0], 0)),
  ...range(5).flatMap((i) => [B("dark", 0.012, 0.008, 0.2, 0.36 + i * 0.06, 0.928, 0.13, [0.22, 0, 0], 0), B("steel", 0.03, 0.024, 0.02, 0.36 + i * 0.06, 0.952 - i * 0.006, 0.07 + ((i * 3) % 5) * 0.03, [0.22, 0, 0], 0)]), C("red", 0.028, 0.03, 0.7, 0.935, 0.13, [0.22, 0, 0]), T("yellow", 0.036, 0.007, 0.7, 0.93, 0.13, [Math.PI / 2 + 0.22, 0, 0]),
  C("steel", 0.028, 0.5, 0, 1.28, -0.27), B("steel", 1.3, 0.04, 0.04, 0, 1.42, -0.25), ...[-0.36, 0.36].flatMap((x, i) => put(monitor(on || i === 1, 0.66, 0.42), x, 1.42, -0.14, x < 0 ? 0.2 : -0.2)), ...range(3).map((i) => C(on ? "accent" : "dark", 0.014, 0.012, -0.5 + i * 0.06, 0.98, -0.157, X90)), B("paper", 0.09, 0.09, 0.004, 0.32, 0.98, -0.157, undefined, 0),
  W("rubber", 0.013, [-0.2, 1.35, -0.2], [-0.12, 1.15, -0.3], [-0.05, 1.05, -0.31]), W("rubber", 0.013, [0.25, 1.35, -0.2], [0.14, 1.12, -0.32], [0.04, 1.05, -0.31]), W("rubber", 0.022, [0.4, 0.75, -0.26], [0.42, 0.35, -0.33], [0.5, 0.03, -0.36], [0.72, 0.025, -0.4]),
  ...(on ? [] : [B("dark", 0.36, 0.02, 0.16, 0.05, 0.02, 0.32, [0, 0.3, 0]), W("rubber", 0.01, [-0.3, 0.75, 0.2], [-0.26, 0.5, 0.33], [-0.34, 0.32, 0.3])]),
];
// ---------- Terminal de pie ----------
const terminalParts = (on: boolean): PropPart[] => [
  B("dark", 0.62, 0.05, 0.52, 0, 0.025, 0), ...[[-0.26, 0.21], [0.26, 0.21], [-0.26, -0.21], [0.26, -0.21]].map(([x, z]) => C("steel", 0.018, 0.02, x, 0.058, z, undefined, 1, 6)), B("metal", 0.4, 0.84, 0.3, 0, 0.47, -0.04, undefined, 0.02, 0.86), B("dark", 0.26, 0.4, 0.02, 0, 0.5, 0.112, [-0.025, 0, 0]), ...louvre("steel", 6, 0.2, 0, 0.36, 0.05, 0.125), ...bolts(0.124, 0.008, [-0.105, 0.67], [0.105, 0.67], [-0.105, 0.33], [0.105, 0.33]),
  B("metal", 0.84, 0.06, 0.46, 0, 0.92, 0.06, [0.14, 0, 0]), B("dark", 0.46, 0.018, 0.2, -0.12, 0.955, 0.12, [0.14, 0, 0]), ...range(33).map((i) => B("rubber", 0.032, 0.014, 0.036, -0.32 + (i % 11) * 0.04, 0.976 - Math.floor(i / 11) * 0.0065, 0.07 + Math.floor(i / 11) * 0.046, [0.14, 0, 0], 0)), B("steel", 0.15, 0.03, 0.13, 0.27, 0.955, 0.13, [0.14, 0, 0]), B(on ? "accent" : "dark", 0.1, 0.006, 0.012, 0.27, 0.975, 0.1, [0.14, 0, 0], 0),
  B("dark", 0.8, 0.52, 0.09, 0, 1.23, -0.05, [-0.2, 0, 0]), B(on ? "screen" : "dark", 0.7, 0.42, 0.01, 0, 1.24, 0.002, [-0.2, 0, 0], 0), B("dark", 0.84, 0.03, 0.17, 0, 1.485, -0.06, [-0.1, 0, 0]), ...[-0.4, 0.4].map((x) => B("dark", 0.03, 0.5, 0.15, x, 1.23, -0.03, [-0.2, 0, 0])), B("metal", 0.5, 0.3, 0.1, 0, 1.2, -0.14, [-0.2, 0, 0]), ...range(3).map((i) => C(i === 0 && on ? "accent" : "dark", 0.008, 0.012, 0.28 + i * 0.03, 1.0, 0.055, X90)),
  W("rubber", 0.02, [0.14, 1.12, -0.18], [0.2, 0.85, -0.26], [0.18, 0.4, -0.24], [0.24, 0.05, -0.28]), W("steel", 0.016, [-0.14, 1.1, -0.18], [-0.16, 0.7, -0.22], [-0.16, 0.05, -0.23]), ...[0.3, 0.62].map((y) => B("steel", 0.07, 0.025, 0.03, -0.16, y, -0.215)),
  ...(on ? [] : [B("paper", 0.2, 0.15, 0.004, 0.14, 1.26, 0.012, [-0.2, 0, 0.1], 0), B("glass", 0.16, 0.12, 0.004, -0.2, 1.17, 0.018, [-0.2, 0, 0.5], 0)]),
];
// ---------- Bidón ----------
const drum = (role: PropRole): PropPart[] => [
  C(role, 0.285, 0.86, 0, 0.44, 0, undefined, 1, 20), ...[0.02, 0.31, 0.58, 0.87].map((y, i) => T(i % 3 ? role : "steel", 0.287, i % 3 ? 0.014 : 0.017, 0, y, 0, X90)), C("dark", 0.268, 0.012, 0, 0.868, 0, undefined, 1, 20), C("steel", 0.04, 0.03, 0.15, 0.885, 0.06), C("steel", 0.022, 0.026, -0.16, 0.883, -0.05), B("steel", 0.06, 0.012, 0.014, 0.15, 0.905, 0.06, [0, 0.6, 0], 0),
  B("paper", 0.24, 0.17, 0.012, 0, 0.45, 0.283, undefined, 0), B("yellow", 0.1, 0.1, 0.012, 0, 0.72, 0.284, [0, 0, 0.785], 0), B("dark", 0.018, 0.045, 0.014, 0, 0.73, 0.286, undefined, 0),
];
// ---------- Palé y cajas ----------
const europallet = (broken: boolean): PropPart[] => [
  ...[-0.46, 0, 0.46].flatMap((z) => [B("wood", 1.22, 0.022, 0.11, 0, 0.011, z), B("wood", 1.22, 0.022, 0.11, 0, 0.122, z), ...[-0.54, 0, 0.54].map((x) => B("wood", 0.13, 0.09, 0.11, x, 0.066, z))]),
  ...range(7).filter((i) => !broken || i !== 4).map((i) => B("wood", 0.115, 0.022, 1.04, -0.55 + i * 0.183, 0.144, 0, broken && i === 2 ? [0, 0.08, 0] : undefined)), ...(broken ? [B("wood", 0.115, 0.022, 0.5, 0.2, 0.16, 0.28, [0.1, 0.7, 0.12])] : []),
];
export const woodCrate = (w: number, h: number, d: number): PropPart[] => [
  B("wood", w - 0.04, h - 0.02, d - 0.04, 0, h / 2, 0, undefined, 0), ...[-1, 1].flatMap((s) => [
    ...[0.045, h - 0.045].map((y) => B("wood", w, 0.08, 0.024, 0, y, s * (d / 2 - 0.012))), ...[-1, 1].map((t) => B("wood", 0.07, h - 0.17, 0.024, t * (w / 2 - 0.035), h / 2, s * (d / 2 - 0.012))), B("wood", 0.06, Math.hypot(w - 0.14, h - 0.17) - 0.05, 0.02, 0, h / 2, s * (d / 2 - 0.013), [0, 0, s * Math.atan2(w - 0.14, h - 0.17)]),
    ...[0.045, h - 0.045].map((y) => B("wood", 0.024, 0.08, d - 0.05, s * (w / 2 - 0.012), y, 0)), ...[-1, 1].flatMap((t) => [0.03, h - 0.03].map((y) => B("steel", 0.05, 0.05, 0.01, t * (w / 2 - 0.028), y, s * (d / 2 + 0.002), undefined, 0))) ]),
  B("paper", w * 0.32, h * 0.22, 0.004, -w * 0.18, h * 0.66, d / 2 - 0.018, undefined, 0),
];
export const carton = (w: number, h: number, d: number): PropPart[] => [B("warm", w, h, d, 0, h / 2, 0, undefined, 0.008), B("paper", 0.05, 0.003, d + 0.004, 0, h + 0.001, 0, undefined, 0), B("paper", 0.05, h * 0.3, 0.003, 0, h * 0.86, d / 2 + 0.001, undefined, 0), B("paper", w * 0.3, h * 0.25, 0.003, w * 0.24, h * 0.35, d / 2 + 0.001, undefined, 0)];
// ---------- Caja de munición ----------
const ammoBody: PropPart[] = [
  B("olive", 0.8, 0.27, 0.46, 0, 0.175, 0), ...[-0.3, 0.3].map((x) => B("olive", 0.06, 0.05, 0.48, x, 0.025, 0)), ...[-0.27, 0.27].flatMap((x) => [B("olive", 0.055, 0.27, 0.018, x, 0.175, 0.236), B("olive", 0.055, 0.27, 0.018, x, 0.175, -0.236)]), ...[-1, 1].flatMap((s) => [B("olive", 0.03, 0.05, 0.34, s * 0.41, 0.24, 0), W("cloth", 0.013, [s * 0.42, 0.23, -0.11], [s * 0.44, 0.15, -0.06], [s * 0.44, 0.15, 0.06], [s * 0.42, 0.23, 0.11])]),
  ...[-1, 1].flatMap((x) => [-1, 1].map((z) => B("steel", 0.05, 0.28, 0.05, x * 0.38, 0.175, z * 0.21, undefined, 0.004))), B("paper", 0.26, 0.1, 0.004, 0, 0.18, 0.233, undefined, 0), B("yellow", 0.26, 0.018, 0.005, 0, 0.105, 0.233, undefined, 0),
];
const latch = (x: number): PropPart[] => [B("steel", 0.045, 0.06, 0.012, x, 0.27, 0.25), B("steel", 0.03, 0.055, 0.012, x, 0.33, 0.252), C("steel", 0.008, 0.05, x, 0.3, 0.26, Z90)];
const lid: PropPart[] = [B("olive", 0.84, 0.05, 0.5, 0, 0.025, 0), ...[-0.27, 0.27].map((x) => B("olive", 0.055, 0.02, 0.5, x, 0.058, 0)), B("paper", 0.2, 0.004, 0.14, 0, 0.052, 0.04, undefined, 0)];
// ---------- Generador ----------
const generatorParts = (on: boolean): PropPart[] => [
  ...[-0.48, 0.48].flatMap((z) => [W("yellow", 0.026, [-0.68, 0.05, z], [-0.7, 0.45, z], [-0.68, 0.92, z], [0, 0.94, z], [0.68, 0.92, z], [0.7, 0.45, z], [0.68, 0.05, z]), B("dark", 1.44, 0.06, 0.08, 0, 0.05, z)]), ...[-0.68, 0.68].flatMap((x) => [C("yellow", 0.022, 0.94, x, 0.92, 0, X90), C("yellow", 0.022, 0.94, x, 0.12, 0, X90), ...[-0.48, 0.48].map((z) => C("rubber", 0.05, 0.05, x, 0.02, z))]),
  B("dark", 0.5, 0.46, 0.46, -0.3, 0.36, 0), ...range(7).map((i) => B("metal", 0.54, 0.018, 0.5, -0.3, 0.2 + i * 0.05, 0, undefined, 0)), B("metal", 0.3, 0.16, 0.34, -0.3, 0.65, 0), ...range(4).map((i) => C("steel", 0.014, 0.03, -0.4 + (i % 2) * 0.2, 0.74, i < 2 ? -0.12 : 0.12, undefined, 1, 6)),
  C("metal", 0.21, 0.5, 0.2, 0.36, 0, Z90), ...range(5).map((i) => C("dark", 0.222, 0.016, 0.03 + i * 0.085, 0.36, 0, Z90, 1, 14)), C("dark", 0.19, 0.05, 0.48, 0.36, 0, Z90), T("steel", 0.12, 0.008, 0.507, 0.36, 0, [0, Math.PI / 2, 0]),
  B("red", 0.72, 0.17, 0.62, 0.2, 0.79, -0.08, undefined, 0.04), C("dark", 0.05, 0.035, 0.42, 0.89, -0.1), B("yellow", 0.3, 0.006, 0.12, 0.12, 0.878, -0.1, undefined, 0),
  C("rust", 0.075, 0.42, -0.3, 0.84, -0.26, Z90), C("rust", 0.028, 0.22, -0.46, 0.99, -0.26), W("rust", 0.026, [-0.3, 0.6, -0.2], [-0.22, 0.7, -0.32], [-0.12, 0.84, -0.26]), C("dark", 0.036, 0.012, -0.46, 1.105, -0.26, [0, 0, 0.35]),
  B("metal", 0.46, 0.34, 0.1, 0.36, 0.52, 0.42), B("dark", 0.42, 0.3, 0.01, 0.36, 0.52, 0.472), ...[-0.12, 0, 0.12].flatMap((x, i) => [T("steel", 0.04, 0.007, 0.36 + x, 0.6, 0.478), C(on ? "screen" : "paper", 0.037, 0.006, 0.36 + x, 0.6, 0.477, X90, 1, 12), B("red", 0.004, 0.03, 0.004, 0.36 + x, 0.61, 0.483, [0, 0, 0.7 - i * 0.6], 0)]), ...[-0.13, -0.03].map((x) => C("dark", 0.035, 0.03, 0.36 + x, 0.45, 0.48, X90)), C("red", 0.022, 0.03, 0.44, 0.45, 0.485, X90), B(on ? "accent" : "dark", 0.03, 0.03, 0.01, 0.51, 0.45, 0.48, undefined, 0), ...bolts(0.478, 0.008, [0.17, 0.66], [0.55, 0.66], [0.17, 0.38], [0.55, 0.38]),
  C("dark", 0.11, 0.09, -0.3, 0.42, 0.29, X90), C("steel", 0.05, 0.02, -0.3, 0.42, 0.345, X90), B("rubber", 0.1, 0.025, 0.03, -0.3, 0.3, 0.33), W("rubber", 0.02, [0.23, 0.45, 0.49], [0.18, 0.2, 0.51], [-0.1, 0.03, 0.5], [-0.5, 0.025, 0.52]), W("rubber", 0.012, [0, 0.72, 0.1], [-0.08, 0.6, 0.27], [-0.2, 0.52, 0.27]),
  ...(on ? [] : [B("dark", 0.3, 0.004, 0.24, -0.25, 0.006, 0.3, [0, 0.4, 0], 0), B("metal", 0.36, 0.02, 0.22, -0.55, 0.2, 0.38, [1.2, 0.2, 0])]),
];
// ---------- Mesa de trabajo ----------
const chair = (): PropPart[] => [
  ...range(5).flatMap((i) => { const a = (i * Math.PI * 2) / 5; return [B("dark", 0.04, 0.035, 0.24, Math.sin(a) * 0.12, 0.075, Math.cos(a) * 0.12, [0, a, 0]), C("rubber", 0.028, 0.03, Math.sin(a) * 0.23, 0.028, Math.cos(a) * 0.23, [Math.PI / 2, 0, a])]; }), C("steel", 0.022, 0.3, 0, 0.24, 0), B("cloth", 0.44, 0.08, 0.42, 0, 0.45, 0, undefined, 0.03), B("dark", 0.3, 0.02, 0.3, 0, 0.4, 0), B("steel", 0.05, 0.34, 0.02, 0, 0.6, -0.22, [-0.12, 0, 0]), B("cloth", 0.4, 0.36, 0.07, 0, 0.78, -0.23, [-0.12, 0, 0], 0.03),
];
const deskDetail = (fallen: boolean): PropPart[] => [
  B("wood", 1.75, 0.035, 0.82, 0.08, 0.74, -0.2), B("dark", 1.75, 0.03, 0.02, 0.08, 0.735, 0.212), ...[-0.74, 0.9].map((x) => [B("metal", 0.05, 0.7, 0.05, x, 0.37, 0.14), B("metal", 0.05, 0.7, 0.05, x, 0.37, -0.54), B("metal", 0.04, 0.04, 0.7, x, 0.09, -0.2), C("rubber", 0.025, 0.02, x, 0.01, 0.14), C("rubber", 0.025, 0.02, x, 0.01, -0.54)]).flat(), B("metal", 1.6, 0.3, 0.015, 0.08, 0.55, -0.55), B("metal", 1.6, 0.04, 0.03, 0.08, 0.7, 0.16),
  B("metal", 0.4, 0.56, 0.6, 0.64, 0.42, -0.18), ...range(3).flatMap((i) => [B("metal", 0.36, 0.165, 0.02, 0.64, 0.24 + i * 0.18, 0.13), B("dark", 0.14, 0.018, 0.02, 0.64, 0.275 + i * 0.18, 0.15), B("paper", 0.08, 0.03, 0.004, 0.64, 0.22 + i * 0.18, 0.143, undefined, 0)]),
  ...put(monitor(!fallen || true, 0.58, 0.35), 0, 1.07, -0.34), B("dark", 0.05, 0.16, 0.04, 0, 0.87, -0.39), B("dark", 0.26, 0.015, 0.18, 0, 0.765, -0.37), B("dark", 0.42, 0.018, 0.15, 0, 0.768, -0.06), ...range(36).map((i) => B("rubber", 0.026, 0.01, 0.028, -0.18 + (i % 12) * 0.033, 0.781, -0.1 + Math.floor(i / 12) * 0.036, undefined, 0)), B("dark", 0.055, 0.025, 0.09, 0.32, 0.77, -0.05, undefined, 0.01), W("rubber", 0.006, [0.32, 0.77, -0.1], [0.3, 0.765, -0.3], [0.12, 0.765, -0.42]),
  C("white", 0.036, 0.09, -0.5, 0.803, -0.05), T("white", 0.025, 0.007, -0.545, 0.805, -0.05), B("paper", 0.21, 0.012, 0.29, -0.5, 0.764, -0.36, [0, 0.25, 0], 0), B("paper", 0.21, 0.006, 0.29, -0.46, 0.773, -0.33, [0, -0.1, 0], 0), C("dark", 0.09, 0.02, -0.66, 0.768, -0.48), W("dark", 0.011, [-0.66, 0.77, -0.48], [-0.7, 1.0, -0.5], [-0.6, 1.18, -0.42]), C("dark", 0.075, 0.08, -0.56, 1.16, -0.38, [0.6, 0, 0.5], 0.5), W("rubber", 0.012, [0.05, 0.8, -0.44], [0.2, 0.5, -0.58], [0.22, 0.02, -0.58]),
  ...(fallen ? chair().map((p): PropPart => ({ ...p, grp: { at: [-0.4, 0.24, 0.36], rot: [-1.5, 0.5, 0] } })) : put(chair(), -0.12, 0, 0.46, 2.7)),
];
// ---------- Tubería con válvula ----------
const flange = (x: number, y: number, r: number): PropPart[] => [C("steel", r, 0.03, x - 0.018, y, 0, Z90), C("steel", r, 0.03, x + 0.018, y, 0, Z90), ...range(8).map((i) => { const a = (i * Math.PI) / 4; return C("dark", 0.013, 0.1, x, y + Math.cos(a) * r * 0.82, Math.sin(a) * r * 0.82, Z90, 1, 6); })];
const saddle = (x: number): PropPart[] => [B("concrete", 0.16, 0.07, 0.42, x, 0.035, 0), B("steel", 0.06, 0.05, 0.34, x, 0.075, 0), T("steel", 0.152, 0.012, x, 0.22, 0, [0, Math.PI / 2, 0])];
const pipeParts = (broken: boolean): PropPart[] => broken ? [
  C("pipe", 0.14, 1.5, -0.6, 0.22, 0, Z90), ...flange(-1.3, 0.22, 0.2), ...saddle(-0.9), ...saddle(-0.1), C("dark", 0.125, 0.02, 0.155, 0.22, 0, Z90), ...range(6).map((i) => B("rust", 0.12, 0.05, 0.012, 0.19, 0.22 + Math.cos(i) * 0.13, Math.sin(i) * 0.13, [i, 0, 0.35], 0)), C("pipe", 0.14, 0.7, 0.9, 0.145, 0.0, [0, 0.12, Math.PI / 2]), T("rust", 0.14, 0.016, 0.555, 0.145, 0.04, [0, Math.PI / 2 + 0.12, 0]), C("dark", 0.28, 0.006, 0.3, 0.004, 0.0, undefined, 1, 16), ...range(4).map((i) => C("steel", 0.014, 0.05, 0.2 + i * 0.13, 0.014, 0.17 - i * 0.07, [1.4, i, 0], 1, 6)),
] : [
  C("pipe", 0.14, 2.5, 0, 0.22, 0, Z90), ...flange(-1.24, 0.22, 0.2), ...flange(1.24, 0.22, 0.2), ...flange(0.12, 0.22, 0.2), ...flange(0.58, 0.22, 0.2), ...saddle(-0.8), ...saddle(0.95), C("red", 0.17, 0.36, 0.35, 0.22, 0, Z90), C("red", 0.09, 0.14, 0.35, 0.39, 0, undefined, 0.8), ...range(4).map((i) => C("steel", 0.012, 0.03, 0.35 + Math.cos(i * 1.57 + 0.8) * 0.075, 0.44, Math.sin(i * 1.57 + 0.8) * 0.075, undefined, 1, 6)), C("steel", 0.016, 0.12, 0.35, 0.5, 0), T("red", 0.13, 0.013, 0.35, 0.5, 0, X90), ...range(4).map((i) => B("red", 0.25, 0.014, 0.018, 0.35, 0.5, 0, [0, (i * Math.PI) / 4, 0], 0)),
  C("steel", 0.013, 0.1, -0.35, 0.4, 0), C("steel", 0.055, 0.03, -0.35, 0.47, 0.01, X90, 1, 14), C("paper", 0.046, 0.006, -0.35, 0.47, 0.028, X90, 1, 14), B("red", 0.005, 0.035, 0.004, -0.345, 0.48, 0.033, [0, 0, -0.6], 0), B("yellow", 0.16, 0.288, 0.288, -0.5, 0.22, 0, undefined, 0.085), T("steel", 0.143, 0.006, -0.1, 0.22, 0, [0, Math.PI / 2, 0]),
];
// ---------- Extintor ----------
const extinguisherUp: PropPart[] = [
  C("red", 0.095, 0.46, 0, 0.26, 0, undefined, 1, 18), C("red", 0.095, 0.07, 0, 0.525, 0, undefined, 0.42, 18), T("dark", 0.094, 0.012, 0, 0.03, 0, X90), C("steel", 0.032, 0.06, 0, 0.58, 0), B("steel", 0.05, 0.04, 0.07, 0, 0.62, 0), B("dark", 0.026, 0.014, 0.2, 0, 0.66, 0.07, [0.18, 0, 0]), B("dark", 0.026, 0.014, 0.17, 0, 0.625, 0.08), C("steel", 0.02, 0.018, 0.04, 0.615, 0, Z90), C("paper", 0.017, 0.006, 0.051, 0.615, 0, Z90, 1, 10), T("yellow", 0.014, 0.003, -0.035, 0.64, 0.02), W("rubber", 0.012, [-0.03, 0.61, 0], [-0.12, 0.58, 0.02], [-0.13, 0.4, 0.03], [-0.115, 0.22, 0.03]), C("dark", 0.024, 0.12, -0.115, 0.17, 0.03, undefined, 0.5, 10), B("steel", 0.02, 0.03, 0.03, -0.1, 0.3, 0.03),
  B("paper", 0.11, 0.17, 0.008, 0, 0.3, 0.092, undefined, 0), B("red", 0.09, 0.03, 0.01, 0, 0.36, 0.093, undefined, 0), B("dark", 0.09, 0.012, 0.01, 0, 0.3, 0.093, undefined, 0), B("dark", 0.07, 0.012, 0.01, -0.01, 0.275, 0.093, undefined, 0),
];
// ---------- Planta ----------
const plantParts = (dry: boolean): PropPart[] => {
  const g: PropRole = dry ? "wilt" : "green", n = dry ? 12 : 26;
  return [
    C("concrete", 0.17, 0.36, 0, 0.18, 0, undefined, 1.3, 18), T("concrete", 0.222, 0.02, 0, 0.355, 0, X90), C("dark", 0.2, 0.02, 0, 0.335, 0), C("dark", 0.2, 0.02, 0, 0.01, 0), ...range(5).map((i) => K("concrete", 0.05, 0.03, 0.05, Math.sin(i * 2.4) * 0.12, 0.35, Math.cos(i * 2.4) * 0.12)),
    ...range(dry ? 3 : 5).map((i) => W("wood", 0.012, [0, 0.33, 0], [Math.sin(i * 1.3) * 0.05, 0.55, Math.cos(i * 1.3) * 0.05], [Math.sin(i * 1.3) * 0.11, (dry ? 0.6 : 0.72) + (i % 3) * 0.1, Math.cos(i * 1.3) * 0.11])),
    ...range(n).map((i) => { const a = i * 2.39996, t = i / n; return L(g, 0.11 + (i % 3) * 0.02, dry ? 0.3 : 0.42 - t * 0.12, dry ? 1.5 : 0.35 + (1 - t) * 0.5, Math.sin(a) * 0.06, 0.45 + t * (dry ? 0.3 : 0.5), Math.cos(a) * 0.06, [0, a, 0]); }), ...(dry ? range(4).map((i) => L("wilt", 0.1, 0.18, 0.2, Math.sin(i * 2) * 0.27, 0.01, Math.cos(i * 2) * 0.27, [0.45, i, 0])) : []),
  ];
};
// ---------- Foco de obra ----------
const lamp = (on: boolean): PropPart[] => [B("yellow", 0.34, 0.26, 0.1, 0, 0, 0), ...range(6).map((i) => B("dark", 0.014, 0.22, 0.05, -0.125 + i * 0.05, 0, -0.07, undefined, 0)), B("dark", 0.3, 0.22, 0.012, 0, 0, 0.052), B(on ? "glow" : "glass", 0.26, 0.18, 0.012, 0, 0, 0.056, undefined, 0), ...range(5).map((i) => B("steel", 0.006, 0.24, 0.006, -0.11 + i * 0.055, 0, 0.085, undefined, 0)), ...[-0.12, 0.12].map((y) => B("steel", 0.3, 0.008, 0.03, 0, y, 0.075, undefined, 0)), ...[-0.18, 0.18].map((x) => C("dark", 0.022, 0.03, x, 0, 0, Z90))];
const floodUp: PropPart[] = [
  ...range(3).flatMap((i) => { const a = (i * Math.PI * 2) / 3 + 0.5, s = Math.sin(a), c = Math.cos(a); return [W("yellow", 0.018, [s * 0.04, 0.62, c * 0.04], [s * 0.2, 0.32, c * 0.2], [s * 0.38, 0.02, c * 0.38]), W("steel", 0.01, [s * 0.03, 0.3, c * 0.03], [s * 0.12, 0.31, c * 0.12], [s * 0.21, 0.32, c * 0.21]), C("rubber", 0.026, 0.03, s * 0.385, 0.015, c * 0.385)]; }),
  C("yellow", 0.03, 0.95, 0, 0.78, 0), C("steel", 0.021, 0.85, 0, 1.55, 0), C("dark", 0.045, 0.06, 0, 1.25, 0), C("dark", 0.018, 0.07, 0.05, 1.25, 0, Z90), C("dark", 0.042, 0.05, 0, 0.62, 0), B("steel", 0.86, 0.035, 0.035, 0, 1.97, 0), ...[-0.24, 0.24].flatMap((x) => [B("steel", 0.4, 0.012, 0.03, x, 2.0, 0), ...put(lamp(true), x, 2.12, 0.03).map((p) => p)]),
  W("rubber", 0.012, [-0.24, 2.0, -0.05], [-0.06, 1.8, -0.06], [-0.045, 1.2, -0.04], [-0.05, 0.4, -0.05], [-0.2, 0.02, -0.28], [-0.42, 0.015, -0.2]), B("dark", 0.09, 0.14, 0.05, 0, 1.0, 0.055), B("red", 0.03, 0.03, 0.012, 0, 1.02, 0.083),
];
// ---------- Litera ----------
const bunkDetail = (messy: boolean): PropPart[] => [
  ...[-1.2, 1.2].flatMap((x) => [...[-0.42, 0.42].flatMap((z) => [C("metal", 0.026, 1.98, x, 1.0, z), C("rubber", 0.032, 0.03, x, 0.015, z), C("dark", 0.028, 0.02, x, 2.0, z)]), ...[0.36, 0.72, 1.46, 1.84].map((y) => C("metal", 0.017, 0.84, x, y, 0, X90))]),
  ...[0.38, 1.48].flatMap((y, f) => [...[-0.42, 0.42].map((z) => B("metal", 2.38, 0.05, 0.03, 0, y, z)), ...range(9).map((i) => B("steel", 0.04, 0.012, 0.82, -1.04 + i * 0.26, y, 0, undefined, 0)), B("cloth", 2.28, 0.13, 0.8, 0, y + 0.085, 0, undefined, 0.04), B("white", 0.42, 0.09, 0.6, -0.88, y + 0.185, 0, [0, 0, 0.08], 0.04), ...(messy && f === 0 ? [B("olive", 0.9, 0.09, 0.72, 0.4, y + 0.18, 0.08, [0.06, 0.3, 0.04], 0.04), B("olive", 0.45, 0.07, 0.5, 0.85, y + 0.2, -0.1, [0, -0.4, 0.1], 0.03)] : [B("olive", 1.45, 0.035, 0.84, 0.38, y + 0.16, 0, undefined, 0.015), B("olive", 0.3, 0.06, 0.84, -0.42, y + 0.17, 0, undefined, 0.02)])]),
  C("metal", 0.017, 1.1, -0.35, 1.8, 0.42, Z90), ...[-0.88, 0.2].map((x) => C("metal", 0.015, 0.3, x, 1.65, 0.42)), ...[0.78, 1.08].map((x) => C("metal", 0.017, 1.4, x, 0.98, 0.455)), ...range(4).map((i) => C("metal", 0.014, 0.3, 0.93, 0.46 + i * 0.3, 0.455, Z90)), ...[-1.2, 1.2].flatMap((x) => [0.38, 1.48].flatMap((y) => [-0.42, 0.42].map((z) => B("dark", 0.07, 0.09, 0.05, x * 0.985, y, z)))), B("olive", 0.62, 0.24, 0.36, -0.6, 0.12, 0.12, undefined, 0.03), ...[-0.75, -0.45].map((x) => B("steel", 0.04, 0.06, 0.012, x, 0.17, 0.305)),
];
// ---------- Barricada de sacos ----------
const bag = (x: number, y: number, z: number, ry: number, i: number): PropPart => B(i % 5 === 3 ? "olive" : "cloth", 0.5, 0.17, 0.3, x, y, z, [((i * 7) % 5) * 0.02 - 0.04, ry + (((i * 3) % 7) - 3) * 0.03, (((i * 5) % 7) - 3) * 0.015], 0.062);
const barricadeParts = (broken: boolean): PropPart[] => {
  const rows = broken ? [5, 4, 2] : [5, 5, 4, 5, 3, 2], bags: PropPart[] = []; let n = 0;
  rows.forEach((c, r) => { const L0 = r % 2 ? 0.24 : 0, wd = c * 0.485; for (let i = 0; i < c; i++) for (const z of r < 2 ? [-0.17, 0.16] : [0]) bags.push(bag(-wd / 2 + 0.24 + i * 0.485 + (broken ? -0.2 : 0) * (r > 0 ? 1 : 0) + (L0 && c === 5 ? 0.02 : 0), 0.088 + r * 0.158, z, 0, n++)); });
  return [...bags, ...(broken ? [bag(0.75, 0.09, 0.2, 0.9, 3), bag(0.95, 0.12, -0.15, 2.0, 7), K("cloth", 0.5, 0.06, 0.4, 0.9, 0.02, 0.2), B("wood", 1.5, 0.12, 0.03, 0.3, 0.36, 0.34, [0.1, 0, -0.32])] : [B("wood", 2.3, 0.13, 0.03, 0, 0.72, 0.21, [0, 0, 0.03]), B("wood", 0.08, 1.12, 0.05, -0.85, 0.56, 0.35), B("wood", 0.08, 1.12, 0.05, 0.85, 0.56, 0.35), ...[-0.85, 0.85].flatMap((x) => [0.7, 0.75].map((y) => C("steel", 0.01, 0.02, x + 0.02, y, 0.38, X90, 1, 6))), W("steel", 0.006, [-1.2, 1.04, 0.1], [-0.7, 1.12, -0.05], [-0.2, 1.05, 0.12], [0.3, 1.13, -0.04], [0.8, 1.04, 0.1], [1.2, 1.1, 0])])];
};
// ---------- Escombros ----------
const rubbleParts = (v: number): PropPart[] => [
  ...range(16).map((i) => { const a = i * 2.39996 + v, r = 0.1 + 0.13 * Math.sqrt(i), s = 0.36 - i * 0.016; return K(i % 5 === 2 ? "rust" : "concrete", s, s * 0.62, s * 0.8, Math.cos(a) * r * 0.95, s * 0.27, Math.sin(a) * r * 0.72, [0, a, 0]); }),
  ...range(3).map((i) => W("rust", 0.009, [-0.1 + i * 0.12, 0.08, -0.05 + i * 0.05], [-0.16 + i * 0.2, 0.24, 0.02 * i], [-0.32 + i * 0.32, 0.31 - i * 0.05, 0.1 - i * 0.1])), ...(v ? [B("metal", 0.6, 0.02, 0.3, 0.2, 0.17, 0.12, [0.25, 0.5, 0.18]), ...bolts(0.4, 0.012, [0.3, 0.02])] : [B("rust", 0.21, 0.065, 0.1, 0.42, 0.035, 0.32, [0, 0.6, 0]), B("rust", 0.21, 0.065, 0.1, -0.45, 0.035, -0.25, [0, -0.4, 0]), B("rust", 0.12, 0.065, 0.1, 0.28, 0.035, 0.42, [0.2, 1.2, 0])]),
];
// ---------- Contenedor marítimo ----------
const containerParts = (open: boolean): PropPart[] => {
  const col: PropRole = open ? "blue" : "rust", D = 1.16, X = 2.87;
  return [
    B(col, 5.62, 2.24, 2.18, 0, 1.3, 0, undefined, 0), B("dark", 5.7, 0.14, 2.3, 0, 0.12, 0), ...[-1, 1].flatMap((s) => [...range(22).map((i) => B(col, 0.14, 2.06, 0.05, -2.62 + i * 0.25, 1.3, s * (D - 0.055), undefined, 0)), B(col, 5.7, 0.13, 0.1, 0, 2.47, s * (D - 0.02)), B(col, 5.7, 0.15, 0.1, 0, 0.2, s * (D - 0.02)), ...[-0.75, 0.75].map((x) => B("dark", 0.34, 0.1, 0.012, x, 0.19, s * (D + 0.036), undefined, 0))]),
    ...[-1, 1].flatMap((x) => [-1, 1].flatMap((z) => [B(col, 0.14, 2.3, 0.14, x * X, 1.3, z * (D - 0.02)), ...[0.09, 2.51].flatMap((y) => [B("steel", 0.18, 0.13, 0.17, x * (X - 0.01), y, z * (D - 0.02)), C("dark", 0.032, 0.012, x * (X - 0.01), y, z * (D + 0.068), X90)])])), ...range(8).map((i) => B(col, 0.09, 0.03, 2.1, -2.45 + i * 0.7, 2.43, 0, undefined, 0)),
    ...[-0.55, 0.55].flatMap((z) => [B(col, 0.05, 2.1, 1.02, X - 0.02, 1.3, z), ...[-0.27, 0.27].flatMap((o) => [C("steel", 0.018, 2.16, X + 0.03, 1.3, z + o), ...[0.35, 0.95, 1.7, 2.25].map((y) => B("steel", 0.045, 0.05, 0.08, X + 0.022, y, z + o, undefined, 0)), B("steel", 0.02, 0.03, 0.24, X + 0.05, 1.05, z + o + 0.1)]), ...[0.5, 1.3, 2.1].map((y) => C("dark", 0.022, 0.12, X + 0.012, y, z + Math.sign(z) * 0.53))]),
    B("paper", 0.75, 0.3, 0.01, 1.9, 1.95, D + 0.0, undefined, 0), B("white", 1.5, 0.34, 0.01, -0.7, 1.7, D, undefined, 0), B("yellow", 0.24, 0.24, 0.012, 2.35, 1.35, D, [0, 0, 0.785], 0), ...(open ? [B("rust", 0.7, 0.5, 0.008, -1.7, 0.6, D, undefined, 0)] : []),
  ];
};
// ---------- Armario de servidores ----------
const unit = (y: number, i: number, on: boolean): PropPart[] => [
  B(i % 4 === 1 ? "metal" : "dark", 0.92, 0.165, 0.03, 0, y, 0.375, undefined, 0), ...[-0.43, 0.43].flatMap((x) => [B("steel", 0.014, 0.1, 0.028, x, y, 0.4, undefined, 0), C("steel", 0.008, 0.01, x, y + 0.066, 0.392, X90, 1, 5)]),
  ...(i % 3 === 0 ? range(7).map((k) => B("metal", 0.075, 0.12, 0.012, -0.34 + k * 0.085, y, 0.395, undefined, 0)) : i % 3 === 1 ? range(4).map((k) => B("rubber", 0.62, 0.012, 0.01, -0.06, y - 0.045 + k * 0.03, 0.394, undefined, 0)) : range(12).map((k) => B("rubber", 0.03, 0.03, 0.012, -0.34 + (k % 6) * 0.06, y - 0.025 + Math.floor(k / 6) * 0.05, 0.393, undefined, 0))), ...range(3).map((k) => B(on && (i * 5 + k * 3) % 4 ? (k === 2 ? "warm" : "accent") : "rubber", 0.012, 0.012, 0.01, 0.3 + k * 0.03, y + 0.04, 0.395, undefined, 0)),
];
const serverParts = (on: boolean): PropPart[] => [
  ...[-0.53, 0.53].flatMap((x) => [B("dark", 0.05, 2.12, 0.05, x, 1.12, 0.37), B("dark", 0.05, 2.12, 0.05, x, 1.12, -0.37), B("metal", 0.02, 2.06, 0.7, x * 1.0, 1.12, 0)]), B("dark", 1.0, 2.05, 0.68, 0, 1.12, -0.02, undefined, 0), B("dark", 1.12, 0.06, 0.82, 0, 2.2, 0), B("dark", 1.12, 0.07, 0.82, 0, 0.07, 0), ...[[-0.5, 0.35], [0.5, 0.35], [-0.5, -0.35], [0.5, -0.35]].map(([x, z]) => C("rubber", 0.03, 0.04, x, 0.02, z)),
  ...range(10).filter((i) => on || i !== 6).flatMap((i) => unit(0.24 + i * 0.185, i, on)), ...range(4).map((i) => W((["blue", "yellow", "rubber", "red"] as const)[i], 0.009, [0.2 - i * 0.12, 0.98, 0.4], [0.24 - i * 0.04, 0.86, 0.45], [0.36 + i * 0.012, 0.7, 0.43], [0.46, 0.42 + i * 0.03, 0.41])).map((p) => ({ ...p, seg: 8 })), ...range(6).map((i) => B("metal", 0.7, 0.012, 0.05, 0, 2.236, -0.25 + i * 0.1, undefined, 0)), W("rubber", 0.03, [0.35, 2.22, -0.2], [0.36, 2.3, -0.3], [0.3, 2.2, -0.41]),
  ...(on ? [] : [B("dark", 0.9, 0.16, 0.5, 0.02, 1.33, 0.2, [0.08, 0.05, 0]), B("metal", 0.92, 0.165, 0.02, 0.03, 1.31, 0.44, [0.08, 0.05, 0]), W("rubber", 0.01, [-0.2, 1.4, 0.1], [-0.3, 1.2, 0.44], [-0.24, 1.0, 0.43])]),
];

/** Objetos rehechos: sustituyen a las piezas del catálogo (huella y altura, las mismas). */
export const DETAIL: Partial<Record<PropKind, { parts: PropPart[]; alt: PropPart[] }>> = {
  locker: {
    parts: [...lockerShell, ...lockerDoor(-0.222), ...lockerDoor(0.222)],
    alt: [...lockerShell, ...lockerDoor(-0.222), B("blue", 0.03, 1.72, 0.12, 0.452, 1.03, 0.33), ...[0.4, 1.68].map((y) => C("steel", 0.013, 0.09, 0.44, y, 0.272)), B("dark", 0.4, 0.02, 0.44, 0.222, 1.55, -0.02), C("steel", 0.012, 0.4, 0.222, 1.46, 0, Z90), B("cloth", 0.3, 0.72, 0.12, 0.2, 1.06, 0, [0, 0.1, 0.02], 0.05), B("olive", 0.32, 0.26, 0.28, 0.22, 0.3, 0.02, undefined, 0.06), C("yellow", 0.11, 0.1, 0.22, 1.62, 0, undefined, 0.7), T("yellow", 0.115, 0.014, 0.22, 1.575, 0, X90)],
  },
  vending: { parts: vendingParts(false), alt: vendingParts(true) },
  console: { parts: consoleParts(true), alt: consoleParts(false) },
  terminal: { parts: terminalParts(true), alt: terminalParts(false) },
  barrel: { parts: drum("blue"), alt: [...drum("rust").filter((p) => p.role !== "paper"), C("dark", 0.24, 0.004, 0.02, 0.879, 0, undefined, 1, 16), C("rust", 0.27, 0.014, 0.03, 0.93, -0.03, [0.16, 0, 0.1], 1, 20), T("steel", 0.268, 0.011, 0.03, 0.93, -0.03, [Math.PI / 2 + 0.16, 0.1, 0]), C("dark", 0.31, 0.005, 0.03, 0.003, 0.03, undefined, 1, 16)] },
  pallet: { parts: [...europallet(false), ...put(woodCrate(0.62, 0.5, 0.58), -0.26, 0.156, -0.14), ...put(carton(0.44, 0.32, 0.38), 0.34, 0.156, 0.16, 0.12), ...put(carton(0.36, 0.26, 0.32), 0.32, 0.156, -0.3), ...put(carton(0.3, 0.2, 0.28), 0.34, 0.476, 0.14, -0.2), B("dark", 0.63, 0.006, 0.03, -0.26, 0.659, -0.14, undefined, 0)], alt: [...europallet(true), ...put(woodCrate(0.55, 0.42, 0.5), 0.22, 0.156, -0.2), B("wood", 0.5, 0.02, 0.4, -0.38, 0.17, 0.12, [0.12, 0.4, 0.1]), B("paper", 0.3, 0.004, 0.21, -0.2, 0.19, 0.38, [0, 0.5, 0], 0)] },
  ammocrate: { parts: [...ammoBody, ...put(lid, 0, 0.312, 0), ...latch(-0.2), ...latch(0.2)], alt: [...ammoBody, ...range(6).map((i) => C("yellow", 0.032, 0.16, -0.27 + i * 0.108, 0.36, 0.06, undefined, 1, 10)), ...range(6).map((i) => C("steel", 0.032, 0.07, -0.27 + i * 0.108, 0.47, 0.06, undefined, 0.2, 10)), B("dark", 0.74, 0.03, 0.4, 0, 0.3, 0), B("olive", 0.84, 0.05, 0.42, 0, 0.35, -0.27, [-1.75, 0, 0]), ...[-0.27, 0.27].map((x) => C("steel", 0.012, 0.08, x, 0.315, -0.245, Z90))] },
  generator: { parts: generatorParts(true), alt: generatorParts(false) },
  desk: { parts: deskDetail(true), alt: deskDetail(false) },
  pipe: { parts: pipeParts(false), alt: pipeParts(true) },
  extinguisher: { parts: extinguisherUp, alt: extinguisherUp.map((p): PropPart => (p.pts ? { ...p, pts: p.pts.map(([x, y, z]) => [y - 0.32, 0.1 - x, z] as V3) } : { ...p, x: p.y - 0.32, y: 0.1 - p.x, rot: p.shape === "torus" ? [0, Math.PI / 2, 0] : [p.rot?.[0] ?? 0, 0, (p.rot?.[2] ?? 0) - Math.PI / 2] })).map((p) => ({ ...p, y: Math.max(p.y, 0.02) })) },
  plant: { parts: plantParts(false), alt: plantParts(true) },
  floodlight: { parts: floodUp, alt: [...range(3).map((i) => W("yellow", 0.018, [-0.3, 0.12, -0.2 + i * 0.05], [-0.4, 0.2 + i * 0.1, -0.1 + i * 0.12], [-0.45 + i * 0.06, 0.04 + i * 0.2, -0.3 + i * 0.3])), W("yellow", 0.03, [-0.32, 0.12, -0.16], [0, 0.08, 0], [0.18, 0.06, 0.12]), W("steel", 0.021, [0.15, 0.06, 0.1], [0.3, 0.07, 0.2], [0.4, 0.09, 0.28]), ...put(lamp(false), 0.3, 0.15, 0.22, 0.7), B("glass", 0.12, 0.004, 0.09, 0.28, 0.006, 0.4, [0, 0.4, 0], 0), W("rubber", 0.012, [0.3, 0.1, 0.1], [0.1, 0.015, -0.25], [-0.25, 0.015, 0.1], [-0.4, 0.015, 0.35])] },
  bunk: { parts: bunkDetail(true), alt: bunkDetail(false) },
  barricade: { parts: barricadeParts(false), alt: barricadeParts(true) },
  rubble: { parts: rubbleParts(0), alt: rubbleParts(1) },
  container: { parts: containerParts(false), alt: containerParts(true) },
  server: { parts: serverParts(true), alt: serverParts(false) },
};
