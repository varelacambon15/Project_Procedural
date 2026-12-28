// Generador del mapa de una incursión (puro, sin three): una cadena de salas unidas por pasillos sobre una
// cuadrícula, con salas laterales de botín de vez en cuando, coberturas dentro de cada sala de combate y el
// jefe en la última. Todo sale de la semilla: la misma semilla da siempre el mismo mapa.

import { buildRoomSet, isRoomSet, roomsetForTheme, type DecoSpec, type RoomSetStyle } from "./roomsets";
import type { PropAmbience, PropInstance } from "./props/place";
import { TASK_KINDS, type TaskKind } from "./roomtask";
import { ROOM_EVENTS, type RoomEventKind } from "./roomevent";
import type { MapExtras } from "./secretplan";

export type RoomKind = "start" | "fight" | "loot" | "boss";
/** Distribución de una sala: cajas sueltas, bosque de pilares, filas de servidores o un ruedo con barreras bajas. */
export type RoomStyle = "crates" | "pillars" | "racks" | "arena" | "halls" | "ring" | "atrium" | "plaza" | "pit" | "depot" | RoomSetStyle;
/**
 * Estilos «de recorrido» (04/12, ProcNet 10×5: «que no sean simples pasillos y áreas que aburren»): salas grandes con
 * varias alturas. atrium = balcones a los lados unidos por un puente (escalera a uno, impulsor al otro); plaza = nave
 * alta con edificios bajos cuyas azoteas se suben por escalera o impulsor; pit = foso de energía que quema en el suelo,
 * con un puente, una isla central y pasos para saltar. Los enemigos a distancia se apuestan en lo alto.
 */
export const VERTICAL_STYLES: readonly RoomStyle[] = ["atrium", "plaza", "pit"];
/** Objetivo de una sala de combate: limpiarla, aguantar dos oleadas, limpiarla a contrarreloj (premio extra) o uno propio (roomtask.ts). */
export type RoomGoal = "purge" | "waves" | "timed" | TaskKind;
/**
 * Clave de anuncio de entrada de una sala normal de incursión (sin objetivo de campaña, jefe ni tarea):
 * `rd.goal.<objetivo>`, la declarada en i18n. Antes el relevo solo la emitía en salas no pre-pobladas
 * (raid.ts begin) y populate() marca pre casi toda sala purge: su entrada quedaba muda.
 */
export function roomGoalSay(goal: RoomGoal): string {
  return `rd.goal.${goal}`;
}
export interface RaidRoom { /** Sala de botín sin el cofre de serie (la bóveda del Descenso pone los suyos). */ sinCofre?: boolean; i: number; kind: RoomKind; goal: RoomGoal; limit: number; /** Evento a mitad de sala (incursión). */ event?: RoomEventKind; cx: number; cz: number; w: number; d: number; cell: [number, number]; covers: RaidBox[]; enemies: string[]; style: RoomStyle; h: number; shape: RoomShape;
  /** Decoración sin colisión de una sala temática (roomsets.ts): la dibuja raid.ts. */
  /** Campaña: la sala tiene un objetivo que la cierra (ahí no van salas secretas ni retos). */ sealed?: boolean;
  /** SHAFT//: sala compuesta (torreobra.ts). */ obra?: string;
  deco?: DecoSpec[]; /** Color de acento emisivo propio de la sala temática. */ accent?: number; /** Atrezo de escenario (sin colisión) colocado en el build de raid.ts. */ props?: PropInstance[] }
/** Caja en el plano (centro, medidas) y altura. */
export interface RaidBox {
  x: number; z: number; w: number; d: number; h: number;
  kind?: "crate" | "pillar" | "rack" | "barrier" | "wall" | "notch" | "platform" | "step" | "deck" | "block" | "pad" | "hazard";
  /** Altura de la base (0 = el suelo). deck = losa flotante (balcón, puente) que se cruza por debajo; las coberturas pueden ir encima de otra. */
  y?: number;
  /** pad (impulsor): hacia dónde empuja en horizontal (unitario en el plano). */
  aim?: [number, number];
}
/** ¿Se puede estar de pie encima? (balcones, puentes, azoteas, pasarelas y escalones) */
export const isSurface = (c: RaidBox) => c.kind === "deck" || c.kind === "block" || c.kind === "platform" || c.kind === "step";
/** Cara de arriba de una caja (base + alto). */
export const topOf = (c: RaidBox) => (c.y ?? 0) + c.h;
/** Lado de una sala por el que entra un pasillo ("n" = +Z, "s" = −Z, "e" = +X, "w" = −X). */
export type DoorSide = "n" | "s" | "e" | "w";
/**
 * Pasillo entre dos salas. Las conexiones normales van en recta entre celdas contiguas (misma fila o columna). Un
 * pasillo en codo (`bend`, segunda pasada del punto 31) une salas en diagonal: sale por `sides[0]` de `a`, gira en el
 * punto `bend` y entra por `sides[1]` de `b`. `bridge` marca un paso elevado sobre un foso (se dibuja como puente).
 */
export interface RaidCorridor { a: number; b: number; x0: number; z0: number; x1: number; z1: number; width: number; bend?: [number, number]; sides?: [DoorSide, DoorSide]; bridge?: boolean; /** Atajo de servicio (secretplan.ts): nace cerrado. */ service?: boolean; /** Atajo ya abierto. */ open?: boolean }
/**
 * Tema de la incursión: decide el carácter de todo el mapa (formas de sala, estilos de cobertura, tamaños, paleta y
 * densidad de detalle), para que cada incursión se sienta distinta aunque compartan piezas.
 */
export interface RaidTheme { id: string; /** Probabilidad de pasarela elevada con escalera en una sala grande. */ platforms?: number; styles: RoomStyle[]; shapes: number; size: [number, number]; palettes: number[]; columns: number; corridorW: [number, number] }
export const RAID_THEMES: RaidTheme[] = [
  { id: "datacore", platforms: 0.3, styles: ["racks", "depot", "racks", "ring", "atrium"], shapes: 0.5, size: [18, 34], palettes: [1, 0], columns: 1, corridorW: [5, 6] },     // centro de datos: filas de servidores, columnas de datos
  { id: "foundry", platforms: 0.7, styles: ["crates", "pillars", "depot", "crates", "pit", "plaza"], shapes: 0.7, size: [22, 40], palettes: [2, 4], columns: 0.3, corridorW: [6, 9] }, // fundición: naves grandes y oxidadas
  { id: "labyrinth", platforms: 0.2, styles: ["halls", "depot", "ring", "pillars", "atrium"], shapes: 0.9, size: [16, 28], palettes: [0, 3], columns: 0.5, corridorW: [5, 5] }, // laberinto: salas recortadas y estrechas
  { id: "arena", platforms: 0.6, styles: ["arena", "ring", "depot", "arena", "plaza", "pit"], shapes: 0.2, size: [28, 40], palettes: [4, 0], columns: 0.6, corridorW: [7, 9] },      // circuito de combate: ruedos amplios
  { id: "biolab", platforms: 0.45, styles: ["pillars", "crates", "depot", "ring", "pit"], shapes: 0.6, size: [18, 32], palettes: [3, 1], columns: 0.8, corridorW: [5, 7] },  // laboratorio: verde químico
  // (ProcNet 6–10, 04/12: escenarios de varias alturas; casi todas las salas son de recorrido y las bocas, anchas)
  { id: "archive", platforms: 0.5, styles: ["atrium", "atrium", "depot", "atrium", "halls"], shapes: 0.3, size: [26, 38], palettes: [1, 3], columns: 0.9, corridorW: [6, 8] },    // archivo: atrios con balcones y puentes
  { id: "reactor", platforms: 0.4, styles: ["pit", "pit", "pillars", "pit", "depot"], shapes: 0.2, size: [28, 40], palettes: [2, 4], columns: 0.4, corridorW: [7, 9] },        // reactor: fosos de energía con pasos
  { id: "skyline", platforms: 0.6, styles: ["plaza", "plaza", "atrium", "plaza", "depot"], shapes: 0.1, size: [32, 41], palettes: [0, 4], columns: 0.2, corridorW: [8, 10] },  // azoteas: plazas con edificios para escalar
  { id: "nexus", platforms: 0.5, styles: ["atrium", "pit", "plaza", "depot", "ring"], shapes: 0.4, size: [26, 40], palettes: [1, 2, 3], columns: 0.7, corridorW: [6, 9] },     // nexo: de todo, mezclado
  { id: "citadel", platforms: 0.6, styles: ["plaza", "atrium", "pit", "depot", "pit", "atrium"], shapes: 0.2, size: [30, 41], palettes: [4, 2], columns: 0.5, corridorW: [8, 10] }, // ciudadela: el asalto final
];
/**
 * Forma de la planta. Recortes de suelo a techo (L, T, U, cruz) y, desde el encargo «que no parezca todo el mismo
 * pasillo» (13/12): nave = dos columnatas con una tarima central; pasarela = corredor elevado al que se sube por una
 * escalera de 0,4 m; foso = foso de energía central con puente, isla y escalones.
 */
export type RoomShape = "box" | "L" | "T" | "cross" | "U" | "nave" | "pasarela" | "foso" | "oct" | "ring" | "balcony";
export interface RaidMap { /** Sala secreta, atajo y reto (secretplan.ts), si los hay. */ extras?: MapExtras; seed: number; rooms: RaidRoom[]; corridors: RaidCorridor[]; palette: number; theme: string }
export interface RaidOptions { /** SHAFT//: plantas más largas que una incursión. */ hondo?: boolean; rooms: number; difficulty: 0 | 1 | 2; /** Tema fijo (campaña); sin él, al azar. */ theme?: string; /** Campaña: fuerza salas de varias alturas (torre / recorrido de saltos). */ vertical?: boolean; /** Campaña: más enemigos por sala (horda). */ horde?: boolean; /** Sala secreta, atajo y reto (secretplan.ts): `true` = según EXTRA_ODDS; "always" = la secreta, siempre que quepa; o las frecuencias, para pruebas. */ secrets?: boolean | "always" | { secret: number; shortcut: number; dare: number }; /** Incursión: reparte objetivos propios por algunas salas (assignTasks). */ objectives?: boolean; /** Coleccionable del catálogo de hallcollect.ts en una sala fight/loot (collectspawn.ts): opt-in, apagado por defecto como secrets/objectives. */ collectibles?: boolean; /** Sala temática forzada para capturas o pruebas. */ forceStyle?: RoomStyle; /** Desactiva las salas temáticas nuevas (pruebas de la variedad clásica de plantas). */ noRoomsets?: boolean; /** Ambientación del atrezo (por defecto, la del tema de incursión). */ props?: PropAmbience; layout?: "chain" | "linear" | "patio" | "open" | "floors" | "zigzag" | "spiral" }

export const CELL = 46;
export const DOOR_W = 5;

/** PRNG pequeño y estable (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

const DIRS: [number, number][] = [[0, 1], [1, 0], [-1, 0], [0, -1]];

/** Enemigos de una sala de combate según su posición en la cadena y la dificultad. */
export function roomEnemies(r: () => number, step: number, total: number, difficulty: number): string[] {
  const n = 5 + step + difficulty * 2 + Math.floor(r() * 3);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    const x = r(), late = step / Math.max(1, total);
    out.push(x < 0.18 ? (late > 0.3 && x > 0.165 ? "stalker" : "cyberpistol") : x < 0.34 ? (late > 0.2 && x > 0.325 ? "roofspider" : "cyberpistol") : x < 0.43 ? (late > 0.3 && x > 0.41 ? "smokedrone" : late > 0.3 && x > 0.4 ? "fieldmender" : "drone") : x < 0.51 ? (late > 0.3 && x > 0.49 ? "broodspider" : late > 0.3 && x > 0.47 ? "webspider" : "spider") : x < 0.58 ? "roller" : x < 0.63 ? "turret" : x < 0.69 ? (late > 0.3 && x > 0.675 ? "cybermarker" : late > 0.3 && x > 0.665 ? "cybersuppress" : late > 0.3 && x > 0.65 ? "cybersapper" : late > 0.3 && x > 0.64 ? "cybertech" : "cyberrifle") : x < 0.73 ? (late > 0.3 && x > 0.72 ? "cyberplate" : "cybershotgun") : x < 0.77 ? "cybergrenadier" : x < 0.8 ? (late > 0.3 && x > 0.79 ? "cyberscout" : "sniper") : x < 0.83 ? "medic" : x < 0.86 ? "glitch" : x < 0.88 ? "caster" : x < 0.92 ? (late > 0.4 && x > 0.905 ? "cyberhammer" : late > 0.5 && x > 0.897 ? "mortarmech" : "guardian") : x < 0.97 + late * 0.02 ? "cyberelite" : "cybercaptain");
  }
  return out;
}

export function generateRaid(seed: number, opt: RaidOptions): RaidMap {
  const r = rng(seed), total = Math.max(3, Math.min(opt.hondo ? 14 : 10, opt.rooms));
  // (con tema fijo se consume igual el número al azar: el resto del mapa sale idéntico para la misma semilla)
  const pick = Math.floor(r() * RAID_THEMES.length), theme = RAID_THEMES.find((x) => x.id === opt.theme) ?? RAID_THEMES[pick];
  // Camino principal: paseo aleatorio por la cuadrícula sin repetir celdas (preferencia por avanzar en +Z)
  let path: [number, number][] = [];
  const layout = opt.layout ?? "chain";
  if (layout === "linear") {
    for (let i = 0; i < total; i++) path.push([0, i]);
  } else if (layout === "patio" || layout === "open" || layout === "zigzag" || layout === "spiral") {
    // Trazados con forma: cada semilla los estira, los refleja o los recorre al revés (con su propio azar, para no mover
    // el resto del mapa). Antes el patio y la nave abierta salían siempre idénticos.
    const pr = rng((seed ^ 0x2f6b9d1c) >>> 0), flip = pr() < 0.5 ? -1 : 1, grid: [number, number][] = [];
    if (layout === "patio") { // vuelta a un patio vacío de 1×1, 1×2 o 2×1 celdas, en un sentido o en el otro
      const [pw, ph] = total <= 8 && pr() < 0.4 ? [1, 1] : pr() < 0.5 ? [1, 2] : [2, 1];
      for (let x = 0; x <= pw; x++) grid.push([x, 0]);
      for (let z = 1; z <= ph + 1; z++) grid.push([pw, z]);
      for (let x = pw - 1; x >= -1; x--) grid.push([x, ph + 1]);
      for (let z = ph; z >= 0; z--) grid.push([-1, z]);
      while (grid.length < total) grid.push([-1, -1 - (grid.length - (2 * pw + 2 * ph + 4))]);
    } else if (layout === "open") { // dos columnas que se cruzan cada una, dos o tres salas
      let x = 0, z = 0, run = pr() < 0.5 ? 1 : 2; grid.push([0, 0]);
      while (grid.length < total) {
        x = 1 - x; grid.push([x, z]);
        for (let k = 0; k < run && grid.length < total; k++) grid.push([x, ++z]);
        run = 1 + Math.floor(pr() * 2);
      }
    } else if (layout === "zigzag") { // escalera: avanza y se va desplazando de lado, a veces cambia de sentido
      let x = 0, z = 0, sd = 1; grid.push([0, 0]);
      while (grid.length < total) {
        for (let k = 1 + Math.floor(pr() * 2); k > 0 && grid.length < total; k--) grid.push([x, ++z]);
        if (pr() < 0.3) sd = -sd;
        for (let k = 1 + Math.floor(pr() * 2); k > 0 && grid.length < total; k--) { x += sd; grid.push([x, z]); }
      }
    } else { // caracol: da la vuelta por fuera y el jefe espera en el centro
      let x = 0, z = 0, dir = 0; const side = total <= 6 ? 2 : 3, legs = side === 2 ? [2, 2, 2, 1, 1] : [3, 3, 3, 2, 2, 1]; grid.push([0, 0]);
      const D: [number, number][] = pr() < 0.5 ? [[0, 1], [1, 0], [0, -1], [-1, 0]] : [[1, 0], [0, 1], [-1, 0], [0, -1]];
      for (const n of legs) { for (let k = 0; k < n && grid.length < 14; k++) { x += D[dir][0]; z += D[dir][1]; grid.push([x, z]); } dir = (dir + 1) % 4; }
      while (grid.length > total) grid.shift(); // (se conserva el final, que es el centro)
      const [ox, oz] = grid[0]; grid.forEach((c) => { c[0] -= ox; c[1] -= oz; });
    }
    path = grid.slice(0, total).map(([x, z]): [number, number] => [x === 0 ? 0 : x * flip, z]);
  } else {
  for (let tries = 0; tries < 200 && path.length < total; tries++) {
    path = [[0, 0]]; const used = new Set(["0,0"]);
    while (path.length < total) {
      const [x, z] = path[path.length - 1];
      const opts = DIRS.filter(([dx, dz]) => !used.has(`${x + dx},${z + dz}`)).map((d) => ({ d, w: d[1] === 1 ? 3 : d[1] === -1 ? 0.4 : 1.4 }));
      if (!opts.length) break;
      let k = r() * opts.reduce((a, o) => a + o.w, 0), pick = opts[0].d;
      for (const o of opts) { k -= o.w; if (k <= 0) { pick = o.d; break; } }
      const c: [number, number] = [x + pick[0], z + pick[1]]; path.push(c); used.add(`${c[0]},${c[1]}`);
    }
  }
  }
  const used = new Set(path.map(([x, z]) => `${x},${z}`));
  const rooms: RaidRoom[] = [], corridors: RaidCorridor[] = [];
  const mk = (cell: [number, number], kind: RoomKind): RaidRoom => {
    // (variedad: cada lado por separado, salas alargadas o anchas, de pasillo largo a nave grande)
    const [lo, hi] = kind === "boss" ? [32, 40] : kind === "start" ? [16, 22] : kind === "loot" ? [12, 20] : theme.size;
    let w = lo + Math.floor(r() * (hi - lo + 1)), d = lo + Math.floor(r() * (hi - lo + 1));
    if (kind === "fight") {
      // (13/12: de vez en cuando una sala de combate pequeña —un cuarto— o una nave enorme, no todo el término medio)
      const x = r();
      if (layout !== "chain" && layout !== "floors") { w = Math.max(w, 24 + Math.floor(r() * 10)); d = Math.max(d, 24 + Math.floor(r() * 10)); }
      else if (x < 0.2) { w = 15 + Math.floor(r() * 5); d = 15 + Math.floor(r() * 5); }
      else if (x < 0.36) { w = Math.max(w, 34 + Math.floor(r() * 7)); d = Math.max(d, 34 + Math.floor(r() * 7)); }
      w = Math.min(w, CELL - 4); d = Math.min(d, CELL - 4);
    }
    return { i: rooms.length, kind, goal: "purge", limit: 0, cx: cell[0] * CELL, cz: cell[1] * CELL, w, d, cell, covers: [], enemies: [], style: "crates", h: 6, shape: "box" };
  };
  path.forEach((c, i) => rooms.push(mk(c, i === 0 ? "start" : i === path.length - 1 ? "boss" : "fight")));
  const link = (a: RaidRoom, b: RaidRoom, opt?: { bend?: [number, number]; sides?: [DoorSide, DoorSide]; bridge?: boolean }) => corridors.push({ a: a.i, b: b.i, x0: a.cx, z0: a.cz, x1: b.cx, z1: b.cz, width: theme.corridorW[0] + Math.floor(r() * (theme.corridorW[1] - theme.corridorW[0] + 1)), ...opt });
  for (let i = 1; i < rooms.length; i++) link(rooms[i - 1], rooms[i]);
  // Salas laterales de botín (callejones sin salida) colgando de alguna sala de combate; a veces dos de la misma
  // (bifurcación: el ramal se separa en dos muertos) — encargo «no todo el mismo pasillo», 13/12
  const fights = rooms.filter((x) => x.kind === "fight");
  // (en las formas lineales, de patio y de nave abierta no se cuelgan callejones sin salida: el recorrido es claro)
  const alleyChance = layout === "chain";
  for (const f of fights) {
    if (!alleyChance) break;
    const roll = r(), n = roll < 0.1 ? 2 : roll < 0.5 ? 1 : 0;
    for (let k = 0; k < n; k++) {
      const free = DIRS.map(([dx, dz]) => [f.cell[0] + dx, f.cell[1] + dz] as [number, number]).filter(([x, z]) => !used.has(`${x},${z}`));
      if (!free.length) break;
      const c = free[Math.floor(r() * free.length)]; used.add(`${c[0]},${c[1]}`);
      const lr = mk(c, "loot"); rooms.push(lr); link(f, lr);
    }
  }
  // Circuitos (punto 31, 2.ª pasada): además de la cadena, unir salas vecinas que no son consecutivas (atajos rectos,
  // más probables que antes), salas en diagonal con un pasillo en codo y, a veces, el ramal de botín con una sala
  // contigua — así hay caminos que se cierran en vez de solo ramales muertos.
  const linked = new Set(corridors.map((c) => `${Math.min(c.a, c.b)}-${Math.max(c.a, c.b)}`));
  const at = new Map(rooms.map((r) => [`${r.cell[0]},${r.cell[1]}`, r]));
  const mainRooms = rooms.filter((x) => x.kind !== "loot");
  const keyOf = (A: RaidRoom, B: RaidRoom) => `${Math.min(A.i, B.i)}-${Math.max(A.i, B.i)}`;
  for (let a = 0; a < mainRooms.length; a++) for (let b = a + 1; b < mainRooms.length; b++) {
    const A = mainRooms[a], B = mainRooms[b], key = keyOf(A, B);
    if (linked.has(key)) continue;
    const dx = B.cell[0] - A.cell[0], dz = B.cell[1] - A.cell[1];
    if (Math.abs(dx) + Math.abs(dz) === 1) {
      // (pasillo recto entre vecinas no consecutivas; si las salas casi se tocan, queda como una puerta directa)
      if (r() > 0.55 || layout === "spiral") continue; // (el caracol no tiene atajos: perdería el recorrido)
      linked.add(key); link(A, B);
      const c = corridors[corridors.length - 1], gap = CELL - ((dx === 0 ? A.d : A.w) + (dx === 0 ? B.d : B.w)) / 2;
      if (gap < 6) c.width = Math.max(c.width, theme.corridorW[1]);
    } else if (Math.abs(dx) === 1 && Math.abs(dz) === 1) {
      // (codo: la esquina debe estar libre para no atravesar otra sala)
      const opts: { cell: string; bend: [number, number]; sides: [DoorSide, DoorSide] }[] = [
        { cell: `${B.cell[0]},${A.cell[1]}`, bend: [B.cx, A.cz], sides: [dx > 0 ? "e" : "w", dz > 0 ? "s" : "n"] },
        { cell: `${A.cell[0]},${B.cell[1]}`, bend: [A.cx, B.cz], sides: [dz > 0 ? "n" : "s", dx > 0 ? "w" : "e"] },
      ];
      const free = opts.filter((o) => !at.has(o.cell));
      if (layout === "patio" || layout === "spiral" || !free.length || r() > 0.5) continue;
      const o = free[Math.floor(r() * free.length)];
      linked.add(key); link(A, B, { bend: o.bend, sides: o.sides });
    }
  }
  // Ramal de botín que se cierra con otra sala contigua (deja de ser un callejón sin salida): crea bucles reales.
  for (const lr of rooms.filter((x) => x.kind === "loot")) for (const [dx, dz] of DIRS) {
    const other = at.get(`${lr.cell[0] + dx},${lr.cell[1] + dz}`), key = other && keyOf(lr, other);
    if (!other || linked.has(key!)) continue;
    if (r() > 0.5) continue;
    linked.add(key!); link(lr, other);
  }
  // Salas temáticas (roomsets.ts): cada incursión normal muestra al menos tres salas nuevas distintas y no repite
  // la misma dos veces seguidas. Se planifican con su propio rng para no alterar el trazado del resto del mapa.
  const stylePlan = new Map<number, RoomSetStyle>();
  if (!opt.noRoomsets) {
    const order = rooms.filter((x) => x.kind === "fight");
    const allowed = roomsetForTheme(theme.id).slice();
    const pr = rng(seed ^ 0x51ed270b);
    for (let i = allowed.length - 1; i > 0; i--) { const j = Math.floor(pr() * (i + 1)); const t = allowed[i]; allowed[i] = allowed[j]; allowed[j] = t; }
    const forced = opt.forceStyle && isRoomSet(opt.forceStyle) ? opt.forceStyle : null;
    const used = new Set<RoomSetStyle>();
    if (forced && order.length) { stylePlan.set(order[0].i, forced); used.add(forced); }
    for (let k = 0; k < order.length; k++) {
      if (stylePlan.has(order[k].i)) continue;
      const want = forced ? used.size < 3 : k < 3, extra = !want && pr() < 0.35;
      if (!want && !extra) continue;
      const pick = allowed.find((s) => !used.has(s)) ?? allowed[0];
      stylePlan.set(order[k].i, pick); used.add(pick);
    }
  }
  // Coberturas según el estilo de cada sala, lejos de las puertas y del centro de paso
  const view: RaidMap = { seed, rooms, corridors, palette: 0, theme: theme.id };
  for (const room of rooms) {
    room.h = room.kind === "boss" ? 9 + Math.floor(r() * 3) : room.kind === "loot" || room.kind === "start" ? 5 : 5 + Math.floor(r() * 7) * 0.8;
    if (room.kind === "start" || room.kind === "loot") {
      // (punto 31, 2.ª pasada: la entrada y el botín también dejan de ser rectángulos: a veces octógono)
      if (Math.min(room.w, room.d) >= 16 && r() < 0.6) {
        // (la esquina recortada no puede morder la boca ancha de un pasillo de 9–10 m: se topa contra su mitad)
        const sds = doorsOf(view, room);
        const cap = (len: number, sides: DoorSide[]) => Math.min(...sides.filter((s) => sds.includes(s)).map((s) => len / 2 - doorWidth(view, room, s) / 2 - 0.35), Infinity);
        const nw = Math.min(room.w * (0.2 + r() * 0.05), cap(room.w, ["n", "s"])), nd = Math.min(room.d * (0.2 + r() * 0.05), cap(room.d, ["e", "w"]));
        if (nw >= 1.2 && nd >= 1.2) {
          room.shape = "oct";
          for (const sx of [-1, 1]) for (const sz of [-1, 1]) room.covers.push({ x: room.cx + sx * (room.w - nw) / 2, z: room.cz + sz * (room.d - nd) / 2, w: nw, d: nd, h: room.h, kind: "notch" });
        }
      }
      continue;
    }
    const doors = doorsOf(view, room);
    // (13/12: el jefe ya no es siempre un bosque de pilares: varía con el tema; nunca con foso, que partiría el ruedo)
    const bossStyles = theme.styles.filter((s) => s !== "pit");
    room.style = room.kind === "boss" ? (r() < 0.45 ? "pillars" : bossStyles[Math.floor(r() * bossStyles.length)]) : theme.styles[Math.floor(r() * theme.styles.length)];
    // Campaña: torre / recorrido de saltos → todas las salas de combate son de varias alturas.
    if ((opt.vertical || layout === "floors") && room.kind === "fight") room.style = VERTICAL_STYLES[Math.floor(r() * VERTICAL_STYLES.length)];
    // Salas temáticas nuevas (roomsets.ts): se montan enteras y no pasan por el atrezo genérico.
    // (en campaña vertical mandan las salas de varias alturas: las temáticas se saltan)
    const themed = !((opt.vertical || layout === "floors") && room.kind === "fight") ? stylePlan.get(room.i) : undefined;
    if (themed) {
      room.style = themed; room.shape = "box";
      const built = buildRoomSet(themed, room, doors, rng((seed ^ Math.imul(room.i + 1, 0x9e3779b1)) >>> 0), undefined, Object.fromEntries(doors.map((sd) => [sd, doorWidth(view, room, sd)])));
      room.covers = built.covers; room.deco = built.deco; room.accent = built.accent; room.h = built.h;
      continue;
    }
    // Salas de recorrido (varias alturas): crecen lo que necesiten y llevan su propio montaje
    if (VERTICAL_STYLES.includes(room.style)) { verticalRoom(room, r, doors); continue; }
    // (franja de la boca con su ancho real —hasta 10 m—, no la puerta mínima de 5 m)
    const doorFree = (x: number, z: number, m = 5) => !doors.some((sd) => {
      const half = doorWidth(view, room, sd) / 2 + 2, fromWall = sd === "n" ? room.cz + room.d / 2 - z : sd === "s" ? z - (room.cz - room.d / 2) : sd === "e" ? room.cx + room.w / 2 - x : x - (room.cx - room.w / 2);
      return (sd === "n" || sd === "s" ? Math.abs(x - room.cx) < half : Math.abs(z - room.cz) < half) && fromWall < m + 2;
    });
    // (boca ancha: los pasillos pueden medir más que la puerta mínima; nada macizo dentro de la franja de entrada)
    const laneFree = (x: number, z: number, bw: number, bd: number) => !doors.some((sd) => {
      const half = doorWidth(view, room, sd) / 2;
      const wall = sd === "n" ? room.cz + room.d / 2 - 2 : sd === "s" ? room.cz - room.d / 2 + 2 : sd === "e" ? room.cx + room.w / 2 - 2 : room.cx - room.w / 2 + 2;
      return sd === "n" || sd === "s"
        ? Math.abs(x - room.cx) < half + bw / 2 && Math.abs(z - wall) < 2 + bd / 2
        : Math.abs(z - room.cz) < half + bd / 2 && Math.abs(x - wall) < 2 + bw / 2;
    });
    // Planta recortada (L, T, U, cruz u octógono): bloques de suelo a techo en las esquinas o lados, sin tapar las
    // puertas. (Punto 31, 2.ª pasada: las salas de combate ya casi nunca vuelven a ser un rectángulo simple.)
    let shaped = false;
    const minSide = Math.min(room.w, room.d), combat = room.kind === "fight" || room.kind === "boss";
    if (minSide >= 17 && r() < (combat ? 0.64 : 0.4)) {
      const notched: RoomShape[] = ["L", "T", "cross", "U", "oct"]; room.shape = notched[Math.floor(r() * notched.length)];
      const oct = room.shape === "oct";
      // (topes contra la mitad de la boca real, con los ejes cruzados: la esquina muerde la boca norte por su ancho en X)
      const capN = (len: number, sides: DoorSide[]) => Math.min(...sides.filter((s) => doors.includes(s)).map((s) => len / 2 - doorWidth(view, room, s) / 2 - 0.35), Infinity);
      const nw = Math.min(room.w * (oct ? 0.18 + r() * 0.06 : 0.26 + r() * 0.08), capN(room.w, ["n", "s"])), nd = Math.min(room.d * (oct ? 0.18 + r() * 0.06 : 0.26 + r() * 0.08), capN(room.d, ["e", "w"])), H = room.h;
      const corner = (sx: number, sz: number) => room.covers.push({ x: room.cx + sx * (room.w - nw) / 2, z: room.cz + sz * (room.d - nd) / 2, w: nw, d: nd, h: H, kind: "notch" });
      const pick = Math.floor(r() * 4), C: [number, number][] = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      if (nw < 1.2 || nd < 1.2) room.shape = "box";
      else if (room.shape === "L") corner(...C[pick]);
      else if (room.shape === "T") { corner(...C[pick]); corner(...C[(pick + 1) % 4]); }
      else if (room.shape === "cross" || oct) for (const c of C) corner(...c);
      else if (doors.includes((pick < 2 ? (pick % 2 ? "n" : "s") : (pick % 2 ? "e" : "w")) as never)) room.shape = "box";
      else { const side = pick % 2 ? [1, -1] : [-1, 1]; room.covers.push(pick < 2 ? { x: room.cx, z: room.cz + side[0] * (room.d / 2 - nd / 2), w: room.w * 0.34, d: nd, h: H, kind: "notch" } : { x: room.cx + side[0] * (room.w / 2 - nw / 2), z: room.cz, w: nw, d: room.d * 0.34, h: H, kind: "notch" }); }
      shaped = room.shape !== "box";
    }
    // Anillo con centro cerrado: si el estilo ya es `ring`, su núcleo macizo ya deja el camino que rodea la sala.
    if (!shaped && room.style === "ring") { room.shape = "ring"; shaped = true; }
    // Formas sin recorte: anillo, sala de dos niveles con balcón, nave con pilares, pasarela elevada o foso central. Se
    // marcan aquí y se montan después del atrezo de estilo, para que el estilo no las tape.
    if (!shaped && combat) {
      const x = r();
      const canRing = minSide >= 22 && room.style !== "arena" && room.style !== "ring";
      if (canRing && x < 0.16) { room.shape = "ring"; shaped = true; }
      else if (minSide >= 20 && x < 0.3) room.shape = "balcony";
      else if (minSide >= 18 && x < 0.46) room.shape = "nave";
      else if (minSide >= 24 && x < 0.6) room.shape = "pasarela";
      else if (minSide >= 18 && x < 0.74) room.shape = "foso";
      else if (canRing && x < 0.88) { room.shape = "ring"; shaped = true; }
    }
    // Núcleo del anillo (si no es ya el estilo `ring`, que monta el suyo): bloque central y pilares de esquina; el paso
    // que lo rodea queda siempre a 4 m o más de las paredes.
    if (room.shape === "ring" && room.style !== "ring") {
      const bw = room.w * (0.3 + r() * 0.08), bd = room.d * (0.3 + r() * 0.08);
      room.covers.push({ x: room.cx, z: room.cz, w: bw, d: bd, h: room.h, kind: "wall" });
      const clear = (x: number, z: number) => !room.covers.some((c) => (c.kind === "notch" || c.kind === "wall") && Math.abs(c.x - x) < (c.w + 1.2) / 2 + 0.4 && Math.abs(c.z - z) < (c.d + 1.2) / 2 + 0.4);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { const x = room.cx + sx * room.w * 0.36, z = room.cz + sz * room.d * 0.36; if (r() < 0.5 && clear(x, z)) room.covers.push({ x, z, w: 1.2, d: 1.2, h: room.h, kind: "pillar" }); }
      shaped = true;
    }
    // Alturas de techo por planta (punto 31): las salas de recorrido y los anillos respiran más que un cuarto.
    if (room.shape === "balcony" || room.shape === "nave") room.h = Math.max(room.h, 8 + r() * 2);
    else if (room.shape === "ring" || room.shape === "foso") room.h = Math.max(room.h, 7 + r());
    // Atrezo según el estilo (reparto distinto en cada tipo de sala)
    let loose = true;
    const clashOf = (x: number, z: number, w: number, d: number, m = 1.5) => room.covers.some((c) => Math.abs(c.x - x) < (c.w + w) / 2 + m && Math.abs(c.z - z) < (c.d + d) / 2 + m);
    if (room.style === "pillars") {
      const step = 6 + Math.floor(r() * 2);
      for (let x = room.cx - room.w / 2 + step / 2 + 1; x < room.cx + room.w / 2 - 2; x += step) for (let z = room.cz - room.d / 2 + step / 2 + 1; z < room.cz + room.d / 2 - 2; z += step) {
        if (Math.hypot(x - room.cx, z - room.cz) < (room.kind === "boss" ? 8 : 3) || !doorFree(x, z) || r() < 0.2 || clashOf(x, z, 1.2, 1.2, 0.5)) continue;
        room.covers.push({ x, z, w: 1.2, d: 1.2, h: room.h, kind: "pillar" });
      }
      loose = false;
    } else if (room.style === "racks") {
      // Filas de servidores con huecos para pasar (y por la mitad, un pasillo)
      for (let z = room.cz - room.d / 2 + 4; z < room.cz + room.d / 2 - 3; z += 4.5) for (let x = room.cx - room.w / 2 + 3.5; x < room.cx + room.w / 2 - 3; x += 5) {
        if (Math.abs(x - room.cx) < 2.5 || !doorFree(x, z, 6) || r() < 0.25 || clashOf(x, z, 3.6, 0.9, 0.6)) continue;
        room.covers.push({ x, z, w: 3.6, d: 0.9, h: 2.6, kind: "rack" });
      }
      loose = false;
    } else if (room.style === "depot") {
      // Almacén: pilas de cajas en filas, con calles de paso y algún contenedor alto (sin el pasillo de servidores)
      const alongZ = room.d >= room.w, L = alongZ ? room.d : room.w, W = alongZ ? room.w : room.d, gap = 4.4 + r() * 1.4;
      for (let u = -L / 2 + 3.5; u <= L / 2 - 3.5; u += gap) for (let v = -W / 2 + 3.5; v <= W / 2 - 3.5; v += 5.6) {
        if (r() < 0.24) continue;
        const x = alongZ ? room.cx + v : room.cx + u, z = alongZ ? room.cz + u : room.cz + v;
        const tall = r() < 0.24, bw = tall ? 2.2 : 1.8 + r() * 1.3, bd = tall ? 2.2 : 1.4 + r() * 0.9;
        if (!doorFree(x, z, 6) || !laneFree(x, z, bw, bd) || clashOf(x, z, bw, bd, 1.4)) continue;
        room.covers.push({ x, z, w: bw, d: bd, h: tall ? 2.4 + r() * 0.9 : 1 + r() * 0.4, kind: "crate" });
      }
      loose = false;
    } else if (room.style === "halls") {
      // Galerías: muros interiores de suelo a techo, con un hueco en medio para cruzar (el eje central queda libre)
      const alongZ = room.d >= room.w, L = alongZ ? room.d : room.w, W = alongZ ? room.w : room.d;
      for (const s of W > 22 ? [-1, 1] : [r() < 0.5 ? -1 : 1]) {
        const off = s * W * (0.22 + r() * 0.06), gap = 2.6 + r() * 1.2, a0 = -L / 2 + 3, a1 = L / 2 - 3;
        const wx = alongZ ? room.cx + off : room.cx, wz = alongZ ? room.cz : room.cz + off;
        // (13/12: recortar el muro alrededor de las esquinas macizas de la planta: antes se metía dentro del notch)
        let segs: [number, number][] = [[a0, -gap], [gap, a1]];
        for (const n of room.covers.filter((c) => c.kind === "notch")) {
          const cross = alongZ ? Math.abs(n.x - wx) : Math.abs(n.z - wz);
          if (cross >= (alongZ ? (n.w + 0.6) / 2 : (n.d + 0.6) / 2) - 0.05) continue;
          const nc = (alongZ ? n.z - room.cz : n.x - room.cx), lo = nc - (alongZ ? n.d : n.w) / 2, hi = nc + (alongZ ? n.d : n.w) / 2;
          const out: [number, number][] = [];
          for (const [p0, p1] of segs) { if (hi <= p0 + 0.05 || lo >= p1 - 0.05) out.push([p0, p1]); else { if (lo > p0 + 0.05) out.push([p0, lo]); if (hi < p1 - 0.05) out.push([hi, p1]); } }
          segs = out;
        }
        for (const [p0, p1] of segs) {
          const len = p1 - p0, c = (p0 + p1) / 2; if (len < 0.8) continue;
          room.covers.push(alongZ ? { x: wx, z: room.cz + c, w: 0.6, d: len, h: room.h, kind: "wall" } : { x: room.cx + c, z: wz, w: len, d: 0.6, h: room.h, kind: "wall" });
        }
      }
    } else if (room.style === "ring") {
      // Anillo: un gran bloque en el centro (hay que rodearlo) y columnas en las esquinas
      const bw = room.w * (0.22 + r() * 0.1), bd = room.d * (0.22 + r() * 0.1);
      room.covers.push({ x: room.cx, z: room.cz, w: bw, d: bd, h: room.h, kind: "wall" });
      const clear = (x: number, z: number) => !room.covers.some((c) => (c.kind === "notch" || c.kind === "wall") && Math.abs(c.x - x) < (c.w + 1.2) / 2 + 0.4 && Math.abs(c.z - z) < (c.d + 1.2) / 2 + 0.4);
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { const x = room.cx + sx * room.w * 0.32, z = room.cz + sz * room.d * 0.32; if (r() < 0.6 && clear(x, z)) room.covers.push({ x, z, w: 1.2, d: 1.2, h: room.h, kind: "pillar" }); }
      loose = false;
    } else if (room.style === "arena") {
      // Ruedo: un anillo de barreras bajas alrededor del centro con cuatro entradas, y alguna caja fuera
      const R = Math.min(room.w, room.d) * 0.3;
      for (const [dx, dz, w, d] of [[-1, 0, 0.6, R * 0.8], [1, 0, 0.6, R * 0.8], [0, -1, R * 0.8, 0.6], [0, 1, R * 0.8, 0.6]] as const) {
        for (const s of [-1, 1]) room.covers.push(dx ? { x: room.cx + dx * R, z: room.cz + s * R * 0.55, w, d: d * 0.6, h: 1.15, kind: "barrier" } : { x: room.cx + s * R * 0.55, z: room.cz + dz * R, w: w * 0.6, d, h: 1.15, kind: "barrier" });
      }
    }
    // Nave con pilares: dos columnatas a lo largo del eje mayor (pasillo central libre) y una tarima baja de 0,4 m
    if (room.shape === "nave") {
      room.h = Math.max(room.h, 8 + Math.floor(r() * 3) * 0.8);
      const alongZ = room.d >= room.w, L = alongZ ? room.d : room.w, W = alongZ ? room.w : room.d;
      const off = W * (0.19 + r() * 0.07), step = 6.5 + r() * 2;
      const P = (along: number, out: number): RaidBox => alongZ ? { x: room.cx + out, z: room.cz + along, w: 1.2, d: 1.2, h: room.h, kind: "pillar" } : { x: room.cx + along, z: room.cz + out, w: 1.2, d: 1.2, h: room.h, kind: "pillar" };
      const hitsBox = (o: RaidBox, c: RaidBox, m: number) => Math.abs(o.x - c.x) < (o.w + c.w) / 2 + m && Math.abs(o.z - c.z) < (o.d + c.d) / 2 + m;
      const solid = (o: RaidBox) => o.kind === "wall" || o.kind === "notch" || o.kind === "pillar";
      let cols = 0;
      const column = (u: number, out: number) => {
        const c = P(u, out);
        if (!laneFree(c.x, c.z, c.w, c.d)) return false; // (fuera de la franja de las puertas, sin el margen tosco de doorFree)
        if (room.covers.some((o) => solid(o) && hitsBox(o, c, 1))) return false; // (no atraviesa un muro o una columna ya puesta)
        // (el atrezo suelto de la columnata se retira: la columna ocupa su sitio)
        room.covers = room.covers.filter((o) => solid(o) || !hitsBox(o, c, 0.8));
        room.covers.push(c); cols++;
        return true;
      };
      for (let u = -L / 2 + 4; u <= L / 2 - 4; u += step) for (const s of [-1, 1]) column(u, s * off);
      // (salas pequeñas con tres o cuatro puertas: las franjas de las bocas dejan poco hueco a los lados; la columnata
      //  se arrima al pasillo central para que la nave siga teniendo sus dos filas)
      if (cols < 2) for (let u = -L / 2 + 3.5; u <= L / 2 - 3.5; u += step * 0.7) for (const s of [-1, 1]) column(u, s * W * 0.14);
      // Tarima central (escalón de 0,4 m que se sube andando): da un desnivel real dentro de la nave
      if (room.kind === "fight" && r() < 0.65 && doorFree(room.cx, room.cz, 9)) {
        const pw = alongZ ? 4 + r() * 2 : L * 0.5, pd = alongZ ? L * 0.5 : 4 + r() * 2;
        const dais: RaidBox = { x: room.cx, z: room.cz, w: pw, d: pd, h: STEP_H, kind: "step" };
        if (!room.covers.some((o) => solid(o) && hitsBox(o, dais, 0.5))) {
          room.covers = room.covers.filter((o) => solid(o) || !hitsBox(o, dais, 0.4));
          room.covers.push(dais);
        }
      }
    } else if (room.shape === "foso") {
      // Foso de energía central con puente de lado a lado, isla en medio y escalones en las dos bocas del puente
      const hw = room.w * (0.2 + r() * 0.07), hd = room.d * (0.2 + r() * 0.07);
      // (el puente cruza hacia las puertas: de norte a sur si las hay; si no, por el eje mayor)
      const ns = doors.some((d) => d === "n" || d === "s"), ew = doors.some((d) => d === "e" || d === "w");
      const alongZ = ns !== ew ? ns : room.d >= room.w, BH = 3 * STEP_H, half = (alongZ ? hd : hw) + 1;
      // (fuera el atrezo de estilo que quedaba sobre la fosa o sobre el puente)
      const alongOf = (c: RaidBox) => alongZ ? c.z - room.cz : c.x - room.cx, acrossOf = (c: RaidBox) => alongZ ? c.x - room.cx : c.z - room.cz;
      room.covers = room.covers.filter((c) => !(Math.abs(c.x - room.cx) < hw + 2 && Math.abs(c.z - room.cz) < hd + 2) && !(Math.abs(alongOf(c)) < half + 2.5 && Math.abs(acrossOf(c)) < 2.4));
      room.covers.push({ x: room.cx, z: room.cz, w: hw * 2, d: hd * 2, h: 0.04, kind: "hazard" });
      room.covers.push(alongZ ? { x: room.cx, z: room.cz, w: 2.6, d: half * 2, h: BH, kind: "block" } : { x: room.cx, z: room.cz, w: half * 2, d: 2.6, h: BH, kind: "block" });
      for (const s of [-1, 1]) for (let j = 1; j <= 2; j++) { const u = s * (half + (3 - j - 0.5) * 0.8); room.covers.push(alongZ ? { x: room.cx, z: room.cz + u, w: 2.6, d: 0.8, h: j * STEP_H, kind: "step" } : { x: room.cx + u, z: room.cz, w: 0.8, d: 2.6, h: j * STEP_H, kind: "step" }); }
      // Isla: dos alas laterales que flanquean el puente (5 m de ancho en total) en vez de un bloque que lo atraviesa.
      for (const s of [-1, 1]) room.covers.push(alongZ ? { x: room.cx + s * 1.9, z: room.cz, w: 1.2, d: 5, h: BH, kind: "block" } : { x: room.cx, z: room.cz + s * 1.9, w: 5, d: 1.2, h: BH, kind: "block" });
      for (const s of [-1, 1]) room.covers.push(alongZ ? { x: room.cx + s * 2, z: room.cz, w: 0.5, d: 2.4, h: 1, kind: "barrier", y: BH } : { x: room.cx, z: room.cz + s * 2, w: 2.4, d: 0.5, h: 1, kind: "barrier", y: BH });
    }
    // Cajas y barreras sueltas: menos en un cuarto pequeño, más en el jefe y en las naves grandes
    if (loose) {
      const min = Math.min(room.w, room.d);
      let n = room.style === "arena" ? 2 : room.kind === "boss" ? 6 : 3 + Math.floor(r() * 5);
      if (min < 20) n = Math.max(2, Math.round(n * 0.6)); else if (min > 32) n += 2;
      for (let k = 0, tries = 0; k < n && tries < 60; tries++) {
        const pillar = r() < 0.3, w = pillar ? 1.2 : 1.4 + r() * 2.6, d = pillar ? 1.2 : 1 + r() * 1.6, h = pillar ? 4 : 1.1 + r() * 0.5;
        const x = room.cx + (r() - 0.5) * (room.w - 6), z = room.cz + (r() - 0.5) * (room.d - 6);
        const nearDoor = !laneFree(x, z, w, d);
        const clash = room.covers.some((c) => Math.abs(c.x - x) < (c.w + w) / 2 + 1.5 && Math.abs(c.z - z) < (c.d + d) / 2 + 1.5);
        if (nearDoor || clash || (room.style !== "halls" && Math.hypot(x - room.cx, z - room.cz) < 3)) continue;
        room.covers.push({ x, z, w, d, h, kind: pillar ? "pillar" : "crate" }); k++;
      }
    }
    // (garantía de cobertura: en un cuarto, un estilo de planta cerrada —depot/racks/pillars— puede rechazar todas
    //  sus piezas y dejar la sala vacía; una caja en un cuadrante libre, y si no, en el centro, que nunca pisa una boca)
    if (combat && !room.covers.some((c) => c.kind !== "hazard" && c.kind !== "pad" && (c.y ?? 0) + c.h > 0.75 && (c.y ?? 0) < 1.9 && c.w * c.d >= 0.4)) {
      let put = false;
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
        const x = room.cx + sx * room.w * 0.28, z = room.cz + sz * room.d * 0.28;
        if (!laneFree(x, z, 1.8, 1.4) || room.covers.some((c) => Math.abs(c.x - x) < (c.w + 1.8) / 2 + 1 && Math.abs(c.z - z) < (c.d + 1.4) / 2 + 1)) continue;
        room.covers.push({ x, z, w: 1.8, d: 1.4, h: 1.2, kind: "crate" }); put = true; break;
      }
      if (!put && !room.covers.some((c) => Math.abs(c.x - room.cx) < (c.w + 1.8) / 2 + 0.5 && Math.abs(c.z - room.cz) < (c.d + 1.4) / 2 + 0.5)) room.covers.push({ x: room.cx, z: room.cz, w: 1.8, d: 1.4, h: 1.2, kind: "crate" });
    }
    // (el núcleo de un anillo con la planta recortada en cruz cabe entre los brazos: si no, sellaba dos puertas)
    { const notches = room.covers.filter((c) => c.kind === "notch");
      if (notches.length >= 4) {
        const armW = room.w - 2 * Math.max(...notches.map((c) => c.w)), armD = room.d - 2 * Math.max(...notches.map((c) => c.d));
        for (const c of room.covers) if (c.kind === "wall" && Math.abs(c.x - room.cx) < 0.1 && Math.abs(c.z - room.cz) < 0.1) { c.w = Math.min(c.w, Math.max(1.2, armW - 3.2)); c.d = Math.min(c.d, Math.max(1.2, armD - 3.2)); }
      } }
    // Limpieza de clipping (encargo «piezas que se atraviesan»): las sueltas nunca se quedan dentro de un muro de la
    // planta (notch) ni de otro muro macizo; los pilares de estilo tampoco. Se retiran antes de dibujar, no se mueven.
    const looseKinds = new Set(["crate", "pillar", "barrier", "rack"]);
    const wallKinds = new Set(["notch", "wall"]);
    room.covers = room.covers.filter((c) => !(looseKinds.has(c.kind ?? "") && room.covers.some((o) => o !== c && wallKinds.has(o.kind ?? "")
      && Math.abs(o.x - c.x) < (o.w + c.w) / 2 - 0.05 && Math.abs(o.z - c.z) < (o.d + c.d) / 2 - 0.05 && Math.min(o.h, c.h) - Math.max(o.y ?? 0, c.y ?? 0) > 0.05)));
  }
  // Pasarelas y balcones elevados: losa a lo largo de una pared sin puerta, con escalera de escalones de 0,4 m en un
  // extremo. El balcón (dos niveles, punto 31) queda a DECK_TOP y por debajo se pasa de pie.
  for (const room of rooms) {
    if (isRoomSet(room.style)) continue; // (las salas temáticas ya traen su segundo nivel)
    const balcony = room.shape === "balcony", wanted = room.shape === "pasarela" || balcony;
    // (las plantas recortadas conservan sus esquinas: una pasarela aleatoria se las comería)
    if (!wanted && (room.shape === "L" || room.shape === "T" || room.shape === "cross" || room.shape === "U" || room.shape === "oct")) continue;
    const minSide = balcony ? 20 : 24;
    if ((room.kind !== "fight" && room.kind !== "boss") || VERTICAL_STYLES.includes(room.style) || room.w < minSide || room.d < minSide) {
      if (balcony) room.shape = "box"; continue;
    }
    if (!wanted && r() > (theme.platforms ?? 0)) continue;
    const doors = doorsOf(view, room);
    const sides = (["n", "s", "e", "w"] as const).filter((sd) => !doors.includes(sd));
    const sd = sides[Math.floor(r() * sides.length)], alongX = sd === "n" || sd === "s", sg = sd === "n" || sd === "e" ? 1 : -1;
    const side = alongX ? room.w : room.d, depth = balcony ? 4 : 3.4, H = balcony ? DECK_TOP : 2.4, steps = Math.round(H / 0.4), sl = 0.9;
    const len = Math.min(side * (0.5 + r() * 0.2), side - 2 * ((steps - 1) * sl + 2.5)); // (la escalera cabe entera dentro de la sala)
    if (!sides.length || len < 6) { if (wanted) room.shape = "box"; continue; }
    const off = (alongX ? room.d : room.w) / 2 - depth / 2, a0 = -len / 2;
    const P = (along: number, out: number, w: number, d: number, h: number, kind: "platform" | "step" | "deck" | "barrier", y?: number): RaidBox => alongX ? { x: room.cx + along, z: room.cz + sg * out, w, d, h, kind, y } : { x: room.cx + sg * out, z: room.cz + along, w: d, d: w, h, kind, y };
    // (fuera lo que estorbe en esa franja: coberturas sueltas pegadas a la pared)
    room.covers = room.covers.filter((c) => { const along = alongX ? c.x - room.cx : c.z - room.cz, out = alongX ? (c.z - room.cz) * sg : (c.x - room.cx) * sg; return !(out > off - depth / 2 - 2.5 && Math.abs(along) < len / 2 + steps * sl + 2); });
    // (si un recorte de la planta quedaba en esa franja, la sala vuelve a ser una caja; las formas nave/foso no se tocan)
    if ((room.shape === "L" || room.shape === "T" || room.shape === "cross" || room.shape === "U" || room.shape === "oct") && !room.covers.some((c) => c.kind === "notch")) room.shape = "box";
    room.covers.push(balcony ? P(0, off, len, depth, DECK_T, "deck", DECK_TOP - DECK_T) : P(0, off, len, depth, H, "platform"));
    for (let k = 1; k <= steps - 1; k++) room.covers.push(P(a0 - k * sl + sl / 2, off + depth / 2 - 0.8, sl, 1.6, H - k * 0.4, "step"));
    // (barandilla del balcón hacia el interior, para que se lea como segundo nivel)
    if (balcony) for (const t of [-0.25, 0.25]) room.covers.push(P(t * len, off - depth / 2 + 0.35, 2.4, 0.5, 1.0, "barrier", DECK_TOP));
  }
  const nFights = fights.length;
  fights.forEach((f, k) => (f.enemies = roomEnemies(r, k, nFights, opt.difficulty)));
  // Campaña «horda»: más enemigos en cada sala (sin tocar el resto de modos).
  if (opt.horde) for (const f of fights) {
    const extra = 2 + Math.floor(r() * (3 + opt.difficulty));
    f.enemies.push(...roomEnemies(r, fights.length, nFights, opt.difficulty).slice(0, extra));
  }
  // Objetivos: la primera sala siempre «limpiar»; luego, alguna a contrarreloj
  fights.forEach((f, k) => {
    if (k === 0) return; const x = r();
    if (x < 0.3) { f.goal = "timed"; f.limit = Math.round(18 + f.enemies.length * 3.2); }
  });
  const boss = rooms.find((x) => x.kind === "boss")!;
  for (const f of fights) if (f.enemies.length >= 9 && r() < 0.4) f.enemies[0] = "commander";
  boss.enemies = ["warden", ...roomEnemies(r, nFights, nFights, opt.difficulty).slice(0, 3 + opt.difficulty * 2)];
  if (opt.objectives) { assignTasks(fights, seed); assignEvents(fights, seed); }
  return { seed, rooms, corridors, palette: theme.palettes[Math.floor(r() * theme.palettes.length)], theme: theme.id };
}

/**
 * Objetivos propios de la incursión: nunca en la primera sala, en menos de la mitad de las de combate, al menos uno si hay
 * tres o más y sin repetir tipo mientras queden otros. Usa su propio azar: el mapa sale idéntico con o sin ellos.
 */
const TASK_AREA = { escort: 90, defend: 60, reactor: 90, hack: 60, hunt: 40 } as const; // (los de taskFits en roomtask.ts:261)
export function assignTasks(fights: RaidRoom[], seed: number) {
  const r = rng((seed ^ 0x51ab3d77) >>> 0), n = fights.length, free = fights.slice(1).filter((f) => f.goal === "purge");
  const max = Math.floor(n / 2); let want = 0; for (let i = 0; i < n - 1; i++) if (r() < 0.5) want++;
  want = Math.min(max, Math.max(n >= 3 ? 1 : 0, want));
  if (!free.length && want && n >= 3) free.push(fights[1 + Math.floor(r() * (n - 1))]); // (todas a contrarreloj: una cambia)
  const bag: TaskKind[] = [];
  for (; want > 0 && free.length; want--) {
    const f = free.splice(Math.floor(r() * free.length), 1)[0]; if (!bag.length) bag.push(...TASK_KINDS);
    // (la escolta pide recorrido y cada objetivo pide su huella: los umbrales de taskFits, roomtask.ts:261, sobre w×d de la sala)
    const ok = bag.filter((k) => (f.w * f.d) * 0.25 > TASK_AREA[k] && (k !== "escort" || Math.max(f.w, f.d) >= 24));
    if (!ok.length) continue; // (ningún tipo de la bolsa cabe en esta sala: queda limpia en vez de repetir un tipo ya repartido)
    f.goal = ok[Math.floor(r() * ok.length)]; f.limit = 0;
    const i = bag.indexOf(f.goal); if (i >= 0) bag.splice(i, 1);
  }
}

/**
 * Eventos a mitad de sala (roomevent.ts): como mucho uno por sala y uno de cada tres salas de combate (al menos una
 * oportunidad), nunca en la primera ni donde ya haya objetivo o contrarreloj, y sin repetir. Con su propio azar.
 */
export function assignEvents(fights: RaidRoom[], seed: number) {
  const r = rng((seed ^ 0x3c6ef372) >>> 0), free = fights.slice(1).filter((f) => f.goal === "purge"), bag = [...ROOM_EVENTS];
  for (let k = Math.max(1, Math.round(fights.length / 3)); k > 0 && free.length; k--) {
    const f = free.splice(Math.floor(r() * free.length), 1)[0], ev = bag.splice(Math.floor(r() * bag.length), 1)[0]; if (r() < 0.9) f.event = ev;
  }
}

/** Altura de los balcones y puentes (cara de arriba) y grueso de la losa: por debajo se pasa de pie (1,8 m < 2,8 m). */
export const DECK_TOP = 3.2, DECK_T = 0.4, STEP_H = 0.4;

/**
 * Deja libre el sitio de la cabina del ascensor dentro de una sala de combate y su salida: `dir` va de la entrada al
 * fondo y la cabina queda a `half − 2,4` del centro. Una pasarela que arranca allí se acorta y su escalera se adelanta
 * entera (sigue subiéndose igual); lo que no es escalera ni losa y estorbe se quita. Antes la escalera nacía dentro de la
 * cabina o tapaba la puerta en una de cada tres plantas.
 */
export function clearCabin(room: RaidRoom, dir: { x: number; z: number }, clear = 4.6): void {
  const ax = Math.abs(dir.x) > 0.5, s = ax ? Math.sign(dir.x) : Math.sign(dir.z), half = (ax ? room.w : room.d) / 2, o = (ax ? room.cx : room.cz) - s * (half - 2.4), c0 = ax ? room.cz : room.cx;
  /** Tramo de la pieza a lo largo (0 = centro de la cabina, + hacia el fondo) y a lo ancho. */
  const span = (c: RaidBox) => { const m = ((ax ? c.x : c.z) - o) * s, l = (ax ? c.w : c.d) / 2, q = (ax ? c.z : c.x) - c0, w = (ax ? c.d : c.w) / 2; return { a: m - l, b: m + l, q0: q - w, q1: q + w }; };
  const put = (c: RaidBox, a: number, b: number) => { const m = o + s * (a + b) / 2; if (ax) { c.x = m; c.w = b - a; } else { c.z = m; c.d = b - a; } };
  /** Pasarela (losa, bloque bajo y largo sobre el foso) o escalera: se recorta en vez de quitarse. */
  const slab = (c: RaidBox) => (c.kind === "deck" && (c.y ?? 0) + c.h < 2.4) || (c.kind === "block" && c.h < 1.5 && !c.y && Math.max(c.w, c.d) > 6), walk = (c: RaidBox) => c.kind === "step" || slab(c);
  const inWay = (c: RaidBox) => { const p = span(c); return c.kind !== "hazard" && c.kind !== "notch" && (c.y ?? 0) < 2.4 && p.q0 < 2.3 && p.q1 > -2.3 && p.a < (walk(c) ? clear : 3.4); };
  const bad = room.covers.filter(inWay); if (!bad.length) return;
  const run = bad.filter(walk), first = Math.min(...run.map((c) => span(c).a)), d = clear - first;
  // La losa puede empezar justo después del tramo libre: se busca la que sigue a la escalera
  const decks = room.covers.filter((c) => slab(c) && span(c).q0 < 2.3 && span(c).q1 > -2.3 && span(c).a < first + 4);
  const steps = room.covers.filter((c) => c.kind === "step" && span(c).b - span(c).a < 1.2 && span(c).q0 < 2.3 && span(c).q1 > -2.3 && span(c).a < first + 4);
  if (run.length) { for (const c of steps) { const p = span(c); put(c, p.a + d, p.b + d); } for (const c of decks) { const p = span(c); if (p.b - p.a - d > 2) put(c, p.a + d, p.b); else room.covers.splice(room.covers.indexOf(c), 1); } }
  // (lo que iba encima del trozo de losa quitado se quedaría flotando)
  const edge = run.length ? Math.min(...decks.filter((c) => room.covers.includes(c)).map((c) => span(c).a)) : 0;
  const floats = (c: RaidBox) => { const p = span(c); return (c.y ?? 0) > 0.3 && c.kind !== "deck" && p.q0 < 1.4 && p.q1 > -1.4 && p.a < edge && p.b > first; };
  room.covers = room.covers.filter((c) => walk(c) || !(inWay(c) || (run.length && floats(c))));
}
/**
 * Monta una sala de recorrido (atrium, plaza o pit) dentro de `room`: la agranda si hace falta, fija su altura y añade
 * losas, edificios, escaleras, impulsores, foso y coberturas. Nada pisa las bocas de las puertas (franja de 9 m).
 */
export function verticalRoom(room: RaidRoom, r: () => number, doors: ("n" | "s" | "e" | "w")[]) {
  const min = room.style === "plaza" ? 32 : 28;
  room.w = Math.max(room.w, min); room.d = Math.max(room.d, min); room.shape = "box";
  room.h = room.kind === "boss" ? room.h : room.style === "plaza" ? 11 : 8; // (la sala boss conserva su altura declarada de 9–11 m, :244)
  const { cx, cz, w, d } = room, C = room.covers;
  // Bocas de las puertas: rectángulo de 11 m de ancho y 9 m hacia dentro desde cada puerta
  const lanes = doors.map((s) => s === "n" ? [cx, cz + d / 2 - 4.5, 11, 9] : s === "s" ? [cx, cz - d / 2 + 4.5, 11, 9] : s === "e" ? [cx + w / 2 - 4.5, cz, 9, 11] : [cx - w / 2 + 4.5, cz, 9, 11]);
  const hits = (x: number, z: number, bw: number, bd: number, m = 0) => lanes.some(([lx, lz, lw, ld]) => Math.abs(x - lx) < (bw + lw) / 2 + m && Math.abs(z - lz) < (bd + ld) / 2 + m);
  const clash = (x: number, z: number, bw: number, bd: number, m = 1.5) => C.some((c) => c.kind !== "deck" && c.kind !== "hazard" && Math.abs(c.x - x) < (c.w + bw) / 2 + m && Math.abs(c.z - z) < (c.d + bd) / 2 + m);
  const pad = (x: number, z: number, ax: number, az: number) => {
    // (el impulso va pintado en el suelo: se aparta si cae dentro de un bloque, escalón o cobertura)
    const free = (px: number, pz: number) => !C.some((c) => Math.abs(c.x - px) < (c.w + 1.8) / 2 + 0.1 && Math.abs(c.z - pz) < (c.d + 1.8) / 2 + 0.1 && Math.min((c.y ?? 0) + c.h, 0.08) - Math.max(c.y ?? 0, 0) > 0.05);
    let px = x, pz = z;
    for (let k = 0; k < 12 && !free(px, pz); k++) { const step = 0.6 * (1 + Math.floor(k / 4)), side = k % 2 ? 1 : -1; px = x - ax * step * side + (ax === 0 ? side * step : 0); pz = z - az * step * side + (az === 0 ? side * step : 0); }
    if (!free(px, pz)) return;
    C.push({ x: px, z: pz, w: 1.8, d: 1.8, h: 0.08, kind: "pad", aim: [ax, az] });
  };
  // Coberturas sueltas en el suelo (cajas y barreras bajas), fuera de las bocas y de lo ya puesto
  const floorCover = (n: number, keepOut?: (x: number, z: number) => boolean) => {
    for (let k = 0, t = 0; k < n && t < 80; t++) {
      const barrier = r() < 0.4, bw = barrier ? 2.4 + r() * 1.6 : 1.3 + r() * 1.6, bd = barrier ? 0.6 : 1 + r() * 1.2, h = barrier ? 1.15 : 1.1 + r() * 0.5;
      const [ww, dd] = r() < 0.5 ? [bw, bd] : [bd, bw];
      const x = cx + (r() - 0.5) * (w - 6), z = cz + (r() - 0.5) * (d - 6);
      if (hits(x, z, ww, dd) || clash(x, z, ww, dd) || keepOut?.(x, z)) continue;
      C.push({ x, z, w: ww, d: dd, h, kind: barrier ? "barrier" : "crate" }); k++;
    }
  };
  // Balcón pegado a la pared `side` (losa a DECK_TOP); con escalera en un extremo o impulsor delante
  const balcony = (side: "n" | "s" | "e" | "w", access: "stairs" | "pad", len0 = 1) => {
    const alongX = side === "n" || side === "s", sg = side === "n" || side === "e" ? 1 : -1, L = (alongX ? w : d) * len0, D = 4;
    const off = (alongX ? d : w) / 2 - D / 2, steps = Math.round((DECK_TOP - DECK_T) / STEP_H), sl = 0.9, run = steps * sl;
    const a = -L / 2 + 1, b = L / 2 - 1 - (access === "stairs" ? run + 0.4 : 0);
    const P = (along: number, out: number, la: number, lo: number, h: number, kind: RaidBox["kind"], y?: number): RaidBox => alongX ? { x: cx + along, z: cz + sg * out, w: la, d: lo, h, kind, y } : { x: cx + sg * out, z: cz + along, w: lo, d: la, h, kind, y };
    C.push(P((a + b) / 2, off, b - a, D, DECK_T, "deck", DECK_TOP - DECK_T));
    if (access === "stairs") for (let k = steps; k >= 1; k--) C.push(P(b + (steps - k) * sl + sl / 2, off + D / 2 - 0.9, sl, 1.8, k * STEP_H, "step"));
    else { const along = (a + b) / 2 + (r() - 0.5) * (b - a) * 0.4, [px, pz] = alongX ? [cx + along, cz + sg * (off - D / 2 - 1.7)] : [cx + sg * (off - D / 2 - 1.7), cz + along]; pad(px, pz, alongX ? 0 : sg, alongX ? sg : 0); }
    // Parapetos en el borde del balcón (cobertura arriba)
    for (const t of [-0.25, 0.25]) C.push(P((a + b) / 2 + t * (b - a), off - D / 2 + 0.35, 2.4, 0.5, 1.0, "barrier", DECK_TOP));
    return { alongX, sg, off, D, a, b };
  };
  if (room.style === "atrium") {
    // Dos balcones enfrentados y un puente entre ellos (por debajo se pasa); escalera a uno e impulsor al otro
    const alongX = r() < 0.5, [s1, s2] = alongX ? (["n", "s"] as const) : (["e", "w"] as const);
    const up = r() < 0.5, A = balcony(up ? s1 : s2, "stairs"), B = balcony(up ? s2 : s1, "pad"); void B;
    const L = alongX ? w : d, at = (r() - 0.5) * L * 0.3, span = 2 * (A.off - A.D / 2) + 0.2;
    C.push(alongX ? { x: cx + at, z: cz, w: 3, d: span, h: DECK_T, kind: "deck", y: DECK_TOP - DECK_T } : { x: cx, z: cz + at, w: span, d: 3, h: DECK_T, kind: "deck", y: DECK_TOP - DECK_T });
    // (pilares bajo el puente y un parapeto en el centro: cobertura arriba y abajo)
    for (const s of [-1, 1]) { const o = s * (A.off - A.D / 2 - 3.5); C.push(alongX ? { x: cx + at, z: cz + o, w: 1.2, d: 1.2, h: DECK_TOP - DECK_T, kind: "pillar" } : { x: cx + o, z: cz + at, w: 1.2, d: 1.2, h: DECK_TOP - DECK_T, kind: "pillar" }); }
    C.push(alongX ? { x: cx + at + 1.1, z: cz, w: 0.5, d: 2.4, h: 1, kind: "barrier", y: DECK_TOP } : { x: cx, z: cz + at + 1.1, w: 2.4, d: 0.5, h: 1, kind: "barrier", y: DECK_TOP });
    floorCover(4 + Math.floor(r() * 3));
  } else if (room.style === "plaza") {
    // Edificios bajos (azoteas a 2,8 o 3,6 m): escalera hacia el centro de la sala o impulsor delante de la fachada
    const nB = 3 + Math.floor(r() * 3);
    let built = 0;
    for (let k = 0, t = 0; k < nB && t < 60; t++) {
      const bw = 5 + r() * 3, bd = 5 + r() * 3, bh = r() < 0.5 ? 2.8 : 3.6, n = Math.round(bh / STEP_H);
      const x = cx + (r() - 0.5) * (w - bw - 6), z = cz + (r() - 0.5) * (d - bd - 6);
      // fachada hacia el centro: por ahí se sube
      const toX = Math.abs(cx - x) > Math.abs(cz - z), sx = toX ? Math.sign(cx - x) || 1 : 0, sz = toX ? 0 : Math.sign(cz - z) || 1;
      const run = (n - 1) * 0.8, stairs = r() < 0.6;
      const fx = x + sx * (bw / 2 + (stairs ? run / 2 : 1.6)), fz = z + sz * (bd / 2 + (stairs ? run / 2 : 1.6)), fw = toX ? (stairs ? run : 3.2) : 2.4, fd = toX ? 2.4 : (stairs ? run : 3.2);
      if (Math.hypot(x - cx, z - cz) < 6 || hits(x, z, bw, bd, 1) || hits(fx, fz, fw, fd) || clash(x, z, bw, bd, 2.5) || clash(fx, fz, fw, fd, 1)) continue;
      C.push({ x, z, w: bw, d: bd, h: bh, kind: "block" }); built++;
      if (stairs) for (let j = 1; j < n; j++) { const dist = (n - j - 0.5) * 0.8; C.push({ x: x + sx * (bw / 2 + dist), z: z + sz * (bd / 2 + dist), w: toX ? 0.8 : 1.8, d: toX ? 1.8 : 0.8, h: j * STEP_H, kind: "step" }); }
      else pad(x + sx * (bw / 2 + 2), z + sz * (bd / 2 + 2), -sx, -sz);
      // parapetos en los dos bordes laterales de la azotea
      for (const s of [-1, 1]) C.push(toX ? { x, z: z + s * (bd / 2 - 0.3), w: bw * 0.6, d: 0.5, h: 0.95, kind: "barrier", y: bh } : { x: x + s * (bw / 2 - 0.3), z, w: 0.5, d: bd * 0.6, h: 0.95, kind: "barrier", y: bh });
      k++;
    }
    // Un balcón alto en una pared sin puerta (si hay), con impulsor: la posición de tirador
    const free = (["n", "s", "e", "w"] as const).filter((sd) => !doors.includes(sd));
    if (free.length && r() < 0.7) { const sd = free[Math.floor(r() * free.length)], alongX = sd === "n" || sd === "s", sg = sd === "n" || sd === "e" ? 1 : -1, off = (alongX ? d : w) / 2 - 2; if (!clash(alongX ? cx : cx + sg * off, alongX ? cz + sg * off : cz, alongX ? w * 0.5 : 8, alongX ? 8 : d * 0.5, 0)) balcony(sd, "pad", 0.5); }
    // (13/12: con tres o cuatro puertas las bocas ocupan casi toda la planta y no cabe ningún edificio; la plaza lleva
    //  entonces un balcón con escalera, para que siempre haya una altura a la que subir)
    if (!built && !C.some((c) => c.kind === "deck")) {
      const freeSd = (["n", "s", "e", "w"] as const).filter((sd) => !doors.includes(sd));
      if (freeSd.length) balcony(freeSd[Math.floor(r() * freeSd.length)], "stairs", 0.5);
      // (con las cuatro bocas no hay pared libre para el balcón: la altura va en una esquina, con la escalera
      //  bajando por la pared lateral, fuera del ancho de las dos puertas que la flanquean)
      else {
        const stepsN = Math.round((DECK_TOP - DECK_T) / STEP_H), sl = 0.9;
        for (const [sx, sz] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
          const dx = cx + sx * (w / 2 - 4), dz = cz + sz * (d / 2 - 2), stepX = cx + sx * (w / 2 - 0.9);
          const stepZ = (i: number) => cz + sz * (d / 2 - 4 - sl / 2 - i * sl);
          if (clash(dx, dz, 8, 4, 0.3) || Array.from({ length: stepsN }, (_, i) => i).some((i) => clash(stepX, stepZ(i), 1.8, sl, 0.3))) continue;
          C.push({ x: dx, z: dz, w: 8, d: 4, h: DECK_T, kind: "deck", y: DECK_TOP - DECK_T });
          for (let i = 0; i < stepsN; i++) C.push({ x: stepX, z: stepZ(i), w: 1.8, d: sl, h: (stepsN - i) * STEP_H, kind: "step" });
          break;
        }
      }
    }
    floorCover(5 + Math.floor(r() * 3));
  } else {
    // Foso: el suelo del centro quema; un puente con isla en medio lo cruza y, de través, pasos para saltar
    const hw = w * 0.3, hd = d * 0.3, alongZ = doors.includes("n") || doors.includes("s") ? true : doors.length ? false : r() < 0.5;
    C.push({ x: cx, z: cz, w: hw * 2, d: hd * 2, h: 0.04, kind: "hazard" });
    const BH = 3 * STEP_H, half = (alongZ ? hd : hw) + 1;
    C.push(alongZ ? { x: cx, z: cz, w: 2.6, d: half * 2, h: BH, kind: "block" } : { x: cx, z: cz, w: half * 2, d: 2.6, h: BH, kind: "block" });
    for (const s of [-1, 1]) for (let j = 1; j <= 2; j++) { const u = s * (half + (3 - j - 0.5) * 0.8); C.push(alongZ ? { x: cx, z: cz + u, w: 2.6, d: 0.8, h: j * STEP_H, kind: "step" } : { x: cx + u, z: cz, w: 0.8, d: 2.6, h: j * STEP_H, kind: "step" }); }
    // Isla de 5,5 m: dos alas que flanquean el puente, sin dos bloques macizos en el mismo volumen.
    for (const s of [-1, 1]) C.push(alongZ ? { x: cx + s * 2.025, z: cz, w: 1.45, d: 5.5, h: BH, kind: "block" } : { x: cx, z: cz + s * 2.025, w: 5.5, d: 1.45, h: BH, kind: "block" });
    for (const s of [-1, 1]) C.push(alongZ ? { x: cx + s * 2.2, z: cz, w: 0.5, d: 2.6, h: 1, kind: "barrier", y: BH } : { x: cx, z: cz + s * 2.2, w: 2.6, d: 0.5, h: 1, kind: "barrier", y: BH });
    // pasos (de 0,4 m; el último, junto a la isla, de 0,8 m): hay que saltar entre ellos
    const hc = alongZ ? hw : hd;
    for (const s of [-1, 1]) for (let p = 2.75 + 1.2 + 0.75, j = 0; p + 0.75 < hc + 0.6; p += 2.6, j++) { const h = j === 0 ? 2 * STEP_H : STEP_H; C.push(alongZ ? { x: cx + s * p, z: cz, w: 1.5, d: 1.5, h, kind: "step" } : { x: cx, z: cz + s * p, w: 1.5, d: 1.5, h, kind: "step" }); }
    // Un balcón con impulsor en una pared sin puerta: se dispara desde arriba al foso
    const free = (["n", "s", "e", "w"] as const).filter((sd) => !doors.includes(sd));
    if (free.length) balcony(free[Math.floor(r() * free.length)], r() < 0.5 ? "pad" : "stairs", 0.55);
    floorCover(4 + Math.floor(r() * 3), (x, z) => Math.abs(x - cx) < hw + 1 && Math.abs(z - cz) < hd + 1);
  }
}

/** Ancho de la puerta del lado `side` de una sala: el de su pasillo (bocas anchas en los temas grandes), mínimo DOOR_W. */
export function doorWidth(map: RaidMap, room: RaidRoom, side: "n" | "s" | "e" | "w"): number {
  for (const c of map.corridors) {
    if (c.a !== room.i && c.b !== room.i) continue;
    const o = map.rooms[c.a === room.i ? c.b : c.a], dx = o.cell[0] - room.cell[0], dz = o.cell[1] - room.cell[1];
    const s: DoorSide = c.sides ? c.sides[c.a === room.i ? 0 : 1] : dz > 0 ? "n" : dz < 0 ? "s" : dx > 0 ? "e" : "w";
    if (s === side) return Math.max(DOOR_W, c.width);
  }
  return DOOR_W;
}

/** Lados de una sala por los que entra un pasillo ("n" = +Z, "s" = −Z, "e" = +X, "w" = −X). */
export function doorsOf(map: RaidMap, room: RaidRoom): DoorSide[] {
  const out: DoorSide[] = [];
  for (const c of map.corridors) {
    if (c.a !== room.i && c.b !== room.i) continue;
    const o = map.rooms[c.a === room.i ? c.b : c.a], dx = o.cell[0] - room.cell[0], dz = o.cell[1] - room.cell[1];
    out.push(c.sides ? c.sides[c.a === room.i ? 0 : 1] : dz > 0 ? "n" : dz < 0 ? "s" : dx > 0 ? "e" : "w");
  }
  return out;
}

/** Sitio libre (m) alrededor de un jefe que pelea plantado: sus piezas giran a 2,6–3,2 m y hay que poder darles. */
export const CENTRO_JEFE = 4.4;
/**
 * Vacía el centro de la sala de un jefe plantado (o que vuelve siempre a él). El reparto de coberturas no sabe quién va a salir:
 * en una de cada dos partidas dejaba allí un muro macizo o un foso, con el jefe empotrado y sus piezas dentro de la pared.
 * Se va también lo que se apoyaba en lo quitado (peldaños y barandillas); lo que hay más lejos se queda.
 */
export function despejaCentro(room: RaidRoom, radio = CENTRO_JEFE): number {
  const bajo = (c: RaidBox) => (c.y ?? 0) < 2.2, n = room.covers.length;
  const fuera = new Set(room.covers.filter((c) => bajo(c) && Math.hypot(Math.max(0, Math.abs(c.x - room.cx) - c.w / 2), Math.max(0, Math.abs(c.z - room.cz) - c.d / 2)) < radio));
  const cuelga = (c: RaidBox) => c.kind === "step" || (c.y ?? 0) > 0;
  for (let mas = true; mas; ) {
    mas = false;
    for (const c of room.covers) if (!fuera.has(c) && bajo(c) && cuelga(c)) for (const o of fuera) {
      if ((o.kind === "block" || o.kind === "step" || o.kind === "platform") && Math.abs(c.x - o.x) < (c.w + o.w) / 2 + 0.05 && Math.abs(c.z - o.z) < (c.d + o.d) / 2 + 0.05) { fuera.add(c); mas = true; break; }
    }
  }
  if (!fuera.size) return 0;
  room.covers = room.covers.filter((c) => !fuera.has(c)); if (room.shape === "ring" || room.shape === "foso") room.shape = "box";
  return n - room.covers.length;
}
