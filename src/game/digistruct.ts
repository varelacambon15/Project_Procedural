/**
 * Recarga «digistruct» de la legendaria Throwaway (estilo Tediore; encargo E14).
 * El jugador lanza el arma y otra nueva se construye en su mano. Aquí solo hay tiempos y fases,
 * sin Three.js: `gun.ts` las pinta (aparta el arma, la lanza y levanta la nueva con un plano de recorte).
 */

export const DIGI = {
  /** Preparación del lanzamiento (s): el arma se adelanta un instante antes de salir volando. */
  windup: 0.16,
  /** Mínimo de mano vacía entre el lanzamiento y la construcción (s). */
  gone: 0.12,
  /** Construcción del arma nueva (s); el encargo pide 0,4-0,6. */
  build: 0.5,
} as const;

/** Reparto del tiempo total (s): en `throwAt` sale el arma y en `backAt` empieza a construirse la nueva. */
export interface DigiPlan { total: number; throwAt: number; backAt: number }

/** windup = arma aún en mano; gone = sin arma; build = construyéndose el arma nueva. */
export type DigiPhase = "windup" | "gone" | "build";

export interface DigiState {
  phase: DigiPhase;
  /** Preparación del lanzamiento, 0..1 (solo en «windup»). */
  windup: number;
  /** Cuánto se ha apartado la mano de su sitio: 0 = en cuadro, 1 = fuera de cuadro. */
  away: number;
  /** Construcción del arma nueva, 0..1 (solo en «build»). */
  build: number;
}

/** El plan nunca dura menos que preparación + mano vacía + construcción, aunque la recarga del arma sea más corta. */
export function digiPlan(reloadSeconds: number): DigiPlan {
  const total = Math.max(reloadSeconds, DIGI.windup + DIGI.gone + DIGI.build);
  return { total, throwAt: DIGI.windup, backAt: total - DIGI.build };
}

const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => x * x * (3 - 2 * x);

/** Fase en el segundo `t` del plan. La mano baja en `DIGI.gone` tras soltar el arma y sube durante el primer 55 % de la construcción. */
export function digiState(plan: DigiPlan, t: number): DigiState {
  if (t < plan.throwAt) return { phase: "windup", windup: clamp01(t / plan.throwAt), away: 0, build: 0 };
  if (t < plan.backAt) return { phase: "gone", windup: 1, away: smooth(clamp01((t - plan.throwAt) / DIGI.gone)), build: 0 };
  const build = clamp01((t - plan.backAt) / DIGI.build);
  return { phase: "build", windup: 1, away: 1 - smooth(clamp01(build / 0.55)), build };
}

/** Adelanto del arma (m) durante la preparación del lanzamiento: quieto el primer 30 % y luego empuja hacia delante. */
export const digiPush = (windup: number) => 0.06 * smooth(clamp01((windup - 0.3) / 0.7));
