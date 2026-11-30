// Módulos de información (83d-B): no cambian el disparo, solo leen el combate y piden al HUD que dibuje.
// Lógica pura (sin THREE ni DOM, testeable sola): el juego (main.ts) la alimenta cada fotograma
// y el HUD (src/game/ui/modulehud.ts) dibuja el resultado. Montados como cualquier módulo interno.

export type InfoModuleId = "mod-heartbeat" | "mod-targetmark" | "mod-ammogauge" | "mod-flankalert";

export const INFO_MODULES: readonly InfoModuleId[] = ["mod-heartbeat", "mod-targetmark", "mod-ammogauge", "mod-flankalert"];

/** ¿Es un módulo de información (el arma lo lleva en la ranura Módulo)? */
export const isInfoModule = (id: string | null | undefined): id is InfoModuleId =>
  (INFO_MODULES as readonly string[]).includes(id ?? "");

/** Ángulo horizontal del objetivo respecto del frente (grados): 0 = delante, negativo = izquierda, positivo = derecha. */
export function relAngleDeg(px: number, pz: number, fx: number, fz: number, tx: number, tz: number): number {
  const l = Math.hypot(fx, fz) || 1, nx = fx / l, nz = fz / l;
  const dx = tx - px, dz = tz - pz;
  const fwd = dx * nx + dz * nz; // componente hacia delante
  const side = -dx * nz + dz * nx; // lateral (la derecha del jugador da positivo)
  return (Math.atan2(side, fwd) * 180) / Math.PI;
}

// ---------- 2 · Sensor de latidos ----------
export const HEART_RANGE = 25; // m
export const HEART_CONE = 120; // grados en total (±60 del frente)
export const HEART_PULSE = 1.5; // s entre pulsos
export const HEART_STILL = 2; // s sin moverse para apagarse de la pantalla
const HEART_MOVE = 0.3; // m: menos que esto desde su último sitio cuenta como «quieto»

export interface HeartTarget { id: string; x: number; z: number; alive: boolean }
/** Blip de la pantalla: ángulo relativo en grados y distancia en m. */
export interface HeartBlip { id: string; angle: number; dist: number }

export class HeartbeatSensor {
  /** Última posición y segundos de quietud de cada enemigo visto. */
  private track = new Map<string, { x: number; z: number; still: number }>();
  private next = 0; // instante (s) del próximo pulso
  private blips: HeartBlip[] = []; // congelados entre pulso y pulso (el radar late, no sigue en directo)

  /** Avanza el estado (`now` en s) y devuelve los blips visibles hasta el próximo pulso. Atraviesa paredes. */
  update(now: number, dt: number, px: number, pz: number, fx: number, fz: number, targets: HeartTarget[]): HeartBlip[] {
    const seen = new Set<string>();
    for (const t of targets) {
      if (!t.alive) continue;
      seen.add(t.id);
      const p = this.track.get(t.id);
      if (!p) this.track.set(t.id, { x: t.x, z: t.z, still: 0 });
      else {
        const moved = Math.hypot(t.x - p.x, t.z - p.z);
        // (la referencia solo avanza al moverse de verdad: entre dos fotogramas nadie recorre 0,3 m)
        if (moved >= HEART_MOVE) { p.x = t.x; p.z = t.z; p.still = 0; } else p.still += dt;
      }
    }
    // Los que ya no están (muertos o fuera del mundo) dejan de ocupar sitio
    for (const id of this.track.keys()) if (!seen.has(id)) this.track.delete(id);
    // El pulso: cada 1,5 s se rehace la foto del cono; entre pulsos la pantalla queda congelada
    if (now >= this.next) {
      this.next = now + HEART_PULSE;
      this.blips = [];
      for (const t of targets) {
        if (!t.alive) continue;
        const dist = Math.hypot(t.x - px, t.z - pz);
        if (dist > HEART_RANGE) continue;
        const angle = relAngleDeg(px, pz, fx, fz, t.x, t.z);
        if (Math.abs(angle) > HEART_CONE / 2) continue;
        if ((this.track.get(t.id)?.still ?? 0) >= HEART_STILL) continue;
        this.blips.push({ id: t.id, angle, dist });
      }
    }
    return this.blips;
  }

  /** Fase del latido en curso (0..1): el HUD la usa para el anillo que se expande. */
  phase(now: number): number { return Math.max(0, Math.min(1, 1 - (this.next - now) / HEART_PULSE)); }

  reset() { this.track.clear(); this.blips = []; this.next = 0; }
}

// ---------- 3 · Marcador de objetivo ----------
export const MARK_ACQUIRE = 0.6; // s de mira sobre el enemigo para marcarlo
export const MARK_HOLD = 4; // s que dura la marca

export interface MarkState { id: string | null; locked: boolean; progress: number; left: number }

export class TargetMarker {
  private markId: string | null = null; // enemigo marcado (marca en vigor)
  private aimId: string | null = null; // enemigo sobre el que se lleva la mira ahora
  private t = 0; // segundos de mira seguidos sobre aimId
  private hold = 0; // segundos que le quedan a la marca

  /** `aimed` = id del enemigo bajo la retícula con línea de visión directa (null si no hay). */
  update(dt: number, aimed: string | null): MarkState {
    // La marca se mantiene fresca mientras se la siga mirando; al apartar la vista, cuenta atrás
    if (this.hold > 0) this.hold = aimed === this.markId ? MARK_HOLD : this.hold - dt;
    if (this.hold <= 0) this.markId = null;
    // Adquisición: 0,6 s sobre el mismo enemigo. Cambiar de objetivo empieza de cero; apartar la mira
    // solo gasta el progreso rápido (el rayo parpadea con el balanceo: perderlo un instante no borra lo andado)
    if (aimed !== this.aimId) {
      if (this.aimId && aimed) this.t = 0; // (cambiar de enemigo empieza de cero; apartar la mira no)
      this.aimId = aimed;
    }
    if (aimed) {
      this.t = Math.min(MARK_ACQUIRE, this.t + dt);
      if (this.t >= MARK_ACQUIRE && aimed !== this.markId) { this.markId = aimed; this.hold = MARK_HOLD; }
    } else this.t = Math.max(0, this.t - dt * 3);
    return { id: this.markId, locked: this.hold > 0, progress: aimed ? Math.min(1, this.t / MARK_ACQUIRE) : 0, left: Math.max(0, this.hold) };
  }

  reset() { this.markId = this.aimId = null; this.t = this.hold = 0; }
}

// ---------- 4 · Indicador digital de munición ----------
export type AmmoLevel = "ok" | "amber" | "red";
export const AMMO_AMBER = 0.3; // ≤30 % → ámbar
export const AMMO_RED = 0.1; // ≤10 % → rojo

export function ammoLevel(ammo: number, mag: number): AmmoLevel {
  if (mag <= 0) return "ok";
  const f = ammo / mag;
  return f <= AMMO_RED ? "red" : f <= AMMO_AMBER ? "amber" : "ok";
}

// ---------- 5 · Alerta de flanco ----------
export const FLANK_ANGLE = 70; // daño desde fuera de ±70° del frente → alerta
export const FLANK_TIME = 1.5; // s que dura la flecha

export interface FlankState { side: -1 | 1; left: number; k: number } // k = intensidad 1..0 para el HUD

export class FlankAlert {
  private side: -1 | 1 = 1;
  private left = 0;

  /** Origen del daño respecto del frente en grados (0 delante, + derecha). true si dispara la alerta. */
  notify(angleDeg: number): boolean {
    if (Math.abs(angleDeg) <= FLANK_ANGLE) return false;
    this.side = angleDeg < 0 ? -1 : 1;
    this.left = FLANK_TIME;
    return true;
  }

  update(dt: number): FlankState | null {
    if (this.left <= 0) return null;
    this.left = Math.max(0, this.left - dt);
    return this.left > 0 ? { side: this.side, left: this.left, k: this.left / FLANK_TIME } : null;
  }

  reset() { this.left = 0; }
}
