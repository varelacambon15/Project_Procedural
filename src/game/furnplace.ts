// Colocación del mobiliario del hall: matemáticas puras, sin dependencias de escena ni de Three.js.
// Los rectángulos llevan el centro en (x, z), medidas completas y giro en grados alrededor de Y.
import type { FurnId } from "./hallprops";
import { CABINA, HALL, PARADAS } from "./sitios";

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
export type FloorFurnId = Exclude<FurnId, "rack" | "shop" | "mezzanine" | WallFurnId>; // (la entreplanta es fija: no se coloca)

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

/** Terminales, armero, tienda, entreplanta, contenedores y la franja de 2,5 m delante de cada puesto/pantalla. */
export const HALL_BLOCKERS: FurnRect[] = [
  // Paredes fijas: armero y tienda (con su acceso despejado)
  { x: -22.65, z: 6.8, w: 2.7, d: 4.4, rot: 0 }, { x: 22.25, z: 4.2, w: 3.5, d: 1.2, rot: 0 },
  // Armería (pared izquierda): terminal, banco, forja y diana, con 2,5 m libres delante
  { x: -21.85, z: 15.4, w: 3.4, d: 1.5, rot: 0 }, { x: -21.65, z: 12.0, w: 3.7, d: 2.8, rot: 0 },
  { x: -21.35, z: 18.4, w: 3.4, d: 2.3, rot: 0 }, { x: -22.75, z: 17.0, w: 2.5, d: 1.1, rot: 0 },
  // Almacén (pared frontal, esquina izquierda) con acceso al frente
  { x: -21.5, z: 1.7, w: 2.6, d: 3.4, rot: 0 },
  // Operaciones (pared derecha): tablón de contratos y asistente con su aproximación
  { x: 21.85, z: 22.0, w: 2.9, d: 2.4, rot: 0 }, { x: 20.25, z: 13.2, w: 4.6, d: 2.1, rot: 0 },
  // Pared frontal: tablón de anuncios, máquinas de pared y reloj
  { x: 0, z: 1.3, w: 3.2, d: 2.6, rot: 0 }, { x: -9.5, z: 1.25, w: 5.4, d: 2.5, rot: 0 }, { x: 8, z: 1.5, w: 1.4, d: 3.0, rot: 0 },
  // Mostrador de recepción (world.ts / rangeprops.ts): pared frontal derecha, con holgura delante
  { x: 17, z: 2.6, w: 4.8, d: 2.6, rot: 0 },
  // Pared del fondo: TV y ascensor del campo de tiro, con 2,5 m libres ante sus puertas
  { x: 10, z: 26.7, w: 3.0, d: 2.6, rot: 0 }, { x: PARADAS.hall.x, z: (HALL.BACK + PARADAS.hall.z - CABINA.frente - 2.5) / 2, w: CABINA.lado * 2 + 0.6, d: HALL.BACK - PARADAS.hall.z + CABINA.frente + 2.5, rot: 0 },
  // Entreplanta en L y pie de la escalera
  { x: -21.75, z: 19.5, w: 4.5, d: 17.0, rot: 0 }, { x: -12.5, z: 26.0, w: 15.0, d: 4.0, rot: 0 },
  { x: -7.3, z: 22.35, w: 2.0, d: 4.2, rot: 0 },
  // Contenedores de carga (trasladados junto a la zona de almacén, sin tapar el acceso)
  { x: -15.5, z: 3.8, w: 2.3, d: 3.6, rot: 0 },
  // Pilares del kit dentro de la sala
  ...[-23.5, 23.5].flatMap((x) => [0.5, 9.5, 10, 22, 24, 27.5].map((z) => ({ x, z, w: 0.9, d: 0.9, rot: 0 }))),
  ...[-13, -6, 5, 13].map((x) => ({ x, z: 0.5, w: 0.9, d: 0.9, rot: 0 })),
  ...[-16, -8, 8, 16].map((x) => ({ x, z: 27.5, w: 0.9, d: 0.9, rot: 0 })),
];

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
