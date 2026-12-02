// Ajuste fino por COPIA de accesorio (tanda 4 de la auditoría del taller): cada accesorio guardado en el banco o
// montado en un arma lleva un parámetro `tune` de −1 a 1 en pasos de 0,25 (0 = neutro). Da una ventaja a cambio de
// una pega, siempre en porcentaje sobre la estadística ya calculada del arma. Este módulo es puro: solo el catálogo,
// el redondeo del valor y los mods de cada zona. La banda de poder se comprueba en accbank (maxTune).
import type { StatKey } from "./types";
import type { AccKind } from "./accbank";

/** Paso y tope del ajuste. */
export const TUNE_STEP = 0.25;
export const TUNE_MAX = 1;

/** Ajuste de una copia: número, recortado a [−1, 1] y redondeado a 0,25. Lo que no sea un número vale 0. */
export function cleanTune(v: unknown): number {
  const n = typeof v === "number" && Number.isFinite(v) ? v : 0;
  const clamped = Math.max(-TUNE_MAX, Math.min(TUNE_MAX, n));
  return Math.round(clamped / TUNE_STEP) * TUNE_STEP || 0; // (el `|| 0` evita el −0)
}

/** Filas del catálogo: miras, boca normal, choke de escopeta y posición del accesorio bajo el cañón. */
export type TuneRow = "optic" | "muzzle" | "choke" | "device";
/** Fila que se aplica a una zona (null = esa zona no tiene ajuste: la luz/módulo). El choke se reconoce por el id. */
export function tuneRow(kind: AccKind, id: string | null | undefined): TuneRow | null {
  if (!id || kind === "light") return null;
  if (kind === "optic") return "optic";
  if (kind === "muzzle") return id.startsWith("acc:choke-") || id.startsWith("acc:esc_") ? "choke" : "muzzle";
  return "device";
}

/** Efecto de cada fila por unidad de ajuste (t = 1): porcentaje sobre la estadística ya calculada del arma. */
export const TUNE_MODS: Record<TuneRow, Partial<Record<StatKey, number>>> = {
  optic: { manejo: 6, precision: -4 },   // más cerca del ojo: se maneja mejor, se apunta algo peor
  muzzle: { precision: 6, manejo: -5 },  // boca más cerrada: más precisión, más peso delante
  choke: { alcance: 8, dano: -4 },       // choke más cerrado: más alcance, menos daño por posta
  device: { precision: 5, manejo: -5 },  // posición adelantada: más control, más peso
};

/** Mods del ajuste ya multiplicados por `t` (vacío si esa zona no se ajusta o el ajuste es 0). */
export function tuneMods(kind: AccKind, id: string | null | undefined, tune: number): Partial<Record<StatKey, number>> {
  const row = tuneRow(kind, id), t = cleanTune(tune);
  const out: Partial<Record<StatKey, number>> = {};
  if (!row || !t) return out;
  for (const [k, v] of Object.entries(TUNE_MODS[row]) as [StatKey, number][]) out[k] = v * t;
  return out;
}
