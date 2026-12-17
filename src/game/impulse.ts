// Impulso de racha (plan de ritmo A.4): encadenar bajas da un bonus corto de recarga y daño.
// Se pierde al quedarse quieto unos segundos, al recibir un golpe o al romperse la cadena.
// Datos puros (sin three ni DOM): lo integra main.ts y se prueba en tests/impulse.test.ts.
import { STREAK_WINDOW } from "./streaks";

export const IMPULSE = {
  /** Bajas encadenadas que hacen falta para activarlo. */
  minKills: 3,
  /** Segundos entre bajas para no romper la cadena (la misma ventana que la racha de créditos). */
  window: STREAK_WINDOW,
  /** Segundos seguidos quieto que lo apagan. */
  idleSeconds: 1.5,
  /** Multiplicador de velocidad de recarga mientras está activo (el tiempo de recarga se divide por él). */
  reloadSpeed: 1.3,
  /** Multiplicador de daño mientras está activo. */
  damageMult: 1.15,
};

export class ImpulseTracker {
  private kills = 0;
  private last = -Infinity;
  private idle = 0;
  private on = false;

  /** ¿Está activo el bonus? */
  get active() { return this.on; }
  /** Bajas encadenadas que lo mantienen. */
  get chain() { return this.kills; }
  /** Multiplicador de velocidad de recarga (1 si está apagado). */
  get reloadSpeed() { return this.on ? IMPULSE.reloadSpeed : 1; }
  /** Multiplicador de daño (1 si está apagado). */
  get damageMult() { return this.on ? IMPULSE.damageMult : 1; }

  /** Anota una baja en `now` (segundos del reloj de juego). */
  kill(now: number) {
    if (now - this.last > IMPULSE.window) this.kills = 0;
    this.last = now;
    this.kills++;
    this.idle = 0;
    if (this.kills >= IMPULSE.minKills) this.on = true;
  }

  /** Paso de tiempo: si pasa la ventana o te quedas quieto, se pierde la cadena y el impulso. */
  update(dt: number, now: number, moving: boolean) {
    if (this.kills > 0 && now - this.last > IMPULSE.window) { this.off(); return; }
    if (!moving) {
      this.idle += dt;
      if (this.idle >= IMPULSE.idleSeconds) this.off();
    } else {
      this.idle = 0;
    }
  }

  /** Recibir un golpe corta la cadena y el impulso. */
  hit() { this.off(); }

  reset() { this.kills = 0; this.last = -Infinity; this.idle = 0; this.on = false; }

  private off() { this.on = false; this.kills = 0; this.idle = 0; }
}
