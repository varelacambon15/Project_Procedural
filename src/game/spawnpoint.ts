// Punto de aparición justo de un enemigo (puro, sin three): elige dónde nace dentro de su sala garantizando
// interior con margen, fuera de las coberturas (radio del cuerpo + holgura) y lejos del jugador, con un
// repliegue determinista por rejilla si el azar no da un punto válido. Nunca devuelve el origen del mundo:
// en el peor caso devuelve el centro de la sala. Lo usan raid.ts (incursiones) y waves.ts (su línea de oleadas).
import { isSurface, topOf, type RaidBox } from "./raidgen";

/** Rol del enemigo al aparecer: normal (suelo), percher (apostado en alto) o jefe (al centro si está libre). */
export type SpawnRole = "normal" | "percher" | "boss";
/** Sala mínima para elegir punto: centro, medidas y coberturas (coords. del mapa, igual que `RaidRoom`). */
export interface SpawnRoomLike { cx: number; cz: number; w: number; d: number; covers: readonly RaidBox[] }
export interface SpawnPoint {
  x: number; z: number;
  /** Altura de los pies si nace apostado sobre una superficie; si se omite, va al suelo (lo resuelve el llamador). */
  y?: number;
  /** Distancia en el suelo (XZ) al jugador del punto devuelto. */
  dist: number;
  /** Mínimo que se intentaba cumplir (puede ser inalcanzable en una sala pequeña: manda `dist`). */
  want: number;
  /** Superficie de apoyo cuando nace apostado. */
  perch?: RaidBox;
}

/** Radio del cuerpo que anda (el mismo 0,45 m que usa `RoomGrid` por defecto para jugador y enemigos). */
export const SPAWN_BODY_R = 0.45;
/** Holgura sobre el radio: el punto no queda pegado a la caja, con aire para el modelo y el primer paso. */
export const SPAWN_SLACK = 0.25;
/** Mínimo buscado en el suelo: 6 m normal/jefe y 4 m apostado (este pelea desde la altura; si la sala no da más, se devuelve el máximo alcanzable en `dist`). */
export const SPAWN_MIN_DIST: Record<SpawnRole, number> = { normal: 6, percher: 4, boss: 6 };
const BODY_H = 1.85, STEP = 0.5;

const clearOf = (role: SpawnRole, radius?: number) => (radius ?? (role === "boss" ? 0.9 : SPAWN_BODY_R)) + SPAWN_SLACK; // (el jefe: escala ×2 del guardián/núcleo, ≈0,9 m de radio)

const dist2P = (x: number, z: number, p: { x: number; z: number }) => Math.hypot(x - p.x, z - p.z);

/** ¿El punto (a la altura `yBase`) cae dentro de una cobertura engordada con `clear`? Las losas sobre la cabeza no estorban al nacer en el suelo; el foso sí (quemaría al nacer). */
function blocked(room: SpawnRoomLike, x: number, z: number, yBase: number, clear: number, except?: RaidBox) {
  for (const c of room.covers) {
    if (c === except) continue;
    const hazard = c.kind === "hazard" && yBase < 0.4;
    if (!hazard && !((c.y ?? 0) < yBase + BODY_H && topOf(c) > yBase + 0.05)) continue;
    if (Math.abs(x - c.x) < c.w / 2 + clear && Math.abs(z - c.z) < c.d / 2 + clear) return true;
  }
  return false;
}

/** Rectángulo útil dentro de la sala con `inset` desde las paredes (si la sala es menor que el margen, colapsa al centro). */
function usable(room: SpawnRoomLike, inset: number) {
  const ix = Math.min(inset, room.w / 2), iz = Math.min(inset, room.d / 2);
  return { x0: room.cx - room.w / 2 + ix, x1: room.cx + room.w / 2 - ix, z0: room.cz - room.d / 2 + iz, z1: room.cz + room.d / 2 - iz };
}

/** Puntos de un eje entre `a` y `b` cada ~`STEP` m, con los extremos incluidos (determinista). */
function axis(a: number, b: number): number[] {
  if (b <= a) return [(a + b) / 2];
  const n = Math.max(1, Math.round((b - a) / STEP)), out: number[] = [];
  for (let i = 0; i <= n; i++) out.push(a + ((b - a) * i) / n);
  return out;
}

interface Cand { x: number; z: number; dist: number }

/** Rejilla determinista sobre el rectángulo útil: el válido más lejano del jugador (y el más lejano que cumple `want`). */
function scanGround(room: SpawnRoomLike, player: { x: number; z: number }, rect: ReturnType<typeof usable>, clear: number, want: number) {
  let any: Cand | null = null, ok: Cand | null = null;
  for (const z of axis(rect.z0, rect.z1)) for (const x of axis(rect.x0, rect.x1)) {
    if (blocked(room, x, z, 0, clear)) continue;
    const dist = dist2P(x, z, player);
    if (!any || dist > any.dist) any = { x, z, dist };
    if (dist >= want && (!ok || dist > ok.dist)) ok = { x, z, dist };
  }
  return { any, ok };
}

/** Suelo: azar entre 12 (como antes) buscando cumplir el mínimo; si no, rejilla que maximiza la distancia. */
function pickGround(room: SpawnRoomLike, player: { x: number; z: number }, rng: () => number, want: number, clear: number, inset: number): Cand {
  const rect = usable(room, inset);
  let best: Cand | null = null;
  for (let i = 0; i < 12; i++) {
    const x = rect.x0 + rng() * (rect.x1 - rect.x0), z = rect.z0 + rng() * (rect.z1 - rect.z0);
    if (blocked(room, x, z, 0, clear)) continue;
    const dist = dist2P(x, z, player);
    if (!best || dist > best.dist) best = { x, z, dist };
  }
  if (best && best.dist >= want) return best;
  // (repliegue: primero con la holgura plena —si ahí ya hay 2 m o más, manda la holgura— y luego aflojándola)
  let fallback: Cand | null = null;
  for (const tier of [clear, clear * 0.6, clear * 0.3, 0]) {
    const s = scanGround(room, player, rect, tier, want);
    if (s.ok) return s.ok;
    if (!fallback && s.any) fallback = s.any;
    if (tier === clear && s.any && s.any.dist >= 2) return s.any;
    if (tier === 0 && s.any) return fallback && fallback.dist >= s.any.dist ? fallback : s.any;
  }
  if (fallback) return fallback;
  return { x: room.cx, z: room.cz, dist: dist2P(room.cx, room.cz, player) }; // (sala tapada del todo: el centro, jamás el origen)
}

/** Jefe: el centro si está libre y lejos; si no, el punto libre válido más cercano al centro (rejilla). */
function pickBoss(room: SpawnRoomLike, player: { x: number; z: number }, want: number, clear: number): Cand {
  const rect = usable(room, clear);
  const dc = dist2P(room.cx, room.cz, player);
  if (!blocked(room, room.cx, room.cz, 0, clear) && dc >= want) return { x: room.cx, z: room.cz, dist: dc };
  let fallback: Cand | null = null;
  for (const tier of [clear, clear * 0.6, clear * 0.3, 0]) {
    let nearWant: Cand | null = null, nearFair: Cand | null = null, far: Cand | null = null;
    for (const z of axis(rect.z0, rect.z1)) for (const x of axis(rect.x0, rect.x1)) {
      if (blocked(room, x, z, 0, tier)) continue;
      const dist = dist2P(x, z, player), dcand = Math.hypot(x - room.cx, z - room.cz);
      if (!far || dist > far.dist) far = { x, z, dist };
      if (dist >= want && (!nearWant || dcand < Math.hypot(nearWant.x - room.cx, nearWant.z - room.cz))) nearWant = { x, z, dist };
      if (dist >= 2 && (!nearFair || dcand < Math.hypot(nearFair.x - room.cx, nearFair.z - room.cz))) nearFair = { x, z, dist };
    }
    if (nearWant) return nearWant;
    if (tier === clear && nearFair) return nearFair;
    if (!fallback && far) fallback = far;
    if (tier === 0 && nearFair) return nearFair;
  }
  if (fallback) return fallback;
  return { x: room.cx, z: room.cz, dist: dc };
}

/** Apostado: punto sobre una superficie de ≥2 m (como antes, con un 65 % de intentos) pero ya mirando la distancia y las parapetas de esa altura. */
function pickPerch(room: SpawnRoomLike, player: { x: number; z: number }, rng: () => number, want: number, clear: number): (Cand & { perch: RaidBox }) | null {
  const tops = room.covers.filter((c) => isSurface(c) && c.kind !== "step" && topOf(c) >= 2);
  if (!tops.length) return null;
  let best: (Cand & { perch: RaidBox }) | null = null;
  for (let i = 0; i < 12; i++) {
    const c = tops[Math.floor(rng() * tops.length)], y = topOf(c);
    const x = c.x + (rng() - 0.5) * Math.max(0, c.w - 2 * clear), z = c.z + (rng() - 0.5) * Math.max(0, c.d - 2 * clear);
    if (blocked(room, x, z, y, clear, c)) continue;
    const dist = dist2P(x, z, player);
    if (!best || dist > best.dist) best = { x, z, dist, perch: c };
  }
  if (best && best.dist >= want) return best;
  for (const tier of [clear, clear * 0.6, 0]) {
    let ok: (Cand & { perch: RaidBox }) | null = null;
    for (const c of tops) {
      const y = topOf(c);
      const xs = axis(c.x - Math.max(0, c.w / 2 - tier), c.x + Math.max(0, c.w / 2 - tier));
      const zs = axis(c.z - Math.max(0, c.d / 2 - tier), c.z + Math.max(0, c.d / 2 - tier));
      for (const z of zs) for (const x of xs) {
        if (blocked(room, x, z, y, tier, c)) continue;
        const dist = dist2P(x, z, player);
        if (dist >= want && (!ok || dist > ok.dist)) ok = { x, z, dist, perch: c };
      }
    }
    if (ok) return ok;
  }
  return null;
}

/**
 * Elige el punto de aparición de un enemigo en `room` para el `player` dado, con `rng` inyectable.
 * Garantías: dentro de la sala con margen `clear` de paredes y coberturas (radio del cuerpo + holgura),
 * y a `want` m del jugador en el suelo (6 normal/jefe, 4 apostado) siempre que la sala dé ese hueco;
 * si no, el punto válido más lejano que la sala permita (`dist` lo declara). El jefe va al centro si está libre.
 */
export function pickSpawnPoint(room: SpawnRoomLike, player: { x: number; z: number }, role: SpawnRole, rng: () => number, opts: { radius?: number; minDist?: number } = {}): SpawnPoint {
  const clear = clearOf(role, opts.radius), want = opts.minDist ?? SPAWN_MIN_DIST[role];
  if (role === "boss") return { ...pickBoss(room, player, want, clear), want };
  if (role === "percher" && rng() < 0.65) {
    const p = pickPerch(room, player, rng, want, clear);
    if (p) return { x: p.x, z: p.z, y: topOf(p.perch), dist: p.dist, want, perch: p.perch };
  }
  return { ...pickGround(room, player, rng, want, clear, clear), want };
}

/** Punto sobre un segmento (la línea de oleadas de waves.ts): el más lejano de 12 al azar y, si ninguno cumple, el extremo más lejano. */
export function pickSpawnOnLine(x0: number, x1: number, z: number, player: { x: number; z: number }, rng: () => number, minDist = 6): { x: number; z: number; dist: number } {
  let best = -1, bx = x0;
  for (let i = 0; i < 12; i++) {
    const x = x0 + rng() * (x1 - x0), d = Math.hypot(x - player.x, z - player.z);
    if (d > best) { best = d; bx = x; }
  }
  if (best >= minDist) return { x: bx, z, dist: best };
  const e0 = Math.hypot(x0 - player.x, z - player.z), e1 = Math.hypot(x1 - player.x, z - player.z);
  return e1 > e0 ? { x: x1, z, dist: e1 } : { x: x0, z, dist: e0 };
}
