// Modo Raid: partida con semilla e identidad, y misiones diarias (3) y semanales (2). Lógica PURA (sin three ni DOM).
//  - `rollRaid(seed)`: tema, salas, disposición, dificultad, 1–2 modificadores y un RASGO propio del tema (lo que hace
//    que cada incursión se sienta distinta, no solo números), con nombre ES/EN y recompensa propuesta. `raidRunOptions`
//    da las opciones de `generateRaid` para montar el mapa. `dailyRaid(día)` es la del día (igual para todos).
//  - Misiones: semilla por fecha local (`periodKeys` de contracts.ts). Condiciones medibles con señales del juego
//    (bajas, cabezas, élites, salas sin recargar, salas a contrarreloj, jefes, incursiones ganadas, bajas de un tipo).
//    Una diaria nunca pide lo mismo (tipo + sujeto) que una semanal de esa semana. Recompensas PROPUESTAS en créditos y
//    llaves de incursión: este módulo no toca la economía del hall (quien lo integre decide si pagarlas).
//  - Estado: progreso, cobro, expiración (medianoche local / lunes) y racha diaria (días seguidos con las 3 hechas).
import { periodKeys } from "./contracts";
import { RAID_THEMES, rng, type RaidOptions } from "./raidgen";
import { WAVE_MODIFIERS, type WaveModifier } from "./wavemods";
import type { RarityId } from "../weapons/types";

// ---------------- utilidades ----------------
function hash(s: string) {
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const pick = <T,>(r: () => number, xs: readonly T[]) => xs[Math.floor(r() * xs.length)];
function weighted<T>(r: () => number, xs: readonly { v: T; w: number }[]): T {
  let k = r() * xs.reduce((a, x) => a + x.w, 0);
  for (const x of xs) { k -= x.w; if (k <= 0) return x.v; }
  return xs[xs.length - 1].v;
}

// ---------------- partida Raid con identidad ----------------
export type RaidTrait = "apagon" | "torretas" | "enjambre" | "francos" | "blindados" | "contrarreloj" | "eco" | "botin";
/** Rasgo: una regla que da carácter a la partida (la aplica quien monta la incursión; aquí, datos). */
export const RAID_TRAITS: Record<RaidTrait, { es: string; en: string; /** Modificador que casa con el rasgo. */ mod?: WaveModifier }> = {
  apagon: { es: "Apagón: salas a media luz, emisivos al mínimo", en: "Blackout: dim rooms, low emissives" },
  torretas: { es: "Nido de torretas: más torretas y drones", en: "Turret nest: more turrets and drones" },
  enjambre: { es: "Enjambre: oleadas de pequeños", en: "Swarm: waves of small enemies", mod: "swarm" },
  francos: { es: "Francotiradores en lo alto", en: "Snipers up high" },
  blindados: { es: "Blindados: enemigos más duros", en: "Armored: tougher enemies", mod: "tough" },
  contrarreloj: { es: "Contrarreloj: más salas cronometradas", en: "Against the clock: more timed rooms", mod: "fast" },
  eco: { es: "Eco: sin regeneración", en: "Echo: no regeneration", mod: "noregen" },
  botin: { es: "Botín: una sala de botín extra y mejor rareza", en: "Loot run: extra loot room and better rarity" },
};
/** Rasgos con más peso en cada tema (identidad); el resto sale con peso 1. */
const THEME_TRAITS: Record<string, RaidTrait[]> = {
  datacore: ["apagon", "torretas"], foundry: ["blindados", "enjambre"], labyrinth: ["contrarreloj", "eco"], arena: ["enjambre", "francos"],
  biolab: ["eco", "apagon"], archive: ["francos", "botin"], reactor: ["blindados", "contrarreloj"], skyline: ["francos", "torretas"],
  nexus: ["botin", "eco"], citadel: ["blindados", "francos"],
};
const NAME_A: Record<string, [string, string][]> = { // [es, en]
  datacore: [["Núcleo", "Core"], ["Caché", "Cache"], ["Bus", "Bus"]], foundry: [["Crisol", "Crucible"], ["Escoria", "Slag"], ["Yunque", "Anvil"]],
  labyrinth: [["Dédalo", "Maze"], ["Recodo", "Bend"], ["Pasaje", "Passage"]], arena: [["Ruedo", "Ring"], ["Foso", "Pit"], ["Coliseo", "Colosseum"]],
  biolab: [["Cepa", "Strain"], ["Cultivo", "Culture"], ["Probeta", "Vial"]], archive: [["Legajo", "Dossier"], ["Índice", "Index"], ["Estante", "Stack"]],
  reactor: [["Fisión", "Fission"], ["Barra", "Rod"], ["Turbina", "Turbine"]], skyline: [["Azotea", "Rooftop"], ["Antena", "Antenna"], ["Cornisa", "Ledge"]],
  nexus: [["Nodo", "Node"], ["Enlace", "Link"], ["Cruce", "Junction"]], citadel: [["Bastión", "Bastion"], ["Muralla", "Rampart"], ["Torre", "Keep"]],
};
const NAME_B: [string, string][] = [["Rojo", "Red"], ["Mudo", "Silent"], ["Roto", "Broken"], ["Hondo", "Deep"], ["Frío", "Cold"], ["Ciego", "Blind"], ["Vivo", "Live"], ["Hueco", "Hollow"]];

export interface RaidRun {
  seed: number; theme: string; rooms: number; layout: NonNullable<RaidOptions["layout"]>; difficulty: 0 | 1 | 2;
  mods: WaveModifier[]; trait: RaidTrait; name: { es: string; en: string };
  /** Recompensa PROPUESTA al ganar (créditos y rareza del botín final). */ reward: { credits: number; rarity: RarityId };
}
const LAYOUTS: readonly NonNullable<RaidOptions["layout"]>[] = ["chain", "chain", "linear", "patio", "open", "zigzag", "spiral"];

/** Partida Raid de una semilla: misma semilla → misma partida. */
export function rollRaid(seed: number): RaidRun {
  const r = rng(hash(`raid:${seed}`));
  const theme = pick(r, RAID_THEMES).id;
  const trait = weighted(r, (Object.keys(RAID_TRAITS) as RaidTrait[]).map((v) => ({ v, w: THEME_TRAITS[theme]?.includes(v) ? 4 : 1 })));
  const difficulty = weighted(r, [{ v: 0 as const, w: 4 }, { v: 1 as const, w: 3 }, { v: 2 as const, w: 2 }]);
  const rooms = 4 + Math.floor(r() * 3) + difficulty; // 4–8
  const layout = pick(r, LAYOUTS);
  const mods: WaveModifier[] = [];
  const traitMod = RAID_TRAITS[trait].mod; if (traitMod) mods.push(traitMod);
  if (difficulty > 0 && r() < 0.5) { const m = pick(r, (Object.keys(WAVE_MODIFIERS) as WaveModifier[]).filter((x) => !mods.includes(x))); mods.push(m); }
  const a = pick(r, NAME_A[theme] ?? [["Sector", "Sector"]]), b = pick(r, NAME_B);
  const modReward = mods.reduce((k, m) => k * WAVE_MODIFIERS[m].reward, 1);
  const credits = Math.round((120 + rooms * 35 + difficulty * 90) * modReward);
  const rarity: RarityId = trait === "botin" || difficulty === 2 ? "epica" : difficulty === 1 ? "rara" : "poco";
  return { seed, theme, rooms, layout, difficulty, mods, trait, name: { es: `${a[0]} ${b[0]}`, en: `${b[1]} ${a[1]}` }, reward: { credits, rarity } };
}
/** Opciones de `generateRaid` para montar el mapa de esta partida. */
export const raidRunOptions = (run: RaidRun): RaidOptions => ({ rooms: run.rooms, difficulty: run.difficulty, theme: run.theme, layout: run.layout, horde: run.trait === "enjambre" });
/** Incursión del día (igual para todos ese día). */
export const dailyRaid = (day: string) => rollRaid(hash(`raid-day:${day}`));

// ---------------- misiones ----------------
export type MissionKind = "kills" | "headshots" | "elites" | "noReloadRooms" | "timedRooms" | "bosses" | "raidsWon" | "kindKills";
/** Enemigos que pueden pedirse por tipo: TODOS salen en la tabla de `roomEnemies` (raidgen.ts). */
export const MISSION_KIND_SUBJECTS = ["drone", "spider", "roller", "turret", "cybergrenadier", "sniper", "medic", "glitch", "cybershotgun", "guardian"] as const;
export type MissionSubject = (typeof MISSION_KIND_SUBJECTS)[number];
/**
 * Cuota de cada tipo en la tabla de `roomEnemies` (raidgen.ts) y bajas por incursión media (medido: ~35 con el
 * generador). La meta de «abate N de X» sale de aquí: pedir 11 torretas cuando salen ~1,7 por incursión no es una
 * diaria. (caster, 2 %, queda fuera: demasiado raro para pedirlo.)
 */
export const SUBJECT_SHARE: Record<MissionSubject, number> = { drone: 0.10, spider: 0.08, roller: 0.07, turret: 0.05, cybergrenadier: 0.05, sniper: 0.03, medic: 0.03, glitch: 0.03, cybershotgun: 0.05, guardian: 0.04 };
export const KILLS_PER_RAID = 30;
/** Incursiones medias que pide una misión de «abate N de X»: [mín, máx] por periodo. */
const KIND_RAIDS = { daily: [1.2, 2.5], weekly: [7, 12] } as const;
/** Cuentan como «élite» (la tabla de raidgen y las variantes que lo sustituyen en elitevariants.ts). */
export const ELITE_KINDS = ["cyberelite", "cybercaptain"] as const;

export interface Mission {
  id: string; period: "daily" | "weekly"; kind: MissionKind; subject?: MissionSubject; goal: number;
  /** Recompensa PROPUESTA (no se paga desde aquí). */ reward: { credits: number; raidKeys: number };
}
/** Objetivos por tipo: [diaria, semanal] (rango mín–máx); la semilla elige dentro. */
const GOALS: Record<MissionKind, { daily: [number, number]; weekly: [number, number]; credits: [number, number] }> = {
  kills: { daily: [40, 80], weekly: [250, 400], credits: [60, 350] },
  headshots: { daily: [10, 20], weekly: [60, 100], credits: [70, 380] },
  elites: { daily: [1, 2], weekly: [5, 8], credits: [90, 420] },
  noReloadRooms: { daily: [2, 3], weekly: [10, 15], credits: [80, 400] },
  timedRooms: { daily: [1, 2], weekly: [6, 10], credits: [80, 380] },
  bosses: { daily: [1, 1], weekly: [3, 5], credits: [100, 450] },
  raidsWon: { daily: [1, 2], weekly: [4, 6], credits: [100, 500] },
  kindKills: { daily: [6, 12], weekly: [30, 50], credits: [60, 340] },
};
export const MISSION_KINDS = Object.keys(GOALS) as MissionKind[];
/** Topes de esfuerzo: una diaria tiene que caber en ~3 incursiones y una semanal en ~15 (se comprueba en los tests). */
export const EFFORT_CAP = { daily: 3, weekly: 15 } as const;

const key = (m: Pick<Mission, "kind" | "subject">) => `${m.kind}:${m.subject ?? ""}`;

function rollMission(r: () => number, period: Mission["period"], kind: MissionKind, subject: MissionSubject | undefined, idx: number, periodKey: string): Mission {
  const g = GOALS[kind], [lo, hi] = g[period];
  const u = r();
  const goal = kind === "kindKills" && subject
    ? Math.max(2, Math.floor(SUBJECT_SHARE[subject] * KILLS_PER_RAID * (KIND_RAIDS[period][0] + u * (KIND_RAIDS[period][1] - KIND_RAIDS[period][0]))))
    : lo + Math.floor(u * (hi - lo + 1));
  const [cLo, cHi] = g.credits, t = kind === "kindKills" ? u : hi === lo ? 0.5 : (goal - lo) / (hi - lo);
  const credits = Math.round((period === "daily" ? cLo + (cLo * 0.6) * t : cHi * (0.85 + 0.3 * t)) / 5) * 5;
  return { id: `${period}:${periodKey}:${idx}`, period, kind, subject, goal, reward: { credits, raidKeys: period === "weekly" ? 1 : 0 } };
}
function drawSet(seedStr: string, period: Mission["period"], n: number, periodKey: string, forbid: Set<string>): Mission[] {
  const r = rng(hash(seedStr)); const out: Mission[] = []; const usedKinds = new Set<MissionKind>();
  for (let guard = 0; out.length < n && guard < 200; guard++) {
    const kind = pick(r, MISSION_KINDS);
    if (usedKinds.has(kind) && kind !== "kindKills") continue; // (dos de «abatir tipo X» pueden convivir si X cambia)
    const subject = kind === "kindKills" ? pick(r, MISSION_KIND_SUBJECTS) : undefined;
    const k = key({ kind, subject });
    if (forbid.has(k) || out.some((m) => key(m) === k)) continue;
    // («bosses» y «raidsWon» miden casi lo mismo: no juntos en el mismo set)
    if ((kind === "bosses" && usedKinds.has("raidsWon")) || (kind === "raidsWon" && usedKinds.has("bosses"))) continue;
    usedKinds.add(kind); out.push(rollMission(r, period, kind, subject, out.length, periodKey));
  }
  return out;
}
/** Las 2 semanales de la semana (clave = lunes AAAA-MM-DD). */
export const weeklyMissions = (week: string): Mission[] => drawSet(`raid-week:${week}`, "weekly", 2, week, new Set());
const setKey = (ms: readonly Mission[]) => ms.map(key).sort().join("|");
const dailyCandidates = (day: string, week: string, n: number) => {
  const forbid = new Set(weeklyMissions(week).map(key));
  return Array.from({ length: n }, (_, k) => drawSet(`raid-day:${day}${k ? `#${k}` : ""}`, "daily", 3, day, forbid));
};
/**
 * Las 3 diarias del día: nunca piden lo mismo (tipo + sujeto) que una semanal de su semana, y el set no repite el de
 * ayer. (Sin recursión: el de ayer es uno de sus 4 primeros candidatos, así que se elige el primer candidato de hoy
 * distinto de todos ellos.)
 */
export function dailyMissions(day: string, week: string): Mission[] {
  const [y, m, d] = day.split("-").map(Number), prev = periodKeys(new Date(y, m - 1, d - 1));
  const yesterday = new Set(dailyCandidates(prev.day, prev.week, 4).map(setKey));
  const mine = dailyCandidates(day, week, 8);
  return mine.find((c) => !yesterday.has(setKey(c))) ?? mine[0];
}
/** Misiones vigentes en un momento (hora local). */
export function missionsAt(now: Date): { day: string; week: string; daily: Mission[]; weekly: Mission[] } {
  const { day, week } = periodKeys(now);
  return { day, week, daily: dailyMissions(day, week), weekly: weeklyMissions(week) };
}
/** Caducidad: la diaria a la medianoche local siguiente; la semanal el lunes siguiente a las 00:00. */
export function expiresAt(m: Mission, now: Date): Date {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  if (m.period === "daily") { d.setDate(d.getDate() + 1); return d; }
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7) + 7); return d;
}

// ---------------- textos ES/EN ----------------
const SUBJECT_NAME: Record<MissionSubject, [string, string]> = {
  drone: ["drones", "drones"], spider: ["arañas", "spiders"], roller: ["rodadores", "rollers"], turret: ["torretas", "turrets"],
  cybergrenadier: ["cibergranaderos", "cyber grenadiers"], sniper: ["francotiradores", "snipers"], medic: ["médicos", "medics"], glitch: ["glitches", "glitches"], cybershotgun: ["cibersoldados CQC", "CQC soldiers"],
  guardian: ["guardianes", "guardians"],
};
const TEXT: Record<MissionKind, [string, string]> = {
  kills: ["Abate {n} enemigos en incursiones", "Kill {n} enemies in raids"],
  headshots: ["{n} bajas a la cabeza en incursiones", "Get {n} headshot kills in raids"],
  elites: ["Abate {n} élites en incursiones", "Kill {n} elites in raids"],
  noReloadRooms: ["Limpia {n} salas sin recargar", "Clear {n} rooms without reloading"],
  timedRooms: ["Supera {n} salas a contrarreloj", "Beat {n} timed rooms"],
  bosses: ["Vence a {n} jefes de incursión", "Defeat {n} raid bosses"],
  raidsWon: ["Gana {n} incursiones", "Win {n} raids"],
  kindKills: ["Abate {n} {s}", "Kill {n} {s}"],
};
/** Texto de la misión en el idioma pedido (el set de misiones no depende del idioma). */
export function missionText(m: Mission, lang: "es" | "en"): string {
  const i = lang === "es" ? 0 : 1;
  return TEXT[m.kind][i].replace("{n}", String(m.goal)).replace("{s}", m.subject ? SUBJECT_NAME[m.subject][i] : "");
}

// ---------------- progreso, cobro y racha ----------------
/** Señales de una incursión (o de una sala) que hacen avanzar las misiones. */
export interface RaidSignal {
  kills?: number; headshots?: number; elites?: number; noReloadRooms?: number; timedRooms?: number; bosses?: number; raidsWon?: number;
  /** Bajas por tipo de enemigo (id de KINDS). */ byKind?: Partial<Record<string, number>>;
}
export interface MissionState {
  day: string; week: string;
  progress: Record<string, number>; claimed: string[];
  /** Días seguidos con las 3 diarias hechas y último día que contó. */ streak: number; streakDay: string | null;
}
export const newMissionState = (now: Date): MissionState => { const { day, week } = periodKeys(now); return { day, week, progress: {}, claimed: [], streak: 0, streakDay: null }; };

const prevDay = (day: string) => { const [y, m, d] = day.split("-").map(Number); const x = new Date(y, m - 1, d - 1); return periodKeys(x).day; };

/** Al día: lo que ha caducado se borra; la racha se rompe si ayer no se completaron las 3 diarias. */
export function refreshMissions(s: MissionState, now: Date): MissionState {
  const { day, week } = periodKeys(now);
  const keep = (id: string) => id.startsWith(`daily:${day}:`) || id.startsWith(`weekly:${week}:`);
  const progress = Object.fromEntries(Object.entries(s.progress).filter(([id]) => keep(id)));
  const claimed = s.claimed.filter(keep);
  const streak = s.streakDay === day || s.streakDay === prevDay(day) ? s.streak : 0;
  return { day, week, progress, claimed, streak, streakDay: streak ? s.streakDay : null };
}

const amount = (m: Mission, sg: RaidSignal): number => m.kind === "kindKills" ? (sg.byKind?.[m.subject!] ?? 0) : (sg[m.kind] ?? 0);

/** Aplica una señal: avanza las misiones vigentes (sin pasarse del objetivo). Devuelve las que se acaban de completar. */
export function applySignal(s: MissionState, sg: RaidSignal): Mission[] {
  const all = [...dailyMissions(s.day, s.week), ...weeklyMissions(s.week)], done: Mission[] = [];
  for (const m of all) {
    const before = s.progress[m.id] ?? 0; if (before >= m.goal) continue;
    const after = Math.min(m.goal, before + Math.max(0, amount(m, sg)));
    s.progress[m.id] = after; if (after >= m.goal) done.push(m);
  }
  // Racha: el día que se completan las 3 diarias
  const daily = dailyMissions(s.day, s.week);
  if (s.streakDay !== s.day && daily.every((m) => (s.progress[m.id] ?? 0) >= m.goal)) { s.streak = s.streakDay === prevDay(s.day) ? s.streak + 1 : 1; s.streakDay = s.day; }
  return done;
}
/** Cobra una misión hecha (una sola vez). Devuelve la recompensa propuesta o null. */
export function claimMission(s: MissionState, id: string): Mission["reward"] | null {
  const m = [...dailyMissions(s.day, s.week), ...weeklyMissions(s.week)].find((x) => x.id === id);
  if (!m || s.claimed.includes(id) || (s.progress[id] ?? 0) < m.goal) return null;
  s.claimed.push(id); return m.reward;
}
/** Bonificación PROPUESTA por racha (créditos extra al completar las 3 del día): +10 % por día, tope +50 %. */
export const streakBonus = (streak: number) => Math.min(0.5, 0.1 * Math.max(0, streak - 1));
