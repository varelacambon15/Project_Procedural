// Planta 2D simple de la sala/zona actual para el HUD (mapa de arriba a la derecha).
// Pura (sin Three.js ni DOM): se construye desde los datos de sala/geometría que ya existen
// (hubatmo, raidgen, districtgen) y `main.ts` la proyecta al canvas. El radar de siempre queda como
// alternativa con el ajuste `minimap` desactivado.
import { secretOuter } from "./secretplan";
import { HUB_HALL, HUB_RANGE, HUB_ROOM, hubZone, type HubZone } from "./hubatmo";
import { CABINA, PARADAS } from "./sitios";
import { ZONAS, ZONAS_NOMBRE } from "./hallplano";
import type { District } from "./districtgen";
import { doorsOf, type DoorSide, type RaidMap } from "./raidgen";

export type PlanRectKind = "room" | "hall" | "range" | "building" | "arena";
export interface PlanRect { x: number; z: number; w: number; d: number; kind: PlanRectKind; current?: boolean;
  /** Incursión y campaña: sin visitar, visitada con cosas por hacer o ya despejada. */ state?: RoomSeen;
  /** Papel de la sala y número de sector (el mismo de los carteles). */ role?: "start" | "fight" | "loot" | "boss"; n?: number; }
export type RoomSeen = "unseen" | "seen" | "clear";
/** Pasillo como segmento grueso (con codo opcional) entre centros de sala. */
export interface PlanPath { x0: number; z0: number; x1: number; z1: number; w: number; bend?: [number, number]; }
export type PlanExitKind = "door" | "locked" | "terminal" | "extract" | "goal" | "objective" | "chest" | "loot";
export interface PlanExit { x: number; z: number; kind: PlanExitKind; /** Color propio (rareza del botín). */ color?: string; }
/** Lo que se sabe de la partida para pintarlo en el mapa (coordenadas del mundo menos RAID_ORIGIN). */
export interface PlanMarks {
  /** Estado de cada sala por su índice. */ seen: Record<number, RoomSeen>;
  /** La sala actual tiene las puertas cerradas. */ locked: boolean;
  /** Adónde hay que ir ahora, y si es la salida. */ goal?: { x: number; z: number; exit: boolean } | null;
  /** Cofres sin abrir y botín en el suelo. */ loot: { x: number; z: number; kind: "chest" | "loot"; color?: string }[];
}
export interface PlanBounds { minX: number; maxX: number; minZ: number; maxZ: number; }
export interface PlanPose { x: number; z: number; yaw: number; }
export interface FloorPlan {
  rects: PlanRect[];
  paths: PlanPath[];
  exits: PlanExit[];
  /** Zonas de una misma sala (las del hall): fondo de su color y, en el mapa grande, su nombre (clave de texto). */ zones?: { x: number; z: number; w: number; d: number; name: string; color: string }[];
  /** Posición y rumbo del jugador en las mismas coordenadas locales que la planta. */
  player: PlanPose;
  bounds: PlanBounds;
}

function boundsOf(rects: PlanRect[], paths: PlanPath[], minPad = 2): PlanBounds {
  const xs: number[] = [], zs: number[] = [];
  for (const r of rects) { xs.push(r.x - r.w / 2, r.x + r.w / 2); zs.push(r.z - r.d / 2, r.z + r.d / 2); }
  for (const p of paths) {
    xs.push(p.x0, p.x1); zs.push(p.z0, p.z1);
    if (p.bend) { xs.push(p.bend[0]); zs.push(p.bend[1]); }
  }
  if (!xs.length) { xs.push(-1, 1); zs.push(-1, 1); }
  const pad = minPad + Math.max(0, ...paths.map((p) => p.w / 2));
  return { minX: Math.min(...xs) - pad, maxX: Math.max(...xs) + pad, minZ: Math.min(...zs) - pad, maxZ: Math.max(...zs) + pad };
}

const HUB_BOX: Record<HubZone, { minX: number; maxX: number; minZ: number; maxZ: number }> = {
  hall: HUB_HALL, room: HUB_ROOM, range: HUB_RANGE,
};

/** Planta de la zona del hub en la que está el jugador, con sus salidas (puertas). */
export function hubPlan(player: PlanPose): FloorPlan {
  const zone: HubZone = hubZone(player) ?? "hall";
  const b = HUB_BOX[zone];
  const rect: PlanRect = { x: (b.minX + b.maxX) / 2, z: (b.minZ + b.maxZ) / 2, w: b.maxX - b.minX, d: b.maxZ - b.minZ, kind: zone, current: true };
  // Puertas reales del complejo (world.ts): hall→sala de mando en x = 24, z ∈ [16, 20]; ascensor del campo de tiro, en la cara de sus puertas.
  const exits: PlanExit[] = zone === "hall"
    ? [{ x: 24, z: 18, kind: "door" }, { x: PARADAS.hall.x, z: PARADAS.hall.z - CABINA.frente, kind: "door" }]
    : zone === "room"
      ? [{ x: 24, z: 18, kind: "door" }]
      : [{ x: PARADAS.campo.x, z: PARADAS.campo.z + CABINA.frente, kind: "door" }];
  const zones = zone === "hall" ? ZONAS_NOMBRE.map((n) => { const q = ZONAS.find((o) => o.id === n.id)!; return { x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, w: q.x1 - q.x0, d: q.z1 - q.z0, name: n.clave, color: n.color }; }) : undefined;
  return { rects: [rect], paths: [], exits, zones, player, bounds: boundsOf([rect], [], 2) };
}

const wallPoint = (r: { cx: number; cz: number; w: number; d: number }, side: DoorSide): { x: number; z: number } =>
  side === "n" ? { x: r.cx, z: r.cz - r.d / 2 }
    : side === "s" ? { x: r.cx, z: r.cz + r.d / 2 }
      : side === "e" ? { x: r.cx + r.w / 2, z: r.cz }
        : { x: r.cx - r.w / 2, z: r.cz };

/**
 * Planta de la incursión/nodo actual: todas las salas y pasillos del mapa, la sala actual resaltada,
 * sus puertas como salidas y el jefe como meta. Coordenadas locales (las del mapa, sin RAID_ORIGIN).
 */
export function raidPlan(map: RaidMap, player: PlanPose, currentRoom?: number, marks?: PlanMarks): FloorPlan {
  const rooms = map.rooms;
  const inside = rooms.find((r) => Math.abs(player.x - r.cx) <= r.w / 2 && Math.abs(player.z - r.cz) <= r.d / 2);
  const cur = rooms.find((r) => r.i === currentRoom) ?? inside
    ?? rooms.slice().sort((a, b) => Math.hypot(player.x - a.cx, player.z - a.cz) - Math.hypot(player.x - b.cx, player.z - b.cz))[0];
  const rects: PlanRect[] = rooms.map((r) => ({ x: r.cx, z: r.cz, w: r.w, d: r.d, kind: "room", current: !!cur && r.i === cur.i, ...(marks ? { state: marks.seen[r.i] ?? "unseen", role: r.kind, n: r.i + 1 } : {}) }));
  const paths: PlanPath[] = map.corridors.filter((c) => !c.service || c.open).map((c) => ({ x0: c.x0, z0: c.z0, x1: c.x1, z1: c.z1, w: c.width, bend: c.bend }));
  // Sala secreta: en el mapa solo cuando ya la has abierto (y el atajo, arriba, igual)
  const secret = map.extras?.secret; if (secret?.open) { const q = secretOuter(secret); rects.push({ x: (q.x0 + q.x1) / 2, z: (q.z0 + q.z1) / 2, w: q.x1 - q.x0 - 2, d: q.z1 - q.z0 - 1, kind: "room", current: false }); }
  const exits: PlanExit[] = [];
  if (cur) for (const side of doorsOf(map.corridors.some((c) => c.service && !c.open) ? { ...map, corridors: map.corridors.filter((c) => !c.service || c.open) } : map, cur)) exits.push({ ...wallPoint(cur, side), kind: marks?.locked ? "locked" : "door" });
  const boss = rooms.find((r) => r.kind === "boss");
  if (boss && (!cur || boss.i !== cur.i)) exits.push({ x: boss.cx, z: boss.cz, kind: "goal" });
  if (marks) {
    for (const l of marks.loot) exits.push({ ...l });
    if (marks.goal) exits.push({ x: marks.goal.x, z: marks.goal.z, kind: marks.goal.exit ? "extract" : "objective" });
  }
  return { rects, paths, exits, player, bounds: boundsOf(rects, paths, 3) };
}

/** Planta del distrito de cacería: edificios, terminales, extracción y jugador (coordenadas locales al distrito). */
export function huntPlan(d: District, player: PlanPose): FloorPlan {
  const half = d.size / 2;
  const rects: PlanRect[] = d.blds.map((b) => ({ x: b.x, z: b.z, w: b.w, d: b.d, kind: "building" }));
  const exits: PlanExit[] = d.terminals.map((t) => ({ x: t.x, z: t.z, kind: "terminal" }));
  exits.push({ x: d.extract.x, z: d.extract.z, kind: "extract" });
  return { rects, paths: [], exits, player, bounds: { minX: -half, maxX: half, minZ: -half, maxZ: half } };
}

/** Planta de la sala de oleadas (el rectángulo real de `world.wavesRoom`) con la puerta de salida. */
export function arenaPlan(b: { x0: number; x1: number; z0: number; z1: number }, player: PlanPose): FloorPlan {
  const rect: PlanRect = { x: (b.x0 + b.x1) / 2, z: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, d: b.z1 - b.z0, kind: "arena", current: true };
  return { rects: [rect], paths: [], exits: [{ x: (b.x0 + b.x1) / 2, z: b.z1, kind: "door" }], player, bounds: boundsOf([rect], [], 2) };
}

/** Media anchura (m) de la ventana del minimapa cuando el mapa entero no se leería. */
export const VIEW = 48;
/** Px por metro que necesita el minimapa (lienzo de 264) para que la sala más pequeña se lea. */ export const MINI_SCALE = 232 / (VIEW * 2);
/** Encuadre: el mapa entero si cada metro se ve bien (`minScale` px por metro) o una ventana centrada en el jugador. */
export function planView(b: PlanBounds, p: PlanPose, size: number, pad: number, minScale = 0): { sc: number; cx: number; cz: number; whole: boolean } {
  const sc = Math.min((size - pad * 2) / Math.max(1, b.maxX - b.minX), (size - pad * 2) / Math.max(1, b.maxZ - b.minZ));
  if (sc >= minScale) return { sc, cx: (b.minX + b.maxX) / 2, cz: (b.minZ + b.maxZ) / 2, whole: true };
  return { sc: (size - pad * 2) / (VIEW * 2), cx: p.x, cz: p.z, whole: false };
}
/** Marca fuera de la ventana: el punto del borde en su dirección y el ángulo de la flecha (0 = arriba); dentro, null. */
export function edgeMark(x: number, z: number, size: number, pad: number): { x: number; z: number; a: number } | null {
  if (x >= pad && x <= size - pad && z >= pad && z <= size - pad) return null;
  const c = size / 2, dx = x - c, dz = z - c, k = (c - pad) / Math.max(Math.abs(dx), Math.abs(dz));
  return { x: c + dx * k, z: c + dz * k, a: Math.atan2(dx, -dz) };
}
/** Resumen para la cabecera del mapa grande. */
export function planCount(plan: FloorPlan): { seen: number; rooms: number; loot: number } {
  const r = plan.rects.filter((x) => x.state); return { rooms: r.length, seen: r.filter((x) => x.state !== "unseen").length, loot: plan.exits.filter((e) => e.kind === "loot" || e.kind === "chest").length };
}
