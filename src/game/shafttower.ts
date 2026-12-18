// SHAFT// T1: plano de planta de la torre (logica pura, sin three ni DOM), como shaft.ts pero
// espacial: salas unidas por pasillos sobre una cuadricula, cabina de llegada segura y cabina
// de bajada (pozo) en una sala lejana. La escena de T2+ solo consume este grafo; la niebla
// del minimapa tambien es estado puro (abajo).
//
// Reutiliza raidgen.ts tal cual: el PRNG `rng` (mulberry32) y la constante de celda `CELL`.
// No usa `generateRaid` porque su API fuerza jefe en la ultima sala, enemigos y coberturas
// (fuera de T1) y porque en layout "chain" las salas laterales de botin pueden pasar de 9
// (y en "linear"/"patio"/"open" el recorrido es una plantilla fija, sin variedad por semilla).

import { CELL, rng } from "./raidgen";

export interface TowerRoom {
  id: number;
  /** Celda de la cuadricula [x, z] (unica por sala). */
  cell: [number, number];
  /** Centro en el plano: cell * CELL (misma escala que raidgen). */
  cx: number;
  cz: number;
  /** Distancia de grafo desde la sala de llegada (BFS, -1 si inalcanzable). */
  dist: number;
}

/** Pasillo entre dos salas: ids de sala, normalizado a < b. */
export interface TowerCorridor { a: number; b: number }

export interface TowerFloor {
  seed: number;
  /** Profundidad (planta 1-based) con la que se genero. */
  depth: number;
  rooms: TowerRoom[];
  corridors: TowerCorridor[];
  /** Sala de la cabina de llegada (sala inicial segura). */
  arrival: number;
  /** Sala de la cabina de bajada (el pozo). Dato del plano: la niebla jamas lo marca. */
  descent: number;
}

const normalizeDepth = (depth: number) => (Number.isFinite(depth) ? Math.max(1, Math.floor(depth)) : 1);

/** Salas por profundidad: planta 1 = 5, 2 = 6, y crece hasta 9 en la planta 5 (tope). */
export function towerRoomCount(depth: number): number {
  const d = normalizeDepth(depth);
  return d >= 5 ? 9 : d + 4;
}

export const towerCorridorKey = (a: number, b: number) => `${Math.min(a, b)}-${Math.max(a, b)}`;

const DIRS: [number, number][] = [[0, 1], [1, 0], [-1, 0], [0, -1]];

/** BFS sobre un grafo de n salas dado por aristas. -1 = inalcanzable. */
function bfs(n: number, corridors: TowerCorridor[], from: number): number[] {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const c of corridors) { adj[c.a].push(c.b); adj[c.b].push(c.a); }
  const dist = new Array<number>(n).fill(-1);
  dist[from] = 0;
  const queue = [from];
  for (let head = 0; head < queue.length; head++) {
    for (const next of adj[queue[head]]) {
      if (dist[next] === -1) { dist[next] = dist[queue[head]] + 1; queue.push(next); }
    }
  }
  return dist;
}

/** Distancias de grafo desde una sala (para la escena/minimapa; -1 = inalcanzable). */
export function distancesFrom(floor: TowerFloor, from: number): number[] {
  if (!floor.rooms.some((r) => r.id === from)) throw new RangeError(`shafttower: sala desconocida ${from}`);
  return bfs(floor.rooms.length, floor.corridors, from);
}

export function roomDistance(floor: TowerFloor, a: number, b: number): number {
  return distancesFrom(floor, a)[b];
}

/**
 * Genera el plano de una planta. Determinista: misma semilla + profundidad = mismo plano.
 * Garantias por construccion: grafo conexo (cadena sobre las salas), 5-9 salas segun
 * profundidad, y pozo a distancia de grafo >= 2 de la llegada (si un intento cae por
 * debajo con los atajos extra, se reintenta con el mismo flujo PRNG, sin salir nunca).
 */
export function generateShaftTower(seed: number, depth = 1): TowerFloor {
  const d = normalizeDepth(depth);
  const cleanSeed = seed >>> 0;
  const n = towerRoomCount(d);
  const r = rng((cleanSeed + Math.imul(d, 2654435761)) >>> 0);

  for (let attempt = 0; attempt < 200; attempt++) {
    // Paseo sin repetir celdas: la cadena garantiza conexidad.
    const cells: [number, number][] = [[0, 0]];
    const used = new Set(["0,0"]);
    while (cells.length < n) {
      const [x, z] = cells[cells.length - 1];
      const opts = DIRS.filter(([dx, dz]) => !used.has(`${x + dx},${z + dz}`));
      if (!opts.length) break;
      const [dx, dz] = opts[Math.floor(r() * opts.length)];
      cells.push([x + dx, z + dz]);
      used.add(`${x + dx},${z + dz}`);
    }
    if (cells.length < n) continue;

    const corridors: TowerCorridor[] = [];
    const linked = new Set<string>();
    const link = (a: number, b: number) => {
      const key = towerCorridorKey(a, b);
      if (!linked.has(key)) { linked.add(key); corridors.push({ a: Math.min(a, b), b: Math.max(a, b) }); }
    };
    for (let i = 1; i < n; i++) link(i - 1, i);
    // Atajos ocasionales entre celdas vecinas no consecutivas (ciclos, no solo una cadena).
    for (let i = 0; i < n; i++) for (let j = i + 2; j < n; j++) {
      if (Math.abs(cells[i][0] - cells[j][0]) + Math.abs(cells[i][1] - cells[j][1]) === 1 && r() < 0.35) link(i, j);
    }
    corridors.sort((p, q) => p.a - q.a || p.b - q.b);

    const dist = bfs(n, corridors, 0);
    if (dist.some((x) => x < 0)) continue;
    let descent = 0;
    for (let i = 1; i < n; i++) if (dist[i] > dist[descent]) descent = i;
    if (dist[descent] < 2) continue;

    return {
      seed: cleanSeed,
      depth: d,
      rooms: cells.map((cell, i) => ({ id: i, cell, cx: cell[0] * CELL, cz: cell[1] * CELL, dist: dist[i] })),
      corridors,
      arrival: 0,
      descent,
    };
  }
  throw new Error("shafttower: sin plano valido con pozo a >=2 de la llegada");
}

// --- Niebla del minimapa (estado puro e inmutable) ---------------------------------------------
// Salas reveladas al entrar, pasillos al verlos: cada funcion devuelve un estado nuevo y
// revela exactamente lo pedido (ni la sala del pozo ni ninguna otra aparece sola).

export interface TowerFogState {
  /** Ids de sala revelados, ordenados. */
  rooms: readonly number[];
  /** Pasillos revelados como claves "a-b" (a < b), ordenados. */
  corridors: readonly string[];
}

/** Niebla inicial: solo la sala de llegada, ningun pasillo. */
export function createTowerFog(floor: TowerFloor): TowerFogState {
  return { rooms: [floor.arrival], corridors: [] };
}

/** Revela exactamente esa sala. Devuelve el mismo estado si ya estaba. */
export function revealRoom(fog: TowerFogState, floor: TowerFloor, roomId: number): TowerFogState {
  if (!floor.rooms.some((r) => r.id === roomId)) throw new RangeError(`shafttower: sala desconocida ${roomId}`);
  if (fog.rooms.includes(roomId)) return fog;
  return { rooms: [...fog.rooms, roomId].sort((a, b) => a - b), corridors: fog.corridors };
}

/** Revela exactamente ese pasillo (a, b en cualquier orden). Nunca revela salas. */
export function revealCorridor(fog: TowerFogState, floor: TowerFloor, a: number, b: number): TowerFogState {
  const key = towerCorridorKey(a, b);
  if (!floor.corridors.some((c) => towerCorridorKey(c.a, c.b) === key)) {
    throw new RangeError(`shafttower: pasillo inexistente ${a}-${b}`);
  }
  if (fog.corridors.includes(key)) return fog;
  return { rooms: fog.rooms, corridors: [...fog.corridors, key].sort() };
}

export const isRoomRevealed = (fog: TowerFogState, roomId: number) => fog.rooms.includes(roomId);
export const isCorridorRevealed = (fog: TowerFogState, a: number, b: number) =>
  fog.corridors.includes(towerCorridorKey(a, b));

/** Salas visibles en el minimapa: solo las reveladas (iconos solo de descubiertas). */
export function revealedRooms(floor: TowerFloor, fog: TowerFogState): TowerRoom[] {
  return floor.rooms.filter((r) => fog.rooms.includes(r.id));
}

export function revealedCorridors(floor: TowerFloor, fog: TowerFogState): TowerCorridor[] {
  return floor.corridors.filter((c) => fog.corridors.includes(towerCorridorKey(c.a, c.b)));
}
