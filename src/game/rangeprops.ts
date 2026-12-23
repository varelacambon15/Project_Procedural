// Atrezo puro del campo de tiro y la recepción del hall (sin Three.js ni DOM): medidas y posiciones que `world.ts`
// convierte en cajas estáticas. Los focos son emisivos (ninguna luz real) y todo se fusiona con `mergeStatic`.
export interface PropBox { w: number; h: number; d: number; x: number; y: number; z: number }

export const RANGE = { W: 48, H: 7.5, FRONT: -82, BACK_LOCAL: 4.5 } as const;
/** Calles del campo de tiro (coordenada x local de `rg`; `world.ts` usa la misma lista para consolas y carriles). */
export const RANGE_LANES = [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5] as const;
/** Líneas de distancia rotuladas en el suelo: cada foco se alinea con una de ellas. */
export const RANGE_DIST = [5, 10, 15, 25, 35, 50, 75] as const;

/**
 * Mostrador de los puestos (z local). El tirador apoyado en él queda con el centro (los ojos) en z = 0, que es el cero de
 * todas las distancias: líneas, rótulos, focos, dianas y muñecos. Antes el mostrador estaba 1,05 m más atrás y todo
 * quedaba 1,05 m más lejos de lo rotulado (5 m eran 6,05).
 */
export const PLAYER_R = 0.35;
export const BENCH = { z0: -1.35, z1: -PLAYER_R, h: 1.05, half: 15.2 } as const;
/** Mamparas entre puestos (x) y su tramo en z: asoman por detrás del tirador. */
export const DIVIDERS = [-15, -10, -5, 0, 5, 10, 15] as const;
export const DIVIDER = { z0: -1.45, z1: 0.55, h: 2.5 } as const;
/** Diana de papel de cada calle: cuelga del carro del raíl a una distancia rotulada, desplazada `dx` del eje. */
export const TARGETS: readonly { lane: number; dist: number; dx: number }[] = [
  { lane: 0, dist: 25, dx: 1.3 }, { lane: 1, dist: 35, dx: 1.3 }, { lane: 2, dist: 50, dx: 1.3 }, { lane: 3, dist: 10, dx: 1.3 }, { lane: 4, dist: 15, dx: 1.3 }, { lane: 5, dist: 75, dx: 1.3 },
];
export const TARGET = { w: 0.62, h: 1.0, y: 1.35, holes: 12 } as const;
/** Puntuación de un impacto en la silueta (0–10): `u`, `v` desde el centro del pecho, en metros. */
export function targetScore(u: number, v: number): number {
  const r = Math.hypot(u, v * 0.82);
  return r < 0.04 ? 10 : r < 0.09 ? 9 : r < 0.15 ? 8 : r < 0.22 ? 7 : r < 0.3 ? 5 : 0;
}
/** Cintas métricas del suelo: x de cada una, un tic por metro y número en las distancias rotuladas (y cada 10 m). */
export const TAPE = { xs: [-10, 0, 10], w: 0.5, last: 78 } as const;
export const TAPE_NUMBERS = [5, 10, 15, 20, 25, 30, 35, 40, 50, 60, 70, 75] as const;
/** Parabalas del fondo: lamas de acero inclinadas sobre un talud de goma. */
export const TRAP = { z0: -82, z1: -79.2, h: 4.4, bays: 8 } as const;

/** Raíl longitudinal de blancos bajo el techo (por calle). */
export const RAIL = { y: 7.08, w: 0.12, h: 0.14, z0: -4, z1: -78 } as const;
/** Paneles acústicos de las paredes laterales (por debajo de los rótulos de distancia, que empiezan en y = 1.95). */
export const ACOUSTIC = { t: 0.1, h: 1.5, y: 1.15, top: 1.9, z0: -3, z1: -79 } as const;

export type RangePropKind = "rail" | "hanger" | "trolley" | "spotBody" | "spotLens" | "acoustic";
export interface RangeProp extends PropBox { kind: RangePropKind }

/** Raíles con colgantes, carros y focos emisivos por calle y línea de distancia, más los paneles acústicos laterales. */
export function rangePropsLayout(): RangeProp[] {
  const out: RangeProp[] = [];
  const length = RAIL.z1 - RAIL.z0, zc = (RAIL.z0 + RAIL.z1) / 2;
  for (const x of RANGE_LANES) {
    out.push({ kind: "rail", w: RAIL.w, h: RAIL.h, d: length, x, y: RAIL.y, z: zc });
    for (let z = RAIL.z0; z >= RAIL.z1; z -= 8) out.push({ kind: "hanger", w: 0.06, h: 0.45, d: 0.06, x, y: RANGE.H - 0.225, z });
    for (const dist of RANGE_DIST) {
      const z = -dist;
      out.push({ kind: "trolley", w: 0.34, h: 0.2, d: 0.5, x, y: RAIL.y - RAIL.h / 2 - 0.1, z });
      out.push({ kind: "spotBody", w: 0.4, h: 0.2, d: 0.56, x, y: 6.71, z });
      out.push({ kind: "spotLens", w: 0.3, h: 0.04, d: 0.44, x, y: 6.59, z });
    }
  }
  for (const sx of [-1, 1]) {
    out.push({ kind: "acoustic", w: ACOUSTIC.t, h: ACOUSTIC.h, d: ACOUSTIC.z1 - ACOUSTIC.z0, x: sx * (RANGE.W / 2 - ACOUSTIC.t / 2), y: ACOUSTIC.y, z: (ACOUSTIC.z0 + ACOUSTIC.z1) / 2 });
  }
  return out;
}

/** Mostrador de recepción del hall (pared frontal derecha, lejos de puertas y puestos). Coordenadas del mundo. */
export const RECEPTION = { x: 17, z: 2.2, w: 4.4, d: 0.85, h: 1.0 } as const;
export type HallPropKind = "counter" | "counterTrim" | "counterGlow" | "counterScreen";
export interface HallProp extends PropBox { kind: HallPropKind; collide?: boolean; shoot?: boolean }

/** Cuerpo del mostrador (con colisión), tablero, zócalo, franja emisiva, laterales y monitor con pantalla cian. */
export function receptionLayout(): HallProp[] {
  const { x, z, w, d, h } = RECEPTION;
  const fz = z + d / 2; // cara que mira al hall (+z)
  return [
    { kind: "counter", w, h, d, x, y: h / 2, z, collide: true, shoot: true },
    { kind: "counterTrim", w: w + 0.2, h: 0.07, d: d + 0.1, x, y: h + 0.035, z, shoot: false },
    { kind: "counterTrim", w: w - 0.4, h: 0.52, d: 0.04, x, y: 0.56, z: fz + 0.01, shoot: false },
    { kind: "counterGlow", w: w - 0.6, h: 0.04, d: 0.02, x, y: 0.87, z: fz + 0.04, shoot: false },
    { kind: "counterTrim", w: 0.08, h, d: d + 0.07, x: x - w / 2 - 0.04, y: h / 2, z, shoot: false },
    { kind: "counterTrim", w: 0.08, h, d: d + 0.07, x: x + w / 2 + 0.04, y: h / 2, z, shoot: false },
    { kind: "counterTrim", w: 0.06, h: 0.14, d: 0.06, x: x + 1.2, y: h + 0.07, z: z - 0.05, shoot: false },
    { kind: "counterTrim", w: 0.55, h: 0.34, d: 0.05, x: x + 1.2, y: h + 0.3, z: z - 0.06, shoot: false },
    { kind: "counterScreen", w: 0.47, h: 0.26, d: 0.01, x: x + 1.2, y: h + 0.3, z: z - 0.03, shoot: false },
  ];
}
