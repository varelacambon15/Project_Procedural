// Retos con semilla (contenido 03/12, punto 1). Lógica pura, sin DOM (la usa main.ts; tests/challenges.test.ts).
//  - Reto diario: Supervivencia con la arena, el arma prestada y un modificador para todas las oleadas sacados de la
//    fecha (iguales para todos ese día). Puntuación = oleada × 100 + bajas. El primer intento terminado del día cobra
//    premio; los demás solo mejoran el récord.
//  - Cadena semanal: tres etapas en orden (oleada 8 en Supervivencia, planta 10 en SHAFT//, ganar una incursión) con
//    un arma épica y créditos al completarla. Se reinicia cada lunes.
import { periodKeys } from "./contracts";
import type { WaveModifier } from "./wavemods";

export const DAILY_WEAPONS = ["pistol", "revolver", "smg", "rifle", "shotgun", "sniper", "lmg"] as const;
export const DAILY_MODS: readonly WaveModifier[] = ["fast", "tough", "swarm", "noregen", "lethal"];
export interface Daily { day: string; arena: number; weapon: (typeof DAILY_WEAPONS)[number]; weaponSeed: number; mod: WaveModifier }

export type ChainKind = "wave" | "shaft" | "raid";
export const WEEK_CHAIN: readonly { kind: ChainKind; goal: number }[] = [{ kind: "wave", goal: 8 }, { kind: "shaft", goal: 10 }, { kind: "raid", goal: 1 }];
export const WEEK_PRIZE = { credits: 500, rarity: "epica" as const };

export interface ChallengeState {
  day: string; tries: number; best: number; paid: boolean;
  week: string; stage: number; weekPaid: boolean;
  /** Pozo diario (SHAFT//): intentos, récord y premio del día. */ pozo?: { tries: number; best: number; paid: boolean };
}

function hash(s: string) {
  let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}

/** El reto del día (determinista por la fecha local AAAA-MM-DD). */
export function dailyChallenge(day: string): Daily {
  const h = hash(`daily:${day}`), h2 = hash(`daily-w:${day}`), h3 = hash(`daily-m:${day}`);
  return { day, arena: h & 0x7fffffff, weapon: DAILY_WEAPONS[h2 % DAILY_WEAPONS.length], weaponSeed: (h2 >>> 3) % 1e9, mod: DAILY_MODS[h3 % DAILY_MODS.length] };
}

/** Estado al día: conserva el del día y la semana en curso y reinicia lo que ha cambiado. */
export function refreshChallenges(s: ChallengeState | null | undefined, now: Date): ChallengeState {
  const { day, week } = periodKeys(now);
  const d = s && s.day === day ? { day, tries: s.tries, best: s.best, paid: s.paid } : { day, tries: 0, best: 0, paid: false };
  const w = s && s.week === week ? { week, stage: s.stage, weekPaid: s.weekPaid } : { week, stage: 0, weekPaid: false };
  return { ...d, ...w, ...(s?.pozo && s.day === day ? { pozo: { ...s.pozo } } : {}) };
}

// ---------- Pozo diario (DISENO_SHAFT_TORRE.md §12): el mismo pozo y la misma arma prestada para todos ese día ----------
export const POZO_DIARIO = { /** Plantas (3 estratos): tras el jefe de la última se acaba. */ plantas: 15, planta: 100, purga: 50, /** Segundos de referencia por planta: lo que te sobra puntúa a un punto cada tres segundos. */ par: 150, credito: 25, base: 80, tope: 450 } as const;
export interface PozoDiario { day: string; seed: number; weapon: "pistol" | "revolver"; weaponSeed: number }
export function pozoDiario(day: string): PozoDiario { const h = hash(`pozo:${day}`), h2 = hash(`pozo-w:${day}`); return { day, seed: (h & 0x7fffffff) || 1, weapon: h2 % 3 ? "pistol" : "revolver", weaponSeed: (h2 >>> 3) % 1e9 }; }
export const pozoPuntos = (planta: number, segundos: number, purgas: number) => Math.max(0, planta) * POZO_DIARIO.planta + Math.max(0, purgas) * POZO_DIARIO.purga + Math.max(0, Math.round((Math.max(0, planta - 1) * POZO_DIARIO.par - segundos) / 3));
export const pozoCreditos = (planta: number) => Math.min(POZO_DIARIO.tope, POZO_DIARIO.base + POZO_DIARIO.credito * Math.max(0, planta));
/** Cierra un intento: récord y premio (solo el primero del día). */
export function acabaPozo(s: ChallengeState, planta: number, segundos: number, purgas: number): { score: number; record: boolean; credits: number } {
  const p = (s.pozo ??= { tries: 0, best: 0, paid: false }), score = pozoPuntos(planta, segundos, purgas), record = score > p.best; p.tries++; if (record) p.best = score; const credits = p.paid ? 0 : pozoCreditos(planta); p.paid = true; return { score, record, credits };
}

export const dailyScore = (wave: number, kills: number) => Math.max(0, wave) * 100 + Math.max(0, kills);
/** Créditos del primer intento: 80 + 30 por oleada alcanzada (tope 700). */
export const dailyCredits = (wave: number) => Math.min(700, 80 + 30 * Math.max(0, wave));

/** Cierra un intento del reto diario: récord y premio (solo el primero del día). */
export function finishDaily(s: ChallengeState, wave: number, kills: number): { score: number; record: boolean; credits: number } {
  const score = dailyScore(wave, kills), record = score > s.best;
  s.tries++; if (record) s.best = score;
  const credits = s.paid ? 0 : dailyCredits(wave); s.paid = true;
  return { score, record, credits };
}

/** Avanza la cadena semanal si el logro cumple la etapa en curso; devuelve si ha avanzado. */
export function chainEvent(s: ChallengeState, kind: ChainKind, value: number): boolean {
  const st = WEEK_CHAIN[s.stage]; if (!st || st.kind !== kind || value < st.goal) return false;
  s.stage++; return true;
}
export const chainDone = (s: ChallengeState) => s.stage >= WEEK_CHAIN.length;
/** Cobra el premio semanal una vez; true si toca entregarlo ahora. */
export function claimWeek(s: ChallengeState): boolean { if (!chainDone(s) || s.weekPaid) return false; s.weekPaid = true; return true; }

/** Lee el estado guardado (partidas desechables: lo que no cuadre se descarta). */
export function parseChallenges(raw: unknown): ChallengeState | undefined {
  if (!raw || typeof raw !== "object") return undefined;
  const r = raw as Record<string, unknown>, n = (v: unknown) => Math.max(0, Math.floor(Number(v) || 0));
  if (typeof r.day !== "string" || typeof r.week !== "string") return undefined;
  const p = r.pozo && typeof r.pozo === "object" ? r.pozo as Record<string, unknown> : null;
  return { ...(p ? { pozo: { tries: n(p.tries), best: n(p.best), paid: p.paid === true } } : {}), day: r.day, tries: n(r.tries), best: n(r.best), paid: r.paid === true, week: r.week, stage: Math.min(WEEK_CHAIN.length, n(r.stage)), weekPaid: r.weekPaid === true };
}
