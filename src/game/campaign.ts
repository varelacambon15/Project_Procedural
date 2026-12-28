// Campaña «Into the ProcNet» (encargo 74, fase 1 de .delegaciones/PLAN_PROCNET.md): modelo de datos puro (sin three ni
// DOM). La campaña son 10 ETAPAS (tabla `src/data/campaign.json`: escenario, jefe y recompensas de cada una) × 10 niveles
// GENERADOS por semilla (`generateLevel`): en cada intento se sortea la cadena de objetivos. Aquí: validación de niveles,
// generador determinista, plan de un nivel a partir de su semilla (en qué sala va cada objetivo, dónde está el cofre),
// estado guardado (desbloqueo lineal, desafíos por nivel, mejores tiempos), cierre de un nivel con sus recompensas y
// migración suave de partidas antiguas (h1–h5 → e1-l1..e1-l5).
// La campaña SUSTITUYE al modo hack por sectores (hackgen.ts); defensa, arena e incursión no cambian.
import data from "../data/campaign.json";
import { despejaCentro, rng, generateRaid, type RaidMap, type RaidOptions } from "./raidgen";
import { WAVE_MODIFIERS, type WaveModifier } from "./wavemods";
import { applyEliteMix } from "./elitevariants";
import { conFaccion } from "./facciones";
import { STAGE_BOSS_KINDS } from "./stageboss";
import type { RarityId } from "../weapons/types";

export type ObjectiveType =
  | "clear" | "eliminate" | "hack" | "destroy" | "retrieve" | "survive"
  | "escort" | "zone" | "sabotage" | "collect" | "chase" | "power" | "precision" | "rescue"
  | "defend" | "reactor" | "boss" | "extract";
export const OBJECTIVE_TYPES: readonly ObjectiveType[] = [
  "clear", "eliminate", "hack", "destroy", "retrieve", "survive",
  "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue", "defend", "reactor", "boss", "extract",
];
export interface Objective {
  type: ObjectiveType;
  /** hack/rescue/zona/defend: segundos; chase: tiempo límite; precision: ventana abierta; sabotage: cuenta atrás de la mecha */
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
/**
 * Desafío de una partida (sustituye a las estrellas por opcionales): se sortea AL EMPEZAR el nivel, se mide con una
 * señal real del juego (campaignrun.ts) y solo paga créditos si el nivel se completa. Nunca hace fracasar la misión.
 */
export type ChallengeType =
  | "accuracy" | "melee" | "noheal" | "time" | "unseen" | "onearm" | "elites"
  | "nogear" | "headshots" | "close" | "nodeath" | "fullreload" | "chest" | "nodamage";
export const CHALLENGE_TYPES: readonly ChallengeType[] = [
  "accuracy", "melee", "noheal", "time", "unseen", "onearm", "elites",
  "nogear", "headshots", "close", "nodeath", "fullreload", "chest", "nodamage",
];
/** Desafío sorteado: `goal` es su umbral (%, segundos, bajas…), `reward` los créditos si se supera. */
export interface Challenge { type: ChallengeType; goal: number; reward: number }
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
/** Cofre autorado que cae en una sala de combate (1..rooms) con su rareza. */
export interface AuthoredChest { room: number; rarity: RarityId }
/** Tipo de pieza de botín escrito (HandLoot.kind de los niveles a mano). */
export type LootKind = "creditos" | "municion" | "botiquin" | "arma" | "modulo" | "registro";
export const LOOT_KINDS: readonly LootKind[] = ["creditos", "municion", "botiquin", "arma", "modulo", "registro"];
/** Pieza de botín escrito: tipo, cantidad (si la lleva) y rareza (si la lleva). */
export interface LootPiece { kind: LootKind; amount?: number; rarity?: RarityId }
/** Pieza de botín escrito que cae en una sala de combate (1..rooms). */
export interface AuthoredLoot extends LootPiece { room: number }
/** Cofre de la sala secreta escrito a mano (HandLevel `sec`): rareza y/o botín. Sin él, cofre genérico. */
export interface AuthoredSecretChest { rarity?: RarityId; loot?: readonly LootPiece[] }
export interface CampaignLevel {
  /** Tropa escrita a mano por sala de combate, en orden (null: la que sortee el mapa). */ enemies?: readonly (readonly string[] | null)[];
  /** Niveles a mano: sala de combate autorada (1..rooms) de cada objetivo de sala, en el orden de `objectives` sin `extract`. */
  objectiveRooms?: readonly number[];
  /** Niveles a mano: sala de combate autorada (1..rooms) del cofre, si cae en una sala de combate. */
  chestRoom?: number;
  /** Niveles a mano: cofres autorados que caen en sala de combate (1..rooms) con su rareza. Sin el campo, el cofre es el del plan. */
  chests?: readonly AuthoredChest[];
  /** Niveles a mano: botín escrito que cae en sala de combate (1..rooms). Sin el campo, sin botín escrito. */
  loot?: readonly AuthoredLoot[];
  /** Niveles a mano: cofre de la sala secreta con su rareza y botín escritos (HandLevel `sec`). */
  secretChest?: AuthoredSecretChest;
  id: string; theme: string; rooms: number; difficulty: 0 | 1 | 2; mod: WaveModifier | null;
  objectives: Objective[];
  reward: { credits: number; rarity: RarityId; firstBonus: number };
  /** Tipo de nivel (regla propia). Opcional para no romper datos/fixtures antiguos: sin él se trata como `normal`. */
  kind?: LevelKind;
  /** Sucesos de mitad de nivel (0–2), deterministas por semilla. */
  events?: LevelEvent[];
  /** Registro recogible de la etapa (`e1`..`e8`). */
  record?: string;
  /** El nivel escrito a mano dibuja una sala secreta: se coloca siempre que quepa. */ secret?: boolean;
}

export interface StageReward { /** Créditos del nivel 1; cada nivel sube `creditsStep`. */ credits: number; creditsStep: number; rarity: RarityId; /** Multiplica los créditos la primera vez. */ firstBonus: number }
export interface BossReward { credits: number; rarity: RarityId; /** Esa rareza es GARANTIZADA solo la primera vez; luego sale la normal de la etapa. */ once?: boolean }
/** Etapa: un escenario con identidad propia y su jefe. `bossTodo` = jefe PROVISIONAL (pendiente del jefe propio de la etapa). */
export interface CampaignStage { id: string; theme: string; boss: string; bossTodo?: boolean; difficulty: 0 | 1 | 2; /** Número que tenía hasta el 27/12: de él salen sus sorteos fijos y el progreso guardado. */ origen: number; reward: StageReward; bossReward: BossReward }

const RARITY_IDS: readonly RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];
/** Objetivos que van ligados a una sala (los demás, extract, van en la salida). */
const IN_ROOM: readonly ObjectiveType[] = ["clear", "eliminate", "hack", "destroy", "retrieve", "survive", "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue", "defend", "reactor", "boss"];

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
      if (o.type === "defend" && !((o.hold ?? 0) > 0 && (o.hp ?? 0) > 0)) err.push(`${at}: defend sin tiempo o vida`);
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
    for (const c of l.chests ?? []) {
      if (!(Number.isInteger(c.room) && c.room >= 1 && c.room <= l.rooms)) err.push(`${at}: cofre en sala ${c.room}`);
      if (!RARITY_IDS.includes(c.rarity)) err.push(`${at}: rareza de cofre ${c.rarity}`);
    }
    const checkLoot = (where: string, p: LootPiece) => {
      if (!LOOT_KINDS.includes(p.kind)) err.push(`${at}: ${where} de tipo ${p.kind}`);
      if (p.amount !== undefined && !(Number.isInteger(p.amount) && p.amount > 0)) err.push(`${at}: ${where} con cantidad ${p.amount}`);
      if (p.rarity !== undefined && !RARITY_IDS.includes(p.rarity)) err.push(`${at}: ${where} con rareza ${p.rarity}`);
    };
    for (const piece of l.loot ?? []) {
      if (!(Number.isInteger(piece.room) && piece.room >= 1 && piece.room <= l.rooms)) err.push(`${at}: botín en sala ${piece.room}`);
      checkLoot("botín", piece);
    }
    if (l.secretChest) {
      if (l.secretChest.rarity !== undefined && !RARITY_IDS.includes(l.secretChest.rarity)) err.push(`${at}: rareza de cofre secreto ${l.secretChest.rarity}`);
      for (const p of l.secretChest.loot ?? []) checkLoot("botín secreto", p);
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
/**
 * Etapas abiertas: las que tienen sus niveles pensados en procnetlevels.ts. Las demás salen como «coming soon» y se saltan:
 * al vencer al jefe de una se abre la siguiente ABIERTA (27/12: de la fundición se pasa al laboratorio hasta que estén el
 * archivo y las azoteas). Punto único: el selector solo tiene que leer `stageComingSoon`.
 */
export const OPEN_THEMES: readonly string[] = ["datacore", "foundry", "biolab"];
export const OPEN_STAGES = OPEN_THEMES.length;
export const stageComingSoon = (e: number) => !OPEN_THEMES.includes(STAGES[e - 1]?.theme);
/** Niveles ya hechos de una etapa que sigue cerrada: se pueden jugar por adelantado (al vencer al jefe de la anterior), sin contar para pasar a la siguiente. */
export const ADELANTO: Readonly<Record<string, number>> = { archive: 10 };
/** Etapa abierta más cercana hacia delante (1) o hacia atrás (−1), o 0 si no hay. */
export function openStage(e: number, hacia: 1 | -1): number { for (let k = e + hacia; k >= 1 && k <= STAGE_COUNT; k += hacia) if (!stageComingSoon(k)) return k; return 0; }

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
export const STAGE_KINDS: readonly (readonly LevelKind[])[] = STAGES.map((s) => buildStageKinds(s.origen));
/** Tipo del nivel `n` de la etapa `e` (1..8 / 1..10). */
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
/** Índice lineal en la campaña (e1-l1 = 0, e8-l10 = 79): mide el avance con el que escala la dificultad. */
/** Niveles que dan una ficha de súper la primera vez que se superan. (24/12: con 30 súperes, las 20 fichas de subir de nivel no
 *  bastaban para las 29 del sorteo; estas nueve cubren justo lo que faltaba.) */
export const TOKEN_LEVELS: readonly number[] = [4, 7, 10];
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
/** Los que más alargan una partida (para la elegibilidad del desafío contrarreloj). */
const LONG_TYPES: readonly ObjectiveType[] = ["hack", "destroy", "survive", "escort", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
/** Entren tarde: no salen en e1-l1 y pesan la mitad hasta superar la primera etapa. */
const ADVANCED: readonly ObjectiveType[] = ["eliminate", "retrieve", "survive", "zone", "sabotage", "collect", "chase", "power", "precision", "rescue"];
const MOD_IDS = Object.keys(WAVE_MODIFIERS) as WaveModifier[];

/** Objetivos «firma» de una etapa (2, más frecuentes en sus niveles): salen de la etapa, deterministas. */
const SIGNATURE: readonly (readonly ObjectiveType[])[] = STAGES.map((s) => {
  const r = rng((0x51ed2701 ^ Math.imul(s.origen, 0x9e3779b1)) >>> 0);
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
  // Pase final con víctima segura: los reemplazos de arriba quitan la última casilla sin mirar, y pueden
  // dejar una firma por debajo de 3 (o un tipo único fuera). Aquí la víctima nunca es el único ejemplar de
  // su tipo ni una firma en su mínimo, y la combinación nueva nunca iguala a sus vecinas.
  const countOf = (t: ObjectiveType) => out.flat().filter((x) => x === t).length;
  const repair = (t: ObjectiveType, goal: number) => {
    for (let guard = 0; guard < 40 && countOf(t) < goal; guard++) {
      let done = false;
      for (let n = 2; n < LEVELS_PER_STAGE && !done; n++) {
        const lvl = out[n - 1]; if (lvl.includes(t)) continue;
        for (let at = lvl.length - 1; at >= 0 && !done; at--) {
          const v = lvl[at], c = countOf(v);
          if (c <= 1 || (sig.includes(v) && c <= 3)) continue;
          const cand = lvl.map((x, i) => (i === at ? t : x));
          if (comboKey(cand) === comboKey(out[n - 2]) || comboKey(cand) === comboKey(out[n])) continue;
          lvl[at] = t; done = true;
        }
      }
      if (!done) break;
    }
  };
  for (const t of OBJ_POOL) { if (distinct() >= 8) break; if (!countOf(t)) repair(t, 1); }
  for (const t of sig) repair(t, 3);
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

/** Nivel `n` (1..10) de la etapa `stage` (1..8) para una semilla: mismo (etapa, nivel, semilla) → mismo nivel. Los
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
  const events = levelEvents(stage, n, seed, rooms, boss);
  const reward = boss
    // (con `once` la rareza del jefe se GARANTIZA solo la primera vez: finishLevel la sube entonces)
    ? { credits: st.bossReward.credits, rarity: st.bossReward.once ? st.reward.rarity : st.bossReward.rarity, firstBonus: st.reward.firstBonus }
    : { credits: st.reward.credits + st.reward.creditsStep * (n - 1), rarity: st.reward.rarity, firstBonus: st.reward.firstBonus }; 
  return { id: levelId(stage, n), theme: st.theme, rooms, difficulty, mod, objectives, reward, kind, events, record: st.id };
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
 * Niveles hechos a mano (`objectiveRooms`): cada objetivo va en su sala autorada, sin huecos al azar, y el cofre en la
 * suya (`chestRoom`) si cae en una sala de combate.
 */
export function planLevel(level: CampaignLevel, seed: number): LevelPlan {
  const r = rng((seed ^ 0x51ed27) >>> 0);
  const inRoom = level.objectives.filter((o) => IN_ROOM.includes(o.type));
  const exit = level.objectives.find((o) => o.type === "extract") ?? null;
  const authored = level.objectiveRooms;
  if (authored && authored.length === inRoom.length && authored.every((n) => Number.isInteger(n) && n >= 1 && n <= level.rooms) && new Set(authored).size === authored.length) {
    const rooms: RoomPlan[] = Array.from({ length: level.rooms }, (_, i) => ({ room: i + 1, objective: null }));
    inRoom.forEach((o, i) => (rooms[authored[i] - 1].objective = o));
    const fixed = level.chestRoom && Number.isInteger(level.chestRoom) && level.chestRoom >= 1 && level.chestRoom <= level.rooms ? level.chestRoom : 0;
    return { level, seed, rooms, chestRoom: fixed || 1 + Math.floor(r() * level.rooms), exit };
  }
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
  const chest = 1 + Math.floor(r() * level.rooms);
  return { level, seed, rooms, chestRoom: chest, exit };
}

/** Opciones del mapa de una partida de campaña (las usa el juego y las pruebas de alcanzabilidad). */
export function campaignRaidOptions(seed: number, level: CampaignLevel): RaidOptions {
  const hasBoss = level.objectives.some((o) => o.type === "boss"), kind = level.kind ?? "normal";
  const layouts = ["linear", "open", "patio", "floors"] as const;
  const lr = rng((seed ^ 0x5bd1e995) >>> 0);
  const layout = kind === "tower" || kind === "platform" ? undefined : layouts[Math.floor(lr() * layouts.length)];
  return {
    rooms: level.rooms + (hasBoss ? 1 : 2), difficulty: level.difficulty, theme: level.theme, layout,
    vertical: kind === "tower" || kind === "platform", horde: kind === "horde", props: "campaign", secrets: level.secret ? "always" : true,
  };
}

/**
 * Prepara las salas de combate del mapa para los objetivos del plan: tipo de sala, enemigos propios del objetivo
 * (menos en hack/generadores, objetivo prioritario primero), variantes de élite y la sala de salida si no hay jefe.
 */
export function prepareCampaignMap(map: RaidMap, level: CampaignLevel, plan: LevelPlan): void {
  const hasBoss = level.objectives.some((o) => o.type === "boss"), kind = level.kind ?? "normal";
  const path = map.rooms.filter((r) => r.kind === "fight" || r.kind === "boss").sort((a, b) => a.i - b.i);
  const fightRooms = hasBoss ? path : path.slice(0, -1);
  fightRooms.forEach((room, k) => {
    const rp = plan.rooms.find((r) => r.room === k + 1);
    const o = rp?.objective ?? null;
    // (niveles a mano: su tropa, indexada por la sala del plan —la autorada—. Hasta el 24/12 se ignoraba y salía la del sorteo, con capitanes y sabuesos en el primer nivel)
    const mano = rp ? level.enemies?.[rp.room - 1] : undefined; if (mano?.length) room.enemies = [...mano];
    room.kind = o?.type === "boss" ? "boss" : "fight";
    if (o) { room.goal = "purge"; room.limit = 0; room.sealed = true; }
    // (el jefe final «El Núcleo» y los jefes propios de etapa van solos: ya invocan ellos lo que necesitan; el guardián
    // de siempre lleva escolta)
    if (o?.type === "boss") room.enemies = o.boss === "core" || (STAGE_BOSS_KINDS as readonly string[]).includes(o.boss ?? "")
      ? [o.boss ?? "warden"] : [o.boss ?? "warden", ...room.enemies.filter((e) => e !== "warden").slice(0, 3 + level.difficulty * 2)];
    if (o?.type === "boss" && room.enemies.length === 1) despejaCentro(room); // (los que van solos pelean desde el centro)
    if (o?.type === "eliminate") room.enemies = [o.target ?? "commander", ...room.enemies.filter((e) => e !== "commander")];
    // (hack y generadores: menos enemigos al entrar; el resto llega como refuerzos mientras dura)
    if (o?.type === "hack" || o?.type === "destroy") room.enemies = room.enemies.slice(0, Math.ceil(room.enemies.length * 0.55));
    if (room.kind === "fight") room.enemies = room.enemies.filter((e) => e !== "warden");
    // La gente del lugar: cada etapa, la suya (la tropa escrita en un nivel ya la trae)
    if (room.kind === "fight" && !mano?.length) room.enemies = conFaccion(room.enemies, level.theme, rng((map.seed ^ Math.imul(k + 1, 0x51ed270b)) >>> 0));
    // Variantes de élite de la etapa (escudo / veloz / sanador / artillero), distintas en cada etapa.
    if (room.kind === "fight") room.enemies = applyEliteMix(room.enemies, levelPos(level.id)?.e ?? 1, k);
    // (el objetivo prioritario no se cambia por otro: sin él, el nivel no se podía acabar)
    if (o?.type === "eliminate") room.enemies[0] = o.target ?? "commander";
  });
  // Duelo de élite: la sala central de combate baja a un único élite con un par de acompañantes.
  if (kind === "duel" && fightRooms.length) {
    const mid = fightRooms[Math.floor(fightRooms.length / 2)];
    const goal = mid && plan.rooms.find((r) => fightRooms[r.room - 1] === mid)?.objective;
    if (mid && mid.kind === "fight") mid.enemies = [goal?.type === "eliminate" ? goal.target ?? "commander" : "cyberelite", "cyberpistol", "cyberpistol"];
  }
  if (!hasBoss) { const ex = path[path.length - 1]; ex.kind = "start"; ex.enemies = []; ex.covers = ex.covers.filter((c) => c.kind === "notch"); }
}

/** Mapa de una partida de campaña (idéntico al que monta la incursión: misma semilla y mismas opciones). */
export function campaignRaidMap(seed: number, level: CampaignLevel, plan: LevelPlan): RaidMap {
  const map = generateRaid(seed, campaignRaidOptions(seed, level));
  prepareCampaignMap(map, level, plan);
  return map;
}

// ---------- Desafíos (sustituyen a las estrellas) ----------
/** Créditos base de cada desafío antes de escalar por etapa y nivel. */
export const CHALLENGE_BASE_REWARD: Record<ChallengeType, number> = {
  accuracy: 120, melee: 220, noheal: 160, time: 140, unseen: 200, onearm: 150,
  elites: 260, nogear: 170, headshots: 180, close: 200, nodeath: 180, fullreload: 150,
  chest: 130, nodamage: 160,
};
/** La recompensa y los umbrales suben con la etapa y con el número de nivel (constantes con nombre). */
export const CHALLENGE_STAGE_SCALE = 0.18, CHALLENGE_LEVEL_SCALE = 0.06;
const CH_ACCURACY_BASE = 50, CH_ACCURACY_STAGE = 1.5, CH_ACCURACY_LEVEL = 0.5, CH_ACCURACY_MAX = 85;
const CH_MELEE_BASE = 2, CH_MELEE_STAGE = 0.55, CH_MELEE_LEVEL = 0.25, CH_MELEE_MAX = 8;
const CH_HEAD_BASE = 3, CH_HEAD_STAGE = 0.7, CH_HEAD_LEVEL = 0.3, CH_HEAD_MAX = 12;
const CH_CLOSE_BASE = 2, CH_CLOSE_STAGE = 0.55, CH_CLOSE_LEVEL = 0.25, CH_CLOSE_MAX = 9;
const CH_ELITE_BASE = 1, CH_ELITE_STAGE = 0.35, CH_ELITE_LEVEL = 0.15, CH_ELITE_MAX = 5;
const CH_TIME_BASE = 90, CH_TIME_ROOM = 20, CH_TIME_LONG = 10, CH_TIME_BOSS = 90, CH_TIME_STAGE = 13, CH_TIME_MIN = 60;
const CH_DAMAGE_BASE = 160, CH_DAMAGE_STAGE = 9, CH_DAMAGE_LEVEL = 4, CH_DAMAGE_MIN = 40;
const CH_FULLRELOAD_BASE = 55, CH_FULLRELOAD_STAGE = 1.6, CH_FULLRELOAD_LEVEL = 0.6, CH_FULLRELOAD_MAX = 80;
const CH_CLOSE_RANGE = 6; // (metros para «a corta distancia»; campaignrun usa la misma constante)
export const CHALLENGE_CLOSE_RANGE = CH_CLOSE_RANGE;

/** Umbral de un desafío para un nivel concreto (%, segundos, bajas o daño según el tipo). */
export function challengeGoal(type: ChallengeType, level: CampaignLevel): number {
  const at = levelPos(level.id) ?? { e: 1, n: 1 }, e = at.e, n = at.n;
  const step = (a: number, b: number) => (e - 1) * a + (n - 1) * b;
  switch (type) {
    case "accuracy": return Math.min(CH_ACCURACY_MAX, Math.round(CH_ACCURACY_BASE + step(CH_ACCURACY_STAGE, CH_ACCURACY_LEVEL)));
    case "melee": return Math.min(CH_MELEE_MAX, Math.round(CH_MELEE_BASE + step(CH_MELEE_STAGE, CH_MELEE_LEVEL)));
    case "headshots": return Math.min(CH_HEAD_MAX, Math.round(CH_HEAD_BASE + step(CH_HEAD_STAGE, CH_HEAD_LEVEL)));
    case "close": return Math.min(CH_CLOSE_MAX, Math.round(CH_CLOSE_BASE + step(CH_CLOSE_STAGE, CH_CLOSE_LEVEL)));
    case "elites": return Math.min(CH_ELITE_MAX, Math.round(CH_ELITE_BASE + step(CH_ELITE_STAGE, CH_ELITE_LEVEL)));
    case "fullreload": return Math.min(CH_FULLRELOAD_MAX, Math.round(CH_FULLRELOAD_BASE + step(CH_FULLRELOAD_STAGE, CH_FULLRELOAD_LEVEL)));
    case "time": {
      const long = level.objectives.filter((o) => LONG_TYPES.includes(o.type)).length;
      const boss = level.objectives.some((o) => o.type === "boss") ? CH_TIME_BOSS : 0;
      return Math.max(CH_TIME_MIN, Math.round(CH_TIME_BASE + level.rooms * CH_TIME_ROOM + long * CH_TIME_LONG + boss - step(CH_TIME_STAGE, CH_TIME_STAGE * 0.4)));
    }
    case "nodamage": return Math.max(CH_DAMAGE_MIN, Math.round(CH_DAMAGE_BASE - step(CH_DAMAGE_STAGE, CH_DAMAGE_LEVEL)));
    default: return 0;
  }
}
/**
 * ¿Puede salir este desafío en este nivel? No repite el objetivo del nivel (contrarreloj con oleadas largas, sigilo
 * donde no hay alarma) y `elites` solo donde ya hay enemigos duros.
 */
export function challengeEligible(type: ChallengeType, level: CampaignLevel): boolean {
  const at = levelPos(level.id); if (!at) return false;
  if (type === "unseen") return (level.kind ?? "normal") === "stealth";
  if (type === "time") {
    if ((level.kind ?? "normal") === "timer") return false;
    if (level.objectives.some((o) => o.type === "survive" || o.type === "chase")) return false;
  }
  if (type === "elites") return at.n >= 4 || level.difficulty >= 1;
  return true;
}
/** Desafíos posibles en un nivel. */
export function challengePool(level: CampaignLevel): ChallengeType[] {
  return CHALLENGE_TYPES.filter((t) => challengeEligible(t, level));
}
/**
 * Sortea el desafío de una partida AL EMPEZAR el nivel: misma semilla → mismo desafío, pero cada intento usa una semilla
 * nueva. Devuelve null si el nivel no admite ninguno (no ocurre con el generador actual).
 */
export function rollChallenge(level: CampaignLevel, seed: number): Challenge | null {
  const pool = challengePool(level);
  if (!pool.length) return null;
  const at = levelPos(level.id) ?? { e: 1, n: 1 };
  const r = rng((seed ^ 0x2f6e2b1 ^ Math.imul(at.e, 0x9e3779b1) ^ Math.imul(at.n, 0x85ebca77)) >>> 0), type = pool[Math.floor(r() * pool.length)];
  const reward = Math.round(CHALLENGE_BASE_REWARD[type] * (1 + CHALLENGE_STAGE_SCALE * (at.e - 1)) * (1 + CHALLENGE_LEVEL_SCALE * (at.n - 1)));
  return { type, goal: challengeGoal(type, level), reward };
}

// ---------- Estado guardado ----------
/** Desafíos superados en un nivel: cuántas veces y cuántos tipos distintos. */
export interface LevelChallenges { clears: number; types: ChallengeType[] }
export interface LevelRecord { done: boolean; bestTime: number | null; runs: number; challenges: LevelChallenges }
export interface CampaignState {
  levels: Record<string, LevelRecord>;
  /** LEGADO de la versión anterior (legendaria del jefe final ya entregada): el juego ya no lo escribe ni lo lee; se conserva al migrar para no romper guardados antiguos. La garantía actual es «primera vez que se supera el jefe de la última etapa». @deprecated */
  finalReward: boolean;
  /** Registros recogibles encontrados (`e1`..`e8`), sin repetidos. */
  records: string[];
  /** Niveles por etapa con los que se guardó (para mover el progreso al cambiar la campaña). */
  per?: number;
  /** Orden de etapas con el que se guardó (sin él: el de diez etapas, hasta el 27/12). */
  orden?: number;
}
const ORDEN = 2;
/** Etapa nueva de una del orden de diez (0 = ya no existe: laberinto y arena). */
const etapaNueva = (vieja: number) => STAGES.findIndex((s) => s.origen === vieja) + 1;
export const newCampaign = (): CampaignState => ({ levels: {}, finalReward: false, records: [], per: LEVELS_PER_STAGE, orden: ORDEN });
/** Registros que existen (uno por etapa). */
export const RECORD_IDS: readonly string[] = STAGES.map((s) => s.id);
/** Añade un registro a la colección (idempotente; ignora ids desconocidos). Devuelve el estado nuevo. */
export function collectRecord(s: CampaignState, id: string): CampaignState {
  if (!RECORD_IDS.includes(id) || (s.records ?? []).includes(id)) return s;
  return { ...s, records: [...(s.records ?? []), id] };
}
export const emptyChallenges = (): LevelChallenges => ({ clears: 0, types: [] });
const rec = (s: CampaignState, id: string): LevelRecord => s.levels[id] ?? { done: false, bestTime: null, runs: 0, challenges: emptyChallenges() };

/** e1-l1 está abierto (y nada de una etapa «coming soon»); cada nivel se abre al completar el anterior (el 1 de una etapa, al vencer al jefe de la anterior). */
export function isUnlocked(s: CampaignState, id: string): boolean {
  const p = levelPos(id); if (!p || (stageComingSoon(p.e) && p.n > (ADELANTO[STAGES[p.e - 1].theme] ?? 0))) return false;
  const antes = openStage(p.e, -1), prev = p.n > 1 ? { e: p.e, n: p.n - 1 } : antes ? { e: antes, n: LEVELS_PER_STAGE } : null;
  return !prev || rec(s, levelId(prev.e, prev.n)).done;
}
/** Desafíos superados en un nivel (veces). */
export const challengeClears = (s: CampaignState, id: string) => rec(s, id).challenges?.clears ?? 0;
/** Tipos de desafío distintos superados en un nivel. */
export const challengeTypesOf = (s: CampaignState, id: string) => rec(s, id).challenges?.types?.length ?? 0;
export const stageChallenges = (s: CampaignState, e: number) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => challengeClears(s, levelId(e, k + 1))).reduce((a, b) => a + b, 0);
export const stageDone = (s: CampaignState, e: number) => Array.from({ length: LEVELS_PER_STAGE }, (_, k) => rec(s, levelId(e, k + 1)).done).every(Boolean);
/** Total de desafíos superados en la campaña y tipos distintos vistos. */
export const totalChallenges = (s: CampaignState) => STAGES.reduce((a, _, i) => a + stageChallenges(s, i + 1), 0);
export const totalChallengeTypes = (s: CampaignState) => {
  const seen = new Set<ChallengeType>();
  for (const id of ALL_LEVEL_IDS) for (const t of rec(s, id).challenges?.types ?? []) seen.add(t);
  return seen.size;
};
/** ¿Campaña completa (todos los niveles, jefes incluidos)? */
export const campaignDone = (s: CampaignState) => STAGES.every((_, i) => stageDone(s, i + 1));

/** Desafío al cerrar la partida: si se superó, su umbral y cuánto paga. */
export interface ChallengeResult { type: ChallengeType; goal: number; met: boolean; reward: number }
/** Resultado de una partida a un nivel: si se completó, tiempo, daño recibido, cofre y desafío. */
export interface RunResult { completed: boolean; seconds: number; damageTaken: number; chest: boolean; challenge?: ChallengeResult }
export interface Rewards {
  credits: number; rarity: RarityId | null; guaranteed: boolean;
  /** Desafío superado en esta partida (la recompensa ya está sumada a `credits`); null si no se superó. */
  challenge: { type: ChallengeType; goal: number; reward: number; first: boolean } | null;
  firstClear: boolean; unlocked: string | null;
}
/**
 * Cierra una partida al nivel generado `level`: actualiza el estado (sin mutar el de entrada) y calcula las recompensas.
 * Sin completar no hay botín pero sí se cuenta el intento. Completado: créditos (×firstBonus la primera vez), botín de la
 * rareza del nivel (el jefe de una etapa marcada `once` —el jefe final— entrega ESA rareza GARANTIZADA solo la primera
 * vez y luego la normal de la etapa), +recompensa del desafío si se superó y se abre el siguiente nivel. El desafío se
 * guarda por nivel: veces superado y tipos distintos.
 */
export function finishLevel(s: CampaignState, level: CampaignLevel, r: RunResult): { state: CampaignState; rewards: Rewards } {
  const id = level.id, pos = levelPos(id), old = rec(s, id), state: CampaignState = { ...s, levels: { ...s.levels } };
  const none: Rewards = { credits: 0, rarity: null, guaranteed: false, challenge: null, firstClear: false, unlocked: null };
  if (!pos) return { state: s, rewards: none };
  if (!r.completed) { state.levels[id] = { ...old, runs: (old.runs || 0) + 1 }; return { state, rewards: none }; }
  const oldCh = old.challenges ?? emptyChallenges();
  const won = r.challenge && r.challenge.met ? r.challenge : null;
  const types = [...(oldCh.types ?? [])];
  const first = !!won && !types.includes(won.type);
  if (won && first) types.push(won.type);
  const challenges: LevelChallenges = { clears: (oldCh.clears || 0) + (won ? 1 : 0), types };
  const firstClear = !old.done, guaranteed = firstClear && pos.n === LEVELS_PER_STAGE && STAGES[pos.e - 1].bossReward.once === true;
  const best = typeof old.bestTime === "number" ? Math.min(old.bestTime, r.seconds) : r.seconds;
  state.levels[id] = { done: true, bestTime: best, runs: (old.runs || 0) + 1, challenges };
  const vault = level.kind === "vault" ? 1.5 : 1; // (cámara acorazada: más botín por el mismo riesgo)
  const credits = Math.round(level.reward.credits * (firstClear ? level.reward.firstBonus : 1) * vault) + (won ? won.reward : 0);
  const sig = firstClear ? nextLevel(pos.e, pos.n) : null, e2 = sig && sig.e !== pos.e ? openStage(pos.e, 1) : sig?.e, next = sig && e2 ? { e: e2, n: sig.n } : null; // (las cerradas se saltan)
  return { state, rewards: {
    credits, rarity: guaranteed ? STAGES[pos.e - 1].bossReward.rarity : level.reward.rarity, guaranteed,
    challenge: won ? { type: won.type, goal: won.goal, reward: won.reward, first } : null,
    firstClear, unlocked: next && !stageComingSoon(next.e) ? levelId(next.e, next.n) : null,
  } };
}

/** Ids de la versión antigua de la campaña (5 niveles fijos): se migran a los 5 primeros niveles de la etapa 1. */
const LEGACY_IDS: readonly string[] = ["h1", "h2", "h3", "h4", "h5"];
const isChallengeType = (v: unknown): v is ChallengeType => typeof v === "string" && (CHALLENGE_TYPES as readonly string[]).includes(v);

/**
 * Migración suave: acepta cualquier cosa del guardado y devuelve un estado válido (lo que no se entiende se descarta).
 * Una partida anterior (h1..h5) pasa a e1-l1..e1-l5 con su progreso y `finalReward` se conserva como campo legado; nunca se pierde un
 * nivel hecho. Si el mismo nivel aparece con el id viejo y con el nuevo, gana el nuevo. Las estrellas antiguas se
 * descartan (decisión del usuario): el recuento de desafíos empieza de cero, sin romper el guardado.
 */
export function migrateCampaign(raw: unknown): CampaignState {
  const s = newCampaign();
  if (!raw || typeof raw !== "object") return s;
  const o = raw as Record<string, unknown>;
  s.finalReward = o.finalReward === true;
  // Guardado del orden de diez etapas: cada una se lleva su progreso a su sitio nuevo
  const muda = (id: string) => { const m = o.orden === ORDEN ? null : /^e(\d+)(-l\d+)?$/.exec(id); if (!m) return id; const e = etapaNueva(Number(m[1])); return e ? `e${e}${m[2] ?? ""}` : ""; };
  if (Array.isArray(o.records)) for (const id of o.records.map((q) => (typeof q === "string" ? muda(q) : q))) if (typeof id === "string" && RECORD_IDS.includes(id) && !s.records.includes(id)) s.records.push(id);
  const lv = o.levels && typeof o.levels === "object" ? (o.levels as Record<string, unknown>) : {};
  const read = (key: string, legacy: boolean) => {
    const id = legacy ? levelId(1, LEGACY_IDS.indexOf(key) + 1) : muda(key);
    if (!levelPos(id)) return;
    const x = lv[key]; if (!x || typeof x !== "object") return;
    const y = x as Record<string, unknown>;
    const challenges = emptyChallenges();
    const ch = y.challenges && typeof y.challenges === "object" ? (y.challenges as Record<string, unknown>) : null;
    if (ch) {
      challenges.clears = typeof ch.clears === "number" && ch.clears >= 0 ? Math.floor(ch.clears) : 0;
      if (Array.isArray(ch.types)) for (const v of ch.types) if (isChallengeType(v) && !challenges.types.includes(v)) challenges.types.push(v);
    }
    const bt = typeof y.bestTime === "number" && Number.isFinite(y.bestTime) && y.bestTime > 0 ? y.bestTime : null;
    s.levels[id] = { done: y.done === true, challenges, bestTime: y.done === true ? bt : null, runs: typeof y.runs === "number" && y.runs >= 0 ? Math.floor(y.runs) : 0 };
  };
  for (const key of LEGACY_IDS) read(key, true);
  for (const key of Object.keys(lv)) if (!LEGACY_IDS.includes(key)) read(key, false);
  // Guardados de cuando había 5 niveles por etapa: el jefe era el 5. Su récord pasa al 10 y los intermedios quedan
  // superados sin desafíos, para que una etapa vencida siga vencida.
  if (o.per !== LEVELS_PER_STAGE) for (let e = 1; e <= STAGE_COUNT; e++) {
    const old = s.levels[levelId(e, 5)];
    if (!old?.done || s.levels[levelId(e, LEVELS_PER_STAGE)]?.done) continue;
    s.levels[levelId(e, LEVELS_PER_STAGE)] = old;
    for (let n = 5; n < LEVELS_PER_STAGE; n++) if (n === 5 || !s.levels[levelId(e, n)]?.done) s.levels[levelId(e, n)] = { done: true, challenges: emptyChallenges(), bestTime: null, runs: 0 };
  }
  // (un nivel completado sin el anterior completado no puede existir: se respeta lo hecho, no se quita progreso)
  return s;
}
