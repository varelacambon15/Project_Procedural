// Guardia del bucle principal: una excepción en un fotograma no puede matar el bucle (el juego se quedaba congelado
// con la imagen quieta y sin más rastro que un error en la consola). Cada paso se ejecuta dentro de `run()`: si lanza,
// se registra en el registro de sesión y se sigue con el fotograma siguiente.
// La lógica no toca el DOM ni Three.js: el reloj y el registro se inyectan (así se prueba en Node).

export interface ErrorSink { error(msg: string): void }

/** Fraciones seguidas que se registran; después, una de cada LOOP_ERROR_EVERY. */
export const LOOP_ERROR_LIMIT = 5;
export const LOOP_ERROR_EVERY = 120;

const describe = (e: unknown) => {
  if (e instanceof Error) return e.stack || `${e.name}: ${e.message}`;
  return String(e);
};

export class LoopGuard {
  /** Fallos acumulados desde el arranque. */
  errors = 0;
  constructor(private readonly sink: ErrorSink, private readonly now: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now())) {}

  /** Ejecuta un paso. Nunca propaga la excepción: devuelve si salió bien y cuánto tardó (ms). */
  run(step: () => void): { ok: boolean; ms: number } {
    const t0 = this.now();
    try {
      step();
      return { ok: true, ms: this.now() - t0 };
    } catch (e) {
      this.errors++;
      if (this.errors <= LOOP_ERROR_LIMIT || this.errors % LOOP_ERROR_EVERY === 0) {
        this.sink.error(`bucle (fallo ${this.errors}): ${describe(e).slice(0, 240)}`);
      }
      return { ok: false, ms: this.now() - t0 };
    }
  }
}