// Tiempos de la animación de muerte (datos puros, sin Three.js ni audio).
export const DEATH_DURATION = 3.2;
/** La desintegración recorre la mano entre estos dos instantes. */
export const DISSOLVE_START = 0.6, DISSOLVE_END = 2.45;
/** Altura local de la mano: punta de los dedos y final del antebrazo. */
export const HAND_TOP = 0.19, HAND_BOTTOM = -0.44;
/** Vida máxima de un fragmento: todos mueren antes de acabar la animación. */
export const PIXEL_LIFE = 0.7;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
export const smooth = (v: number) => { const k = clamp01(v); return k * k * (3 - 2 * k); };

/** Altura del frente de desintegración en el instante t (lo que queda por encima ya no existe). Acelera al final. */
export function deathCut(t: number): number {
  const k = clamp01((t - DISSOLVE_START) / (DISSOLVE_END - DISSOLVE_START));
  const e = Math.pow(k, 1.45); // empieza despacio: los dedos se ven deshacerse
  return HAND_TOP + 0.03 + (HAND_BOTTOM - 0.04 - (HAND_TOP + 0.03)) * e;
}

/** Subida de la mano con un pequeño rebote (0 abajo, 1 en su sitio). */
export function deathRise(t: number): number {
  const k = clamp01(t / 0.38) - 1;
  return 1 + 2.4 * k * k * k + 1.4 * k * k;
}
