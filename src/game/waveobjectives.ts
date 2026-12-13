// Objetivos secundarios de oleada (contenido 13/12, punto 36): cada oleada de Supervivencia desde la 2.ª propone un
// reto opcional que paga créditos extra. Datos puros (sin three ni DOM): lo integra main.ts con los avisos de oleada.
//
// Tipos:
//  - clean:   terminar la oleada sin recibir daño;
//  - head:    N bajas a la cabeza;
//  - quick:   acabar la oleada en menos de `time` segundos;
//  - noreload: terminar la oleada sin recargar.
// El objetivo nunca penaliza: si se falla, simplemente no paga.

export type ObjectiveKind = "clean" | "head" | "quick" | "noreload";

export interface ObjectiveDef {
  /** Texto corto de la condición (clave de i18n `wo.<kind>`). */
  key: ObjectiveKind;
  /** Bajas a la cabeza necesarias (solo `head`). */
  target?: number;
  /** Tiempo máximo en segundos (solo `quick`). */
  time?: number;
}

/** Créditos base por objetivo y extra por oleada. */
export const OBJECTIVE_BASE = 55;
export const OBJECTIVE_PER_WAVE = 6;

export const OBJECTIVE_DEFS: Record<ObjectiveKind, ObjectiveDef> = {
  clean: { key: "clean" },
  head: { key: "head" },
  quick: { key: "quick" },
  noreload: { key: "noreload" },
};

/** Una oleada con objetivo: desde la 2.ª (índice 1). */
export const OBJECTIVE_FROM_WAVE = 2;
/** A partir de esta oleada salen dos objetivos a la vez (uno más exigente). */
export const OBJECTIVE_DOUBLE_FROM = 6;

export class WaveObjective {
  /** Objetivo activo (null en la primera oleada o si no se sorteó). */
  kind: ObjectiveKind | null = null;
  /** Condición del objetivo activo. */
  def: ObjectiveDef | null = null;
  /** Bajas a la cabeza conseguidas (objetivo `head`). */
  progress = 0;
  /** El objetivo ya no se puede cumplir. */
  failed = false;
  /** Se cumplió al terminar la oleada. */
  done = false;
  /** Créditos que pagó el último `finish`. */
  credits = 0;
  /** Oleada a la que pertenece. */
  wave = 0;
  private started = 0;

  /** Prepara el objetivo de la oleada `wave` (1, 2, …). `rnd` permite tests deterministas. */
  begin(wave: number, now: number, rnd: () => number = Math.random) {
    this.wave = wave; this.kind = null; this.def = null; this.progress = 0; this.failed = false; this.done = false; this.credits = 0;
    this.started = now;
    if (wave < OBJECTIVE_FROM_WAVE) return;
    const pool: ObjectiveKind[] = ["clean", "head", "quick", "noreload"];
    const kind = pool[Math.floor(rnd() * pool.length) % pool.length];
    this.kind = kind;
    const extra = wave >= OBJECTIVE_DOUBLE_FROM ? 1 : 0; // (de la 6.ª en adelante, condiciones algo más duras)
    this.def = kind === "head" ? { key: kind, target: 3 + extra }
      : kind === "quick" ? { key: kind, time: Math.max(35, 70 - wave * 2) }
      : { key: kind };
  }

  /** El jugador ha recibido daño. */
  damage() { if (this.kind === "clean") this.failed = true; }
  /** El jugador ha recargado. */
  reload() { if (this.kind === "noreload") this.failed = true; }
  /** El jugador ha matado a alguien (con la información de si fue a la cabeza). */
  hit(head: boolean) { if (this.kind === "head" && head && !this.failed) this.progress++; }

  /** Cierra la oleada en `now`: devuelve los créditos ganados (0 si no hay objetivo o se falló). */
  finish(now: number): number {
    this.credits = 0;
    if (!this.kind || !this.def || this.failed) { this.done = false; return 0; }
    const seconds = Math.max(0, now - this.started);
    if (this.kind === "head") this.done = this.progress >= (this.def.target ?? 3);
    else if (this.kind === "quick") this.done = seconds <= (this.def.time ?? 70);
    else this.done = true;
    if (!this.done) return 0;
    this.credits = OBJECTIVE_BASE + OBJECTIVE_PER_WAVE * this.wave;
    return this.credits;
  }

  /** ¿Queda objetivo en juego? */
  get active() { return !!this.kind; }
}