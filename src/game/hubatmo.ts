// Gradación de ambiente del hub (hall, campo de tiro y sala de mando): solo niebla y hemisferio por zona.
// No crea ni toca luces: el número de luces de la escena queda fijo. Puro (sin Three.js ni DOM) para poder testearlo.
import { CAMPO, HALL } from "./sitios";

export type HubZone = "hall" | "range" | "room";

export interface HubAtmo {
  /** Niebla lineal: color, inicio y fin. */
  fog: { color: number; near: number; far: number };
  /** Luz hemisférica: color de cielo, color de suelo e intensidad. */
  hemi: { sky: number; ground: number; intensity: number };
}

/** Límites del hall en el mundo (sitios.ts). */
export const HUB_HALL = { minX: -HALL.W / 2, maxX: HALL.W / 2, minZ: 0, maxZ: HALL.BACK } as const;
/** Detección de la sala de mando (idéntica a `__inRoom` de `world.ts`: NX0 = 25, NW = 32, NZ0 = 4, NZ1 = 32). */
export const HUB_ROOM = { minX: 23, maxX: 59, minZ: 2, maxZ: 34 } as const;
/** Campo de tiro: desde detrás de la cabina del ascensor hasta la pared del fondo. */
export const HUB_RANGE = { minX: -24.5, maxX: 24.5, minZ: CAMPO.RF - CAMPO.BACK - 5.5, maxZ: CAMPO.RF - CAMPO.FRONT + 0.5 } as const;

type Grading = { day: HubAtmo; night: HubAtmo };

const BASE: Grading = {
  day: { fog: { color: 0x8b99a6, near: 25, far: 140 }, hemi: { sky: 0xe8eef4, ground: 0x8a8478, intensity: 0.95 } },
  night: { fog: { color: 0x2a1f40, near: 35, far: 130 }, hemi: { sky: 0x8a7ab8, ground: 0x3a2a48, intensity: 0.85 } },
};

/** Tabla por zona: hall = base día/noche; campo de tiro cálido; sala de mando cian. */
const GRADING: Record<HubZone, Grading> = {
  hall: BASE,
  range: {
    day: { fog: { color: 0xb3a08c, near: 22, far: 130 }, hemi: { sky: 0xf0e2cc, ground: 0x8a7760, intensity: 1.0 } },
    night: { fog: { color: 0x3a2820, near: 26, far: 115 }, hemi: { sky: 0xc0a080, ground: 0x4a3426, intensity: 0.9 } },
  },
  room: {
    day: { fog: { color: 0x93b2ba, near: 20, far: 120 }, hemi: { sky: 0xc6ecee, ground: 0x4a6b72, intensity: 0.95 } },
    night: { fog: { color: 0x12313e, near: 24, far: 110 }, hemi: { sky: 0x7fd0e0, ground: 0x1e4a58, intensity: 0.95 } },
  },
};

/** Zona del hub en la que está el jugador, o `null` si está fuera (arena, ciudad u otro sitio: ambiente base). */
export function hubZone(p: { x: number; z: number } | null | undefined): HubZone | null {
  if (!p || !Number.isFinite(p.x) || !Number.isFinite(p.z)) return null;
  if (p.x > HUB_ROOM.minX && p.x < HUB_ROOM.maxX && p.z > HUB_ROOM.minZ && p.z < HUB_ROOM.maxZ) return "room";
  if (p.x >= HUB_HALL.minX && p.x <= HUB_HALL.maxX && p.z >= HUB_HALL.minZ && p.z <= HUB_HALL.maxZ) return "hall";
  if (p.x >= HUB_RANGE.minX && p.x <= HUB_RANGE.maxX && p.z > HUB_RANGE.minZ && p.z <= HUB_RANGE.maxZ) return "range";
  return null;
}

/** Valores de niebla y hemisferio para la zona y el momento del día. `null` = ambiente base día/noche. */
export function hubAtmosphere(zone: HubZone | null, night: boolean): HubAtmo {
  const g = GRADING[zone ?? "hall"];
  return night ? g.night : g.day;
}
