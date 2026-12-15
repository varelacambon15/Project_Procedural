// Vigilancia del contexto WebGL: si el driver lo pierde (GPU reiniciada, sin memoria o driver colgado), la pantalla se
// queda quieta sin ningún error de JavaScript y el juego parece congelado. Aquí se avisa al jugador, se deja que el
// navegador restaure el contexto y, si no vuelve en GPU_STUCK_MS, se pide la recarga (el progreso se guarda solo).
// La lógica no toca el DOM: los avisos, el temporizador y el reloj se inyectan (así se prueba en Node).

export const GPU_STUCK_MS = 8000;

export interface GpuHooks {
  /** Se ha perdido el contexto. */
  onLost(): void;
  /** El contexto ha vuelto (o no estaba perdido). */
  onRestored(): void;
  /** Sigue perdido tras `ms`: avisar y ofrecer/ejecutar la recarga. */
  onStuck(ms: number): void;
}

interface Timers {
  set(fn: () => void, ms: number): number;
  clear(id: number): void;
}

const browserTimers: Timers = {
  set: (fn, ms) => globalThis.setTimeout(fn, ms) as unknown as number,
  clear: (id) => globalThis.clearTimeout(id),
};

export class GpuWatch {
  private timer: number | null = null;
  private lostAt: number | null = null;
  private stuckSent = false;
  /** Recargas ya pedidas (solo cuenta la primera). */
  reloads = 0;

  constructor(
    private readonly hooks: GpuHooks,
    private readonly stuckMs = GPU_STUCK_MS,
    private readonly timers: Timers = browserTimers,
    private readonly now: () => number = () => (typeof performance !== "undefined" ? performance.now() : Date.now()),
  ) {}

  get isLost() { return this.lostAt !== null; }
  /** Segundos que lleva perdido (0 si está bien). */
  get lostSeconds() { return this.lostAt === null ? 0 : Math.max(0, (this.now() - this.lostAt) / 1000); }

  lost() {
    if (this.lostAt !== null) return; // (eventos repetidos: solo cuenta el primero)
    this.lostAt = this.now(); this.stuckSent = false;
    this.hooks.onLost();
    this.timer = this.timers.set(() => {
      this.timer = null;
      if (this.lostAt === null || this.stuckSent) return;
      this.stuckSent = true; this.reloads++;
      this.hooks.onStuck(this.stuckMs);
    }, this.stuckMs);
  }

  restored() {
    if (this.lostAt === null) return;
    this.lostAt = null; this.stuckSent = false;
    if (this.timer !== null) { this.timers.clear(this.timer); this.timer = null; }
    this.hooks.onRestored();
  }

  /** Al cerrar o recargar: sin temporizadores pendientes. */
  stop() {
    if (this.timer !== null) { this.timers.clear(this.timer); this.timer = null; }
    this.lostAt = null; this.stuckSent = false;
  }
}