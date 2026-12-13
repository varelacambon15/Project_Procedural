// Rachas de bajas (contenido 04/13, punto 36): encadenar bajas sin pausa da créditos en Supervivencia, Defensa de
// núcleo e Incursiones. Datos puros (sin three ni DOM): lo integra main.ts en el `onKill` común de las armas.
//
// Regla: cada baja vale dentro de una ventana de `STREAK_WINDOW` segundos desde la anterior; si se deja pasar más,
// la racha vuelve a cero. Los umbrales pagan una vez por racha (no se repiten hasta que se rompa).

export type StreakMode = "survival" | "defense" | "raid";

/** Segundos que se pueden dejar pasar entre dos bajas sin romper la racha. */
export const STREAK_WINDOW = 4;

export interface StreakTier {
  /** Bajas seguidas que hay que alcanzar. */
  n: number;
  /** Créditos base del umbral (se ajustan por modo). */
  credits: number;
}

/** Umbrales de la racha, en orden creciente. */
export const STREAK_TIERS: StreakTier[] = [
  { n: 5, credits: 25 },
  { n: 10, credits: 60 },
  { n: 15, credits: 110 },
  { n: 20, credits: 180 },
  { n: 30, credits: 300 },
];

/** Multiplicador de premio por modo (defensa de núcleo paga algo más: las bajas son más difíciles de encadenar). */
const MODE_SCALE: Record<StreakMode, number> = { survival: 1, defense: 1.2, raid: 1.1 };

export class StreakTracker {
  /** Bajas seguidas en la racha actual. */
  count = 0;
  /** Mejor racha del intento. */
  best = 0;
  /** Último instante (s) en que se anotó una baja. */
  private last = -Infinity;
  /** Último umbral pagado en esta racha (para no repetirlo si la racha sigue subiendo). */
  private paid = 0;

  /** Se rompe la racha (muerte, cambio de modo, fin de oleada, etc.). */
  reset() { this.count = 0; this.last = -Infinity; this.paid = 0; }

  /**
   * Anota una baja en el instante `now` (segundos del reloj de juego). Devuelve el umbral superado (con sus créditos)
   * o `null` si no toca premio. Si la pausa desde la baja anterior supera `STREAK_WINDOW`, la racha empieza de cero.
   */
  kill(now: number, mode: StreakMode = "survival"): StreakTier | null {
    if (now - this.last > STREAK_WINDOW) { this.count = 0; this.paid = 0; }
    this.last = now;
    this.count++;
    if (this.count > this.best) this.best = this.count;
    // (un umbral grande puede cruzarse con la misma baja si la racha venía de antes: se paga solo el que toca)
    let reward: StreakTier | null = null;
    for (const t of STREAK_TIERS) {
      if (this.count >= t.n && t.n > this.paid) reward = t;
    }
    if (!reward) return null;
    this.paid = reward.n;
    return { n: reward.n, credits: Math.round(reward.credits * MODE_SCALE[mode]) };
  }

  /** ¿Hay racha activa? (para HUD o avisos). */
  get active() { return this.count >= 2; }
  /** Bajas que faltan para el siguiente umbral (0 si ya no queda). */
  get toNext(): number {
    const next = STREAK_TIERS.find((t) => t.n > Math.max(this.count, this.paid));
    return next ? next.n - this.count : 0;
  }
}