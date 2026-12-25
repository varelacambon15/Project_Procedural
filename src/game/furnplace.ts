// Colocación del mobiliario del hall: matemáticas puras, sin dependencias de escena ni de Three.js.
// Los rectángulos llevan el centro en (x, z), medidas completas y giro en grados alrededor de Y.
import type { FurnId } from "./hallprops";
import { conPaso, ENTREPLANTA_DZ, FIJOS, ocupado, POSTES_ENTREPLANTA, TECHO_BAJO, ZONAS, type LoteId } from "./hallplano";
import { HALL } from "./sitios";

export interface FurnPose { x: number; z: number; rot: number }
export interface PlacedFurniture extends FurnPose { id: string }
export interface FurnRect extends FurnPose { w: number; d: number }
export interface HallBounds { minX: number; maxX: number; minZ: number; maxZ: number }

export const GRID = 0.25;
export const ROT_STEP = 15;
export const WALL_MARGIN = 0.3;
export const HALL_BOUNDS: HallBounds = { minX: -24, maxX: 24, minZ: 0, maxZ: HALL.BACK };

/** Los de pared conservan su posición original; el armero y la tienda tampoco se pueden mover. */
export const WALL_FURNITURE = ["posters", "neon", "tv", "board", "dartboard"] as const;
export type WallFurnId = (typeof WALL_FURNITURE)[number];
export type FloorFurnId = Exclude<FurnId, "rack" | "shop" | "mezzanine" | LoteId | WallFurnId>; // (la entreplanta es fija: no se coloca)

/** Huellas razonables de cada conjunto colocable, en metros (ancho × fondo sin girar). */
export const FOOTPRINT: Record<FloorFurnId, { w: number; d: number }> = {
  vending: { w: 1.5, d: 1.2 }, cooler: { w: 0.8, d: 0.8 }, radio: { w: 1.6, d: 1 },
  bag: { w: 0.9, d: 0.9 }, benches: { w: 5.2, d: 0.8 }, plants: { w: 3.8, d: 2.2 },
  crates: { w: 3.2, d: 2.2 }, drones: { w: 1.8, d: 0.8 }, aquarium: { w: 2.8, d: 1 },
  rug: { w: 7, d: 4 }, coffee: { w: 1.2, d: 0.9 },
  roomba: { w: 0.6, d: 0.6 }, arcade: { w: 1.2, d: 1.2 },
  // Ocio (hallocio.ts): con sitio para ponerse delante donde hace falta
  impact: { w: 1.5, d: 1.8 }, hoop: { w: 1.6, d: 2 }, jukebox: { w: 1.2, d: 0.9 }, capsules: { w: 1, d: 1 },
  mood: { w: 1.6, d: 1.3 }, holo: { w: 1.7, d: 1.7 }, dancer: { w: 1.9, d: 2 }, dog: { w: 1, d: 0.8 },
};

/** Lo que ya está ocupado con el hall completo: puestos, paneles, decorado, pilares y contenedores, con el paso libre delante (hallplano.ts), más el pie de la entreplanta. */
const pie = (tiene?: ReadonlySet<string>): FurnRect[] => [
  ...ocupado(tiene),
  { x: -7.3, z: 22.35 + ENTREPLANTA_DZ, w: 2.0, d: 4.2, rot: 0 }, ...POSTES_ENTREPLANTA.map(([x, z]) => ({ x, z, w: 0.5, d: 0.5, rot: 0 })),
];
export const HALL_BLOCKERS: FurnRect[] = pie();
const DEL_HALL = new WeakSet<FurnRect[]>([HALL_BLOCKERS]);
/** Lo ocupado con los conjuntos que hay comprados: donde aún no hay nada, se puede poner lo que se quiera. */
export function bloqueosCon(tiene: ReadonlySet<string>): FurnRect[] { const r = pie(tiene); DEL_HALL.add(r); return r; }
/** Lo que cuelga del techo o no cabe bajo la entreplanta ni bajo los listones del estar. */
const ALTOS: ReadonlySet<string> = new Set(["bag", "hoop", "drones"]);

export const isFloorFurniture = (id: string): id is FloorFurnId => Object.prototype.hasOwnProperty.call(FOOTPRINT, id);
export const isWallFurniture = (id: string): id is WallFurnId => (WALL_FURNITURE as readonly string[]).includes(id);

const cleanZero = (n: number) => Math.abs(n) < 1e-10 ? 0 : n;
const normRot = (rot: number) => cleanZero(((rot % 360) + 360) % 360);

/** Ajusta el centro a la rejilla de 0,25 m y el giro a múltiplos de 15°, normalizado a [0, 360). */
export function snap(x: number, z: number, rotDeg: number): FurnPose {
  return { x: cleanZero(Math.round(x / GRID) * GRID), z: cleanZero(Math.round(z / GRID) * GRID), rot: normRot(Math.round(rotDeg / ROT_STEP) * ROT_STEP) };
}

function corners(r: FurnRect): { x: number; z: number }[] {
  const a = r.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), hw = r.w / 2, hd = r.d / 2;
  // Igual que Object3D.rotation.y de Three.js: x' = c*x+s*z; z' = -s*x+c*z.
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, z]) => ({ x: r.x + c * x + s * z, z: r.z - s * x + c * z }));
}

function axes(r: FurnRect) {
  const a = r.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  return [{ x: c, z: -s }, { x: s, z: c }];
}

/** Solape de rectángulos orientados por ejes separadores; bordes que solo se tocan no cuentan como solape. */
function overlaps(a: FurnRect, b: FurnRect): boolean {
  if (Math.hypot(a.x - b.x, a.z - b.z) >= (Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2) return false; // (lejos: ni se mira)
  const ac = corners(a), bc = corners(b);
  for (const axis of [...axes(a), ...axes(b)]) {
    const proj = (pts: { x: number; z: number }[]) => {
      const v = pts.map((p) => p.x * axis.x + p.z * axis.z);
      return { min: Math.min(...v), max: Math.max(...v) };
    };
    const pa = proj(ac), pb = proj(bc);
    if (pa.max <= pb.min + 1e-8 || pb.max <= pa.min + 1e-8) return false;
  }
  return true;
}

function footprint(id: FloorFurnId, pose: FurnPose): FurnRect {
  return { ...pose, ...FOOTPRINT[id] };
}

/** Comprueba límites (con margen a paredes), otros muebles y rectángulos fijos infranqueables. */
export function fits(item: string, pose: FurnPose, placed: PlacedFurniture[], blockers: FurnRect[], bounds: HallBounds = HALL_BOUNDS): boolean {
  if (!isFloorFurniture(item) || ![pose.x, pose.z, pose.rot].every(Number.isFinite)) return false;
  const r = footprint(item, pose);
  for (const p of corners(r)) if (p.x < bounds.minX + WALL_MARGIN - 1e-8 || p.x > bounds.maxX - WALL_MARGIN + 1e-8 || p.z < bounds.minZ + WALL_MARGIN - 1e-8 || p.z > bounds.maxZ - WALL_MARGIN + 1e-8) return false;
  for (const other of placed) if (isFloorFurniture(other.id) && overlaps(r, footprint(other.id, other))) return false;
  if (DEL_HALL.has(blockers) && ALTOS.has(item) && TECHO_BAJO.some((b) => overlaps(r, b))) return false;
  return !blockers.some((b) => overlaps(r, b));
}

/** Devuelve el último mueble cuya huella contiene el punto, o null si no hay ninguno. */
export function pickAt(x: number, z: number, placed: PlacedFurniture[]): PlacedFurniture | null {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return null;
  for (let i = placed.length - 1; i >= 0; i--) {
    const p = placed[i]; if (!isFloorFurniture(p.id)) continue;
    const a = p.rot * Math.PI / 180, c = Math.cos(a), s = Math.sin(a), dx = x - p.x, dz = z - p.z;
    const lx = c * dx - s * dz, lz = s * dx + c * dz, f = FOOTPRINT[p.id];
    if (Math.abs(lx) <= f.w / 2 + 1e-8 && Math.abs(lz) <= f.d / 2 + 1e-8) return p;
  }
  return null;
}

/** Repara datos externos: ids de suelo conocidos, números finitos, una entrada por id, sin solapes (entre muebles ni contra los fijos) ni salirse. */
export function sanitizePlaced(value: unknown, bounds: HallBounds = HALL_BOUNDS, blockers: FurnRect[] = HALL_BLOCKERS): PlacedFurniture[] {
  if (!Array.isArray(value)) return [];
  const out: PlacedFurniture[] = [], ids = new Set<string>();
  for (const raw of value) {
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) continue;
    const p = raw as Record<string, unknown>;
    if (typeof p.id !== "string" || !isFloorFurniture(p.id) || ids.has(p.id) || typeof p.x !== "number" || typeof p.z !== "number" || typeof p.rot !== "number" || ![p.x, p.z, p.rot].every(Number.isFinite)) continue;
    const posed = { id: p.id, ...snap(p.x, p.z, p.rot) };
    if (!fits(p.id, posed, out, blockers, bounds)) continue;
    ids.add(p.id); out.push(posed);
  }
  return out;
}

/** Los que no tienen sitio de serie: la alfombra y lo que cuelga se eligen a mano. */
const A_MANO: ReadonlySet<string> = new Set(["rug", "bag", "drones"]);
const FRENTE = 1.1, FIJAS: FurnRect[] = FIJOS.map((f) => conPaso(f, 0));
/** Huella de un mueble con `libre` metros por delante (su frente es +Z). */
const conFrente = (id: FloorFurnId, p: FurnPose, libre = FRENTE): FurnRect => conPaso({ x: p.x, z: p.z, yaw: p.rot * Math.PI / 180, ...FOOTPRINT[id] }, libre, 0.3);
/** Sitio de serie de un mueble recién comprado: contra la pared de la zona de estar (y si no cabe, al borde de la nave), con paso por delante. */
export function sitioDeSerie(item: string, placed: PlacedFurniture[]): FurnPose | null {
  if (!isFloorFurniture(item) || A_MANO.has(item)) return null;
  const estar = ZONAS.find((q) => q.id === "estar")!, suelo = placed.filter((p) => isFloorFurniture(p.id)) as (PlacedFurniture & { id: FloorFurnId })[], frentes = suelo.map((p) => conFrente(p.id, p)), otros = [...FIJAS, ...suelo.map((p) => conFrente(p.id, p, 0))];
  // De la pared hacia dentro y como mucho a 3 m: el centro del estar queda libre. Los altos no caben bajo el techo bajo y van al borde de la nave.
  const [x0, x1, z0, z1] = ALTOS.has(item) ? [-6.5, 6.5, 26, 31] : [estar.x0, estar.x1, estar.z0, estar.z1];
  for (let c = 0.5; c <= 3; c += 0.25) for (const rot of [90, 180, 270]) for (let u = 0.5; u <= (rot === 180 ? x1 - x0 : z1 - z0) - 0.5; u += 0.25) {
    const pose = rot === 180 ? snap(x0 + u, z1 - c, rot) : snap(rot === 90 ? x0 + c : x1 - c, z1 - u, rot);
    if (!fits(item, pose, placed, HALL_BLOCKERS)) continue;
    const f = conFrente(item, pose), d = conFrente(item, pose, 0);
    if (!otros.some((b) => overlaps(f, b)) && !frentes.some((b) => overlaps(d, b))) return pose;
  }
  return null;
}
