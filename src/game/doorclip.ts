// Bocas de puerta libres (puro, sin three). Los kits de tema visten la sala entera (zócalos, petos, gradas, hornos…) sin
// saber qué ancho tiene cada puerta, y sus piezas cruzaban el hueco: en «arena» las gradas cerraban TODAS las puertas y
// en «fundición» el zócalo obligaba a saltar. raid.ts pasa por aquí cada caja del kit y se corta lo que caiga en la boca.
import { doorWidth, doorsOf, type RaidMap, type RaidRoom } from "./raidgen";

export interface Aabb { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
export interface DoorLane { x0: number; x1: number; z0: number; z1: number; /** El ancho de la puerta corre en X. */ alongX: boolean }

/** Metros libres hacia dentro de la sala y hacia el pasillo, y alto libre (jugador de 1,8 m más un salto). */
export const LANE_IN = 4.6, LANE_OUT = 1.2, LANE_H = 3.2;
/** Lo que no pasa de aquí (pintura del suelo, chapas) se pisa y no se corta. */
export const LANE_FLOOR = 0.12;

/** Franjas de paso de las puertas de una sala. */
export function doorLanes(map: RaidMap, room: RaidRoom): DoorLane[] {
  return doorsOf(map, room).map((s) => {
    const half = doorWidth(map, room, s) / 2, alongX = s === "n" || s === "s", sg = s === "n" || s === "e" ? 1 : -1;
    const wall = alongX ? room.cz + sg * room.d / 2 : room.cx + sg * room.w / 2, a = wall - sg * LANE_IN, b = wall + sg * LANE_OUT;
    return alongX ? { x0: room.cx - half, x1: room.cx + half, z0: Math.min(a, b), z1: Math.max(a, b), alongX }
      : { x0: Math.min(a, b), x1: Math.max(a, b), z0: room.cz - half, z1: room.cz + half, alongX };
  });
}
/** Trozos de `b` que quedan fuera de las franjas (la misma caja si no toca ninguna). */
export function clipToLanes(b: Aabb, lanes: readonly DoorLane[]): Aabb[] {
  if (b.y1 <= LANE_FLOOR || b.y0 >= LANE_H) return [b];
  let out = [b];
  for (const l of lanes) out = out.flatMap((p) => {
    if (p.x1 <= l.x0 + 1e-3 || p.x0 >= l.x1 - 1e-3 || p.z1 <= l.z0 + 1e-3 || p.z0 >= l.z1 - 1e-3) return [p];
    const parts = l.alongX ? [{ ...p, x1: l.x0 }, { ...p, x0: l.x1 }] : [{ ...p, z1: l.z0 }, { ...p, z0: l.z1 }];
    return parts.filter((q) => q.x1 - q.x0 > 0.05 && q.z1 - q.z0 > 0.05);
  });
  return out;
}
