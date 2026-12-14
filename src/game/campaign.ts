// Campaña «Into the ProcNet» (encargo 74, fase 1 de .delegaciones/PLAN_PROCNET.md): modelo de datos puro (sin three ni
// DOM). La campaña son 10 ETAPAS (tabla `src/data/campaign.json`: escenario, jefe y recompensas de cada una) × 5 niveles
// GENERADOS por semilla (`generateLevel`): en cada intento se sortea la cadena de objetivos. Aquí: validación de niveles,
// generador determinista, plan de un nivel a partir de su semilla (en qué sala va cada objetivo, dónde está el cofre),
// estado guardado (desbloqueo lineal, estrellas por posición, mejores tiempos), cierre de un nivel con sus recompensas y
// migración suave de partidas antiguas (h1–h5 → e1-l1..e1-l5).
// La campaña SUSTITUYE al modo hack por sectores (hackgen.ts); defensa, arena e incursión no cambian.
import data from "../data/campaign.json";
import { rng } from "./raidgen";
import { WAVE_MODIFIERS, type WaveModifier } from "./wavemods";
import type { RarityId } from "../weapons/types";

export type ObjectiveType =
  | "clear" | "eliminate" | "hack" | "destroy" | "retrieve" | "survive"
  | "escort" | "zone" | "sabotage" | "collect" | "chase" | "power" | "precision" | "rescue"
  | "boss" | "extract";
export const OBJECTIVE_TYPES: readonly ObjectiveType[] = [
  "clear", "eliminate", "hack", "destroy", "retrieve", "survive",
  "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue", "boss", "extract",
];
export interface Objective {
  type: ObjectiveType;
  /** hack/rescue/zona: segundos; chase: tiempo límite; precision: ventana abierta; sabotage: cuenta atrás de la mecha */
  hold?: number;
  /** destroy: generadores; escort: metros; zone: zonas; sabotage: cargas; collect: fragmentos; power/precision: número */
  count?: number;
  hp?: number;
  /** survive */ waves?: number;
  /** eliminate */ target?: string;
  /** boss */ boss?: string;
  /** power: orden en que hay que restablecer los interruptores (1..count) */
  order?: number[];
}
export type OptionalType = "chest" | "time" | "nodamage";
export interface Optional { type: OptionalType; /** time: s */ limit?: number; /** nodamage: daño máximo */ max?: number }
/**
 * Tipo de nivel: cada uno añade una regla propia encima de la cadena de objetivos (encargo «que haya de todo»).
 * `normal` no añade nada. Los especiales se reparten de forma fija por etapa (`STAGE_KINDS`), nunca dos seguidos y
 * nunca en el nivel del jefe (el 10). El tipo se conoce sin semilla, así que el selector de niveles puede avisarlo.
 */
export type LevelKind = "normal" | "horde" | "timer" | "stealth" | "platform" | "vault" | "tower" | "duel" | "convoy";
export const LEVEL_KINDS: readonly LevelKind[] = ["normal", "horde", "timer", "stealth", "platform", "vault", "tower", "duel", "convoy"];
/** Los 8 especiales (sin `normal`); base del reparto por etapas. */
export const SPECIAL_KINDS: readonly LevelKind[] = ["horde", "timer", "stealth", "platform", "vault", "tower", "duel", "convoy"];
/** Suceso a mitad de nivel: efecto anunciado en pantalla, 0–2 por nivel. */
export type LevelEventKind = "blackout" | "ambush" | "reinforcements" | "merchant" | "secret" | "lowgrav" | "stash";
export const LEVEL_EVENT_KINDS: readonly LevelEventKind[] = ["blackout", "ambush", "reinforcements", "merchant", "secret", "lowgrav", "stash"];
export interface LevelEvent { kind: LevelEventKind; /** Sala de combate (1..rooms) en la que salta. */ room: number }
export interface CampaignLevel {
  id: string; theme: string; rooms: number; difficulty: 0 | 1 | 2; mod: WaveModifier | null;
  objectives: Objective[]; optionals: Optional[];
  reward: { credits: number; rarity: RarityId; firstBonus: number };
  /** Tipo de nivel (regla propia). Opcional para no romper datos/fixtures antiguos: sin él se trata como `normal`. */
  kind?: LevelKind;
  /** Sucesos de mitad de nivel (0–2), deterministas por semilla. */
  events?: LevelEvent[];
  /** Registro recogible de la etapa (`e1`..`e10`). */
  record?: string;
}

export interface StageReward { /** Créditos del nivel 1; cada nivel sube `creditsStep`. */ credits: number; creditsStep: number; rarity: RarityId; /** Multiplica los créditos la primera vez. */ firstBonus: number }
export interface BossReward { credits: number; rarity: RarityId; /** Esa rareza es GARANTIZADA solo la primera vez; luego sale la normal de la etapa. */ once?: boolean }
/** Etapa: un escenario con identidad propia y su jefe. `bossTodo` = jefe PROVISIONAL (pendiente del jefe propio de la etapa). */
export interface CampaignStage { id: string; theme: string; boss: string; bossTodo?: boolean; difficulty: 0 | 1 | 2; reward: StageReward; bossReward: BossReward }

const RARITY_IDS: readonly RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];
/** Objetivos que van ligados a una sala (los demás, extract, van en la salida). */
const IN_ROOM: readonly ObjectiveType[] = ["clear", "eliminate", "hack", "destroy", "retrieve", "survive", "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue", "boss"];

/** Errores de una lista de niveles (vacío = válida). Se comprueba en los tests con los niveles generados. */
export function validateLevels(levels: readonly CampaignLevel[]): string[] {
  const err: string[] = [], ids = new Set<string>();
  levels.forEach((l, i) => {
    const at = `${l.id ?? "?"} (#${i + 1})`;
    if (!l.id || ids.has(l.id)) err.push(`${at}: id vacío o repetido`); ids.add(l.id);
    if (!(l.rooms >= 3 && l.rooms <= 6)) err.push(`${at}: salas fuera de 3–6`);
    if (![0, 1, 2].includes(l.difficulty)) err.push(`${at}: dificultad`);
    if (l.mod !== null && !(l.mod in WAVE_MODIFIERS)) err.push(`${at}: modificador ${l.mod}`);
    if (!l.objectives.length) err.push(`${at}: sin objetivos`);
    for (const o of l.objectives) {
      if (!OBJECTIVE_TYPES.includes(o.type)) err.push(`${at}: objetivo ${o.type}`);
      if (o.type === "hack" && !((o.hold ?? 0) > 0)) err.push(`${at}: hack sin segundos`);
      if (o.type === "destroy" && !((o.count ?? 0) > 0 && (o.hp ?? 0) > 0)) err.push(`${at}: destroy sin número o vida`);
      if (o.type === "survive" && !((o.waves ?? 0) > 0)) err.push(`${at}: survive sin oleadas`);
      if (o.type === "eliminate" && !o.target) err.push(`${at}: eliminate sin objetivo`);
      if (o.type === "boss" && !o.boss) err.push(`${at}: boss sin jefe`);
      if (o.type === "escort" && !((o.count ?? 0) > 0 && (o.hp ?? 0) > 0)) err.push(`${at}: escort sin distancia o vida`);
      if (o.type === "zone" && !((o.hold ?? 0) > 0 && (o.count ?? 0) > 0)) err.push(`${at}: zone sin tiempo o zonas`);
      if (o.type === "sabotage" && !((o.count ?? 0) >= 2 && (o.hold ?? 0) > 0)) err.push(`${at}: sabotage sin cargas o mecha`);
      if (o.type === "collect" && !((o.count ?? 0) > 0)) err.push(`${at}: collect sin fragmentos`);
      if (o.type === "chase" && !((o.hold ?? 0) > 0)) err.push(`${at}: chase sin tiempo`);
      if (o.type === "rescue" && !((o.hold ?? 0) > 0)) err.push(`${at}: rescue sin tiempo`);
      if (o.type === "precision" && !((o.count ?? 0) > 0 && (o.hold ?? 0) > 0)) err.push(`${at}: precision sin núcleos o ventana`);
      if (o.type === "power") {
        const n = o.count ?? 0, order = o.order ?? [];
        if (!(n >= 2)) err.push(`${at}: power sin interruptores`);
        else if (order.length !== n || new Set(order).size !== n || !order.every((x) => x >= 1 && x <= n)) err.push(`${at}: power con orden inválido`);
      }
    }
    // Cada objetivo de sala necesita su sala de combate
    const inRoom = l.objectives.filter((o) => IN_ROOM.includes(o.type)).length;
    if (inRoom > l.rooms) err.push(`${at}: ${inRoom} objetivos de sala y solo ${l.rooms} salas`);
    const last = l.objectives[l.objectives.length - 1]?.type;
    if (last !== "extract" && last !== "boss") err.push(`${at}: debe acabar en extract o boss`);
    if (!RARITY_IDS.includes(l.reward.rarity)) err.push(`${at}: rareza ${l.reward.rarity}`);
    if (!(l.reward.credits > 0)) err.push(`${at}: créditos`);
    if (l.kind !== undefined && !LEVEL_KINDS.includes(l.kind)) err.push(`${at}: tipo ${l.kind}`);
    for (const ev of l.events ?? []) {
      if (!LEVEL_EVENT_KINDS.includes(ev.kind)) err.push(`${at}: suceso ${ev.kind}`);
      if (!(Number.isInteger(ev.room) && ev.room >= 1 && ev.room <= l.rooms)) err.push(`${at}: suceso en sala ${ev.room}`);
    }
    for (const o of l.optionals) {
      if (o.type === "time" && !((o.limit ?? 0) > 0)) err.push(`${at}: opcional time sin límite`);
      if (o.type === "nodamage" && !((o.max ?? -1) >= 0)) err.push(`${at}: opcional nodamage sin máximo`);
    }
  });
  return err;
}

/**
 * Etapas de la campaña: la tabla de `campaign.json` es la única fuente (qué escenario y qué jefe lleva cada una: el
 * nivel 10 de la etapa e es su jefe, y `bossReward.once` marca la legendaria garantizada del jefe final).
 */
export const STAGES: readonly CampaignStage[] = data.stages as CampaignStage[];
export const STAGE_COUNT = STAGES.length;
export const LEVELS_PER_STAGE = 10;
/** Estrellas de cada nivel: una por opcional, y cuentan por POSICIÓN (hueco 0..2), aunque los opcionales se sorteen. */
export const STARS_PER_LEVEL = 3;

// ---------- Tipos de nivel: reparto fijo por etapa (sin semilla, para poder avisarlo en el selector) ----------
/**
 * Reparto de los 8 tipos especiales por etapa: 4 especiales cada una, en niveles separados de dos en dos (nunca dos
 * seguidos), el nivel 1 siempre `normal` y el 10 también (es el jefe). Rotando el punto de partida por etapa, los 8
 * tipos aparecen repartidos a lo largo de la campaña. Determinista: misma etapa → mismo reparto para siempre.
 */
function buildStageKinds(stage: number): LevelKind[] {
  const r = rng((0x51ed2701 ^ Math.imul(stage, 0x2545f491)) >>> 0);
  const out: LevelKind[] = Array.from({ length: LEVELS_PER_STAGE }, () => "normal" as LevelKind);
  const start = 2 + Math.floor(r() * 2); // (niveles 2–3 como primera posición especial)
  const positions: number[] = [];
  for (let p = start; p <= LEVELS_PER_STAGE - 1; p += 2) positions.push(p);
  const offset = (stage - 1) % SPECIAL_KINDS.length;
  const picked = positions.map((_, i) => SPECIAL_KINDS[(offset + i * 2) % SPECIAL_KINDS.length]);
  const shuffled = shuffle(r, picked);
  positions.forEach((p, i) => (out[p - 1] = shuffled[i]));
  return out;
}
/** Tipos de los 10 niveles de cada etapa (índice 0 = nivel 1). */
export const STAGE_KINDS: readonly (readonly LevelKind[])[] = STAGES.map((_, i) => buildStageKinds(i + 1));
/** Tipo del nivel `n` de la etapa `e` (1..10 / 1..10). */
export function levelKindAt(e: number, n: number): LevelKind {
  return STAGE_KINDS[e - 1]?.[n - 1] ?? "normal";
}

export interface LevelPos { e: number; n: number }
export const levelId = (e: number, n: number) => `e${e}-l${n}`;
/** Posición (etapa, nivel) de un id de nivel (`e2-l3`), o null si no es de la campaña. */
export function levelPos(id: string): LevelPos | null {
  const m = /^e([1-9]\d*)-l([1-9]\d*)$/.exec(id); if (!m) return null;
  const e = Number(m[1]), n = Number(m[2]);
  return e >= 1 && e <= STAGE_COUNT && n >= 1 && n <= LEVELS_PER_STAGE ? { e, n } : null;
}
/** Índice lineal en la campaña (e1-l1 = 0, e10-l10 = 99): mide el avance con el que escala la dificultad. */
export const linearIndex = (e: number, n: number) => (e - 1) * LEVELS_PER_STAGE + (n - 1);
/** Siguiente nivel en el orden de desbloqueo: e-l(n+1); tras el jefe, e(k+1)-l1. Null tras el último. */
export function nextLevel(e: number, n: number): LevelPos | null {
  return n < LEVELS_PER_STAGE ? { e, n: n + 1 } : e < STAGE_COUNT ? { e: e + 1, n: 1 } : null;
}
/** Los ids de todos los niveles, en orden de desbloqueo. */
export const ALL_LEVEL_IDS: readonly string[] = STAGES.flatMap((_, i) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => levelId(i + 1, k + 1)));

// ---------- Generador de niveles (determinista por semilla; la semilla es nueva en cada intento y la elige quien llama) ----------
/** Pool de objetivos de sala de los niveles 1–4. */
const OBJ_POOL: readonly ObjectiveType[] = ["clear", "eliminate", "hack", "destroy", "retrieve", "survive", "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
/** Objetivos «cortos» admitidos antes del jefe (nivel 10); retrieve no: el núcleo no se lleva a la sala del jefe. */
const SHORT_POOL: readonly ObjectiveType[] = ["clear", "eliminate", "hack", "destroy", "survive", "sabotage", "power", "precision", "rescue"];
/** Los que más alargan una partida (para el límite de tiempo). */
const LONG_TYPES: readonly ObjectiveType[] = ["hack", "destroy", "survive", "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
/** Entren tarde: no salen en e1-l1 y pesan la mitad hasta superar la primera etapa. */
const ADVANCED: readonly ObjectiveType[] = ["eliminate", "retrieve", "survive", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
const OPTIONAL_POOL: readonly OptionalType[] = ["chest", "time", "nodamage"];
const MOD_IDS = Object.keys(WAVE_MODIFIERS) as WaveModifier[];

/** Objetivos «firma» de una etapa (2, más frecuentes en sus niveles): salen de la etapa, deterministas. */
const SIGNATURE: readonly (readonly ObjectiveType[])[] = STAGES.map((_, i) => {
  const r = rng((0x51ed2701 ^ Math.imul(i + 1, 0x9e3779b1)) >>> 0);
  return shuffle(r, OBJ_POOL).slice(0, 2);
});
const combos = new Map<string, ObjectiveType[][]>();
const comboKey = (types: readonly ObjectiveType[]) => [...types].sort().join(",");
/**
 * Tipos de los 10 niveles de una etapa para una semilla, con las reglas de variedad: cada nivel lleva 2–4 objetivos
 * distintos (1–2 cortos antes del jefe), dos niveles seguidos no repiten combinación, los 2 objetivos firma de la etapa
 * salen más a menudo y en los 10 niveles aparecen al menos 8 objetivos distintos.
 */
function stageObjectiveTypes(stage: number, seed: number): ObjectiveType[][] {
  const key = `${stage}:${seed}`;
  const cached = combos.get(key); if (cached) return cached;
  const r = rng((seed ^ Math.imul(stage, 0x2545f491)) >>> 0), sig = SIGNATURE[stage - 1];
  const out: ObjectiveType[][] = [];
  let prev = "";
  for (let n = 1; n <= LEVELS_PER_STAGE; n++) {
    const g = linearIndex(stage, n), boss = n === LEVELS_PER_STAGE, m = Math.ceil((n * 5) / LEVELS_PER_STAGE);
    const pool = boss ? SHORT_POOL : stage === 1 && n === 1 ? (["clear", "hack", "destroy"] as const) : OBJ_POOL;
    const k = boss ? 1 + (r() < 0.5 ? 1 : 0) : Math.min(4, Math.max(2, m + (r() < 0.4 ? 1 : 0)));
    const w = (type: ObjectiveType) => {
      let x = sig.includes(type) ? 2.5 : 1;
      if (ADVANCED.includes(type)) x *= g === 0 ? 0 : g < LEVELS_PER_STAGE ? 0.5 : 1;
      return x;
    };
    let types = drawDistinct(r, pool, k, w);
    // Dos niveles seguidos no comparten combinación: si choca, se cambia un objetivo por otro que no esté.
    if (prev && comboKey(types) === prev) {
      const spare = OBJ_POOL.find((t) => !types.includes(t) && !(stage === 1 && n === 1 && !["clear", "hack", "destroy"].includes(t)));
      if (spare) types = [...types.slice(0, -1), spare];
    }
    out.push(types); prev = comboKey(types);
  }
  // Al menos 8 objetivos distintos en la etapa (se sustituyen huecos de los niveles 2–9).
  const distinct = () => new Set(out.flat()).size;
  for (const t of OBJ_POOL) {
    if (distinct() >= 8) break;
    if (out.flat().includes(t)) continue;
    for (let n = 2; n < LEVELS_PER_STAGE && distinct() < 8; n++) {
      const lvl = out[n - 1], at = lvl.length - 1;
      if (lvl[at] === t || lvl.filter((x) => x === lvl[at]).length > 1) continue;
      lvl[at] = t; break;
    }
  }
  // Los firma salen al menos 3 veces cada uno (más frecuentes de verdad).
  for (const t of sig) {
    for (let guard = 0; guard < 8 && out.flat().filter((x) => x === t).length < 3; guard++) {
      const n = 2 + (guard % (LEVELS_PER_STAGE - 2));
      const lvl = out[n - 1], at = lvl.length - 1;
      if (lvl.includes(t) || lvl.filter((x) => x === lvl[at]).length > 1) continue;
      lvl[at] = t;
    }
  }
  // (por si los reemplazos de arriba dejaron dos combinaciones seguidas iguales)
  for (let n = 2; n < LEVELS_PER_STAGE; n++) {
    if (comboKey(out[n - 1]) !== comboKey(out[n - 2])) continue;
    const spare = OBJ_POOL.find((t) => !out[n - 1].includes(t) && !(stage === 1 && n === 1 && !["clear", "hack", "destroy"].includes(t)));
    if (spare) out[n - 1] = [...out[n - 1].slice(0, -1), spare];
  }
  combos.set(key, out);
  return out;
}

/**
 * Sucesos de un nivel (0–2, el del jefe como mucho 1): deterministas por semilla. Cada suceso lleva la sala de combate
 * (1..rooms) en la que se dispara; nunca dos en la misma sala.
 */
function levelEvents(stage: number, n: number, seed: number, rooms: number, boss: boolean): LevelEvent[] {
  const r = rng((seed ^ Math.imul(stage, 0x27d4eb2d) ^ Math.imul(n, 0x165667b1)) >>> 0);
  const roll = r(), count = roll < 0.3 ? 0 : roll < 0.65 ? 1 : boss ? 1 : 2;
  const out: LevelEvent[] = [], used = new Set<number>();
  for (let i = 0; i < count; i++) {
    let room = 1 + Math.floor(r() * rooms);
    for (let t = 0; t < rooms && used.has(room); t++) room = (room % rooms) + 1;
    if (used.has(room)) break;
    used.add(room);
    out.push({ kind: LEVEL_EVENT_KINDS[Math.floor(r() * LEVEL_EVENT_KINDS.length)], room });
  }
  return out;
}

/** Nivel `n` (1..10) de la etapa `stage` (1..10) para una semilla: mismo (etapa, nivel, semilla) → mismo nivel. Los
 * niveles 1–9 sortean 2–4 objetivos distintos del pool (siempre acaban en extract); el 10 lleva 1–2 objetivos cortos y
 * el jefe de la etapa. Salas (3–6), parámetros, modificador y límites de los opcionales crecen con la etapa y el número
 * de nivel; la dificultad es la de la etapa. La variedad (firma, sin combinaciones seguidas y 8+ distintos) se decide
 * en `stageObjectiveTypes`.
 */
export function generateLevel(stage: number, n: number, seed: number): CampaignLevel {
  const st = STAGES[stage - 1];
  if (!st || !Number.isInteger(n) || n < 1 || n > LEVELS_PER_STAGE) throw new RangeError(`generateLevel: etapa ${stage}, nivel ${n} fuera de la campaña`);
  const r = rng((seed ^ Math.imul(stage, 0x9e3779b1) ^ Math.imul(n, 0x85ebca77)) >>> 0);
  const g = linearIndex(stage, n), t = g / linearIndex(STAGE_COUNT, LEVELS_PER_STAGE); // avance 0..1
  const boss = n === LEVELS_PER_STAGE;
  const m = Math.ceil((n * 5) / LEVELS_PER_STAGE); // tramo 1..5 dentro de la etapa: objetivos y salas suben cada dos niveles
  // Objetivos de sala: los tipos ya vienen elegidos con las reglas de variedad de la etapa
  const types = stageObjectiveTypes(stage, seed)[n - 1];
  const k = types.length;
  const objectives: Objective[] = types.map((type) => {
    switch (type) {
      case "hack": return { type, hold: Math.max(5, Math.round((15 + 15 * t) * (boss ? 0.6 : 1))) };
      case "destroy": return { type, count: boss ? 2 : 3 + (r() < t ? 1 : 0), hp: Math.round(((700 + 700 * t) * (boss ? 0.8 : 1)) / 50) * 50 };
      case "survive": return { type, waves: boss ? 1 + (r() < 0.3 ? 1 : 0) : 2 + (r() < t * 0.9 ? 1 : 0) };
      // (objetivo prioritario: un comandante; el mech pesado entra a partir del 2.º tramo y nunca justo antes del jefe)
      case "eliminate": return { type, target: !boss && t >= 0.25 && r() < 0.3 + 0.5 * t ? "mech" : "commander" };
      // Escolta: el dron recorre `count` metros y aguanta `hp` (le disparan).
      case "escort": return { type, count: boss ? 12 + Math.round(10 * t) : 25 + Math.round(30 * t), hp: Math.round((70 + 110 * t) * (boss ? 0.7 : 1)) };
      // Zona: `count` zonas seguidas, `hold` segundos en cada una.
      case "zone": return { type, count: boss ? 1 : 1 + (r() < 0.35 ? 1 : 0), hold: Math.max(8, Math.round(boss ? 10 + 6 * t : 18 + 14 * t)) };
      // Sabotaje: 2–3 cargas y `hold` segundos de mecha para salir.
      case "sabotage": return { type, count: boss ? 2 : 2 + (r() < t * 0.8 ? 1 : 0), hold: Math.max(12, Math.round(boss ? 18 + 10 * t : 25 + 20 * t)) };
      case "collect": return { type, count: boss ? 3 : 4 + Math.floor(r() * 3) };
      case "chase": return { type, hold: Math.max(20, Math.round(boss ? 20 + 10 * t : 35 + 25 * t)) };
      case "power": { const c = boss ? 2 : 3; return { type, count: c, order: shuffle(r, Array.from({ length: c }, (_, i) => i + 1)) }; }
      case "precision": return { type, count: boss ? 2 : 3 + (r() < t ? 1 : 0), hold: Math.max(3, Math.round(4 + 3 * t)) };
      case "rescue": return { type, hold: Math.max(6, Math.round(boss ? 8 + 4 * t : 10 + 8 * t)) };
      default: return { type };
    }
  });
  objectives.push(boss ? { type: "boss", boss: st.boss } : { type: "extract" });
  // Tipo de nivel (reparto fijo por etapa), nunca especial en el jefe.
  const kind: LevelKind = boss ? "normal" : levelKindAt(stage, n);
  // Salas de combate: más con el nivel y con la etapa; siempre una por objetivo de sala (el jefe va en la última)
  const inRoom = k + (boss ? 1 : 0);
  let rooms = Math.max(3, Math.min(6, Math.max(inRoom, (boss ? k + 2 : 2 + m) + Math.floor((stage - 1) / 2) + (r() < 0.5 ? 0 : 1))));
  if (kind === "tower" || kind === "platform") rooms = Math.min(6, rooms + 1); // (ascentos y saltos piden más salas)
  const difficulty = st.difficulty; // (sube con la etapa; el jefe ya es el reto de su nivel)
  // Modificador: nunca en el nivel del jefe (ya es el reto); la probabilidad sube con el avance (5 % → 60 % como mucho)
  const mod: WaveModifier | null = boss ? null : r() < Math.min(0.6, 0.05 + (0.022 * g * 5) / LEVELS_PER_STAGE) ? MOD_IDS[Math.floor(r() * MOD_IDS.length)] : null;
  // Opcionales (los 3, en orden sorteado: las estrellas cuentan por posición) con límites según lo que dura el nivel
  const long = objectives.filter((o) => LONG_TYPES.includes(o.type)).length;
  const limit = 60 * (rooms + 1) + 30 * long + (boss ? 120 : 0), max = 60 + Math.round((90 * t) / 10) * 10;
  const optionals: Optional[] = shuffle(r, OPTIONAL_POOL).map((type) => (type === "time" ? { type, limit } : type === "nodamage" ? { type, max } : { type }));
  const events = levelEvents(stage, n, seed, rooms, boss);
  const reward = boss
    // (con `once` la rareza del jefe se GARANTIZA solo la primera vez: finishLevel la sube entonces)
    ? { credits: st.bossReward.credits, rarity: st.bossReward.once ? st.reward.rarity : st.bossReward.rarity, firstBonus: st.reward.firstBonus }
    : { credits: st.reward.credits + Math.round((st.reward.creditsStep * (n - 1) * 3) / (LEVELS_PER_STAGE - 2)), rarity: st.reward.rarity, firstBonus: st.reward.firstBonus };
  return { id: levelId(stage, n), theme: st.theme, rooms, difficulty, mod, objectives, optionals, reward, kind, events, record: st.id };
}

/** Sortea `k` elementos distintos de `pool` (ponderados, en el orden en que salen). */
function drawDistinct<T>(r: () => number, pool: readonly T[], k: number, weight: (x: T) => number): T[] {
  const left = pool.filter((x) => weight(x) > 0), out: T[] = [];
  while (out.length < k && left.length) {
    let x = r() * left.reduce((a, y) => a + weight(y), 0), i = 0;
    while (i < left.length - 1 && (x -= weight(left[i])) >= 0) i++;
    out.push(left[i]); left.splice(i, 1);
  }
  return out;
}
function shuffle<T>(r: () => number, items: readonly T[]): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
}

// ---------- Plan de un nivel (sale de la semilla: rejugable con variación) ----------
export interface RoomPlan { room: number; objective: Objective | null }
export interface LevelPlan { level: CampaignLevel; seed: number; rooms: RoomPlan[]; chestRoom: number; exit: Objective | null }
/**
 * Reparte los objetivos de sala por las salas de combate (1..rooms) en su orden, con huecos al azar entre ellos (salas
 * de solo combate), y elige la sala del cofre oculto (si es opcional del nivel). El jefe va siempre en la última.
 */
export function planLevel(level: CampaignLevel, seed: number): LevelPlan {
  const r = rng((seed ^ 0x51ed27) >>> 0);
  const inRoom = level.objectives.filter((o) => IN_ROOM.includes(o.type));
  const free = level.rooms - inRoom.length;
  // huecos: cuántas salas de solo combate van antes de cada objetivo (repartiendo las libres al azar)
  const gaps = inRoom.map(() => 0);
  for (let i = 0; i < free; i++) gaps[Math.floor(r() * inRoom.length)]++;
  // (el jefe en la última sala: sus huecos pasan al objetivo anterior)
  const bossAt = inRoom.findIndex((o) => o.type === "boss");
  const rooms: RoomPlan[] = [];
  inRoom.forEach((o, i) => {
    for (let g = 0; g < gaps[i]; g++) rooms.push({ room: rooms.length + 1, objective: null });
    rooms.push({ room: rooms.length + 1, objective: o });
  });
  if (bossAt >= 0) { const b = rooms.findIndex((x) => x.objective?.type === "boss"); const [boss] = rooms.splice(b, 1); rooms.push(boss); rooms.forEach((x, i) => (x.room = i + 1)); }
  const chest = level.optionals.some((o) => o.type === "chest") ? 1 + Math.floor(r() * level.rooms) : -1;
  const exit = level.objectives.find((o) => o.type === "extract") ?? null;
  return { level, seed, rooms, chestRoom: chest, exit };
}

// ---------- Estado guardado ----------
/** Estrellas por POSICIÓN: hueco 0..2 con el tipo del opcional cumplido en él, o null si está vacío (máximo 3 por nivel). */
export interface LevelRecord { done: boolean; stars: (OptionalType | null)[]; bestTime: number | null; runs: number }
export interface CampaignState {
  levels: Record<string, LevelRecord>;
  /** De la versión anterior (legendaria del jefe final ya entregada): se conserva al migrar. La garantía actual es «primera vez que se supera el jefe de la última etapa». */
  finalReward: boolean;
  /** Registros recogibles encontrados (`e1`..`e10`), sin repetidos. */
  records: string[];
  /** Niveles por etapa con los que se guardó (para mover el progreso al cambiar la campaña). */
  per?: number;
}
export const newCampaign = (): CampaignState => ({ levels: {}, finalReward: false, records: [], per: LEVELS_PER_STAGE });
/** Registros que existen (uno por etapa). */
export const RECORD_IDS: readonly string[] = STAGES.map((s) => s.id);
/** Añade un registro a la colección (idempotente; ignora ids desconocidos). Devuelve el estado nuevo. */
export function collectRecord(s: CampaignState, id: string): CampaignState {
  if (!RECORD_IDS.includes(id) || (s.records ?? []).includes(id)) return s;
  return { ...s, records: [...(s.records ?? []), id] };
}
export const hasRecord = (s: CampaignState, id: string) => (s.records ?? []).includes(id);
const emptyStars = (): (OptionalType | null)[] => Array(STARS_PER_LEVEL).fill(null);
const rec = (s: CampaignState, id: string): LevelRecord => s.levels[id] ?? { done: false, stars: emptyStars(), bestTime: null, runs: 0 };

/** e1-l1 está abierto; cada nivel se abre al completar el anterior (el 1 de una etapa, al vencer al jefe de la anterior). */
export function isUnlocked(s: CampaignState, id: string): boolean {
  const p = levelPos(id); if (!p) return false;
  const prev = p.n > 1 ? { e: p.e, n: p.n - 1 } : p.e > 1 ? { e: p.e - 1, n: LEVELS_PER_STAGE } : null;
  return !prev || rec(s, levelId(prev.e, prev.n)).done;
}
export const starsOf = (s: CampaignState, id: string) => { const st = rec(s, id).stars; return Array.isArray(st) ? st.filter((x) => x != null).length : 0; };
export const maxStars = (_id: string) => STARS_PER_LEVEL;
export const stageStars = (s: CampaignState, e: number) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => starsOf(s, levelId(e, k + 1))).reduce((a, b) => a + b, 0);
export const stageDone = (s: CampaignState, e: number) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => rec(s, levelId(e, k + 1)).done).every(Boolean);
export const maxTotalStars = STAGE_COUNT * LEVELS_PER_STAGE * STARS_PER_LEVEL;
export const totalStars = (s: CampaignState) => STAGES.reduce((a, _, i) => a + stageStars(s, i + 1), 0);
/** ¿Campaña completa (todos los niveles, jefes incluidos)? */
export const campaignDone = (s: CampaignState) => STAGES.every((_, i) => stageDone(s, i + 1));

/** Resultado de una partida a un nivel: si se completó, tiempo, daño recibido y cofre encontrado. */
export interface RunResult { completed: boolean; seconds: number; damageTaken: number; chest: boolean }
const isMet = (o: Optional, r: RunResult) => (o.type === "chest" ? r.chest : o.type === "time" ? r.seconds <= (o.limit ?? 0) : r.damageTaken <= (o.max ?? 0));
/** Opcionales cumplidos en una partida (solo cuentan si se completa el nivel), en el orden de sus posiciones. */
export function optionalsMet(level: CampaignLevel, r: RunResult): OptionalType[] {
  if (!r.completed) return [];
  return level.optionals.filter((o) => isMet(o, r)).map((o) => o.type);
}
export interface Rewards { credits: number; rarity: RarityId | null; guaranteed: boolean; newStars: OptionalType[]; firstClear: boolean; unlocked: string | null }
/**
 * Cierra una partida al nivel generado `level`: actualiza el estado (sin mutar el de entrada) y calcula las recompensas.
 * Sin completar no hay botín pero sí se cuenta el intento. Completado: créditos (×firstBonus la primera vez), botín de la
 * rareza del nivel (el jefe de una etapa marcada `once` —el jefe final— entrega ESA rareza GARANTIZADA solo la primera
 * vez y luego la normal de la etapa), +25 % de créditos por cada estrella nueva y se abre el siguiente nivel. Las estrellas
 * cuentan por POSICIÓN: el hueco i se llena si el opcional i de ESTA partida se cumple y el hueco estaba vacío.
 */
export function finishLevel(s: CampaignState, level: CampaignLevel, r: RunResult): { state: CampaignState; rewards: Rewards } {
  const id = level.id, pos = levelPos(id), old = rec(s, id), state: CampaignState = { ...s, levels: { ...s.levels } };
  const none: Rewards = { credits: 0, rarity: null, guaranteed: false, newStars: [], firstClear: false, unlocked: null };
  if (!pos) return { state: s, rewards: none };
  if (!r.completed) { state.levels[id] = { ...old, runs: (old.runs || 0) + 1 }; return { state, rewards: none }; }
  const stars = emptyStars();
  (Array.isArray(old.stars) ? old.stars : []).forEach((x, i) => { if (i < STARS_PER_LEVEL && x) stars[i] = x; });
  const newStars: OptionalType[] = [];
  level.optionals.forEach((o, i) => { if (i < STARS_PER_LEVEL && stars[i] === null && isMet(o, r)) { stars[i] = o.type; newStars.push(o.type); } });
  const firstClear = !old.done, guaranteed = firstClear && pos.n === LEVELS_PER_STAGE && STAGES[pos.e - 1].bossReward.once === true;
  const best = typeof old.bestTime === "number" ? Math.min(old.bestTime, r.seconds) : r.seconds;
  state.levels[id] = { done: true, stars, bestTime: best, runs: (old.runs || 0) + 1 };
  const vault = level.kind === "vault" ? 1.5 : 1; // (cámara acorazada: más botín por el mismo riesgo)
  const credits = Math.round(level.reward.credits * (firstClear ? level.reward.firstBonus : 1) * (1 + 0.25 * newStars.length) * vault);
  const next = firstClear ? nextLevel(pos.e, pos.n) : null;
  return { state, rewards: { credits, rarity: guaranteed ? STAGES[pos.e - 1].bossReward.rarity : level.reward.rarity, guaranteed, newStars, firstClear, unlocked: next ? levelId(next.e, next.n) : null } };
}

/** Ids de la versión anterior (5 niveles fijos): pasan a ser los 5 niveles de la etapa 1. */
const LEGACY_IDS: readonly string[] = ["h1", "h2", "h3", "h4", "h5"];
/** Opción fija de los opcionales en esa versión: allí las estrellas eran por tipo, así que cada tipo tiene su hueco. */
const LEGACY_OPTIONALS: readonly OptionalType[] = ["chest", "time", "nodamage"];
const isOptional = (v: unknown): v is OptionalType => v === "chest" || v === "time" || v === "nodamage";

/**
 * Migración suave: acepta cualquier cosa del guardado y devuelve un estado válido (lo que no se entiende se descarta).
 * Una partida anterior (h1..h5) pasa a e1-l1..e1-l5 con su progreso y `finalReward` se conserva; nunca se pierde un
 * nivel hecho. Si el mismo nivel aparece con el id viejo y con el nuevo, gana el nuevo.
 */
export function migrateCampaign(raw: unknown): CampaignState {
  const s = newCampaign();
  if (!raw || typeof raw !== "object") return s;
  const o = raw as Record<string, unknown>;
  s.finalReward = o.finalReward === true;
  if (Array.isArray(o.records)) for (const id of o.records) if (typeof id === "string" && RECORD_IDS.includes(id) && !s.records.includes(id)) s.records.push(id);
  const lv = o.levels && typeof o.levels === "object" ? (o.levels as Record<string, unknown>) : {};
  const read = (key: string, legacy: boolean) => {
    const id = legacy ? levelId(1, LEGACY_IDS.indexOf(key) + 1) : key;
    if (!levelPos(id)) return;
    const x = lv[key]; if (!x || typeof x !== "object") return;
    const y = x as Record<string, unknown>;
    const stars = emptyStars();
    if (Array.isArray(y.stars)) y.stars.forEach((v, i) => {
      if (!isOptional(v)) return;
      const at = legacy ? LEGACY_OPTIONALS.indexOf(v) : i; // (viejo: por tipo, a su hueco fijo; nuevo: por posición)
      if (at >= 0 && at < STARS_PER_LEVEL && !(legacy && stars.includes(v))) stars[at] = v;
    });
    const bt = typeof y.bestTime === "number" && Number.isFinite(y.bestTime) && y.bestTime > 0 ? y.bestTime : null;
    s.levels[id] = { done: y.done === true, stars: y.done === true ? stars : emptyStars(), bestTime: y.done === true ? bt : null, runs: typeof y.runs === "number" && y.runs >= 0 ? Math.floor(y.runs) : 0 };
  };
  for (const key of LEGACY_IDS) read(key, true);
  for (const key of Object.keys(lv)) if (!LEGACY_IDS.includes(key)) read(key, false);
  // Guardados de cuando había 5 niveles por etapa: el jefe era el 5. Su récord pasa al 10 y los intermedios quedan
  // superados sin estrellas, para que una etapa vencida siga vencida y no se cuenten dos veces las estrellas.
  if (o.per !== LEVELS_PER_STAGE) for (let e = 1; e <= STAGE_COUNT; e++) {
    const old = s.levels[levelId(e, 5)];
    if (!old?.done || s.levels[levelId(e, LEVELS_PER_STAGE)]?.done) continue;
    s.levels[levelId(e, LEVELS_PER_STAGE)] = old;
    for (let n = 5; n < LEVELS_PER_STAGE; n++) if (n === 5 || !s.levels[levelId(e, n)]?.done) s.levels[levelId(e, n)] = { done: true, stars: emptyStars(), bestTime: null, runs: 0 };
  }
  // (un nivel completado sin el anterior completado no puede existir: se respeta lo hecho, no se quita progreso)
  return s;
}
