// SHAFT// (torre infinita, rediseño 18/12) — máquina de estados PURA de una partida (sin render, HUD ni economía). (No confundir con shaftrun.ts, la escena del modo antiguo.)
// DISENO_SHAFT_TORRE.md §1–§2, §8 y §10:
//  - Entras solo con TU pistola o revólver (otro tipo = error). Vuelve al hall siempre, mueras o salgas.
//  - Estratos de 5 plantas (4 + jefe) con tema por semilla: los 10 temas de raidgen sin repetir en cada vuelta; pasado
//    el estrato 10 vuelven en versión CORRUPTA (la corrupción de cada planta empieza en 20 %).
//  - Jefe en las plantas 5, 10, 15…; al vencerlo, cofre del estrato (rara en el 1, épica en 2–3, legendaria desde 4)
//    y la decisión: VOLVER (extraes 1 objeto del pozo; tu arma de entrada vuelve aparte) o SEGUIR.
//  - Salir solo tras un jefe. Morir = Zona de tensión: pierdes lo del pozo que lleves encima; los fragmentos se
//    convierten a mitad de tasa; lo enviado por transportador y tu arma de entrada se conservan.
//  - Récord: planta más honda (records.shaft).
// Las fuentes de fragmentos y los precios no están aquí (tarea 5, sim-shaft-economia): solo se suman/restan cantidades.
import type { RarityId, WeaponType } from "../weapons/types";

/** Temas de estrato (los de `RAID_THEMES` de raidgen.ts; copiados para no cargar el generador de mapas aquí). */
export const SHAFT_THEMES = ["datacore", "foundry", "labyrinth", "arena", "biolab", "archive", "reactor", "skyline", "nexus", "citadel"] as const;
export type ShaftTheme = (typeof SHAFT_THEMES)[number];

export const SHAFT_RUN = {
  floorsPerStratum: 5,
  entryTypes: ["pistol", "revolver"] as readonly WeaponType[],
  /** Estratos con tema normal; después, corruptos. */ normalStrata: 10,
  corruptStart: 20,
  /** §6.6: CR por FG hasta el tramo y después (salir / morir). Tasa de diseño; la tarea 5 recomienda salir a 1,2. */
  conversion: { tramo: 4000, salir: [1, 1 / 2] as [number, number], morir: [1 / 2, 1 / 3] as [number, number] },
};

export interface EntryWeapon { id: string; type: WeaponType; rarity: RarityId }
/** Objeto del pozo que llevas encima: arma o módulo (los módulos no se extraen ni se envían). */
export interface PoolItem { id: string; kind: "weapon" | "module"; rarity: RarityId }
export type RunPhase = "floor" | "boss" | "decision" | "ended";
export type RunOutcome = "exit" | "death";
export interface FloorInfo { floor: number; stratum: number; theme: ShaftTheme; corrupt: boolean; boss: boolean; startCorruption: number }

export interface ShaftRun {
  seed: number; entry: EntryWeapon; phase: RunPhase; floor: number;
  /** Lo del pozo que llevas encima (se pierde al morir). */ carried: PoolItem[];
  /** Enviado al almacén del hall con el transportador (se conserva siempre). */ transported: PoolItem[];
  fragments: number; keys: number; best: number;
  outcome: RunOutcome | null; result: RunResult | null;
}
export interface RunResult {
  outcome: RunOutcome; floor: number;
  /** Tu arma de entrada (vuelve siempre). */ entry: EntryWeapon;
  /** Lo que llega al hall del pozo: lo enviado y, al salir, el objeto extraído. */ kept: PoolItem[];
  extracted: PoolItem | null; lost: PoolItem[];
  fragments: number; credits: number;
}
export type RunError = "arma_no_permitida" | "fase_incorrecta" | "no_se_puede_salir" | "no_es_planta_de_jefe" | "objeto_inexistente" | "no_extraible" | "fragmentos_insuficientes" | "partida_terminada";
export type Res<T = undefined> = { ok: true; value: T } | { ok: false; error: RunError };
const ok = <T,>(value: T): Res<T> => ({ ok: true, value });
const fail = <T = never,>(error: RunError): Res<T> => ({ ok: false, error });

function rng(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const stratumOf = (floor: number) => Math.ceil(floor / SHAFT_RUN.floorsPerStratum);
export const isBossFloor = (floor: number) => floor > 0 && floor % SHAFT_RUN.floorsPerStratum === 0;
/** Tema de un estrato: cada vuelta de 10 es una permutación de los 10 temas sacada de la semilla. */
export function stratumTheme(seed: number, stratum: number): ShaftTheme {
  const lap = Math.floor((stratum - 1) / SHAFT_THEMES.length), r = rng(Math.imul(seed ^ 0x5a17, 2654435761) + lap * 97);
  const order = [...SHAFT_THEMES];
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  return order[(stratum - 1) % SHAFT_THEMES.length];
}
/**
 * Tema de cada planta (28/12, el usuario: «prefiero que sea más variado a nivel de temáticas»): el del estrato manda en la
 * del jefe y en la primera; las de en medio cambian de sitio, sin repetir la de encima ni salirse de los diez.
 */
export function floorTheme(seed: number, floor: number): ShaftTheme {
  const st = stratumOf(floor), base = stratumTheme(seed, st), pos = (floor - 1) % SHAFT_RUN.floorsPerStratum; if (pos === 0 || isBossFloor(floor)) return base;
  const fuera = new Set<ShaftTheme>([base, stratumTheme(seed, st + 1)]), l = SHAFT_THEMES.filter((t) => !fuera.has(t)), r = rng(Math.imul(seed ^ 0x33c1, 2654435761) + st * 131);
  for (let i = l.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [l[i], l[j]] = [l[j], l[i]]; } return l[pos - 1];
}
export function floorInfo(seed: number, floor: number): FloorInfo {
  const stratum = stratumOf(floor), corrupt = stratum > SHAFT_RUN.normalStrata;
  return { floor, stratum, theme: stratumTheme(seed, stratum), corrupt, boss: isBossFloor(floor), startCorruption: corrupt ? SHAFT_RUN.corruptStart : 0 };
}
/** Rareza mínima del cofre del estrato (§8.1). */
export const stratumChestRarity = (stratum: number): RarityId => (stratum >= 4 ? "legendaria" : stratum >= 2 ? "epica" : "rara");

/** Créditos por los fragmentos que quedan (§6.6). */
export function convertFragments(fg: number, outcome: RunOutcome): number {
  const { tramo, salir, morir } = SHAFT_RUN.conversion, [a, b] = outcome === "exit" ? salir : morir, n = Math.max(0, Math.floor(fg));
  return Math.floor(Math.min(n, tramo) * a + Math.max(0, n - tramo) * b);
}

// ---------------- transiciones ----------------
/** Empieza la partida en la planta 1. Solo con pistola o revólver propios. */
export function startRun(seed: number, entry: EntryWeapon): Res<ShaftRun> {
  if (!SHAFT_RUN.entryTypes.includes(entry.type)) return fail("arma_no_permitida");
  return ok({ seed, entry: { ...entry }, phase: "floor", floor: 1, carried: [], transported: [], fragments: 0, keys: 0, best: 1, outcome: null, result: null });
}
const alive = (r: ShaftRun) => r.phase !== "ended";

/** Baja por el pozo de la planta actual (no de jefe). La planta 5, 10… es la del jefe. */
export function descend(r: ShaftRun): Res<FloorInfo> {
  if (!alive(r)) return fail("partida_terminada");
  if (r.phase !== "floor") return fail("fase_incorrecta");
  r.floor++; r.best = Math.max(r.best, r.floor);
  const info = floorInfo(r.seed, r.floor);
  r.phase = info.boss ? "boss" : "floor";
  return ok(info);
}
/** Jefe vencido: cofre del estrato (arma de su rareza mínima), 1 llave y la decisión de volver o seguir. */
export function defeatBoss(r: ShaftRun): Res<PoolItem> {
  if (!alive(r)) return fail("partida_terminada");
  if (r.phase !== "boss") return fail(isBossFloor(r.floor) ? "fase_incorrecta" : "no_es_planta_de_jefe");
  const chest: PoolItem = { id: `cofre_estrato_${stratumOf(r.floor)}`, kind: "weapon", rarity: stratumChestRarity(stratumOf(r.floor)) };
  r.carried.push(chest); r.keys++; r.phase = "decision";
  return ok(chest);
}
/** Tras el jefe: SEGUIR al estrato siguiente. */
export function keepGoing(r: ShaftRun): Res<FloorInfo> {
  if (!alive(r)) return fail("partida_terminada");
  if (r.phase !== "decision") return fail("fase_incorrecta");
  r.floor++; r.best = Math.max(r.best, r.floor); r.phase = "floor";
  return ok(floorInfo(r.seed, r.floor));
}
/** Tras el jefe: VOLVER al hall extrayendo 1 objeto del pozo (arma que lleves; tu arma de entrada vuelve aparte). */
export function exitRun(r: ShaftRun, extractId: string | null): Res<RunResult> {
  if (!alive(r)) return fail("partida_terminada");
  if (r.phase !== "decision") return fail("no_se_puede_salir");
  let extracted: PoolItem | null = null;
  if (extractId !== null) {
    if (extractId === r.entry.id) return fail("no_extraible");
    const it = r.carried.find((x) => x.id === extractId);
    if (!it) return fail("objeto_inexistente");
    if (it.kind !== "weapon") return fail("no_extraible");
    extracted = it;
  }
  return ok(finish(r, "exit", extracted));
}
/** Muerte (Zona de tensión). */
export function die(r: ShaftRun): Res<RunResult> {
  if (!alive(r)) return fail("partida_terminada");
  return ok(finish(r, "death", null));
}
function finish(r: ShaftRun, outcome: RunOutcome, extracted: PoolItem | null): RunResult {
  const kept = [...r.transported, ...(extracted ? [extracted] : [])];
  const lost = r.carried.filter((x) => x !== extracted);
  const result: RunResult = { outcome, floor: r.floor, entry: r.entry, kept, extracted, lost, fragments: r.fragments, credits: convertFragments(r.fragments, outcome) };
  r.phase = "ended"; r.outcome = outcome; r.result = result; r.carried = [];
  return result;
}

// ---------------- inventario y fragmentos (las cantidades las pone quien llama) ----------------
export function pickUp(r: ShaftRun, item: PoolItem): Res<undefined> {
  if (!alive(r)) return fail("partida_terminada");
  r.carried.push({ ...item }); return ok(undefined);
}
/** Transportador: envía un arma del pozo al almacén del hall (a salvo pase lo que pase). `cost` en fragmentos. */
export function transport(r: ShaftRun, id: string, cost = 0): Res<PoolItem> {
  if (!alive(r)) return fail("partida_terminada");
  const i = r.carried.findIndex((x) => x.id === id);
  if (i < 0) return fail(id === r.entry.id ? "no_extraible" : "objeto_inexistente");
  if (r.carried[i].kind !== "weapon") return fail("no_extraible");
  if (r.fragments < cost) return fail("fragmentos_insuficientes");
  r.fragments -= cost; const [it] = r.carried.splice(i, 1); r.transported.push(it);
  return ok(it);
}
export function addFragments(r: ShaftRun, n: number): Res<number> {
  if (!alive(r)) return fail("partida_terminada");
  if (n < 0 && r.fragments < -n) return fail("fragmentos_insuficientes");
  r.fragments += n; return ok(r.fragments);
}

/** Récord: planta más honda (nunca baja). Devuelve el objeto de récords actualizado. */
export function withShaftRecord<T extends { shaft?: number }>(records: T | undefined, r: ShaftRun): T & { shaft: number } {
  return { ...(records ?? ({} as T)), shaft: Math.max(records?.shaft ?? 0, r.best) };
}
