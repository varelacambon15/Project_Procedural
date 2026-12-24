// Extras opcionales de un mapa de incursión o campaña (puro, sin three): como mucho UNA sala secreta, UN atajo y UN reto.
// Se deciden con su propio azar cuando el mapa ya está hecho, así que el recorrido de siempre no cambia. Reglas:
//  - la sala secreta cuelga por fuera de una pared sin estrenar; ahí dentro solo hay botín, nunca una llave, un objetivo,
//    la salida ni el jefe; y nunca en una sala que se cierre para combatir;
//  - el atajo une dos salas vecinas que no tenían paso y solo se abre desde la de MÁS ADENTRO: cuando puedes abrirlo ya has
//    hecho el camino largo, así que ahorra la vuelta pero no deja saltarse nada;
//  - el reto va en una sala de combate normal y no se enciende hasta que está despejada.
import { doorsOf, doorWidth, rng, type DoorSide, type RaidBox, type RaidCorridor, type RaidMap, type RaidRoom } from "./raidgen";
import { corridorLegs, WIDEN } from "./corridorplan";
import { LANE_IN } from "./doorclip";
import { RoomGrid, type GridBox } from "./roomgrid";

export interface Rect { x0: number; x1: number; z0: number; z1: number }
/** Cómo se abre: usando algo de la pared o disparándole. Y cómo se mueve la puerta. */
export type SecretAct = "use" | "shoot";
export type SecretMotion = "slide" | "lift" | "sink" | "swing";
/** Cada tema esconde la suya a su manera (el dibujo, en props/secretparts.ts). */
export const SECRET_STYLE: Record<string, { act: SecretAct; motion: SecretMotion }> = {
  datacore: { act: "use", motion: "slide" }, foundry: { act: "shoot", motion: "lift" }, labyrinth: { act: "use", motion: "sink" }, arena: { act: "shoot", motion: "sink" }, biolab: { act: "use", motion: "slide" },
  archive: { act: "use", motion: "swing" }, reactor: { act: "use", motion: "lift" }, skyline: { act: "shoot", motion: "slide" }, nexus: { act: "shoot", motion: "sink" }, citadel: { act: "shoot", motion: "lift" },
};
/** Vano de la puerta secreta y alto por dentro. */
export const SECRET_W = 1.7, SECRET_H = 2.5, SECRET_ROOM_H = 3.1;
/** Franja que se deja libre delante (a cada lado del eje; cabe también el mecanismo). */
export const SECRET_LANE = 2.3;

export interface SecretPlan {
  host: number; side: DoorSide;
  /** Centro del vano, en la cara interior de la pared, y dirección hacia fuera de la sala. */ x: number; z: number; ox: number; oz: number;
  /** Interior: ancho a lo largo de la pared, fondo y desplazamiento del centro respecto al vano. */ w: number; d: number; shift: number;
  act: SecretAct; motion: SecretMotion; /** Lado del mecanismo (−1 o 1, a lo largo de la pared). */ hand: 1 | -1;
  /** Abierta (la enciende raidextras.ts; el minimapa solo la enseña entonces). */ open?: boolean;
}
export interface ShortcutPlan { corridor: RaidCorridor; /** Sala desde la que se abre. */ deep: number; shallow: number; /** Compuerta y palanca. */ x: number; z: number; alongZ: boolean; /** Hacia la sala de dentro. */ dir: 1 | -1 }
export type DareKind = "aim" | "run" | "echo";
export const DARE_KINDS: readonly DareKind[] = ["aim", "run", "echo"];
export interface DarePlan { room: number; kind: DareKind }
export interface MapExtras { secret: SecretPlan | null; shortcut: ShortcutPlan | null; dare: DarePlan | null }
/** Frecuencia de cada extra (el atajo, siempre que haya dónde: en torno a uno de cada cinco mapas). Botín: la secreta da un cofre normal y el reto, medio (ver docs/salas-secretas-informe.md). */
export const EXTRA_ODDS = { secret: 0.55, shortcut: 1, dare: 0.45 } as const;

const hit = (a: Rect, b: Rect) => a.x0 < b.x1 && a.x1 > b.x0 && a.z0 < b.z1 && a.z1 > b.z0;
const grow = (r: Rect, m: number): Rect => ({ x0: r.x0 - m, x1: r.x1 + m, z0: r.z0 - m, z1: r.z1 + m });
const roomRect = (r: RaidRoom): Rect => ({ x0: r.cx - r.w / 2, x1: r.cx + r.w / 2, z0: r.cz - r.d / 2, z1: r.cz + r.d / 2 });
/** Punto del marco de la secreta: `u` a lo largo de la pared, `v` hacia fuera (negativo = dentro de la sala anfitriona). */
export const secretAt = (s: SecretPlan, u: number, v: number) => ({ x: s.x + (s.ox ? 0 : u) + s.ox * v, z: s.z + (s.ox ? u : 0) + s.oz * v });
const span = (s: SecretPlan, u0: number, u1: number, v0: number, v1: number): Rect => { const a = secretAt(s, u0, v0), b = secretAt(s, u1, v1); return { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z) }; };
/** Suelo del interior (sin muros), cajón entero con sus muros, franja libre delante y vano. */
export const secretInner = (s: SecretPlan) => span(s, s.shift - s.w / 2, s.shift + s.w / 2, 1, 1 + s.d);
export const secretOuter = (s: SecretPlan) => span(s, s.shift - s.w / 2 - 1, s.shift + s.w / 2 + 1, 0, 2 + s.d);
export const secretLane = (s: SecretPlan) => span(s, -SECRET_LANE, SECRET_LANE, -LANE_IN, 0.05);
/** Dónde va el cofre y hacia dónde se entra. */
export const secretChest = (s: SecretPlan) => secretAt(s, s.shift, s.d + 0.15);

/** Rectángulos que ocupan los pasillos (con su zona ancha y sus muros). */
export function corridorRects(map: RaidMap): Rect[] {
  return map.corridors.flatMap((c) => corridorLegs(map, c).map((l) => {
    const W = c.width / 2, half = (l.bend || c.service ? W : W + WIDEN / 2) + 1, dir = Math.sign(l.u1 - l.u0) || 1, far = l.bend ? l.u1 + dir * (W + 1) : l.u1, a = Math.min(l.u0, far), b = Math.max(l.u0, far);
    return l.alongZ ? { x0: l.v - half, x1: l.v + half, z0: a, z1: b } : { x0: a, x1: b, z0: l.v - half, z1: l.v + half };
  }));
}
/** ¿Sala que se cierra al entrar? Ahí no va nada de esto. */
const seals = (r: RaidRoom) => r.kind === "boss" || r.goal !== "purge" || !!r.sealed || r.enemies.includes("warden") || r.enemies.includes("core");
const covRect = (c: RaidBox): Rect => ({ x0: c.x - c.w / 2, x1: c.x + c.w / 2, z0: c.z - c.d / 2, z1: c.z + c.d / 2 });
/** Lo que estorba a ras de suelo (un balcón por encima de la cabeza, no). */
const low = (c: RaidBox) => (c.y ?? 0) < 2.6;
const free = (room: RaidRoom, r: Rect) => !room.covers.some((c) => low(c) && hit(covRect(c), r));
/** Suelo al que se llega andando desde las puertas de la sala, sin pisar fosos ni impulsores. */
function walkable(map: RaidMap, room: RaidRoom): RoomGrid {
  const boxes: GridBox[] = room.covers.filter((c) => low(c) && c.kind !== "hazard" && c.kind !== "pad").map((c) => { const q = covRect(c); return { min: { x: q.x0, y: c.y ?? 0, z: q.z0 }, max: { x: q.x1, y: (c.y ?? 0) + c.h, z: q.z1 } }; });
  const seeds = doorsOf(map, room).map((s) => ({ x: room.cx + (s === "e" ? room.w / 2 - 1.5 : s === "w" ? 1.5 - room.w / 2 : 0), z: room.cz + (s === "n" ? room.d / 2 - 1.5 : s === "s" ? 1.5 - room.d / 2 : 0) }));
  return new RoomGrid(roomRect(room), boxes, seeds.length ? seeds : [{ x: room.cx, z: room.cz }], { avoid: room.covers.filter((c) => c.kind === "hazard" || c.kind === "pad").map(covRect) });
}
const OPP: Record<DoorSide, DoorSide> = { n: "s", s: "n", e: "w", w: "e" };

/** Todos los sitios válidos para la secreta en una sala. */
export function secretSpots(map: RaidMap, host: RaidRoom, taken: readonly Rect[] = corridorRects(map)): SecretPlan[] {
  const out: SecretPlan[] = [], doors = doorsOf(map, host), style = SECRET_STYLE[map.theme] ?? { act: "use", motion: "slide" }, grid = walkable(map, host);
  const others = map.rooms.filter((r) => r !== host).map((r) => grow(roomRect(r), 1.4));
  for (const side of ["n", "s", "e", "w"] as const) {
    const alongX = side === "n" || side === "s", len = alongX ? host.w : host.d, sg = side === "n" || side === "e" ? 1 : -1;
    // Frente a la primera puerta van el emblema del tema y, en la ciudadela, la pasarela alta con su ascensor
    const showy = doors[0] !== undefined && side === OPP[doors[0]] ? (map.theme === "citadel" ? 9.5 : map.theme === "arena" ? 7.5 : 5) : 0;
    const max = len / 2 - SECRET_LANE - 1.2;
    for (let t = -Math.floor(max * 2) / 2; t <= max; t += 0.5) {
      if (doors.includes(side) && Math.abs(t) < doorWidth(map, host, side) / 2 + SECRET_LANE + 0.9) continue;
      if (Math.abs(t) < showy || (map.theme === "skyline" && Math.abs(t - len / 4) < 4)) continue; // (en las azoteas, a un cuarto de cada peto va un depósito o una climatizadora)
      const base = { host: host.i, side, x: alongX ? host.cx + t : host.cx + sg * host.w / 2, z: alongX ? host.cz + sg * host.d / 2 : host.cz + t, ox: alongX ? 0 : sg, oz: alongX ? sg : 0, ...style };
      for (const [w, d] of [[6.4, 5.2], [5.2, 4.6]] as const) for (const shift of [0, -0.9, 0.9]) for (const hand of [1, -1] as const) {
        const s: SecretPlan = { ...base, w, d, shift, hand };
        if (Math.abs(t + shift) + w / 2 > len / 2 + 0.9) continue; // (el cajón no asoma por la esquina de la sala)
        const lane = secretLane(s), box = grow(secretOuter(s), 0.4);
        if (!free(host, lane) || others.some((r) => hit(r, box)) || taken.some((r) => hit(r, box))) continue;
        const a = secretAt(s, 0, -1.2), b = secretAt(s, hand * 1.55, -1.1); if (!grid.reachable(a.x, a.z) || !grid.reachable(b.x, b.z)) continue;
        out.push(s);
      }
    }
  }
  return out;
}

/** Pasos que hay desde la entrada hasta cada sala, sin contar atajos. */
export function depths(map: RaidMap): number[] {
  const d = map.rooms.map(() => Infinity), q = [0]; d[0] = 0;
  for (let i = 0; i < q.length; i++) for (const c of map.corridors) { if (c.service) continue; const o = c.a === q[i] ? c.b : c.b === q[i] ? c.a : -1; if (o >= 0 && d[o] === Infinity) { d[o] = d[q[i]] + 1; q.push(o); } }
  return d;
}
const mouth = (r: RaidRoom, s: DoorSide): Rect => { const H = 2.7, L = LANE_IN; return s === "n" ? { x0: r.cx - H, x1: r.cx + H, z0: r.cz + r.d / 2 - L, z1: r.cz + r.d / 2 } : s === "s" ? { x0: r.cx - H, x1: r.cx + H, z0: r.cz - r.d / 2, z1: r.cz - r.d / 2 + L } : s === "e" ? { x0: r.cx + r.w / 2 - L, x1: r.cx + r.w / 2, z0: r.cz - H, z1: r.cz + H } : { x0: r.cx - r.w / 2, x1: r.cx - r.w / 2 + L, z0: r.cz - H, z1: r.cz + H }; };
/** Parejas de salas que admiten un atajo (vecinas, sin paso directo y con un rodeo de dos salas o más). */
export function shortcutSpots(map: RaidMap): ShortcutPlan[] {
  const out: ShortcutPlan[] = [], dep = depths(map), linked = new Set(map.corridors.map((c) => `${Math.min(c.a, c.b)}-${Math.max(c.a, c.b)}`)), taken = corridorRects(map);
  const ok = (r: RaidRoom) => r.kind !== "boss" && !(r.kind === "start" && r.i > 0); // (ni el jefe ni la sala de salida)
  for (const A of map.rooms) for (const B of map.rooms) {
    if (A.i >= B.i || !ok(A) || !ok(B) || linked.has(`${A.i}-${B.i}`)) continue;
    const dx = B.cell[0] - A.cell[0], dz = B.cell[1] - A.cell[1]; if (Math.abs(dx) + Math.abs(dz) !== 1 || A.cx !== A.cell[0] * 46 || B.cx !== B.cell[0] * 46) continue;
    if (Math.abs(dep[A.i] - dep[B.i]) < 2) continue;
    const [S, D] = dep[A.i] < dep[B.i] ? [A, B] : [B, A], alongZ = dz !== 0, dir = Math.sign(alongZ ? D.cz - S.cz : D.cx - S.cx) as 1 | -1;
    const sS: DoorSide = alongZ ? (dir > 0 ? "n" : "s") : dir > 0 ? "e" : "w", a = alongZ ? S.cz + dir * (S.d / 2 + 1) : S.cx + dir * (S.w / 2 + 1), b = alongZ ? D.cz - dir * (D.d / 2 + 1) : D.cx - dir * (D.w / 2 + 1);
    if ((b - a) * dir < 6) continue; // (hay que caber: compuerta, palanca y sitio para usarla)
    const run: Rect = alongZ ? { x0: A.cx - 3.5, x1: A.cx + 3.5, z0: Math.min(a, b), z1: Math.max(a, b) } : { x0: Math.min(a, b), x1: Math.max(a, b), z0: A.cz - 3.5, z1: A.cz + 3.5 };
    if (taken.some((r) => hit(r, run)) || !free(S, mouth(S, sS)) || !free(D, mouth(D, OPP[sS]))) continue;
    const far = (r: RaidRoom, s: DoorSide) => { const m = mouth(r, s); return walkable(map, r).reachable((m.x0 + m.x1) / 2, (m.z0 + m.z1) / 2); };
    if (!far(S, sS) || !far(D, OPP[sS])) continue;
    const mid = (a + b) / 2;
    out.push({ corridor: { a: A.i, b: B.i, x0: A.cx, z0: A.cz, x1: B.cx, z1: B.cz, width: 5, service: true }, deep: D.i, shallow: S.i, x: alongZ ? A.cx : mid, z: alongZ ? mid : A.cz, alongZ, dir });
  }
  return out;
}

/**
 * Decide los extras y añade el pasillo del atajo al mapa. `odds` permite forzarlos (niveles con sala secreta escrita a mano,
 * pruebas y capturas). Se llama con el mapa ya preparado y antes de construirlo.
 */
export function planExtras(map: RaidMap, odds: { secret: number; shortcut: number; dare: number } = EXTRA_ODDS): MapExtras {
  const r = rng((map.seed ^ 0x3b9f07c5) >>> 0), pick = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)], [ps, pc, pd] = [r(), r(), r()];
  let shortcut: ShortcutPlan | null = null, secret: SecretPlan | null = null, dare: DarePlan | null = null;
  if (pc < odds.shortcut) { const l = shortcutSpots(map); if (l.length) { shortcut = pick(l); map.corridors.push(shortcut.corridor); } }
  if (ps < odds.secret) {
    // Mejor en una sala de combate; si no cabe, en una de botín y, por último, en la de entrada
    const taken = corridorRects(map), bag = map.rooms.filter((x) => !seals(x) && !(x.kind === "start" && x.i > 0)).map((x) => ({ x, k: (x.kind === "fight" ? 2 : x.kind === "loot" ? 1 : 0) + r() })).sort((a, b) => b.k - a.k);
    for (const { x } of bag) { const l = secretSpots(map, x, taken); if (l.length) { secret = pick(l); break; } }
  }
  if (pd < odds.dare) {
    const l = map.rooms.filter((x) => x.kind === "fight" && !seals(x) && x.enemies.length > 0 && Math.min(x.w, x.d) >= 18), away = l.filter((x) => x.i !== secret?.host && !x.event), room = pick(away.length ? away : l);
    if (room) dare = { room: room.i, kind: pick(DARE_KINDS) };
  }
  return { secret, shortcut, dare };
}
