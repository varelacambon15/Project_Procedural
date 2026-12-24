// Arena de oleadas generada (pura, sin three): coberturas al azar en la sala de oleadas, con un pasillo libre en la
// entrada y en la línea de aparición. Cada 5 oleadas (tras el jefe) la arena muta un poco: se mueven, quitan y
// añaden algunas coberturas y cambia el color de acento. La misma semilla da siempre la misma arena.
//
// Encargo «arenas con identidad»: además del modo clásico (sin tema, el de los tests) hay tres ambientaciones
// (ruina urbana, hangar y subestación) que componen el mapa en tres calles, con coberturas a dos alturas, una pieza
// central distinta y atrezo de silueta en los laterales. En Supervivencia cada pocas oleadas el escenario cambia
// (una zona se derrumba, llega la niebla o se abre una línea de metro).
import { rng } from "./raidgen";

export type ArenaPiece = "crate" | "wall" | "pillar" | "barrier" | "pylon" | "container";
export type ArenaThemeId = "ruin" | "hangar" | "substation";
export type ArenaMode = "survival" | "defense";
export type ArenaCenterKind = "tower" | "gantry" | "transformer";
export type ArenaDressingKind = "facade" | "containerstack" | "rubble" | "truss" | "pylon" | "cable" | "coil" | "hazard";
export type ArenaEventKind = "collapse" | "fog" | "metro";

export interface ArenaCover { id: number; kind: ArenaPiece; x: number; z: number; w: number; d: number; h: number }
/** Atrezo de silueta: no está en `covers` (los tests de solapes solo miran coberturas jugables). */
export interface ArenaDressing {
  id: number; kind: ArenaDressingKind; x: number; z: number; w: number; d: number; h: number; y: number; solid: boolean;
}
/** Pieza central de cada ambientación (torre rota, pórtico de hangar, transformador). */
export interface ArenaCenter { kind: ArenaCenterKind; x: number; z: number; w: number; d: number; h: number }
/** Cambio de escenario de una oleada de Supervivencia. */
export interface ArenaEvent { kind: ArenaEventKind; x: number; z: number; w: number; d: number }
export interface ArenaLayout {
  seed: number; stage: number; accent: number; covers: ArenaCover[];
  theme: ArenaThemeId; lanes: number[]; center: ArenaCenter | null; dressing: ArenaDressing[]; event: ArenaEvent | null; /** Reparto de las coberturas (solo con tema). */ pattern?: ArenaPattern;
}
/** Zona útil de la arena (en coordenadas del mundo; ver world.ts `wavesRoom`). */
export interface ArenaBounds { x0: number; x1: number; z0: number; z1: number }

export const ACCENTS = [0xe07a2a, 0x3fd0d8, 0xc99a2e, 0x7affc8, 0xff4a6a, 0xa070ff];
export const ARENA_THEME_IDS: ArenaThemeId[] = ["ruin", "hangar", "substation"];
export const ARENA_THEME_ACCENT: Record<ArenaThemeId, number> = { ruin: 0xe07a2a, hangar: 0x3fd0d8, substation: 0xa070ff };

let nextId = 1;
function piece(r: () => number, b: ArenaBounds): ArenaCover {
  const x = r(), kind: ArenaPiece = x < 0.38 ? "crate" : x < 0.58 ? "wall" : x < 0.74 ? "pillar" : x < 0.9 ? "barrier" : "pylon";
  const rot = r() < 0.5;
  const [w, d, h] = kind === "crate" ? [1.4 + r() * 1.8, 1.2 + r() * 1.2, 1.0 + r() * 0.5]
    : kind === "wall" ? [3 + r() * 3, 0.6, 2.2 + r() * 1.2] : kind === "pillar" ? [1.2, 1.2, 5] : kind === "barrier" ? [2.4 + r() * 2, 0.5, 1.1] : [0.7, 0.7, 2.6];
  return { id: nextId++, kind, x: b.x0 + 3 + r() * (b.x1 - b.x0 - 6), z: b.z0 + 9 + r() * (b.z1 - b.z0 - 23), w: rot && kind !== "pillar" ? d : w, d: rot && kind !== "pillar" ? w : d, h };
}
const clash = (a: ArenaCover, list: ArenaCover[]) => list.some((c) => c !== a && Math.abs(c.x - a.x) < (c.w + a.w) / 2 + 2 && Math.abs(c.z - a.z) < (c.d + a.d) / 2 + 2);
/** Libre: pasillo central desde la entrada (los primeros metros) y sin pisarse con otras. */
const fits = (a: ArenaCover, list: ArenaCover[], b: ArenaBounds) => !clash(a, list)
  && !(a.x + a.w / 2 > (b.x0 + b.x1) / 2 - 3 && a.x - a.w / 2 < (b.x0 + b.x1) / 2 + 3 && a.z - a.d / 2 < b.z0 + 14);
/** Caja completa dentro de la sala (el centro dentro no basta: un muro ancho se sale por el borde). */
const insideBounds = (c: ArenaCover, b: ArenaBounds) =>
  c.x - c.w / 2 >= b.x0 && c.x + c.w / 2 <= b.x1 && c.z - c.d / 2 >= b.z0 && c.z + c.d / 2 <= b.z1;

// ---------- Ambientaciones con identidad ----------
/** Tres calles longitudinales repartidas en el ancho, con la calle central algo más ancha. */
export function arenaLanes(b: ArenaBounds): number[] {
  const w = b.x1 - b.x0;
  return [b.x0 + w * 0.2, (b.x0 + b.x1) / 2, b.x1 - w * 0.2];
}

/** ¿Cae `a` sobre la pieza central o su zona de respeto? */
/** ¿Cae `a` sobre un atrezo sólido (mismo margen que `free()` al generar)? */
function hitsDressing(a: ArenaCover, dressing: ArenaDressing[]): boolean {
  return dressing.some((d) => d.solid && Math.abs(a.x - d.x) < (a.w + d.w) / 2 + 1.4 && Math.abs(a.z - d.z) < (a.d + d.d) / 2 + 1.4);
}

function hitsCenter(a: ArenaCover, center: ArenaCenter | null): boolean {
  if (!center) return false;
  return Math.abs(a.x - center.x) < (a.w + center.w) / 2 + 2.2 && Math.abs(a.z - center.z) < (a.d + center.d) / 2 + 2.2;
}

function themedCover(theme: ArenaThemeId, laneX: number, side: number, z: number, high: boolean, r: () => number): ArenaCover {
  let kind: ArenaPiece, w: number, d: number, h: number;
  if (theme === "ruin") {
    if (high) { kind = "wall"; w = 1.0; d = 3.4; h = 2.3 + r() * 0.7; }
    else { kind = "crate"; w = 1.7 + r() * 0.9; d = 1.2; h = 1.0 + r() * 0.15; }
  } else if (theme === "hangar") {
    if (high) { kind = "container"; w = 2.7; d = 1.4; h = 2.3 + r() * 0.4; }
    else { kind = r() < 0.5 ? "barrier" : "crate"; w = 2.2 + r() * 0.7; d = 0.9; h = 1.0 + r() * 0.1; }
  } else {
    if (high) { kind = "wall"; w = 1.1; d = 3.0; h = 2.5 + r() * 0.6; }
    else { kind = "barrier"; w = 2.2 + r() * 0.8; d = 0.8; h = 0.9 + r() * 0.15; }
  }
  const off = 3.5 + w / 2 + 0.25, x = laneX + side * off;
  return { id: nextId++, kind, x, z, w, d, h };
}

/** Atrezo lateral que da silueta a cada ambientación. Se coloca pegado a las paredes y no tapa las calles. */
function dressingFor(theme: ArenaThemeId, b: ArenaBounds, covers: ArenaCover[], r: () => number): ArenaDressing[] {
  const out: ArenaDressing[] = [], mid = (b.x0 + b.x1) / 2, w = b.x1 - b.x0;
  const free = (x: number, z: number, ww: number, dd: number) => !covers.some((c) => Math.abs(c.x - x) < (c.w + ww) / 2 + 1.4 && Math.abs(c.z - z) < (c.d + dd) / 2 + 1.4);
  for (let z = b.z0 + 17; z <= b.z1 - 15; z += 12.5) for (const sx of [-1, 1]) {
    const x = sx < 0 ? b.x0 + 1.7 : b.x1 - 1.7;
    if (theme === "ruin") {
      if (free(x, z, 3.4, 7)) out.push({ id: nextId++, kind: "facade", x, z, w: 3.4, d: 7, h: 4.4 + r() * 2.2, y: 0, solid: true });
      const rz = z + 6.2, rx = sx < 0 ? b.x0 + 3.2 : b.x1 - 3.2;
      if (free(rx, rz, 2.6, 2.4)) out.push({ id: nextId++, kind: "rubble", x: rx, z: rz, w: 2.6, d: 2.4, h: 0.55 + r() * 0.3, y: 0, solid: false });
    } else if (theme === "hangar") {
      if (free(x, z, 3.2, 7.4)) out.push({ id: nextId++, kind: "containerstack", x, z, w: 3.2, d: 7.4, h: 3.0 + r() * 0.8, y: 0, solid: true });
    } else {
      if (free(x, z, 2.2, 2.2)) out.push({ id: nextId++, kind: "pylon", x, z, w: 2.2, d: 2.2, h: 7.2, y: 0, solid: true });
      const cx = sx < 0 ? b.x0 + 4.2 : b.x1 - 4.2;
      if (free(cx, z + 5.6, 2.0, 2.0)) out.push({ id: nextId++, kind: "coil", x: cx, z: z + 5.6, w: 2.0, d: 2.0, h: 1.8 + r() * 0.5, y: 0, solid: true });
    }
  }
  if (theme === "hangar") {
    for (let z = b.z0 + 24; z <= b.z1 - 18; z += 16) out.push({ id: nextId++, kind: "truss", x: mid, z, w: Math.min(w - 5, 44), d: 0.6, h: 0.7, y: 6.8 + r() * 0.6, solid: false });
    // Placas de peligro en el suelo: refuerzan la lectura de hangar industrial.
    out.push({ id: nextId++, kind: "hazard", x: mid, z: b.z0 + 18, w: 3.2, d: 9, h: 0.02, y: 0.04, solid: false });
  } else if (theme === "substation") {
    for (const sx of [-1, 1]) {
      const x = sx < 0 ? b.x0 + 3.2 : b.x1 - 3.2;
      for (let z = b.z0 + 22; z < b.z1 - 16; z += 22) out.push({ id: nextId++, kind: "cable", x, z: z + 11, w: 0.1, d: 21, h: 0.1, y: 6.6, solid: false });
    }
    for (let z = b.z0 + 30; z <= b.z1 - 20; z += 24) out.push({ id: nextId++, kind: "cable", x: mid, z, w: w - 6, d: 0.1, h: 0.1, y: 7.1, solid: false });
  }
  return out;
}

function centerFor(theme: ArenaThemeId, b: ArenaBounds, r: () => number): ArenaCenter {
  // (a la vista desde la entrada, pero no siempre en el mismo sitio: de lado a lado y más o menos lejos)
  const mid = (b.x0 + b.x1) / 2 + (r() - 0.5) * (b.x1 - b.x0) * 0.3, z = b.z0 + 27 + r() * Math.min(18, (b.z1 - b.z0) * 0.22);
  return theme === "ruin" ? { kind: "tower", x: mid, z, w: 6.4, d: 4.6, h: 6.8 }
    : theme === "hangar" ? { kind: "gantry", x: mid, z, w: 8.4, d: 4.4, h: 7.2 }
      : { kind: "transformer", x: mid, z, w: 6.2, d: 4.4, h: 5.4 };
}

/**
 * Reparto de las coberturas de una arena con tema. calles = filas rectas entre las tres calles (el de siempre);
 * damero = filas alternas corridas media calle; diagonal = filas que se van desplazando; anillo = dos cercos alrededor
 * de la pieza central; islas = grupos de tres o cuatro piezas con claros grandes en medio.
 */
export const ARENA_PATTERNS = ["calles", "damero", "diagonal", "anillo", "islas"] as const;
export type ArenaPattern = typeof ARENA_PATTERNS[number];

/** Puntos donde se intenta poner cobertura (x, z, alta) según el reparto. */
function patternSpots(kind: ArenaPattern, b: ArenaBounds, c: ArenaCenter, r: () => number): [number, number, boolean][] {
  const out: [number, number, boolean][] = [], mid = (b.x0 + b.x1) / 2, w = b.x1 - b.x0, lanes = arenaLanes(b), flip = r() < 0.5 ? -1 : 1;
  const j = (a: number) => (r() - 0.5) * 2 * a;
  if (kind === "anillo") {
    for (const [rx, rz, n] of [[9.5, 9.5, 7], [w * 0.36, 20, 13]] as const) { const a0 = r() * 6.28; for (let k = 0; k < n; k++) { const a = a0 + (k / n) * Math.PI * 2; out.push([c.x + Math.cos(a) * rx + j(1), c.z + Math.sin(a) * rz + j(1), k % 2 === 0]); } }
    for (let k = 0; k < 10; k++) out.push([mid + j(w * 0.4), b.z1 - 17 - r() * 16, r() < 0.4]);
  } else if (kind === "islas") {
    for (let k = 0; k < 9; k++) { const x = mid + j(w * 0.38), z = b.z0 + 19 + r() * (b.z1 - b.z0 - 37), a0 = r() * 6.28, n = 3 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const a = a0 + (i / n) * Math.PI * 2; out.push([x + Math.cos(a) * 3.9, z + Math.sin(a) * 3.9, i === 0]); } }
  } else {
    const gap = 7.6 + r() * 2;
    for (let z = b.z0 + 19 + r() * 3, k = 0; z <= b.z1 - 16; z += gap, k++) {
      const shift = kind === "damero" ? (k % 2 ? flip * 4.6 : 0) : kind === "diagonal" ? flip * (((k * 3.1) % 12.4) - 6.2) : 0;
      for (const li of [1, 0, 2]) for (const sd of [-1, 1]) { if (r() < 0.16) continue; out.push([lanes[li] + shift + sd * 4.8 + j(kind === "calles" ? 0.7 : 1.2), z + j(1.4), (k + (r() < 0.25 ? 1 : 0)) % 2 === 1]); }
    }
  }
  return out;
}

/**
 * Genera la arena. Sin `theme` mantiene el mapa clásico (tests y arranque del hall); con tema compone tres calles,
 * coberturas a dos alturas, pieza central y atrezo de silueta sin invadir las calles.
 */
export function generateArena(seed: number, b: ArenaBounds, count = 22, theme?: ArenaThemeId): ArenaLayout {
  nextId = 1; // (ids deterministas: misma semilla → misma arena también en los ids)
  const r = rng(seed);
  if (!theme) {
    const covers: ArenaCover[] = [];
    for (let tries = 0; covers.length < count && tries < 400; tries++) { const c = piece(r, b); if (fits(c, covers, b)) covers.push(c); }
    return { seed, stage: 0, accent: ACCENTS[Math.floor(r() * ACCENTS.length)], covers, theme: "ruin", lanes: [], center: null, dressing: [], event: null };
  }
  const lanes = arenaLanes(b), center = centerFor(theme, b, r), covers: ArenaCover[] = [];
  const pattern = ARENA_PATTERNS[Math.floor(r() * ARENA_PATTERNS.length)], mid = (b.x0 + b.x1) / 2;
  const put = (x: number, z: number, high: boolean) => {
    const c = themedCover(theme, 0, 1, z, high, r);
    c.x = x; if (pattern !== "calles" && r() < 0.4) [c.w, c.d] = [c.d, c.w];
    const inside = c.x - c.w / 2 > b.x0 + 2.5 && c.x + c.w / 2 < b.x1 - 4.8 && c.z - c.d / 2 > b.z0 + 16 && c.z + c.d / 2 < b.z1 - 15;
    if (inside && covers.length < count && !clash(c, covers) && !hitsCenter(c, center)) covers.push(c);
  };
  for (const [x, z, high] of patternSpots(pattern, b, center, r)) put(x, z, high);
  // (repartos que dejan pocas piezas: se completa al azar hasta un mínimo jugable)
  for (let t = 0; covers.length < Math.min(count, 18) && t < 160; t++) put(mid + (r() - 0.5) * (b.x1 - b.x0 - 9), b.z0 + 18 + r() * (b.z1 - b.z0 - 34), r() < 0.45);
  return {
    seed, stage: 0, accent: ARENA_THEME_ACCENT[theme], covers, theme, lanes, center,
    dressing: dressingFor(theme, b, covers, r), event: null, pattern,
  };
}

/** Cambio ligero tras el jefe: ~25 % fuera, otras tantas nuevas, ~30 % se desplazan un poco; otro color de acento. */
export function mutateArena(prev: ArenaLayout, b: ArenaBounds, mode: ArenaMode = "survival"): ArenaLayout {
  nextId = Math.max(0, ...prev.covers.map((c) => c.id), ...prev.dressing.map((d) => d.id)) + 1; // (ids nuevos sin pisar los que siguen vivos)
  const stage = prev.stage + 1, r = rng(prev.seed * 31 + stage * 7919);
  const themed = !!prev.center;
  const event = themed && mode === "survival" ? makeEvent(prev, stage, b, r) : null;
  let covers = prev.covers.filter(() => r() > 0.25).map((c) => ({ ...c }));
  if (event?.kind === "collapse") covers = covers.filter((c) => r() > 0.72 || !inZone(c, event));
  if (event?.kind === "metro") covers = covers.filter((c) => !inZone(c, event)); // (la boca queda despejada)
  const removed = prev.covers.length - covers.length;
  // (una cobertura que se desplaza o llega nueva tampoco puede meterse en el atrezo sólido —fachadas y bobinas—; se usa el hitsDressing de módulo con el mismo margen que free())
  for (const c of covers) if (r() < 0.3) {
    const old = { x: c.x, z: c.z };
    c.x += (r() - 0.5) * 4; c.z += (r() - 0.5) * 4;
    const ok = (themed ? !clash(c, covers) && !hitsCenter(c, prev.center) : fits(c, covers, b)) && !hitsDressing(c, prev.dressing);
    if (!ok || !insideBounds(c, b) || (event?.kind === "metro" && inZone(c, event))) { c.x = old.x; c.z = old.z; }
  }
  for (let i = 0, tries = 0; i < removed && tries < 200; tries++) {
    const c = themed ? themedCover(prev.theme, prev.lanes[Math.floor(r() * 3)] ?? (b.x0 + b.x1) / 2, r() < 0.5 ? -1 : 1, b.z0 + 19 + r() * (b.z1 - b.z0 - 36), r() < 0.5, r) : piece(r, b);
    if ((themed ? !clash(c, covers) && !hitsCenter(c, prev.center) : fits(c, covers, b)) && insideBounds(c, b) && !hitsDressing(c, prev.dressing) && !(event?.kind === "metro" && inZone(c, event))) { covers.push(c); i++; }
  }
  covers = covers.slice(0, prev.covers.length + 2);
  let accent = prev.accent; while (accent === prev.accent) accent = ACCENTS[Math.floor(r() * ACCENTS.length)];
  return { seed: prev.seed, stage, accent, covers, theme: prev.theme, lanes: prev.lanes, center: prev.center, dressing: prev.dressing, event, pattern: prev.pattern };
}

const inZone = (c: ArenaCover, e: ArenaEvent) => Math.abs(c.x - e.x) < (c.w + e.w) / 2 + 1 && Math.abs(c.z - e.z) < (c.d + e.d) / 2 + 1;

/** Evento de escenario de la siguiente oleada: derrumbe, niebla o apertura del metro (rotan). */
function makeEvent(prev: ArenaLayout, stage: number, b: ArenaBounds, r: () => number): ArenaEvent {
  const kind: ArenaEventKind = (["collapse", "fog", "metro"] as ArenaEventKind[])[(stage - 1) % 3];
  const mid = (b.x0 + b.x1) / 2, lanes = prev.lanes.length ? prev.lanes : arenaLanes(b);
  if (kind === "collapse") {
    const lane = lanes[Math.floor(r() * lanes.length)], side = r() < 0.5 ? -1 : 1;
    return { kind, x: lane, z: mid + (b.z1 - b.z0) * 0.22 * side, w: 8.5, d: 9.5 };
  }
  if (kind === "fog") return { kind, x: mid, z: (b.z0 + b.z1) / 2, w: b.x1 - b.x0, d: b.z1 - b.z0 };
  return { kind, x: r() < 0.5 ? b.x0 + 5 : b.x1 - 5, z: b.z0 + (b.z1 - b.z0) * (0.32 + r() * 0.34), w: 10, d: 16 };
}