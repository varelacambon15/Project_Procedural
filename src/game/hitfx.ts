// Feedback de daño recibido (15/12): cuñas direccionales en el borde, sonido grave con panorámica,
// micro-empujón de cámara y viñeta roja + desaturado suaves cuando la vida baja de ~30 %.
// La lógica es pura y con tests (tests/hitfx.test.ts); lo demás dibuja en la capa #hitfx, independiente
// de la barra de vida (#phealth), que otra rama está rediseñando: aquí no se toca su DOM ni su CSS.
// Regla de comodidad: nada de destellos que alternen — solo entradas suaves (>3 cambios/s prohibidos),
// sin luces dinámicas nuevas y sin cambiar daño ni lógica de combate.
import { settings } from "./settings";
import { hurtCue } from "./audio";
import { decayAberration } from "./post"; // (reutiliza la caída exponencial ya testeada: v·e^(−dt/τ))

export const HITFX = {
  /** Duración del desvanecido de las cuñas direccionales (s). */
  fadeDur: 0.8,
  /** Entrada sin destello: segundos hasta el alfa completo de la cuña. */
  fadeAttack: 0.06,
  /** Ventana de fusión (rad, ~24°): golpes próximos en ángulo comparten cuña. */
  mergeWindow: 0.42,
  /** Cuñas simultáneas en pantalla. */
  maxArcs: 6,
  /** Un golpe de ≥18 % de la vida máxima ya se considera fuerte (sonido grave y cuña intensa). */
  strongFrac: 0.18,
  /** Tope del micro-empujón de cámara (rad ≈ 0,6°). */
  kickRad: 0.011,
  /** Constante de tiempo del empujón (s): vuelve solo, más rápido que la sacudida. */
  kickTau: 0.09,
  /** Umbral de vida fraccionaria a partir del cual empieza la viñeta roja (sin parpadeo). */
  hpThreshold: 0.3,
  /** Alfa máximo de la viñeta con la vida a cero. */
  vignetteMax: 0.9,
  /** Reduction máxima de saturación con la vida a cero (0..1 sobre saturate()). */
  desaturateMax: 0.4,
};

/** Indica un golpe en curso: ángulo relativo, intensidad 0..1 y tiempo desde el impacto. */
export interface HitArc { bearing: number; strength: number; age: number }

/** Envuelve un ángulo a (−π, π]. */
export function wrapAngle(a: number): number {
  let x = (a + Math.PI) % (2 * Math.PI);
  if (x < 0) x += 2 * Math.PI;
  return x - Math.PI;
}

/**
 * Demora del punto (tx, tz) respecto a la orientación de la cámara (convención three.js:
 * delante = −Z girada por yaw, giro horario visto desde arriba). Devuelve (−π, π]:
 * 0 delante, +π/2 a la derecha, −π/2 a la izquierda, ±π detrás.
 */
export function relativeBearing(camX: number, camZ: number, camYaw: number, tx: number, tz: number): number {
  const dx = tx - camX, dz = tz - camZ;
  if (dx === 0 && dz === 0) return 0;
  const fx = -Math.sin(camYaw), fz = -Math.cos(camYaw);   // delante (player.ts)
  const rx = Math.cos(camYaw), rz = -Math.sin(camYaw);   // derecha  (player.ts)
  return wrapAngle(Math.atan2(dx * rx + dz * rz, dx * fx + dz * fz));
}

/** Intensidad de la cuña según el daño: de 0,34 (roce) a 1 (golpe fuerte o peor). */
export function arcStrength(dmg: number, maxHp: number): number {
  const frac = maxHp > 0 ? dmg / maxHp : 1;
  return Math.max(0, Math.min(1, 0.34 + 0.66 * Math.min(1, Math.max(0, frac) / HITFX.strongFrac)));
}

/** Alfa 0..1 de una cuña a su edad: entra en fadeAttack y se desvanece sin parpadeos hasta fadeDur. */
export function arcAlpha(a: HitArc, dur = HITFX.fadeDur, attack = HITFX.fadeAttack): number {
  if (a.age <= 0 || a.age >= dur) return 0;
  const k = a.age < attack ? a.age / attack : Math.pow(1 - (a.age - attack) / (dur - attack), 1.6);
  return a.strength * Math.max(0, Math.min(1, k));
}

/**
 * Anota un impacto: si cae dentro de la ventana de fusión de una cuña reciente, la refuerza y reinicia su
 * desvanecido (varios golpes seguidos del mismo lado = una sola señal más intensa); si no, añade cuña nueva
 * y desaloja la más desvanecida al pasar de `maxArcs`. Muta `arcs` y devuelve la cuña usada.
 */
export function pushArc(arcs: HitArc[], bearing: number, strength: number): HitArc {
  let best = -1, bestD = Infinity;
  for (let i = 0; i < arcs.length; i++) {
    const d = Math.abs(wrapAngle(arcs[i].bearing - bearing));
    if (d < HITFX.mergeWindow && d < bestD) { best = i; bestD = d; }
  }
  if (best >= 0) {
    const a = arcs[best];
    a.bearing = wrapAngle(a.bearing + wrapAngle(bearing - a.bearing) * 0.4);
    a.strength = Math.min(1, a.strength + strength * 0.5);
    a.age = 0;
    return a;
  }
  const a: HitArc = { bearing: wrapAngle(bearing), strength: Math.max(0, Math.min(1, strength)), age: 0 };
  arcs.push(a);
  if (arcs.length > HITFX.maxArcs) {
    let weakest = 0;
    for (let i = 1; i < arcs.length; i++) if (arcAlpha(arcs[i]) < arcAlpha(arcs[weakest])) weakest = i;
    arcs.splice(weakest, 1);
  }
  return a;
}

/** Micro-empujón de cámara en radianes: proporcional al daño, con tope pequeño. */
export function camKick(dmg: number, maxHp: number): number {
  const frac = maxHp > 0 ? dmg / maxHp : 1;
  return Math.max(0, Math.min(HITFX.kickRad, (frac / (2 * HITFX.strongFrac)) * HITFX.kickRad));
}

/** Nivel de viñeta/desaturado (0..1) por fracción de vida: 0 con umbral o más; rampa continua hasta 0 %. */
export function lowHpLevel(frac: number, thr = HITFX.hpThreshold): number {
  const f = Math.max(0, Math.min(1, frac));
  return f >= thr ? 0 : (thr - f) / thr;
}

/** Panorámica estéreo para el sonido del golpe: −1 izquierda … +1 derecha (delante y detrás, centro). */
export function panFor(bearing: number): number { return Math.sin(bearing); }

/** Segmento de vida perdido entre dos lecturas de la barra (null si no hubo pérdida apreciable). */
export function lostSegment(prev: number, next: number): { x: number; w: number } | null {
  const w = prev - next;
  return w > 0.004 ? { x: Math.max(0, Math.min(1, next)), w: Math.min(1, w) } : null;
}

/**
 * Capa visual #hitfx: cuñas, viñeta de vida baja y fantasma del segmento perdido.
 * `hurt` se llama al recibir daño; `step` cada fotograma (devuelve el empujón de cámara a aplicar);
 * `vitals` con la fracción de vida; `clear` al morir o salir de la partida.
 */
export class HitFx {
  private arcs: HitArc[] = [];
  private wedges: HTMLElement[] = [];
  private vig: HTMLElement | null = null;
  private ghost: HTMLElement | null = null;
  private root = typeof document !== "undefined" ? document.getElementById("hitfx") : null;
  private kick = 0; private kickBearing = 0;
  private level = 0; private levelTo = 0; private drawnLevel = -1; private drawnSat = -1;
  private lastFrac = 1;

  constructor() {
    if (!this.root) return;
    for (let i = 0; i < HITFX.maxArcs; i++) {
      const w = document.createElement("i");
      w.className = "arc";
      this.root.appendChild(w);
      this.wedges.push(w);
    }
    this.vig = document.createElement("i");
    this.vig.className = "lowvig";
    this.root.appendChild(this.vig);
    const g = document.createElement("i");
    g.className = "ghost";
    g.innerHTML = "<b></b>";
    this.root.appendChild(g);
    this.ghost = g.querySelector("b");
  }

  /** Registro de un golpe: `bearing` null = dirección desconocida (toxo, gas): solo sonido y empuje frontal. */
  hurt(dmg: number, maxHp: number, bearing: number | null) {
    const s = arcStrength(dmg, maxHp);
    if (bearing !== null) {
      if (settings.hitArrows) pushArc(this.arcs, bearing, s);
      if (settings.screenShake) {
        this.kick = Math.min(HITFX.kickRad, this.kick + camKick(dmg, maxHp) * settings.screenShake); // (tope duro: nunca marea)
        this.kickBearing = bearing;
      }
    }
    hurtCue(dmg / Math.max(1, maxHp) >= HITFX.strongFrac, bearing === null ? 0 : panFor(bearing));
  }

  /** Vida actual (fracción): actualiza la viñeta y dispara el fantasma del segmento perdido. */
  vitals(frac: number) {
    const f = Math.max(0, Math.min(1, frac));
    const drop = lostSegment(this.lastFrac, f);
    if (drop && this.ghost) {
      this.ghost.style.transition = "none";
      this.ghost.style.left = `${drop.x * 100}%`;
      this.ghost.style.width = `${drop.w * 100}%`;
      void this.ghost.offsetWidth; // (sin reflujo no hay transición: el segmento se ve caer, no saltar)
      this.ghost.style.transition = "";
      this.ghost.style.width = "0%";
    }
    this.lastFrac = f;
    this.levelTo = lowHpLevel(f);
  }

  /** Un fotograma: envejece cuñas, decae el empujón y suaviza la viñeta. Devuelve el empujón a sumar a la cámara. */
  step(dt: number): { yaw: number; pitch: number } {
    if (dt > 0) {
      for (const a of this.arcs) a.age += dt;
      this.arcs = this.arcs.filter((a) => a.age < HITFX.fadeDur);
      this.kick = decayAberration(this.kick, dt, HITFX.kickTau);
      if (this.kick < 1e-5) this.kick = 0;
      this.level += (this.levelTo - this.level) * Math.min(1, dt * 3.5); // (rampa: sin parpadeos)
    }
    const dim = settings.reduceFlash ? 0.6 : 1;
    for (let i = 0; i < this.wedges.length; i++) {
      const w = this.wedges[i], a = i < this.arcs.length ? this.arcs[i] : undefined;
      const al = a ? arcAlpha(a) * dim : 0;
      const style = a && al > 0.004 ? `rotate(${((a.bearing * 180) / Math.PI).toFixed(1)}deg) translateY(calc(-1 * min(42vh, 42vw))) scale(${(0.82 + 0.3 * a.strength).toFixed(2)})` : "";
      if (style !== w.dataset.t) { w.dataset.t = style; w.style.transform = style; }
      const op = al.toFixed(3);
      if (op !== w.dataset.o) { w.dataset.o = op; w.style.opacity = op; }
    }
    const lv = this.level > 0.004 ? Math.min(1, this.level) * HITFX.vignetteMax * dim : 0;
    if (this.vig && Math.abs(lv - this.drawnLevel) > 0.004) { this.drawnLevel = lv; this.vig.style.opacity = lv.toFixed(3); }
    const sat = this.level > 0.004 ? 1 - Math.min(1, this.level) * HITFX.desaturateMax : 1;
    const game = this.root ? document.getElementById("game") : null;
    if (game && Math.abs(sat - this.drawnSat) > 0.004) {
      this.drawnSat = sat;
      game.style.filter = sat >= 0.996 ? "" : `saturate(${sat.toFixed(2)})`;
    }
    return { yaw: -Math.sin(this.kickBearing) * this.kick, pitch: Math.cos(this.kickBearing) * this.kick };
  }

  /** Borra todo el feedback (muerte, fin de partida, cambio de escena). */
  clear() {
    this.arcs = [];
    this.kick = 0;
    this.level = 0; this.levelTo = 0;
    this.lastFrac = 1;
    for (const w of this.wedges) { w.style.opacity = "0"; delete w.dataset.t; delete w.dataset.o; }
    if (this.vig) this.vig.style.opacity = "0";
    this.drawnLevel = 0;
    const game = this.root ? document.getElementById("game") : null;
    if (game) { game.style.filter = ""; this.drawnSat = 1; }
  }
}
