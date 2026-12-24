// Cacería del clon: lógica PURO del "mantener para hackear" los terminales y del relleno de la extracción
// (sin three ni DOM; la usa clonehunt.ts y la prueba tests/huntterm.test.ts).
//
// Antes, el terminal se activaba solo con meterte en el anillo 1,5 s; ahora hay que MANTENER la tecla de usar
// mientras estás dentro, como un ordenador que tú pirateas. Sueltas un instante: no se reinicia del todo,
// se desconecta poco a poco (fuga). Sales del anillo: se apaga.
export type TermPhase = "free" | "hacking" | "done";
/** Qué pinta el HUD: un terminal (hack) o la baliza de extracción; con su fase y su relleno 0..1. */
export interface HuntUi { kind: "hack" | "extract"; phase: TermPhase; frac: number; }

/** Fuga (× dt) al soltar la tecla dentro del anillo: soltar un momento no te borra todo el progreso. */
export const TERM = { leak: 0.5 } as const;

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);

/**
 * Avanza el progreso (en segundos) de un "mantener para hackear".
 *  - fuera del anillo (`!inside`): se apaga a 0.
 *  - dentro y manteniendo la tecla: sube hasta `hold`.
 *  - dentro sin mantener: baja a velocidad `leak`× (nunca por debajo de 0).
 * Devuelve el nuevo progreso acotado a 0..hold. Puro: no sabe nada de three.
 */
export function holdProgress(t: number, inside: boolean, held: boolean, dt: number, hold: number, leak = TERM.leak): number {
  if (!inside) return 0;
  if (held) return Math.min(hold, t + dt);
  return Math.min(hold, Math.max(0, t - dt * leak));
}

/** Fase del terminal según su progreso: completado al llegar a `hold`, hackeando si algo, libre si nada. */
export function termPhase(t: number, hold: number): TermPhase {
  if (t >= hold) return "done";
  return t > 0 ? "hacking" : "free";
}

/** Fracción 0..1 del anillo de progreso del HUD. */
export function holdFraction(t: number, hold: number): number { return clamp01(t / hold); }

/**
 * Relleno de la extracción: basta con estar dentro del anillo (sin tecla). Sube hasta `hold`, fuera se resetea.
 * (Espera, no "mantén": aquí quedarse en el círculo basta, pero lo mostramos igual de visible.)
 */
export function extractProgress(t: number, inside: boolean, dt: number, hold: number): number {
  return inside ? Math.min(hold, t + dt) : 0;
}
