// Colocación del atrezo de escenario (sin Three.js): matemáticas puras para que cada pieza quede pegada a una pared o
// en un rincón, agrupada con sus compañeras, dentro de la planta y lejos de las puertas y del centro de paso. El atrezo
// es decoración: no lleva colisión ni para balas, así que nunca bloquea el camino; aun así las pruebas comprueban que
// su huella no invade franjas de puerta, el centro libre ni otras piezas.
import type { DoorSide } from "../raidgen";
import { PROP_DEFS, PROP_VARIANTS, propSetFor, type PropAmbience, type PropKind, type PropSet } from "./catalog";
export type { PropAmbience, PropKind } from "./catalog";

export interface PropInstance { id: PropKind; variant: number; x: number; z: number; rot: number }
export interface PropRect { x0: number; x1: number; z0: number; z1: number }
export interface PropRoom { cx: number; cz: number; w: number; d: number }
/** Cara de un edificio de la ciudad ({nx,nz} = normal hacia la calle). */
export interface PropFace { x: number; z: number; nx: number; nz: number; w: number }

const MARGIN = 0.35;
const DOOR_HALF = 2.5;
const DOOR_DEPTH = 2.8;
const GRID = 0.05;

const snap = (v: number) => Math.round(v / GRID) * GRID;
const swap = (rot: number) => Math.abs(Math.cos(rot)) < 0.5; // giro de 90°: el ancho va en Z

/** Huella en planta de una pieza ya girada (solo giros de 90°, como en el resto de la incursión). */
export function propRect(id: PropKind, x: number, z: number, rot: number): PropRect {
  const d = PROP_DEFS[id], sw = swap(rot);
  const w = sw ? d.d : d.w, dd = sw ? d.w : d.d;
  return { x0: x - w / 2, x1: x + w / 2, z0: z - dd / 2, z1: z + dd / 2 };
}

/** Piezas planas, de pared o de suelo que se pisan: no deben frenar al jugador (el resto sí). */
/** Piezas de pared (cartel, pantalla, neon): van SIEMPRE en el anclaje de la pared, nunca desplazadas al suelo. */
const WALL_ONLY: ReadonlySet<PropKind> = new Set<PropKind>(["poster", "screen", "neon"]);
const NON_SOLID: ReadonlySet<PropKind> = new Set<PropKind>(["poster", "screen", "neon", "cable", "pipe", "rubble"]);

/**
 * Volumen sólido de una pieza (para colisión del jugador, enemigos y balas) o `null` si es decoración plana.
 * El atrezo se coloca pegado a las paredes y fuera de puertas y centro, así que darle colisión no cierra el paso.
 */
export function propSolidBox(id: PropKind, x: number, z: number, rot: number): { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number } | null {
  if (NON_SOLID.has(id)) return null;
  const r = propRect(id, x, z, rot);
  return { ...r, y0: 0, y1: PROP_DEFS[id].h };
}

const hit = (a: PropRect, b: PropRect, pad = 0) =>
  a.x0 < b.x1 + pad && a.x1 > b.x0 - pad && a.z0 < b.z1 + pad && a.z1 > b.z0 - pad;

/** Franja de paso de una puerta (la misma convención que las salas temáticas: 2,5 m de ancho y 2,8 m de fondo). */
function doorLane(room: PropRoom, doors: DoorSide[], rect: PropRect, pad = 0.4): boolean {
  return doors.some((sd) => {
    if (sd === "n" || sd === "s") {
      const wall = room.cz + (sd === "n" ? 1 : -1) * (room.d / 2 - DOOR_DEPTH);
      const w = rect.x1 - rect.x0, d = rect.z1 - rect.z0, z = (rect.z0 + rect.z1) / 2;
      return Math.abs(z - wall) < DOOR_DEPTH + d / 2 + pad && Math.abs((rect.x0 + rect.x1) / 2 - room.cx) < DOOR_HALF + w / 2 + pad;
    }
    const wall = room.cx + (sd === "e" ? 1 : -1) * (room.w / 2 - DOOR_DEPTH);
    const w = rect.x1 - rect.x0, d = rect.z1 - rect.z0, x = (rect.x0 + rect.x1) / 2;
    return Math.abs(x - wall) < DOOR_DEPTH + w / 2 + pad && Math.abs((rect.z0 + rect.z1) / 2 - room.cz) < DOOR_HALF + d / 2 + pad;
  });
}

/** Rectángulo central que siempre queda libre (se juega en el centro de la sala). */
export function centerRect(room: PropRoom): PropRect {
  const w = room.w * 0.36, d = room.d * 0.36;
  return { x0: room.cx - w / 2, x1: room.cx + w / 2, z0: room.cz - d / 2, z1: room.cz + d / 2 };
}

/** Ordena los tipos del juego por peso con el dado dado (sin tocar el rng del mapa). */
function weigh(set: PropSet, rng: () => number, n: number): PropKind[] {
  const out: PropKind[] = [];
  const total = set.items.reduce((a, it) => a + it.weight, 0);
  for (let k = 0; k < n; k++) {
    let r = rng() * total, pick = set.items[0]?.id;
    for (const it of set.items) { r -= it.weight; if (r <= 0) { pick = it.id; break; } }
    if (pick) out.push(pick);
  }
  return out;
}

interface Anchor { x: number; z: number; rot: number; side: DoorSide }

/** Anclajes pegados a cada pared (la pieza mira al centro de la sala). */
function wallAnchors(room: PropRoom, ids: PropKind[]): Anchor[] {
  const out: Anchor[] = [];
  const pick = (side: DoorSide, off: number, id: PropKind): Anchor => {
    const d = PROP_DEFS[id], depth = d.d / 2 + MARGIN;
    if (side === "n") return { x: snap(room.cx + off), z: snap(room.cz + room.d / 2 - depth), rot: Math.PI, side };
    if (side === "s") return { x: snap(room.cx + off), z: snap(room.cz - room.d / 2 + depth), rot: 0, side };
    if (side === "e") return { x: snap(room.cx + room.w / 2 - depth), z: snap(room.cz + off), rot: -Math.PI / 2, side };
    return { x: snap(room.cx - room.w / 2 + depth), z: snap(room.cz + off), rot: Math.PI / 2, side };
  };
  for (const side of ["n", "s", "e", "w"] as const) {
    const len = side === "n" || side === "s" ? room.w : room.d;
    for (let off = -len / 2 + 2; off <= len / 2 - 2; off += 1.4) for (const id of ids) out.push(pick(side, off, id));
  }
  return out;
}

/** Coloca el juego de atrezo de una sala de incursión/modo (máx. `count` piezas). */
export function layoutRoomProps(amb: PropAmbience, theme: string, room: PropRoom, doors: DoorSide[], rng: () => number, covers: { x: number; z: number; w: number; d: number; kind?: string }[] = [], count = 7): PropInstance[] {
  const set = propSetFor(amb, theme);
  const solid = covers.filter((c) => c.kind !== "hazard");
  const placed: PropInstance[] = [];
  const center = centerRect(room);
  const inside = (r: PropRect) => r.x0 >= room.cx - room.w / 2 + 0.25 && r.x1 <= room.cx + room.w / 2 - 0.25 && r.z0 >= room.cz - room.d / 2 + 0.25 && r.z1 <= room.cz + room.d / 2 - 0.25;
  const free = (id: PropKind, a: Anchor): boolean => {
    const r = propRect(id, a.x, a.z, a.rot);
    if (!inside(r) || hit(r, center) || doorLane(room, doors, r)) return false;
    if (solid.some((c) => hit(r, { x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 }, 0.12))) return false;
    return !placed.some((p) => hit(r, propRect(p.id, p.x, p.z, p.rot), 0.06));
  };
  // Si el anclaje contra la pared cae dentro de una cobertura (armarios de las salas temáticas), se aleja hacia el
  // centro hasta encontrar hueco: el mueble queda delante del armario, nunca dentro. Las puertas y el centro siguen vetados.
  const shift = (a: Anchor, dist: number): Anchor => {
    if (!dist) return a;
    if (a.side === "n") return { ...a, z: snap(a.z - dist) };
    if (a.side === "s") return { ...a, z: snap(a.z + dist) };
    if (a.side === "e") return { ...a, x: snap(a.x - dist) };
    return { ...a, x: snap(a.x + dist) };
  };
  const put = (id: PropKind, a: Anchor) => {
    // (las piezas de pared no se separan de la pared: si no cabe en su anclaje, se busca otro)
    for (const dist of WALL_ONLY.has(id) ? [0] : [0, 0.8, 1.6, 2.4, 3.2]) {
      const aa = shift(a, dist);
      if (!free(id, aa)) continue;
      placed.push({ id, variant: Math.floor(rng() * PROP_VARIANTS), x: aa.x, z: aa.z, rot: aa.rot });
      return true;
    }
    return false;
  };
  // 1. La pieza grande propia del modo/tema, contra una pared y sin tapar el paso.
  const bigIds = set.big;
  const bigAnchors = wallAnchors(room, bigIds);
  const anchorOrder = (list: Anchor[], k: number) => {
    // Mezcla estable: primero candidatos al azar, y luego los que están cerca de lo ya colocado (grupos).
    const r = list.map((a) => ({ a, k: rng() + (placed.some((p) => Math.hypot(p.x - a.x, p.z - a.z) < 2.6) ? -0.35 : 0) }));
    return (k < 0.55 ? r.sort((u, v) => v.k - u.k) : r.sort((u, v) => u.k - v.k)).map((o) => o.a);
  };
  let bigPlaced = false;
  // La pieza grande se busca primero en la pared opuesta a la primera puerta: al entrar, la silueta que identifica
  // la ambientación queda de frente en lugar de escondida detrás del jugador.
  const opp = doors[0] ? ({ n: "s", s: "n", e: "w", w: "e" } as const)[doors[0]] : undefined;
  const front = opp ? bigAnchors.filter((a) => a.side === opp) : [];
  for (const a of [...anchorOrder(front, 0.2), ...anchorOrder(bigAnchors, 0.2)]) { for (const id of bigIds) if (put(id, a)) { bigPlaced = true; break; } if (bigPlaced) break; }
  // 2. Atrezo agrupado: mesas con silla, estanterías, bidones junto a la pieza grande o en el rincón más cercano.
  // 2. Atrezo agrupado por funcion de la sala: 2-3 tipos de pieza (pesados por el tema) repetidos en grupos, para que
  // la sala se lea como almacen, oficina, barracon... en vez de una mezcla suelta; siempre pegados a la pared.
  const rolled = weigh(set, rng, Math.max(8, count));
  const kinds: PropKind[] = [];
  for (const id of rolled) if (!kinds.includes(id)) { kinds.push(id); if (kinds.length >= 3) break; }
  const n1 = Math.ceil(count * 0.5), n2 = Math.ceil(count * 0.3), n3 = Math.max(0, count - n1 - n2);
  const q: PropKind[] = [];
  for (let k = 0; k < n1; k++) q.push(kinds[0]);
  for (let k = 0; k < n2; k++) q.push(kinds[1 % kinds.length]);
  for (let k = 0; k < n3; k++) q.push(kinds[2 % kinds.length]);
  const ids: PropKind[] = [];
  while (q.length) { ids.push(q.shift()!); if (q.length && rng() < 0.6) ids.push(q.shift()!); }
  const anchors = wallAnchors(room, ids);
  for (const id of ids) {
    if (placed.length >= count) break;
    for (const a of anchorOrder(anchors, rng())) if (put(id, a)) break;
  }
  return placed;
}

/** Atrezo de una arena de oleadas/defensa: anillo contra el perímetro, lejos de coberturas y del núcleo. */
export function layoutArenaProps(amb: PropAmbience, b: { x0: number; x1: number; z0: number; z1: number }, rng: () => number, covers: { x: number; z: number; w: number; d: number }[] = [], avoid: { x: number; z: number; r: number }[] = [], count = 10): PropInstance[] {
  const set = propSetFor(amb);
  const room: PropRoom = { cx: (b.x0 + b.x1) / 2, cz: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, d: b.z1 - b.z0 };
  const placed: PropInstance[] = [];
  const solid = covers.map((c) => ({ x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 }));
  // Entrada libre: el pasillo desde la boca sur (como en arenagen.ts) y el centro del ruedo.
  const lane = { x0: room.cx - 3, x1: room.cx + 3, z0: b.z0, z1: b.z0 + 14 };
  const inner = { x0: room.cx - room.w * 0.12, x1: room.cx + room.w * 0.12, z0: room.cz - room.d * 0.12, z1: room.cz + room.d * 0.12 };
  const free = (id: PropKind, x: number, z: number, rot: number): boolean => {
    const r = propRect(id, x, z, rot);
    if (r.x0 < b.x0 + 0.3 || r.x1 > b.x1 - 0.3 || r.z0 < b.z0 + 0.3 || r.z1 > b.z1 - 0.3) return false;
    if (hit(r, lane) || hit(r, inner)) return false;
    if (solid.some((c) => hit(r, c, 0.2))) return false;
    if (avoid.some((a) => Math.abs(a.x - x) < a.r + Math.max(r.x1 - r.x0, r.z1 - r.z0) / 2 + 0.6 && Math.abs(a.z - z) < a.r + Math.max(r.x1 - r.x0, r.z1 - r.z0) / 2 + 0.6)) return false;
    return !placed.some((p) => hit(r, propRect(p.id, p.x, p.z, p.rot), 0.15));
  };
  const anchors = wallAnchors(room, [...set.big, ...set.items.map((i) => i.id)]);
  const order = anchors.map((a) => ({ a, k: rng() })).sort((u, v) => u.k - v.k).map((o) => o.a);
  const put = (id: PropKind, x: number, z: number, rot: number) => {
    if (!free(id, x, z, rot)) return false;
    placed.push({ id, variant: Math.floor(rng() * PROP_VARIANTS), x, z, rot });
    return true;
  };
  let bigPlaced = false;
  for (const a of order) for (const id of set.big) if (!bigPlaced && put(id, a.x, a.z, a.rot)) { bigPlaced = true; break; }
  const ids = weigh(set, rng, count);
  for (const id of ids) {
    if (placed.length >= count) break;
    for (const a of order) if (put(id, a.x, a.z, a.rot)) break;
  }
  return placed;
}

/** Atrezo del puesto fortificado de defensa: generadores, cableado, parapetos y torretas rotas en anillo alrededor del núcleo. */
export function layoutCoreProps(amb: PropAmbience, center: { x: number; z: number }, coreR: number, rng: () => number, count = 9): PropInstance[] {
  const set = propSetFor(amb);
  const placed: PropInstance[] = [];
  const ids = [...set.big.slice(0, 1), ...weigh(set, rng, count)];
  const order = ids.map((id) => ({ id, a: rng() * Math.PI * 2 })).sort((u, v) => u.a - v.a);
  const put = (id: PropKind, a: number, r: number): boolean => {
    const rot = a + Math.PI / 2; // mira al núcleo (el frente de las piezas va en +Z)
    const x = snap(center.x + Math.cos(a) * r), z = snap(center.z + Math.sin(a) * r);
    const rect = propRect(id, x, z, rot);
    const rr = Math.max(rect.x1 - rect.x0, rect.z1 - rect.z0) / 2;
    if (Math.hypot(x - center.x, z - center.z) < coreR + rr + 0.8) return false;
    if (placed.some((p) => hit(rect, propRect(p.id, p.x, p.z, p.rot), 0.2))) return false;
    placed.push({ id, variant: Math.floor(rng() * PROP_VARIANTS), x, z, rot });
    return true;
  };
  for (const { id, a } of order) {
    if (placed.length >= count) break;
    for (let k = 0; k < 10; k++) if (put(id, a + k * (Math.PI * 2 / 7) + rng() * 0.4, coreR + 1.4 + rng() * 5)) break;
  }
  return placed;
}

/** Atrezo de calle (caza de clones): pegado a las fachadas, con la puerta de la calle despejada. */
export function layoutFaceProps(faces: PropFace[], rng: () => number, count = 26, theme = "skyline"): PropInstance[] {
  const set = propSetFor("clone", theme);
  const placed: PropInstance[] = [];
  const order = faces.map((f) => ({ f, k: rng() })).sort((u, v) => u.k - v.k);
  const rotFor = (f: PropFace) => (Math.abs(f.nx) > Math.abs(f.nz) ? (f.nx > 0 ? -Math.PI / 2 : Math.PI / 2) : (f.nz > 0 ? 0 : Math.PI));
  const put = (id: PropKind, f: PropFace, along: number) => {
    if (f.w < 1.2) return false;
    const rot = rotFor(f), d = PROP_DEFS[id], depth = d.d / 2 + 0.45;
    const x = snap(f.x + f.nx * depth + (Math.abs(f.nx) > 0.5 ? 0 : along)), z = snap(f.z + f.nz * depth + (Math.abs(f.nz) > 0.5 ? 0 : along));
    const r = propRect(id, x, z, rot);
    if (Math.abs(along) > f.w / 2 - 0.6) return false;
    if (placed.some((p) => hit(r, propRect(p.id, p.x, p.z, p.rot), 0.5))) return false;
    placed.push({ id, variant: Math.floor(rng() * PROP_VARIANTS), x, z, rot });
    return true;
  };
  const bigPlaced = { v: false };
  for (const { f } of order) for (const id of set.big) if (!bigPlaced.v && put(id, f, 0)) { bigPlaced.v = true; break; }
  const ids = weigh(set, rng, count);
  for (const { f } of order) {
    if (placed.length >= count) break;
    const t = Math.floor(rng() * ids.length);
    put(ids[t], f, (rng() - 0.5) * Math.max(0, f.w - 2.4));
  }
  return placed;
}
