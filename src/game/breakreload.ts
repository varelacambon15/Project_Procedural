// Recarga de escopeta basculante de dos cañones: plan de una basculada (fases, duración, cartuchos que entran y
// vainas que salen) y reglas de interrupción. Solo lógica (sin Three.js) para poder probarla con vitest.

/** Recámaras de una basculante: como mucho entran/salen dos cartuchos por apertura. */
export const BREAK_CHAMBERS = 2;

export interface BreakReloadPlan {
  /** Cartuchos que se cargan en esta recarga (1 o 2 según lo que falte y la capacidad). */
  rounds: number;
  /** Vainas que salen al abrir la recámara (una por hueco cargado). */
  ejected: number;
  /** Fases normalizadas (suman 1): tilt, open, eject, load × rounds, close, settle. */
  phases: [string, number][];
  /** Duración en segundos con la gestión (manejo) del arma. */
  duration: number;
}

/** ¿Disparar interrumpe la recarga basculante? Sí si queda un cartucho vivo en la otra recámara. */
export function breakReloadCancelsOnFire(ammo: number): boolean { return ammo > 0; }

/** Munición al cerrar la recarga: suma los cartuchos metidos sin pasarse de la capacidad del arma. */
export function breakReloadAmmo(capacity: number, ammo: number, rounds: number): number {
  return Math.min(Math.max(1, Math.floor(capacity)), Math.max(0, Math.floor(ammo)) + Math.max(0, Math.floor(rounds)));
}

/** Plan de una basculada; null si el arma ya está llena o hay otra acción en curso (no se reinicia ni se encadena). */
export function breakReloadPlan(capacity: number, ammo: number, manejo: number, blocked = false): BreakReloadPlan | null {
  if (blocked) return null;
  const cap = Math.max(1, Math.floor(capacity));
  const cur = Math.max(0, Math.min(cap, Math.floor(ammo)));
  if (cur >= cap) return null;
  const missing = cap - cur;
  const rounds = Math.min(BREAK_CHAMBERS, missing);
  const ph: [string, number][] = [["tilt", 0.5], ["open", 0.55], ["eject", 0.45], ...Array.from({ length: rounds }, () => ["load", 1] as [string, number]), ["close", 0.5], ["settle", 0.45]];
  const tot = ph.reduce((a, x) => a + x[1], 0);
  return {
    rounds, ejected: rounds,
    phases: ph.map(([id, w]) => [id, w / tot] as [string, number]),
    duration: (0.95 + 0.4 * rounds) * (1.35 - manejo / 200),
  };
}
