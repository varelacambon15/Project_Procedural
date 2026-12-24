// Apuntado con mando (y ayuda en táctil): respuesta del stick y asistencia. Lógica pura, sin Three.js ni DOM, para
// poder medirla con un jugador simulado (tests/aimassist.test.ts). El puente con el juego está al final (`AimGuide`).
//
// Tres ayudas, las de cualquier shooter de consola, y ninguna apunta por ti:
//  - freno: el stick gira más despacio cuanto más cerca está la mira del enemigo;
//  - seguimiento: mientras mueves un stick, la vista acompaña una parte de lo que el enemigo se desplaza respecto a ti;
//  - tirón: al EMPEZAR a apuntar, la mira se va con suavidad al enemigo más próximo a la retícula, y nada más.
// Si empujas el stick en contra, todas se apartan.
import { segmentEntersBox } from "./projblock";
import type { Box3, Vector3 } from "three";

export type AssistLevel = "off" | "soft" | "normal" | "strong";
export const ASSIST_LEVELS: AssistLevel[] = ["off", "soft", "normal", "strong"];
/** Cuánto quita el freno, cuánto acompaña el seguimiento, cuánto corrige el tirón y desde qué ángulo (rad) tira. */
export interface AssistTune { slow: number; track: number; pull: number; cone: number }
export const ASSIST: Readonly<Record<AssistLevel, AssistTune>> = {
  off: { slow: 0, track: 0, pull: 0, cone: 0 },
  soft: { slow: 0.3, track: 0.28, pull: 0.5, cone: 0.07 },
  normal: { slow: 0.45, track: 0.5, pull: 0.75, cone: 0.1 },
  strong: { slow: 0.58, track: 0.68, pull: 0.92, cone: 0.13 },
};

const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const smooth = (x: number) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
/** Diferencia de ángulos en −π..π. */
export const wrap = (a: number) => { let x = (a + Math.PI) % (Math.PI * 2); if (x < 0) x += Math.PI * 2; return x - Math.PI; };

// ---------- Stick ----------
/** Recorrido que ya cuenta como «a fondo»: los sticks pequeños de las consolas portátiles rara vez llegan a 1. */
export const STICK_EDGE = 0.96;
/**
 * Zona muerta redonda: cuenta la inclinación total, no cada eje por su lado (en diagonal se comía el eje corto y la
 * mira se enganchaba a la horizontal y a la vertical). Lo que queda se reparte de 0 a 1 conservando la dirección.
 */
export function radialStick(x: number, y: number, dead: number): { x: number; y: number; n: number } {
  const m = Math.hypot(x, y); if (!(m > dead)) return { x: 0, y: 0, n: 0 };
  const n = Math.min(1, (m - dead) / Math.max(0.05, STICK_EDGE - dead));
  return { x: (x / m) * n, y: (y / m) * n, n };
}
/** Curva de giro: arranca en línea recta (los toques cortos ya mueven la mira) y crece hacia el fondo. */
export const lookCurve = (n: number) => 0.2 * n + 0.8 * Math.pow(n, 2.3);
/** Giro extra al dejar el stick a fondo: tarda en entrar, para que un toque a fondo no se pase de largo. */
export const TURBO = { from: 0.92, wait: 0.1, ramp: 0.3, gain: 0.55 };

/** Stick derecho: zona muerta, curva y aceleración a fondo. Devuelve la fracción de la velocidad de giro (−1..1; más con la aceleración). */
export class LookStick {
  private t = 0;
  /** `free` 0..1: cuánto se permite la aceleración (nada al apuntar ni con un enemigo bajo la mira). */
  read(rx: number, ry: number, dead: number, dt: number, free = 1): { x: number; y: number; n: number } {
    const s = radialStick(rx, ry, dead);
    if (!s.n) { this.t = 0; return s; }
    this.t = s.n >= TURBO.from && free > 0 ? this.t + dt : 0;
    const k = lookCurve(s.n) / s.n, boost = 1 + TURBO.gain * free * smooth((this.t - TURBO.wait) / TURBO.ramp);
    return { x: s.x * k * boost, y: s.y * k, n: s.n };
  }
}

// ---------- Asistencia ----------
/** Un enemigo visto desde el ojo: dirección (rad; mismos ejes que la vista), medio ancho y medio alto del cuerpo (rad) y distancia. */
export interface AimTarget { id: number; yaw: number; pitch: number; w: number; h: number; dist: number }
export interface AssistInput {
  dt: number; yaw: number; pitch: number;
  /** Hacia dónde empuja el jugador la mira (derecha y arriba positivos) y cuánto (0..1). */ lookX: number; lookY: number; n: number;
  /** Stick de moverse (0..1). */ move: number;
  /** Botón de apuntar mantenido y cuánto se ha apuntado ya (0..1). */ aim: boolean; aimT: number;
  tune: AssistTune; targets: readonly AimTarget[]; visible: (id: number) => boolean;
}
export interface AssistOut { /** Multiplicador del giro del stick. */ scale: number; /** Giro que se suma a la vista (rad; mismos ejes que `yaw` y `pitch`). */ yaw: number; pitch: number; /** Enemigo que manda ahora, o −1. */ id: number }

/** Radio (rad) fuera del cuerpo en el que el freno y el seguimiento se van apagando. */
export const HALO = 0.045;
/** Alcance: a partir de `near` m la ayuda baja y en `far` ya no hay. */
export const REACH = { near: 38, far: 60 };
/** Duración del tirón (s), rapidez (1/s), tope de giro (rad/s) y espera hasta el siguiente. */
export const PULL = { time: 0.2, rate: 16, max: 1.9, wait: 0.35 };
/** Tope del seguimiento (rad/s): un enemigo que cruza a un palmo no debe arrastrar la vista. */
const TRACK_MAX = 1.7;

export class AimAssist {
  private last: { id: number; yaw: number; pitch: number } | null = null;
  private slow = 0; private pullT = 0; private pullWait = 0; private wasAim = false;
  reset() { this.last = null; this.slow = 0; this.pullT = 0; this.pullWait = 0; }

  step(i: AssistInput): AssistOut {
    const { dt, tune } = i, out: AssistOut = { scale: 1, yaw: 0, pitch: 0, id: -1 };
    const started = i.aim && !this.wasAim; this.wasAim = i.aim;
    this.pullWait = Math.max(0, this.pullWait - dt);
    if (tune.slow <= 0 || dt <= 0) { this.last = null; this.slow = 0; this.pullT = 0; return out; }
    if (started && this.pullWait <= 0) { this.pullT = PULL.time; this.pullWait = PULL.wait; }
    this.pullT = i.aim ? Math.max(0, this.pullT - dt) : 0;

    // El enemigo más próximo a la retícula, midiendo desde el borde del cuerpo; el que ya mandaba tiene un poco de ventaja
    const cone = this.pullT > 0 ? Math.max(tune.cone, HALO) : HALO;
    const near: { t: AimTarget; dy: number; dp: number; edge: number; k: number }[] = [];
    for (const t of i.targets) {
      if (t.dist > REACH.far) continue;
      const dy = wrap(t.yaw - i.yaw), dp = t.pitch - i.pitch, edge = Math.hypot(Math.max(0, Math.abs(dy) - t.w), Math.max(0, Math.abs(dp) - t.h));
      if (edge < cone) near.push({ t, dy, dp, edge, k: edge + 0.15 * Math.hypot(dy, dp) - (this.last?.id === t.id ? 0.012 : 0) });
    }
    near.sort((a, b) => a.k - b.k);
    let best: (typeof near)[number] | null = null;
    for (const c of near.slice(0, 3)) if (i.visible(c.t.id)) { best = c; break; }
    if (!best) { this.last = null; this.slow += (0 - this.slow) * Math.min(1, dt * 16); out.scale = 1 - this.slow; return out; }

    const { t, dy, dp, edge } = best, reach = 1 - smooth((t.dist - REACH.near) / (REACH.far - REACH.near)), hold = 1 - smooth(edge / HALO);
    out.id = t.id;
    // (hacia dónde queda el enemigo y hacia dónde empuja el jugador: −1 se aparta de él, 1 va hacia él; en el centro no hay contra)
    const far = Math.hypot(dy / Math.max(t.w, 1e-3), dp / Math.max(t.h, 1e-3)), l = Math.hypot(i.lookX, i.lookY), d = Math.hypot(dy, dp);
    const toward = l > 1e-4 && d > 1e-5 ? (-i.lookX * dy + i.lookY * dp) / (l * d) : 0; // (mirar a la derecha resta guiñada)
    const leaving = clamp(-toward, 0, 1) * smooth(i.n / 0.6) * smooth(far);

    // Freno: más dentro del cuerpo que en su borde; a fondo (giro rápido) o al marcharse se suelta
    const want = tune.slow * hold * reach * (1 - 0.65 * leaving) * (1 - 0.55 * smooth((i.n - 0.75) / 0.25));
    this.slow += (want - this.slow) * Math.min(1, dt * (want > this.slow ? 22 : 16));
    out.scale = 1 - this.slow;

    // Seguimiento: lo que el enemigo se ha movido visto desde el ojo (suyo o porque andas de lado)
    if (this.last?.id === t.id) {
      let vy = wrap(t.yaw - this.last.yaw) / dt, vp = (t.pitch - this.last.pitch) / dt;
      if (Math.hypot(vy, vp) < 6 && (i.n > 0.02 || i.move > 0.1)) { // (más de eso es que ha reaparecido o se ha teletransportado)
        const v = Math.hypot(vy, vp), against = l > 1e-4 && v > 1e-4 ? clamp(-(-i.lookX * vy + i.lookY * vp) / (l * v), 0, 1) : 0;
        const k = tune.track * hold * reach * (0.7 + 0.3 * i.aimT) * (1 - leaving) * (1 - against * smooth(i.n / 0.5)) * (v > TRACK_MAX ? TRACK_MAX / v : 1);
        out.yaw += vy * k * dt; out.pitch += vp * k * dt * 0.8;
      }
    }
    this.last = { id: t.id, yaw: t.yaw, pitch: t.pitch };

    // Tirón: solo hasta quedar dentro del cuerpo (no busca el centro ni la cabeza), y nunca contra el stick
    if (this.pullT > 0) {
      const ey = Math.sign(dy) * Math.max(0, Math.abs(dy) - t.w * 0.45), ep = Math.sign(dp) * Math.max(0, Math.abs(dp) - t.h * 0.6), e = Math.hypot(ey, ep);
      if (toward < -0.25 && i.n > 0.25) this.pullT = 0;
      else if (e > 1e-5) {
        const s = Math.min(e * (1 - Math.exp(-dt * PULL.rate * tune.pull)), PULL.max * dt) * reach / e;
        out.yaw += ey * s; out.pitch += ep * s;
      }
    }
    return out;
  }
}

// ---------- Puente con el juego ----------
/** Lo que se necesita de un enemigo (lo cumple `Dummy`). */
export interface AimBody { num: number; alive: boolean; ally: boolean; group: { visible: boolean; position: Vector3 }; center: Vector3; kind: { scale?: number } }
/** Cada cuánto se vuelve a mirar si una pared tapa al enemigo (s). Una comprobación por fotograma, como mucho. */
export const LOS_EVERY = 0.12;
/** ¿Se ve el cuerpo desde el ojo? Contra las cajas del nivel (las mismas que paran al jugador), no contra las mallas. */
export function bodyVisible(eye: Vector3, c: Vector3, up: number, boxes: readonly Box3[]): boolean {
  let mid = true, top = true; const head = c.clone().setY(c.y + up);
  for (const b of boxes) {
    if (mid && segmentEntersBox(eye, c, b) !== null) mid = false;
    if (top && segmentEntersBox(eye, head, b) !== null) top = false;
    if (!mid && !top) return false;
  }
  return true;
}

/** Monta la lista de enemigos vivos y a la vista y aplica la ayuda a la mirada del jugador. */
export class AimGuide {
  readonly core = new AimAssist();
  private los = new Map<number, { t: number; ok: boolean }>(); private time = 0; private spent = false;
  private bodies = new Map<number, { c: Vector3; up: number }>();
  /** Sitio que queda para la aceleración del stick (0 con un enemigo bajo la mira o apuntando). */ free = 1;
  /** Comprobaciones de pared hechas (pruebas). */ tests = 0;
  constructor(private boxes: () => readonly Box3[]) {}

  /**
   * `f.lookX/lookY` traen el giro de este fotograma; `share` es la parte que viene del stick o del dedo (se frena solo
   * esa). Devuelve lo que hay que sumar a la vista. `amount` 1 con mando y menos en táctil.
   */
  step(o: { dt: number; eye: Vector3; yaw: number; pitch: number; bodies: readonly AimBody[]; level: AssistLevel; amount: number; lookX: number; lookY: number; n: number; move: number; aim: boolean; aimT: number }): AssistOut {
    this.time += o.dt; this.spent = false;
    const base = ASSIST[o.level], a = o.amount, tune: AssistTune = { slow: base.slow * a, track: base.track * a, pull: base.pull * a, cone: base.cone };
    const targets: AimTarget[] = []; this.bodies.clear();
    if (tune.slow > 0) {
      const fx = -Math.sin(o.yaw), fz = -Math.cos(o.yaw);
      for (const b of o.bodies) {
        if (!b.alive || b.ally || !b.group.visible) continue;
        const px = b.group.position.x - o.eye.x, pz = b.group.position.z - o.eye.z, flat = Math.hypot(px, pz);
        if (flat > REACH.far || flat < 0.3 || (px * fx + pz * fz) / flat < 0.8) continue; // (fuera de la vista o encima)
        const c = b.center, dx = c.x - o.eye.x, dy = c.y - o.eye.y, dz = c.z - o.eye.z, dist = Math.hypot(dx, dy, dz), s = b.kind.scale ?? 1;
        targets.push({ id: b.num, yaw: Math.atan2(-dx, -dz), pitch: Math.asin(clamp(dy / dist, -1, 1)), w: Math.atan((0.24 * s) / dist), h: Math.atan((0.42 * s) / dist), dist });
        this.bodies.set(b.num, { c, up: 0.32 * s });
      }
    }
    const r = this.core.step({ dt: o.dt, yaw: o.yaw, pitch: o.pitch, lookX: o.lookX, lookY: o.lookY, n: o.n, move: o.move, aim: o.aim, aimT: o.aimT, tune, targets, visible: (id) => this.sees(id, o.eye) });
    this.free = r.id >= 0 ? 0 : 1 - o.aimT;
    if (this.los.size > 60) for (const [k, v] of this.los) if (this.time - v.t > 2) this.los.delete(k);
    return r;
  }
  /** Con caché: mientras no toque repetir la comprobación vale la anterior; sin ninguna reciente, no se ayuda. */
  private sees(id: number, eye: Vector3): boolean {
    const v = this.los.get(id), age = v ? this.time - v.t : Infinity;
    if (v && age < LOS_EVERY) return v.ok;
    if (this.spent) return !!v && age < LOS_EVERY * 4 && v.ok;
    this.spent = true; this.tests++;
    const b = this.bodies.get(id)!, ok = bodyVisible(eye, b.c, b.up, this.boxes());
    this.los.set(id, { t: this.time, ok }); return ok;
  }
}

/** Fotograma del juego: frena la parte de la mirada que viene del stick o del dedo y suma la ayuda a la vista. Devuelve el sitio para la aceleración del stick. */
export function applyAssist(g: AimGuide, dt: number, f: { lookX: number; lookY: number; stickX?: number; stickY?: number; stickN?: number; moveX: number; moveZ: number; aim: boolean }, o: { device: string; touch: boolean; eye: Vector3; bodies: readonly AimBody[]; player: { yaw: number; pitch: number }; recoil: number; recoilYaw: number; aimT: number; busy: boolean; level: AssistLevel; padAds: number }): number {
  const pad = o.device === "pad", mine = f.lookX !== 0 || f.lookY !== 0, sx = mine ? f.stickX ?? 0 : 0, sy = mine ? f.stickY ?? 0 : 0; // (con la vista bloqueada —muriendo, con un aparato— no hay nada que frenar)
  if (!pad && !o.touch) { g.core.reset(); return 1; } // (con ratón no hay ayuda)
  const n = mine ? f.stickN ?? 0 : 0, l = Math.hypot(sx, sy), r = g.step({ dt, eye: o.eye, yaw: o.player.yaw + o.recoilYaw, pitch: o.player.pitch + o.recoil, bodies: o.bodies, level: o.busy ? "off" : o.level, amount: pad ? 1 : 0.6, lookX: l > 0 ? (sx / l) * n : 0, lookY: l > 0 ? (-sy / l) * n : 0, n, move: Math.hypot(f.moveX, f.moveZ), aim: f.aim && !o.busy, aimT: o.aimT });
  const k = r.scale * (pad ? 1 + (o.padAds - 1) * o.aimT : 1);
  f.lookX += sx * (k - 1); f.lookY += sy * (k - 1);
  o.player.yaw += r.yaw; o.player.pitch = clamp(o.player.pitch + r.pitch, -1.45, 1.45);
  return g.free;
}
