// Hall que reacciona (★4, 24/12): datos puros del resumen que el hall muestra y comenta.
// Sin three ni DOM y sin estado de partida: el cableado (quién rellena esto) va como Petición
// en docs/hall-que-reacciona-informe.md. El tablón de récords de la sala de mando (world.ts)
// no se duplica: aquí solo van los trofeos físicos y el marcador del panel del hall.
import { STAGES } from "./campaign";

/** Récords del jugador (los mismos cuatro que guarda `inv.records`). */
export interface HallRecords { survival: number; defense: number; shaft: number; gallery: number }
/** Última partida terminada, tal como la comentará el asistente. `mode` es el id de modo
 *  en uso en main.ts (`raid`, `campaign`, `hunt`, `hack`, `survival`, …); si no se conoce,
 *  el bot lo dice tal cual. */
export interface LastRunSummary { mode: string; won: boolean; kills: number; credits: number; recordBroken: boolean }
/** Resumen completo que consume el panel del hall (`setHallSummary`) y el asistente. */
export interface HallSummary {
  /** Etapas (`e1`..`e10`) cuyo jefe ya cayó: se encienden sus trofeos. */
  bosses: ReadonlySet<string>;
  records: HallRecords;
  lastRun: LastRunSummary | null;
}
/** Constructor puro del resumen que consumen `setHallSummary`/`commentLastRun`: copia los jefes
 *  poseídos, y sanea récords y última partida. Sin estado global (hall-cableado lo rellena main). */
export function buildHallSummary(bosses: Iterable<string>, records: Partial<HallRecords> | undefined, lastRun: Partial<LastRunSummary> | null): HallSummary {
  return { bosses: new Set(bosses), records: sanitiseRecords(records), lastRun: sanitiseLastRun(lastRun) };
}
/** Resumen vacío (todo apagado): el estado por defecto de la vitrina/panel antes de cablear. */
export function emptyHallSummary(): HallSummary {
  return { bosses: new Set<string>(), records: { survival: 0, defense: 0, shaft: 0, gallery: 0 }, lastRun: null };
}

/** Trofeo de jefe por etapa: `stage` y `boss` son los ids reales de `campaign.json`
 *  (vía `STAGES` en campaign.ts), nunca inventados. */
interface BossTrophy { stage: string; boss: string; theme: string }
export const BOSS_TROPHIES: readonly BossTrophy[] = STAGES.map((s) => ({ stage: s.id, boss: s.boss, theme: s.theme }));
export const TROPHY_STAGE_IDS: readonly string[] = BOSS_TROPHIES.map((t) => t.stage);

/** Estado de cada trofeo en orden de etapa: poseído si su etapa está en `bosses`. */
export function trophyState(bosses: ReadonlySet<string>): (BossTrophy & { owned: boolean })[] {
  return BOSS_TROPHIES.map((t) => ({ ...t, owned: bosses.has(t.stage) }));
}
/** Solo los trofeos encendidos, en orden de etapa. */
export function visibleTrophies(bosses: ReadonlySet<string>): BossTrophy[] {
  return BOSS_TROPHIES.filter((t) => bosses.has(t.stage));
}

/** Números seguros para pintar récords: enteros ≥ 0 (lo demás, 0). */
export function sanitiseRecords(r: Partial<HallRecords> | undefined): HallRecords {
  const n = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  return { survival: n(r?.survival), defense: n(r?.defense), shaft: n(r?.shaft), gallery: n(r?.gallery) };
}
/** Valor del marcador: «—» si no hay marca. */
export function formatRecord(v: number): string {
  return typeof v === "number" && Number.isFinite(v) && v > 0 ? String(Math.floor(v)) : "—";
}

/** Última partida saneada (entero ≥ 0 en bajas/créditos), o null si no hay resumen. */
export function sanitiseLastRun(r: Partial<LastRunSummary> | null | undefined): LastRunSummary | null {
  if (!r || typeof r.mode !== "string" || !r.mode) return null;
  const n = (v: number | undefined) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  return { mode: r.mode, won: !!r.won, kills: n(r.kills), credits: n(r.credits), recordBroken: !!r.recordBroken };
}
type LastRunEvent = "lastRunWon" | "lastRunLost";
/** Evento del bot según el resultado. */
export function lastRunEvent(r: LastRunSummary): LastRunEvent {
  return r.won ? "lastRunWon" : "lastRunLost";
}
/** Ánimo del comentario: victoria con récord = satisfecho; derrota con récord, sorprendido. */
export function lastRunMood(r: LastRunSummary): "excited" | "sad" | "smug" | "surprised" {
  return r.won ? (r.recordBroken ? "smug" : "excited") : r.recordBroken ? "surprised" : "sad";
}
/** Clave i18n del nombre del modo, o null si el bot debe decir el id tal cual. */
const LAST_RUN_MODE_KEYS: Readonly<Record<string, string>> = {
  raid: "bot.mode.raid", edificio: "bot.mode.edificio", campaign: "bot.mode.campaign", hunt: "bot.mode.hunt", hack: "bot.mode.hack",
  survival: "bot.mode.survival", defense: "bot.mode.defense", shaft: "bot.mode.shaft", gallery: "bot.mode.gallery",
};
export function lastRunModeKey(mode: string): string | null {
  return LAST_RUN_MODE_KEYS[mode] ?? null;
}
/** Huella del resumen: el bot no comenta dos veces la misma partida. */
export function lastRunSignature(r: LastRunSummary): string {
  return `${r.mode}|${r.won ? 1 : 0}|${r.kills}|${r.credits}|${r.recordBroken ? 1 : 0}`;
}
