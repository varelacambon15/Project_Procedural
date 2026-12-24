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

/** Caída con peso (acelera) y rebote corto al tocar: 0 antes de `a`, 1 desde `b`, con un botecito de `r` que se apaga. */
const cae = (t: number, a: number, b: number, r: number) => { if (t <= a) return 0; if (t < b) { const k = (t - a) / (b - a); return k * k; } const u = t - b; return 1 - r * Math.exp(-u * 9) * Math.abs(Math.sin(u * 15)); };
/**
 * El cuerpo al morir, visto desde los ojos: sacudida del impacto, un tambaleo mientras las manos se deshacen, rodillas al
 * suelo (1,5 s) y vuelco de lado hasta quedar tendido (2,3–2,75 s). Cabeceo y alabeo en radianes; `drop`, metros que bajan los ojos.
 */
export function deathFall(t: number): { pitch: number; roll: number; drop: number } {
  const hit = Math.exp(-t * 7) * Math.sin(Math.min(t, 0.45) * 7) * 1.9, sway = smooth((t - 0.5) / 0.8) * (1 - smooth((t - 2.1) / 0.4)), knees = cae(t, 1.45, 1.78, 0.1), side = cae(t, 2.2, 2.68, 0.07);
  return {
    pitch: 0.1 * hit + 0.018 * Math.sin(t * 3.1) * sway - 0.12 * knees + 0.05 * side, roll: -0.075 * hit + 0.028 * Math.sin(t * 2.3 + 0.6) * sway - 0.05 * knees + 0.98 * side,
    drop: 0.05 * hit + 0.62 * knees + 0.68 * side,
  };
}
