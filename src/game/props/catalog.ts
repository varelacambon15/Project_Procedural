// Catálogo de atrezo de escenario (encargo «mobiliario y decoración según la ambientación»): datos puros, sin Three.js.
// Convención tomada de Doom 3, System Shock 2/remake y Half-Life: cada pieza cuenta qué pasaba en la sala (una mesa con
// monitor y silla caída, taquillas abiertas, literas usadas, barricadas de sacos, cableado al núcleo…), se agrupa en
// rincones y paredes, deja libre el centro y las puertas y tiene volumen real (patas, biseles, tiradores, tubos).
// Cada pieza tiene dos variantes (color/estado). El colocador (place.ts) y el pintor (mesh.ts) van aparte.

import { DETAIL } from "./detail";
import { DETAIL2 } from "./detail2";

export type PropRole = "metal" | "dark" | "pipe" | "glass" | "accent" | "screen" | "glow" | "green" | "warm" | "tint" | "paper" | "rust"
  | "wood" | "steel" | "rubber" | "concrete" | "cloth" | "red" | "yellow" | "blue" | "olive" | "white" | "wilt";
export type PropShape = "box" | "cyl" | "torus" | "tube" | "chunk" | "leaf";
export interface PropPart {
  shape: PropShape; role: PropRole;
  x: number; y: number; z: number;
  w?: number; h?: number; d?: number; r?: number; r2?: number;
  rot?: [number, number, number];
  /** Chaflán de la caja (por defecto, según su grosor). */ c?: number;
  /** Conicidad (caja y cilindro: tamaño de arriba respecto al de abajo) o caída de la hoja. */ k?: number;
  /** Lados del cilindro o tramos del tubo. */ seg?: number;
  /** Cilindro sin tapas (campanas y pantallas de lámpara). */ open?: boolean;
  /** Puntos por los que pasa un tubo o un cable. */ pts?: [number, number, number][];
  /** Conjunto al que pertenece: se gira y se desplaza entero después de colocar la pieza (silla volcada, foco caído…). */ grp?: { at: [number, number, number]; rot: [number, number, number] };
}
export type PropKind =
  | "desk" | "locker" | "bunk" | "cot" | "shelf" | "vending" | "console" | "barrel" | "pallet" | "cart"
  | "extinguisher" | "bin" | "plant" | "poster" | "screen" | "cable" | "pipe" | "rubble"
  | "ammocrate" | "barricade" | "floodlight" | "fieldbed" | "generator" | "turret_broken" | "server"
  | "terminal" | "neon" | "container" | "stall" | "elevator" | "minecart" | "halfrender";

export interface PropDef { id: PropKind; w: number; d: number; h: number; parts: PropPart[]; alt?: PropPart[]; big?: boolean }

// ---------- Piezas (y = altura del centro de la pieza; giro [x, y, z] en radianes) ----------
const B = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number, rot?: [number, number, number]): PropPart => ({ shape: "box", role, w, h, d, x, y, z, rot });
const C = (role: PropRole, r: number, h: number, x: number, y: number, z: number, rot?: [number, number, number]): PropPart => ({ shape: "cyl", role, r, h, x, y, z, rot });
const T = (role: PropRole, r: number, r2: number, x: number, y: number, z: number, rot?: [number, number, number]): PropPart => ({ shape: "torus", role, r, r2, x, y, z, rot });

/** Patas (cuatro) de un mueble de `w`×`d` con la encimera a `top`. */
const legs = (role: PropRole, w: number, d: number, top: number, th = 0.07) => [
  B(role, th, top, th, -w / 2 + th, top / 2, -d / 2 + th), B(role, th, top, th, w / 2 - th, top / 2, -d / 2 + th),
  B(role, th, top, th, -w / 2 + th, top / 2, d / 2 - th), B(role, th, top, th, w / 2 - th, top / 2, d / 2 - th),
];
/** Caja con bisel: cuerpo y tapa un poco más grande. */
const bevel = (role: PropRole, w: number, h: number, d: number, x: number, y: number, z: number) =>
  [B(role, w, h, d, x, y, z), B(role, w + 0.04, 0.05, d + 0.04, x, y + h / 2, z)];
/** Tirador (barra corta) en la cara +Z del cuerpo. */
const handle = (role: PropRole, x: number, y: number, z: number) => B(role, 0.28, 0.035, 0.03, x, y, z);

/** Mesa de trabajo con monitor, teclado y silla (la silla cae en la variante 0 de vez en cuando). */
const deskParts = (fallen: boolean): PropPart[] => [
  ...legs("metal", 1.7, 0.85, 0.72),
  B("warm", 1.75, 0.06, 0.9, 0, 0.75, 0), B("dark", 1.5, 0.03, 0.7, 0, 0.72, 0.02),
  B("dark", 0.62, 0.4, 0.05, 0, 1.0, -0.28), B("screen", 0.56, 0.34, 0.02, 0, 1.01, -0.25),
  B("dark", 0.1, 0.22, 0.1, 0, 0.87, -0.3), B("metal", 0.4, 0.03, 0.18, 0, 0.79, 0.12),
  B("metal", 0.06, 0.44, 0.06, 0, 0.97, -0.38), C("warm", 0.08, 0.16, 0, 0.87, 0.3),
  // Silla (o silla volcada en el suelo)
  ...(fallen
    ? [B("dark", 0.45, 0.06, 0.45, -0.9, 0.09, 0.62), B("dark", 0.45, 0.4, 0.06, -0.9, 0.26, 0.84, [0.35, 0, 0]), ...legs("metal", 0.4, 0.4, 0.42).map((p) => ({ ...p, x: p.x - 0.9, z: p.z + 0.62 }))]
    : [B("dark", 0.45, 0.06, 0.45, -1.15, 0.46, 0.05), B("dark", 0.45, 0.4, 0.06, -1.15, 0.66, -0.17), C("metal", 0.04, 0.44, -1.15, 0.22, 0.05), ...legs("metal", 0.4, 0.4, 0.44).map((p) => ({ ...p, x: p.x - 1.15 }))]),
];

/** Taquilla con puerta (variante abierta: puerta girada y cosas dentro). */
const lockerParts = (open: boolean): PropPart[] => [
  B("metal", 0.92, 2.0, 0.52, 0, 1.0, 0), B("dark", 0.8, 0.03, 0.44, 0, 0.06, 0), B("dark", 0.8, 0.03, 0.44, 0, 1.94, 0),
  B("rust", 0.86, 1.85, 0.02, 0, 1.0, 0.27),
  ...(open
    ? [B("rust", 0.4, 1.85, 0.04, -0.62, 0.98, 0.5, [0, -0.9, 0]), B("dark", 0.4, 0.3, 0.3, 0, 0.25, 0), B("paper", 0.3, 0.04, 0.24, 0.12, 1.3, 0.05)]
    : [handle("dark", 0.3, 1.0, 0.285), B("accent", 0.82, 0.03, 0.02, 0, 1.72, 0.285)]),
];

/** Litera de dos alturas con somier, colchones y postes. */
const bunkParts = (messy: boolean): PropPart[] => [
  ...[[0.45, 0.42], [1.55, 0.42], [0.45, 2.0], [1.55, 2.0]].map(([x, y]) => B("metal", 0.07, 2.05, 0.07, x - 1.2, y / 2 + (y > 1 ? 0.9 : 0), 0)),
  B("metal", 2.45, 0.06, 0.95, 0, 0.42, 0), B("metal", 2.45, 0.06, 0.95, 0, 1.52, 0),
  B("dark", 1.0, 0.12, 0.9, 0.65, 0.5, 0), B("dark", 1.0, 0.12, 0.9, 0.65, 1.6, 0),
  B("warm", 2.3, 0.09, 0.85, 0, 0.59, 0), B("warm", 2.3, 0.09, 0.85, 0, 1.69, 0),
  ...(messy ? [B("paper", 0.4, 0.06, 0.5, 0.8, 0.66, 0.1, [0.1, 0.4, 0])] : [B("metal", 0.04, 1.1, 0.7, -1.2, 0.72, 0)]),
];

/** Camilla (variante 1: sábana revuelta y manchas). */
const cotParts = (dirty: boolean): PropPart[] => [
  ...legs("metal", 2.0, 0.72, 0.52, 0.06),
  B("metal", 2.0, 0.05, 0.75, 0, 0.56, 0), B("metal", 0.4, 0.7, 0.05, -0.8, 0.92, -0.38),
  B("metal", 0.4, 0.7, 0.05, 0.8, 0.92, -0.38),
  B(dirty ? "rust" : "glass", 1.9, 0.1, 0.66, 0, 0.63, 0), B("dark", 0.45, 0.12, 0.5, -0.72, 0.7, 0),
  ...(dirty ? [B("paper", 0.5, 0.06, 0.4, 0.4, 0.7, 0.1, [0, 0.5, 0])] : [B("accent", 0.9, 0.02, 0.05, 0, 0.66, -0.3)]),
  C("metal", 0.04, 1.3, 0.95, 0.65, -0.30), C("metal", 0.04, 1.3, 0.95, 0.65, 0.30),
];

/** Estantería de pared con cajas y bidones. */
const shelfParts = (empty: boolean): PropPart[] => {
  const out: PropPart[] = [];
  for (let i = 0; i < 4; i++) out.push(B("metal", 2.0, 0.05, 0.45, 0, 0.45 + i * 0.52, 0), B("dark", 2.0, 0.02, 0.02, 0, 0.42 + i * 0.52, 0.22));
  out.push(B("metal", 0.06, 1.9, 0.45, -0.97, 0.95, 0), B("metal", 0.06, 1.9, 0.45, 0.97, 0.95, 0));
  if (!empty) {
    out.push(B("rust", 0.6, 0.34, 0.32, -0.5, 0.68, 0), B("warm", 0.45, 0.28, 0.3, 0.4, 0.65, 0), B("rust", 0.52, 0.3, 0.3, -0.35, 1.2, 0), B("paper", 0.35, 0.24, 0.22, 0.55, 1.24, 0), B("rust", 0.5, 0.32, 0.3, -0.2, 1.72, 0.02));
  }
  return out;
};

export const PROP_DEFS: Record<PropKind, PropDef> = {
  desk: { id: "desk", w: 1.95, d: 1.5, h: 1.2, parts: deskParts(true), alt: deskParts(false) },
  locker: { id: "locker", w: 1.0, d: 0.8, h: 2.0, parts: lockerParts(false), alt: lockerParts(true) },
  bunk: { id: "bunk", w: 2.55, d: 1.0, h: 2.05, parts: bunkParts(true), alt: bunkParts(false), big: true },
  cot: { id: "cot", w: 2.0, d: 0.8, h: 1.3, parts: cotParts(false), alt: cotParts(true) },
  shelf: { id: "shelf", w: 2.05, d: 0.5, h: 1.95, parts: shelfParts(false), alt: shelfParts(true), big: true },
  vending: {
    id: "vending", w: 1.0, d: 0.85, h: 2.0,
    parts: [B("warm", 0.95, 1.95, 0.8, 0, 1.0, 0), B("glass", 0.6, 1.3, 0.03, -0.1, 1.1, 0.42), B("dark", 0.7, 0.2, 0.1, 0, 1.85, 0.44), B("accent", 0.5, 0.06, 0.05, 0.15, 0.7, 0.45), B("accent", 0.5, 0.06, 0.05, 0.15, 0.5, 0.45), B("dark", 0.5, 0.22, 0.25, 0.15, 0.25, 0.4)],
    alt: [B("metal", 0.95, 1.95, 0.8, 0, 1.0, 0), B("dark", 0.6, 1.3, 0.03, -0.1, 1.1, 0.42), B("dark", 0.7, 0.2, 0.1, 0, 1.85, 0.44)],
  },
  console: {
    id: "console", w: 1.7, d: 0.95, h: 1.7,
    parts: [B("dark", 1.3, 0.9, 0.7, 0, 0.45, 0), B("metal", 1.45, 0.08, 0.85, 0, 0.93, 0.02, [-0.32, 0, 0]), B("screen", 1.2, 0.5, 0.03, 0, 1.02, 0.18, [-0.32, 0, 0]), B("accent", 1.3, 0.03, 0.03, 0, 0.95, -0.3), C("metal", 0.08, 0.42, 0.55, 0.21, -0.32), B("dark", 1.0, 0.3, 0.5, 0.1, 0.15, 0.5)],
    alt: [B("dark", 1.3, 0.9, 0.7, 0, 0.45, 0), B("metal", 1.45, 0.08, 0.85, 0, 0.93, 0.02, [-0.32, 0, 0]), B("dark", 1.2, 0.5, 0.03, 0, 1.02, 0.18, [-0.32, 0, 0]), B("warm", 1.3, 0.03, 0.03, 0, 0.95, -0.3), C("metal", 0.08, 0.42, 0.55, 0.21, -0.32), B("dark", 0.2, 0.12, 0.2, 0.62, 0.6, 0.36, [0.4, 0.2, 0.5])],
  },
  barrel: {
    id: "barrel", w: 0.62, d: 0.62, h: 0.92,
    parts: [C("rust", 0.3, 0.88, 0, 0.44, 0), T("metal", 0.31, 0.03, 0, 0.72, 0, [Math.PI / 2, 0, 0]), T("metal", 0.31, 0.03, 0, 0.2, 0, [Math.PI / 2, 0, 0]), C("dark", 0.16, 0.03, 0, 0.89, 0)],
    alt: [C("rust", 0.3, 0.86, 0, 0.26, 0, [0, 0, 1.42]), T("metal", 0.31, 0.03, 0.68, 0.26, 0, [0, 0, 1.42]), T("dark", 0.22, 0.02, 0.9, 0.01, 0.3)],
  },
  pallet: {
    id: "pallet", w: 1.3, d: 1.1, h: 1.0,
    parts: [B("rust", 1.25, 0.06, 1.05, 0, 0.1, 0), B("rust", 1.25, 0.06, 1.05, 0, 0.24, 0), ...[-0.5, 0, 0.5].map((x) => B("dark", 0.12, 0.1, 1.05, x, 0.05, 0)), B("warm", 0.6, 0.45, 0.55, -0.25, 0.48, 0), B("warm", 0.5, 0.35, 0.45, 0.3, 0.42, 0.1, [0, 0.3, 0])],
    alt: [B("rust", 1.25, 0.06, 1.05, 0, 0.1, 0, [0.05, 0.05, 0.02]), B("rust", 1.25, 0.06, 1.05, 0, 0.24, 0, [0.05, 0.05, 0.02]), ...[-0.5, 0, 0.5].map((x) => B("dark", 0.12, 0.1, 1.05, x, 0.05, 0)), B("warm", 0.5, 0.3, 0.45, 0.2, 0.35, 0.2, [0.2, 0.4, 0.1]), B("paper", 0.3, 0.02, 0.2, -0.2, 0.27, 0.3)],
  },
  cart: {
    id: "cart", w: 1.3, d: 0.7, h: 1.05,
    parts: [B("metal", 1.2, 0.06, 0.6, 0, 0.32, 0), B("metal", 1.2, 0.05, 0.05, 0, 0.7, -0.26), B("metal", 1.2, 0.05, 0.05, 0, 0.7, 0.26), C("metal", 0.03, 0.4, -0.55, 0.5, -0.26), C("metal", 0.03, 0.4, -0.55, 0.5, 0.26), B("metal", 0.04, 0.04, 0.56, -0.55, 0.72, 0), ...[[-0.45, -0.26], [0.45, -0.26], [-0.45, 0.26], [0.45, 0.26]].map(([x, z]) => C("dark", 0.13, 0.1, x, 0.13, z, [Math.PI / 2, 0, 0])), B("rust", 0.35, 0.25, 0.3, 0.15, 0.48, 0)],
    alt: [B("rust", 1.1, 0.05, 0.55, 0.2, 0.22, 0.3, [0, 0.5, 0.9]), ...[[0.1, -0.3], [0.6, 0.1]].map(([x, z]) => C("dark", 0.13, 0.1, x, 0.13, z, [Math.PI / 2, 0, 0])), B("metal", 0.05, 0.5, 0.5, -0.35, 0.26, 0.3, [0.2, 0.4, 0.8])],
  },
  extinguisher: {
    id: "extinguisher", w: 0.35, d: 0.35, h: 0.85,
    parts: [C("accent", 0.15, 0.6, 0, 0.34, 0), C("dark", 0.09, 0.12, 0, 0.68, 0), B("dark", 0.08, 0.06, 0.2, 0, 0.74, 0.06), B("paper", 0.16, 0.1, 0.01, 0, 0.44, 0.15), C("dark", 0.17, 0.04, 0, 0.02, 0)],
    alt: [C("accent", 0.15, 0.6, 0.3, 0.16, 0, [0, 0, 1.5]), C("dark", 0.09, 0.12, 0.63, 0.1, 0, [0, 0, 1.5]), T("dark", 0.3, 0.02, 0.05, 0.02, 0.05, [Math.PI / 2, 0, 0])],
  },
  bin: {
    id: "bin", w: 0.45, d: 0.45, h: 0.75,
    parts: [C("dark", 0.22, 0.62, 0, 0.31, 0), T("metal", 0.23, 0.025, 0, 0.63, 0, [Math.PI / 2, 0, 0]), C("metal", 0.2, 0.03, 0, 0.63, 0), B("paper", 0.14, 0.08, 0.12, 0.06, 0.68, 0.02, [0.4, 0.3, 0])],
    alt: [C("dark", 0.22, 0.62, -0.28, 0.22, 0, [0, 0, 1.47]), T("metal", 0.23, 0.025, -0.55, 0.02, 0, [0, 0, 1.47]), B("paper", 0.14, 0.02, 0.16, 0.1, 0.02, 0.2, [0, 0.4, 0])],
  },
  plant: {
    id: "plant", w: 0.8, d: 0.8, h: 1.35,
    parts: [C("rust", 0.24, 0.42, 0, 0.21, 0), C("dark", 0.2, 0.03, 0, 0.42, 0), C("green", 0.4, 0.3, 0, 0.55, 0), B("green", 0.12, 0.5, 0.12, 0.16, 0.75, 0.06, [0.2, 0, 0.3]), B("green", 0.12, 0.55, 0.12, -0.18, 0.78, -0.05, [0, 0, -0.25]), B("green", 0.1, 0.4, 0.1, 0.03, 0.8, 0.22, [0.3, 0, 0])],
    alt: [C("rust", 0.24, 0.42, 0, 0.21, 0), B("green", 0.1, 0.35, 0.1, 0.14, 0.55, 0, [0.6, 0, 0.7]), B("green", 0.09, 0.32, 0.09, -0.12, 0.52, 0.05, [0, 0.4, -0.5]), B("paper", 0.2, 0.02, 0.15, 0.1, 0.43, 0.15)],
  },
  poster: {
    id: "poster", w: 1.25, d: 0.12, h: 1.0,
    parts: [B("paper", 1.2, 0.9, 0.02, 0, 1.5, 0), B("dark", 1.3, 0.06, 0.05, 0, 1.98, 0.01), B("dark", 1.3, 0.06, 0.05, 0, 1.02, 0.01), B("tint", 1.0, 0.22, 0.03, 0, 1.66, 0.02), B("dark", 0.7, 0.08, 0.03, -0.12, 1.36, 0.02)],
    alt: [B("paper", 1.2, 0.9, 0.02, 0, 1.5, 0), B("dark", 1.3, 0.06, 0.05, 0, 1.98, 0.01), B("dark", 1.3, 0.06, 0.05, 0, 1.02, 0.01), B("paper", 0.45, 0.5, 0.03, 0.36, 1.22, 0.03, [0, 0, 0.5])],
  },
  screen: {
    id: "screen", w: 1.7, d: 0.2, h: 1.1,
    parts: [B("dark", 1.65, 0.95, 0.1, 0, 1.5, 0), B("screen", 1.45, 0.75, 0.03, 0, 1.5, 0.06), B("accent", 1.65, 0.04, 0.12, 0, 1.99, 0.02), C("pipe", 0.04, 0.9, 0, 1.0, 0)],
    alt: [B("dark", 1.65, 0.95, 0.1, 0, 1.5, 0), B("dark", 1.45, 0.75, 0.03, 0, 1.5, 0.06), B("warm", 1.65, 0.04, 0.12, 0, 1.99, 0.02), B("accent", 0.3, 0.04, 0.04, 0.4, 1.4, 0.07, [0, 0, 0.6])],
  },
  cable: {
    id: "cable", w: 2.4, d: 1.6, h: 0.25,
    parts: [B("dark", 2.2, 0.04, 0.07, 0, 0.03, 0.25, [0, 0.5, 0]), B("dark", 2.0, 0.04, 0.07, 0.2, 0.05, -0.15, [0, -0.35, 0]), T("dark", 0.22, 0.05, 0.5, 0.03, 0.35, [Math.PI / 2, 0, 0]), T("dark", 0.18, 0.05, -0.4, 0.03, -0.25, [Math.PI / 2, 0, 0])],
    alt: [C("dark", 0.04, 1.2, 0, 0.9, 0, [0, 0, 0.4]), B("dark", 0.06, 0.05, 1.0, 0.25, 0.35, 0.1, [0, 0.6, 0]), T("dark", 0.2, 0.04, 0.3, 0.3, 0.2, [0.4, 0.3, 0.5])],
  },
  pipe: {
    id: "pipe", w: 2.8, d: 0.5, h: 0.5,
    parts: [C("pipe", 0.16, 2.6, 0, 0.18, 0, [0, 0, Math.PI / 2]), C("metal", 0.2, 0.1, -0.9, 0.18, 0, [0, 0, Math.PI / 2]), C("metal", 0.2, 0.1, 0.9, 0.18, 0, [0, 0, Math.PI / 2]), C("warm", 0.22, 0.18, 0.35, 0.18, 0, [0, 0, Math.PI / 2]), T("tint", 0.3, 0.04, 0.35, 0.4, 0, [Math.PI / 2, 0, 0])],
    alt: [C("pipe", 0.18, 2.0, -0.3, 0.2, 0.2, [0.1, 0.4, Math.PI / 2]), C("metal", 0.22, 0.12, -1.2, 0.12, 0.2, [0, 0.4, Math.PI / 2]), B("tint", 0.4, 0.03, 0.3, 0.4, 0.02, 0.5, [0, 0.6, 0])],
  },
  rubble: {
    id: "rubble", w: 1.4, d: 1.1, h: 0.35,
    parts: [B("dark", 0.5, 0.16, 0.4, -0.2, 0.08, 0.1, [0.2, 0.4, 0.1]), B("rust", 0.3, 0.2, 0.3, 0.3, 0.1, -0.1, [0.3, 0.2, 0.4]), B("dark", 0.25, 0.1, 0.2, 0.1, 0.05, 0.3, [0, 0.7, 0]), B("metal", 0.5, 0.03, 0.06, -0.1, 0.03, -0.25, [0, 0.9, 0.1]), B("paper", 0.2, 0.01, 0.15, 0.35, 0.02, 0.25, [0, 0.3, 0])],
    alt: [B("dark", 0.6, 0.2, 0.5, 0.15, 0.1, 0, [0.2, 0.4, 0.1]), B("warm", 0.25, 0.15, 0.25, -0.25, 0.08, 0.15, [0.4, 0, 0.2]), C("dark", 0.06, 0.5, -0.1, 0.03, 0.3, [0.2, 0.5, 0])],
  },
  ammocrate: {
    id: "ammocrate", w: 0.9, d: 0.6, h: 0.55,
    parts: [B("warm", 0.85, 0.4, 0.55, 0, 0.22, 0), B("dark", 0.8, 0.04, 0.5, 0, 0.03, 0), B("metal", 0.82, 0.04, 0.1, 0, 0.42, -0.2), B("dark", 0.78, 0.02, 0.46, 0, 0.43, 0), ...[-0.2, 0, 0.2].map((x) => B("accent", 0.08, 0.12, 0.2, x, 0.48, 0.05))],
    alt: [B("warm", 0.85, 0.4, 0.55, 0, 0.22, 0), B("metal", 0.82, 0.05, 0.56, 0, 0.46, -0.32, [-1.1, 0, 0]), B("dark", 0.78, 0.03, 0.46, 0, 0.44, 0), B("dark", 0.1, 0.14, 0.1, 0.3, 0.5, 0.1, [0.3, 0.2, 0]), B("paper", 0.18, 0.01, 0.12, -0.25, 0.02, 0.35)],
  },
  barricade: {
    id: "barricade", w: 2.6, d: 0.8, h: 1.15, big: true,
    parts: [B("warm", 2.5, 0.26, 0.62, 0, 0.13, 0), B("warm", 2.3, 0.26, 0.56, 0.1, 0.39, 0), B("warm", 2.1, 0.26, 0.5, -0.05, 0.65, 0), B("warm", 1.8, 0.26, 0.44, 0.12, 0.91, 0), B("rust", 2.6, 0.06, 0.07, 0, 0.55, 0.42, [0, 0, 0.1]), B("rust", 0.07, 0.9, 0.07, -0.9, 0.55, 0.3), B("rust", 0.07, 0.9, 0.07, 0.9, 0.55, 0.3), T("accent", 0.3, 0.05, 0.8, 0.05, 0.3, [Math.PI / 2, 0, 0])],
    alt: [B("rust", 2.4, 0.3, 0.6, 0, 0.16, 0, [0, 0.12, 0]), B("warm", 1.8, 0.24, 0.5, 0.3, 0.42, 0.1), B("rust", 2.0, 0.06, 0.07, -0.2, 0.5, 0.5, [0, 0, -0.4]), B("dark", 0.3, 0.2, 0.3, -0.8, 0.1, 0.4, [0.3, 0.4, 0])],
  },
  floodlight: {
    id: "floodlight", w: 1.0, d: 0.9, h: 2.2,
    parts: [C("metal", 0.06, 2.0, 0.1, 1.0, 0), B("metal", 0.7, 0.05, 0.7, 0.1, 0.03, 0, [0, 0.4, 0]), B("dark", 0.6, 0.4, 0.28, 0.1, 2.05, 0, [0.4, 0, 0]), B("glow", 0.5, 0.3, 0.06, 0.1, 2.08, 0.17, [0.4, 0, 0]), B("accent", 0.62, 0.03, 0.3, 0.1, 2.26, 0.01, [0.4, 0, 0])],
    alt: [C("metal", 0.06, 1.8, 0.7, 0.2, 0.7, [1.2, 0.3, 0.5]), B("dark", 0.6, 0.4, 0.28, -0.2, 0.25, 0.85, [0.6, 0.5, 1.1]), B("glow", 0.5, 0.3, 0.06, -0.2, 0.2, 0.9, [0.6, 0.5, 1.1]), B("accent", 0.62, 0.03, 0.3, -0.2, 0.34, 0.79, [0.6, 0.5, 1.1])],
  },
  fieldbed: {
    id: "fieldbed", w: 2.0, d: 0.75, h: 0.6,
    parts: [B("metal", 1.95, 0.05, 0.65, 0, 0.42, 0), ...legs("metal", 1.9, 0.6, 0.42, 0.05), B("warm", 1.85, 0.12, 0.6, 0, 0.5, 0), B("dark", 0.4, 0.1, 0.45, -0.7, 0.56, 0), B("metal", 1.4, 0.03, 0.05, 0, 0.15, 0.1), B("metal", 1.4, 0.03, 0.05, 0, 0.15, -0.1)],
    alt: [B("metal", 1.95, 0.05, 0.65, 0.1, 0.3, 0.1, [0.1, 0, 0.2]), B("warm", 1.7, 0.1, 0.55, 0.1, 0.38, 0.1, [0.1, 0, 0.2]), B("dark", 0.4, 0.1, 0.45, -0.5, 0.16, 0.28, [0.3, 0.2, 0.5])],
  },
  generator: {
    id: "generator", w: 1.5, d: 1.1, h: 1.15, big: true,
    parts: [bevel("metal", 1.4, 0.85, 1.0, 0, 0.45, 0)[0], bevel("metal", 1.4, 0.85, 1.0, 0, 0.45, 0)[1], B("dark", 1.2, 0.12, 0.8, 0, 0.94, 0), C("pipe", 0.08, 0.6, 0.5, 1.25, -0.2), C("pipe", 0.08, 0.4, 0.5, 1.25, -0.2, [0, 0, 1.3]), B("screen", 0.5, 0.3, 0.03, -0.35, 0.62, 0.52), B("accent", 0.24, 0.24, 0.03, 0.35, 0.62, 0.52), C("dark", 0.34, 0.14, 0, 0.06, 0.02), B("dark", 0.9, 0.06, 0.7, 0, 0.12, 0)],
    alt: [B("metal", 1.4, 0.85, 1.0, 0, 0.45, 0, [0, 0.1, 0]), B("dark", 1.2, 0.12, 0.8, 0, 0.94, 0, [0, 0.1, 0]), B("dark", 0.5, 0.3, 0.03, -0.35, 0.62, 0.52), B("warm", 0.24, 0.24, 0.03, 0.35, 0.62, 0.52), C("pipe", 0.08, 0.4, 0.65, 0.85, -0.3, [0.3, 0, 0.8]), B("dark", 0.35, 0.02, 0.25, 0.3, 1.0, 0.2)],
  },
  turret_broken: {
    id: "turret_broken", w: 1.0, d: 1.0, h: 1.5, big: true,
    parts: [C("dark", 0.3, 0.3, 0, 0.15, 0), C("metal", 0.14, 0.8, 0, 0.68, 0), C("metal", 0.22, 0.5, 0, 1.3, 0, [0.9, 0.3, 0]), B("dark", 0.16, 0.16, 0.8, 0.1, 1.42, 0.25, [0.9, 0.3, 0]), B("tint", 0.1, 0.1, 0.12, 0.1, 1.42, 0.68, [0.9, 0.3, 0]), B("dark", 0.6, 0.05, 0.05, 0, 0.85, -0.2, [0, 0.5, 0.2]), B("accent", 0.8, 0.03, 0.03, 0.2, 0.1, 0.4, [0, 0.7, 0])],
    alt: [C("dark", 0.3, 0.3, 0, 0.15, 0), C("metal", 0.14, 0.6, 0.2, 0.5, 0.1, [0.4, 0, -0.6]), B("dark", 0.16, 0.16, 0.7, 0.5, 0.75, 0.35, [0.4, 0, -0.6]), T("accent", 0.2, 0.03, -0.4, 0.05, 0.3, [Math.PI / 2, 0, 0])],
  },
  server: {
    id: "server", w: 1.2, d: 0.9, h: 2.25, big: true,
    parts: [B("dark", 1.1, 2.15, 0.8, 0, 1.1, 0), B("metal", 1.15, 0.05, 0.85, 0, 0.05, 0), B("metal", 1.15, 0.05, 0.85, 0, 2.2, 0), ...Array.from({ length: 8 }, (_, i) => B("metal", 0.95, 0.02, 0.02, 0, 0.28 + i * 0.23, 0.41)), ...Array.from({ length: 8 }, (_, i) => B(i % 3 ? "accent" : "warm", 0.05, 0.05, 0.02, 0.4, 0.3 + i * 0.23, 0.42)), B("screen", 0.24, 0.14, 0.02, -0.3, 2.05, 0.42), T("pipe", 0.09, 0.02, 0.5, 0.12, 0, [Math.PI / 2, 0, 0])],
    alt: [B("dark", 1.1, 2.15, 0.8, 0, 1.1, 0, [0.06, 0, 0.08]), B("metal", 1.15, 0.05, 0.85, 0, 0.05, 0), ...Array.from({ length: 7 }, (_, i) => B("metal", 0.95, 0.02, 0.02, 0, 0.28 + i * 0.23, 0.41)), B("dark", 0.3, 0.3, 0.02, 0.2, 1.6, 0.45), C("pipe", 0.08, 0.4, 0.3, 0.25, 0.6, [1.2, 0.3, 0.4])],
  },
  terminal: {
    id: "terminal", w: 0.9, d: 0.7, h: 1.5,
    parts: [B("dark", 0.5, 0.9, 0.35, 0, 0.45, 0), B("metal", 0.9, 0.06, 0.6, 0, 0.93, 0), B("screen", 0.8, 0.5, 0.03, 0, 1.2, 0.18, [-0.2, 0, 0]), B("dark", 0.86, 0.54, 0.05, 0, 1.2, 0.14, [-0.2, 0, 0]), B("accent", 0.6, 0.03, 0.03, 0, 1.44, 0.17, [-0.2, 0, 0]), C("pipe", 0.04, 0.9, 0, 0.45, -0.2)],
    alt: [B("dark", 0.5, 0.9, 0.35, 0, 0.45, 0), B("metal", 0.9, 0.06, 0.6, 0, 0.93, 0), B("dark", 0.8, 0.5, 0.03, 0, 1.2, 0.18, [-0.2, 0, 0]), B("dark", 0.86, 0.54, 0.05, 0, 1.2, 0.14, [-0.2, 0, 0]), B("warm", 0.6, 0.03, 0.03, 0, 1.44, 0.17, [-0.2, 0, 0]), B("paper", 0.22, 0.16, 0.01, 0.2, 1.2, 0.19, [-0.2, 0, 0])],
  },
  neon: {
    id: "neon", w: 1.6, d: 0.25, h: 0.9,
    parts: [B("dark", 1.5, 0.7, 0.12, 0, 1.8, 0), B("tint", 1.35, 0.55, 0.04, 0, 1.8, 0.07), B("dark", 0.1, 0.55, 0.1, -0.75, 1.8, 0.02), B("dark", 0.1, 0.55, 0.1, 0.75, 1.8, 0.02), B("dark", 1.5, 0.08, 0.08, 0, 1.45, 0)],
    alt: [B("dark", 1.5, 0.7, 0.12, 0, 1.8, 0), B("dark", 1.35, 0.55, 0.04, 0, 1.8, 0.07), B("dark", 0.1, 0.55, 0.1, -0.75, 1.8, 0.02), B("dark", 0.1, 0.55, 0.1, 0.75, 1.8, 0.02), B("warm", 0.5, 0.04, 0.03, 0.3, 1.68, 0.09, [0, 0, 0.1]), B("dark", 1.5, 0.08, 0.08, 0, 1.45, 0)],
  },
  container: {
    id: "container", w: 5.9, d: 2.45, h: 2.6, big: true,
    parts: [B("rust", 5.8, 2.4, 2.35, 0, 1.2, 0), ...[-1.9, -1.15, -0.4, 0.35, 1.1, 1.85].map((x) => B("dark", 0.1, 2.3, 2.4, x, 1.2, 0)), B("dark", 0.1, 0.25, 2.4, 0, 0.14, 0), B("dark", 0.1, 0.25, 2.4, 0, 2.3, 0), B("metal", 0.2, 2.2, 0.08, -2.7, 1.2, 1.12), B("metal", 0.2, 2.2, 0.08, -2.7, 1.2, -1.12), B("tint", 0.8, 0.5, 0.02, 0.9, 1.4, 1.19), B("accent", 4.0, 0.05, 0.03, 0.2, 2.25, 1.2)],
    alt: [B("rust", 5.8, 2.4, 2.35, 0, 1.2, 0), ...[-1.9, -1.15, -0.4, 0.35, 1.1, 1.85].map((x) => B("dark", 0.1, 2.3, 2.4, x, 1.2, 0)), B("dark", 2.6, 2.2, 0.06, -1.5, 1.2, 1.2, [0, 0.5, 0]), B("tint", 0.8, 0.5, 0.02, 0.9, 1.4, 1.19), B("warm", 4.0, 0.05, 0.03, 0.2, 2.25, 1.2)],
  },
  stall: {
    id: "stall", w: 2.6, d: 1.6, h: 2.4, big: true,
    parts: [B("rust", 2.5, 0.9, 1.2, 0, 0.45, 0), B("warm", 2.7, 0.08, 1.5, 0, 0.95, 0.05), B("metal", 0.06, 1.2, 0.06, -1.2, 1.55, -0.6), B("metal", 0.06, 1.2, 0.06, 1.2, 1.55, -0.6), B("tint", 2.8, 0.08, 1.7, 0, 2.2, 0, [0.06, 0, 0]), B("dark", 0.07, 1.3, 0.07, 1.2, 1.55, 0.65), B("dark", 0.07, 1.3, 0.07, -1.2, 1.55, 0.65), B("warm", 0.5, 0.3, 0.4, -0.8, 1.13, 0), B("paper", 0.26, 0.16, 0.02, 0.9, 1.5, -0.58)],
    alt: [B("rust", 2.5, 0.9, 1.2, 0, 0.45, 0), B("dark", 2.7, 0.08, 1.5, 0, 0.95, 0.05), B("metal", 0.06, 1.2, 0.06, -1.2, 1.55, -0.6), B("metal", 0.06, 1.2, 0.06, 1.2, 1.55, -0.6), B("dark", 2.4, 0.06, 1.6, 0.2, 1.9, 0.2, [0.15, 0, 0.1]), B("dark", 0.07, 1.0, 0.07, 1.1, 1.2, 0.65, [0.2, 0, 0.3]), B("dark", 0.07, 1.3, 0.07, -1.2, 1.55, 0.65), B("paper", 0.2, 0.12, 0.02, 0.5, 1.02, 0.62, [0.1, 0, 0])],
  },
  elevator: {
    id: "elevator", w: 2.2, d: 1.6, h: 3.0, big: true,
    parts: [B("metal", 0.2, 2.8, 0.2, -0.9, 1.4, -0.6), B("metal", 0.2, 2.8, 0.2, 0.9, 1.4, -0.6), B("metal", 0.2, 2.8, 0.2, -0.9, 1.4, 0.6), B("metal", 0.2, 2.8, 0.2, 0.9, 1.4, 0.6), B("dark", 2.0, 0.25, 1.3, 0, 2.75, 0), T("rust", 0.55, 0.07, 0, 2.45, 0, [0, 0, Math.PI / 2]), C("dark", 0.06, 0.3, 0, 2.45, 0, [Math.PI / 2, 0, 0]), C("pipe", 0.025, 2.2, -0.35, 1.3, 0), C("pipe", 0.025, 2.2, 0.35, 1.3, 0), B("rust", 0.7, 1.0, 0.6, 0, 0.6, 0), B("warm", 0.5, 0.2, 0.4, 0, 1.12, 0)],
    alt: [B("metal", 0.2, 2.8, 0.2, -0.9, 1.4, -0.6, [0.05, 0, 0]), B("metal", 0.2, 2.8, 0.2, 0.9, 1.4, -0.6), B("metal", 0.2, 2.8, 0.2, -0.9, 1.4, 0.6), B("metal", 0.2, 2.8, 0.2, 0.9, 1.4, 0.6, [-0.04, 0, 0]), B("dark", 2.0, 0.25, 1.3, 0, 2.75, 0), T("rust", 0.55, 0.07, 0, 2.4, 0, [0.2, 0, Math.PI / 2]), C("pipe", 0.025, 2.0, -0.5, 1.2, 0.1, [0, 0, 0.3]), B("rust", 0.5, 0.8, 0.5, 0, 0.5, 0, [0.1, 0, 0]), B("warm", 0.4, 0.16, 0.3, 0, 0.95, 0)],
  },
  minecart: {
    id: "minecart", w: 2.0, d: 1.2, h: 1.1, big: true,
    parts: [B("rust", 0.12, 0.55, 1.1, -0.9, 0.6, 0), B("rust", 0.12, 0.55, 1.1, 0.9, 0.6, 0), B("rust", 1.9, 0.5, 0.1, 0, 0.6, 0.55), B("rust", 1.9, 0.5, 0.1, 0, 0.6, -0.55), B("rust", 1.9, 0.06, 1.1, 0, 0.33, 0), B("dark", 0.4, 0.2, 0.3, -0.2, 0.62, 0), B("dark", 0.3, 0.16, 0.24, 0.3, 0.6, 0.1, [0.2, 0.4, 0]), B("dark", 0.5, 0.08, 0.35, 0.1, 0.76, -0.1, [0.3, 0.2, 0]), ...[[-0.6, -0.5], [-0.6, 0.5], [0.6, -0.5], [0.6, 0.5]].map(([x, z]) => C("dark", 0.18, 0.12, x, 0.18, z, [Math.PI / 2, 0, 0])), B("metal", 0.05, 0.05, 1.4, 0, 0.87, 0)],
    alt: [B("rust", 0.12, 0.55, 1.1, -0.9, 0.6, 0, [0, 0.1, 0.12]), B("rust", 0.12, 0.55, 1.1, 0.9, 0.6, 0), B("rust", 1.9, 0.5, 0.1, 0, 0.6, 0.55), B("rust", 1.9, 0.5, 0.1, 0, 0.6, -0.55), B("rust", 1.9, 0.06, 1.1, 0, 0.33, 0), B("dark", 0.6, 0.18, 0.4, -0.4, 0.55, 0.1, [0.15, 0.3, 0.1]), ...[0.2, 0.5].map((x) => C("dark", 0.16, 0.1, x, 0.16, 0.6, [Math.PI / 2, 0, 0]))],
  },
  halfrender: {
    id: "halfrender", w: 1.8, d: 1.4, h: 2.2, big: true,
    parts: [B("tint", 1.3, 1.8, 0.05, 0, 0.9, 0.5), B("tint", 0.05, 1.8, 1.2, -0.65, 0.9, 0), B("tint", 0.05, 1.8, 1.2, 0.65, 0.9, 0), B("tint", 1.3, 0.05, 1.2, 0, 1.8, 0), B("tint", 1.3, 0.05, 1.2, 0, 0.0, 0), B("accent", 0.35, 0.35, 0.35, 0.45, 1.45, 0.3, [0.3, 0.5, 0.1]), B("accent", 0.22, 0.22, 0.22, -0.35, 0.95, 0.4, [0.6, 0.2, 0.4]), B("glow", 0.05, 1.5, 0.05, -0.4, 0.85, -0.35)],
    alt: [B("tint", 1.3, 0.04, 1.2, 0, 1.4, 0), B("tint", 0.05, 1.4, 0.05, -0.65, 0.7, -0.6), B("tint", 0.05, 1.4, 0.05, 0.65, 0.7, -0.6), B("accent", 0.3, 0.3, 0.3, 0.3, 1.9, -0.2, [0.5, 0.1, 0.3]), B("accent", 0.18, 0.18, 0.18, -0.5, 1.6, 0.3, [0.2, 0.7, 0]), B("glow", 0.7, 0.03, 0.7, 0.2, 0.4, 0.1, [0.2, 0.3, 0.1])],
  },
};

// (los que se veían más sencillos se rehacen en detail.ts; la huella y la altura son las mismas)
for (const [id, d] of Object.entries({ ...DETAIL, ...DETAIL2 })) Object.assign(PROP_DEFS[id as PropKind], d);

/** Orden estable del catálogo (para la hoja de contacto y las pruebas). */
export const PROP_KINDS = Object.keys(PROP_DEFS) as PropKind[];
/** Cada pieza tiene dos variantes de color/estado (0 = usada/rota, 1 = entera/apagada según la pieza). */
export const PROP_VARIANTS = 2 as const;

// ---------- Juegos por ambientación (qué se ve y con qué peso) ----------
export type PropAmbience = "incursion" | "survival" | "defense" | "hack" | "shaft" | "campaign" | "clone";
export interface PropEntry { id: PropKind; weight: number }
export interface PropSet {
  /** Pieza grande reconocible de la ambientación (se coloca al menos una si cabe). */
  big: PropKind[];
  /** Atrezo agrupado junto a paredes y rincones. */
  items: PropEntry[];
}

const e = (id: PropKind, weight = 1): PropEntry => ({ id, weight });

/** Juegos por tema de incursión (el tema decide qué había en la instalación). */
export const THEME_PROPS: Record<string, PropSet> = {
  datacore: { big: ["server"], items: [e("terminal", 2), e("desk", 2), e("screen", 1.5), e("cable", 2), e("locker", 1), e("bin", 1), e("shelf", 0.8), e("poster", 1)] },
  foundry: { big: ["minecart"], items: [e("barrel", 2), e("pallet", 2), e("cart", 1.5), e("pipe", 1.5), e("rubble", 2), e("extinguisher", 1.5), e("ammocrate", 1), e("shelf", 1)] },
  labyrinth: { big: ["shelf"], items: [e("shelf", 2), e("desk", 2), e("cot", 1), e("bin", 1.5), e("rubble", 1.5), e("poster", 2), e("plant", 1), e("cable", 1)] },
  arena: { big: ["barricade"], items: [e("barricade", 2), e("ammocrate", 2), e("floodlight", 2), e("barrel", 1.5), e("rubble", 2), e("cart", 0.8), e("fieldbed", 1)] },
  biolab: { big: ["bunk"], items: [e("plant", 2), e("shelf", 2), e("desk", 2), e("locker", 1), e("barrel", 1.5), e("bin", 1), e("extinguisher", 1), e("screen", 1), e("bunk", 0.8)] },
  archive: { big: ["shelf"], items: [e("shelf", 3), e("desk", 2), e("terminal", 2), e("vending", 1), e("plant", 1.5), e("bin", 1), e("poster", 1)] },
  reactor: { big: ["generator"], items: [e("barrel", 2), e("pipe", 2), e("cable", 2), e("extinguisher", 2), e("rubble", 1.5), e("cart", 1), e("pallet", 1)] },
  skyline: { big: ["container"], items: [e("container", 1), e("stall", 2), e("neon", 2), e("cart", 1.5), e("bin", 1), e("rubble", 2), e("barrel", 1), e("poster", 1)] },
  nexus: { big: ["server", "generator", "container"], items: [e("desk", 2), e("terminal", 2), e("barrel", 1), e("rubble", 2), e("locker", 1), e("cable", 1.5), e("plant", 1)] },
  citadel: { big: ["elevator"], items: [e("terminal", 2), e("server", 1), e("barricade", 1.5), e("screen", 1.5), e("barrel", 1), e("bin", 1), e("poster", 1)] },
};

/** Juegos de los otros modos: lo que cuenta qué pasaba allí. */
export const MODE_PROPS: Record<Exclude<PropAmbience, "incursion" | "campaign">, PropSet> = {
  survival: { big: ["barricade"], items: [e("barricade", 3), e("ammocrate", 2), e("floodlight", 2.5), e("fieldbed", 2), e("cot", 1.5), e("barrel", 1.5), e("cart", 1), e("extinguisher", 1), e("rubble", 2), e("bin", 0.8)] },
  defense: { big: ["generator"], items: [e("generator", 2), e("cable", 3), e("turret_broken", 2), e("barricade", 2), e("ammocrate", 2), e("floodlight", 1.5), e("barrel", 1), e("terminal", 1), e("rubble", 1.5)] },
  hack: { big: ["server"], items: [e("server", 2), e("terminal", 2.5), e("halfrender", 2.5), e("cable", 2), e("screen", 1.5), e("desk", 1.5), e("locker", 1), e("bin", 1)] },
  shaft: { big: ["elevator"], items: [e("elevator", 1.2), e("minecart", 1.5), e("generator", 1.5), e("pipe", 2), e("barrel", 1.5), e("pallet", 1.5), e("cart", 1), e("rubble", 2), e("cable", 1.5)] },
  clone: { big: ["container"], items: [e("stall", 2.5), e("neon", 2), e("container", 1.5), e("cart", 1), e("bin", 1.5), e("rubble", 2), e("barrel", 1), e("poster", 1.5), e("plant", 0.8)] },
};

/** Juego de una sala según el modo y el tema/nivel. */
export function propSetFor(amb: PropAmbience, theme?: string): PropSet {
  if (amb === "incursion" || amb === "campaign") return THEME_PROPS[theme ?? ""] ?? THEME_PROPS.nexus;
  return MODE_PROPS[amb];
}
