// Colocación pura del coleccionable de incursión (carril B «coleccionables-spawn»): elige UNA sala
// `fight` o `loot` (nunca `start` ni `boss`) y un punto libre, determinista por semilla. El punto
// cumple, sobre el mapa ya generado (`raidgen.ts`): ≥1 m de los muros; fuera de TODA caja de
// `room.covers` con 0,6 m de margen (incluidas las sin colisión —pilares, estantes, losas, fosos,
// recortes de planta—: se usa la lista completa con su `kind`); y fuera de las franjas de puerta
// (`doorclip.ts:doorLanes`) con 0,6 m de margen. En sala de botín además se evita el centro, donde
// `raid.ts` pone el cofre (raid.ts:1273). Si ninguna sala tiene punto válido devuelve `null`
// (nunca un punto malo). El id sale del catálogo de `hallcollect.ts` (12 objetos), elegido con el
// mismo RNG sembrado: en rotación por semilla aparecen los 12. Coordenadas en el espacio del mapa
// (sin `RAID_ORIGIN`); quien dibuja suma el origen.
import { COLLECTIBLES } from "./hallcollect";
import { doorLanes } from "./doorclip";
import { rng, type RaidBox, type RaidMap, type RaidRoom } from "./raidgen";

export interface CollectibleSpot { id: string; roomI: number; x: number; z: number }

/** Distancia mínima del punto a los muros de su sala. */
export const COLLECT_WALL_MARGIN = 1;
/** Margen alrededor de las coberturas y de las bocas de puerta. */
export const COLLECT_PAD = 0.6;
/** Intentos por sala antes de pasar a la siguiente candidata. */
const TRIES = 160;

/** ¿El punto (x, z) del mapa es válido en `room`? Público para que la medición lo compruebe sin fiarse. */
export function collectibleFree(map: RaidMap, room: RaidRoom, x: number, z: number): boolean {
  if (Math.abs(x - room.cx) > room.w / 2 - COLLECT_WALL_MARGIN || Math.abs(z - room.cz) > room.d / 2 - COLLECT_WALL_MARGIN) return false;
  for (const c of room.covers as RaidBox[]) {
    if (Math.abs(x - c.x) < c.w / 2 + COLLECT_PAD && Math.abs(z - c.z) < c.d / 2 + COLLECT_PAD) return false;
  }
  for (const l of doorLanes(map, room)) {
    if (x > l.x0 - COLLECT_PAD && x < l.x1 + COLLECT_PAD && z > l.z0 - COLLECT_PAD && z < l.z1 + COLLECT_PAD) return false;
  }
  // (en botín el cofre va al centro de la sala: raid.ts:1273)
  if (room.kind === "loot" && Math.hypot(x - room.cx, z - room.cz) < 2.2) return false;
  return true;
}

/**
 * Punto del coleccionable de una incursión: una sala `fight`/`loot` elegida al azar (sembrada) y un
 * punto libre en ella. Devuelve `null` si no hay hueco en ninguna sala candidata.
 */
export function collectibleSpot(map: RaidMap, seed: number): CollectibleSpot | null {
  const r = rng((seed ^ 0xc011ec7) >>> 0);
  const cand = map.rooms.filter((rm) => rm.kind === "fight" || rm.kind === "loot");
  // (orden de salas sembrado: la primera con hueco gana; misma semilla → mismo recorrido)
  for (let i = cand.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [cand[i], cand[j]] = [cand[j], cand[i]]; }
  for (const room of cand) {
    const hx = room.w / 2 - COLLECT_WALL_MARGIN, hz = room.d / 2 - COLLECT_WALL_MARGIN;
    if (hx <= 0 || hz <= 0) continue;
    for (let t = 0; t < TRIES; t++) {
      const x = room.cx + (r() * 2 - 1) * hx, z = room.cz + (r() * 2 - 1) * hz;
      if (!collectibleFree(map, room, x, z)) continue;
      const id = COLLECTIBLES[Math.floor(r() * COLLECTIBLES.length)].id;
      return { id, roomI: room.i, x, z };
    }
  }
  return null;
}
