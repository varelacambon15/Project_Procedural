// Atrezo puro del campo de tiro y la recepción del hall (sin Three.js ni DOM): medidas y posiciones que `world.ts`
// convierte en cajas estáticas. Los focos son emisivos (ninguna luz real) y todo se fusiona con `mergeStatic`.
export interface PropBox { w: number; h: number; d: number; x: number; y: number; z: number }

export const RANGE = { W: 48, H: 7.5, FRONT: -82, BACK_LOCAL: 4.5 } as const;
/** Calles del campo de tiro (coordenada x local de `rg`; `world.ts` usa la misma lista para consolas y carriles). */
export const RANGE_LANES = [-12.5, -7.5, -2.5, 2.5, 7.5, 12.5] as const;
/** Líneas de distancia rotuladas en el suelo: cada foco se alinea con una de ellas. */
export const RANGE_DIST = [5, 10, 15, 25, 35, 50, 75] as const;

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
