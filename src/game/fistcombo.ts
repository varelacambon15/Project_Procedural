// Combo de puños: izquierda, derecha y remate. La lógica vive aquí, sin Three.js, para poder probar sin navegador
// la ventana de encadenado, el daño creciente y el empuje del remate.

/** Ventana de encadenado (s) que se abre al terminar cada golpe. Pasada esa ventana, el combo vuelve al primer golpe. */
export const FIST_COMBO_WINDOW = 0.5;
/** Daño relativo por golpe: izquierda (1), derecha (1) y remate (1,6). */
export const FIST_COMBO_DAMAGE = [1, 1, 1.6] as const;
/** Empuje por golpe (m/s): los dos primeros apartan poco; el remate empuja de verdad. */
export const FIST_COMBO_PUSH = [0.5, 0.5, 1.4] as const;

export type FistStep = 1 | 2 | 3;

/** Estado del combo: qué golpe toca, ventana abierta y reinicio al agotarse. */
export class FistCombo {
  /** 0 = sin combo en curso; 1..3 = último golpe encadenado. */
  step = 0;
  /** Tiempo restante de la ventana de encadenado (0 = cerrada). */
  window = 0;

  /** Avanza la ventana. Se llama solo cuando no hay un golpe en curso. */
  update(dt: number) {
    if (this.window <= 0) return;
    this.window = Math.max(0, this.window - dt);
    if (this.window === 0) this.step = 0;
  }

  /** Pulsa el puño. `finisher` fuerza el remate (esprint). Devuelve el golpe que toca. */
  press(finisher = false): FistStep {
    this.step = finisher ? 3 : this.step >= 3 || this.window <= 0 ? 1 : this.step + 1;
    this.window = 0;
    return this.step as FistStep;
  }

  /** Abre la ventana de encadenado al terminar el golpe. */
  openWindow() {
    this.window = FIST_COMBO_WINDOW;
  }

  reset() {
    this.step = 0;
    this.window = 0;
  }
}

/** Daño del golpe para un daño base (el del primer puñetazo). */
export function fistDamage(base: number, step: number): number {
  return base * (FIST_COMBO_DAMAGE[step - 1] ?? 1);
}

/** Empuje del golpe (remate incluido). */
export function fistPush(step: number): number {
  return FIST_COMBO_PUSH[step - 1] ?? FIST_COMBO_PUSH[0];
}
