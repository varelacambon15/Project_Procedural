// Vuelta al hall al terminar o abandonar un modo: punto de llegada según el modo. Puro (sin three ni DOM) para que el
// juego y las pruebas usen el mismo criterio.
//
// Los modos de incursión (incursión, hack, defensa, caza, SHAFT//…) salen junto a los puestos de la sala de mando. La
// campaña de ProcNet vuelve al vestíbulo: el punto de siempre queda a 2,5 m del puesto del SHAFT// y de cara a él, así
// que parecía que el juego te devolvía «al SHAFT».
export const HALL_WALL_X = 24; // pared común entre el vestíbulo (x < 24) y la sala de mando
const COMMAND_DOOR_Z = 18; // centro de la puerta de la sala de mando (abre de z = 16 a 20)

/** Llegada al vestíbulo: frente a la puerta de la sala de mando, mirando hacia ella. */
export const LOBBY_ARRIVAL = { x: HALL_WALL_X - 4, z: COMMAND_DOOR_Z, yaw: -Math.PI / 2 } as const;
/** Punto junto a los puestos: 2,5 m a la izquierda (vista desde la sala) del puesto de incursión, mirando hacia −X. */
const MODES_BACKOFF = 2.5;

export type HubMode = "raid" | "edificio" | "hack" | "defense" | "campaign" | "shaft" | "hunt" | "survival";
export type HubArrival = "modes" | "lobby";
interface HubSpot { x: number; z: number; yaw: number }

/** Hacia qué parte del hall vuelve cada modo (sin modo conocido, a los puestos, como siempre). */
export function hubArrival(mode: HubMode | null | undefined): HubArrival {
  return mode === "campaign" ? "lobby" : "modes";
}

/** Punto de llegada (posición de los pies y orientación) para esa parte del hall. */
export function hubSpot(kind: HubArrival, modesPost: { x: number; z: number }): HubSpot {
  if (kind === "lobby") return LOBBY_ARRIVAL;
  return { x: modesPost.x - MODES_BACKOFF, z: modesPost.z, yaw: Math.PI / 2 };
}

/** Llegada a la sala de mando (28/12: con los nichos, el punto de antes queda dentro de un pilar): delante del nicho del modo, mirándolo. */
export function nicheSpot(kind: HubArrival, post: { x: number; z: number }): HubSpot {
  if (kind === "lobby") return LOBBY_ARRIVAL; const sur = post.z < COMMAND_DOOR_Z;
  return { x: post.x, z: post.z + (sur ? 3.4 : -3.4), yaw: sur ? 0 : Math.PI };
}

/** Posición del botín que se trae del modo: junto al punto de llegada, detrás y a la izquierda del jugador. */
export function hubLootSpot(at: HubSpot, i: number): { x: number; y: number; z: number } {
  return { x: at.x - 2, y: 1.1, z: at.z - 2 + i * 0.9 };
}
