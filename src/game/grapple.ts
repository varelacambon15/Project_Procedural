// Gancho al estilo Just Cause 2/3 (03/12, a petición del usuario). Lógica pura de la cuerda (sin escena; la usan
// player.ts y main.ts; tests en tests/grapple.test.ts):
//  - se engancha a CUALQUIER superficie visible a menos de `range` (paredes, techo, suelo, cajas, adornos) y no gasta
//    cargas: es una herramienta de movimiento, no un equipamiento de usar y esperar;
//  - al engancharse, la cuerda te arrastra en línea recta hasta el punto (sin gravedad, acelerando hasta `zipSpeed`);
//  - al llegar a una pared o al techo te quedas colgado del punto: te balanceas con el movimiento, disparas con más
//    dispersión, mantener el botón recoge la cuerda, saltar te suelta con impulso y agacharte te deja caer;
//  - (notas 04/12) solo te quedas colgado si MANTIENES el botón al llegar, y mientras lo mantengas; con una pulsación
//    sola, el gancho te lleva y te suelta allí. Tiene una recarga corta (`cooldown`) desde que se suelta;
//  - si el punto está en el suelo (o en lo alto de algo), al llegar simplemente aterrizas;
//  - saltar durante el arrastre te suelta con la inercia que lleves y un empujón (el «tirachinas» de Just Cause);
//  - si le das a un enemigo, en vez de ir tú hacia él, lo atraes hacia ti.
//  - colgado, la cuerda solo tira (nunca empuja): si estás más cerca del punto que su largo, va floja.
import * as THREE from "three";

export const GRAPPLE = {
  /** Altura de la mano que cuelga sobre los pies (m). */ hand: 1.55,
  /** Largo mínimo al recoger y velocidad de recogida (m, m/s). */ minLen: 2.0, reel: 9,
  /** Alcance del gancho (m), velocidad máxima y aceleración del arrastre (m/s, m/s²). */ range: 60, zipSpeed: 26, zipAccel: 70,
  /** Llegada: distancia de la mano al punto, largo de la cuerda al quedarse colgado y pendiente que cuenta como suelo. */ arrive: 1.7, cling: 1.5, floorNy: 0.7,
  /** Fuerza del balanceo con el movimiento (m/s²) y amortiguación (1/s). */ swing: 10, damping: 0.15,
  /** Impulso hacia arriba al soltar y al saltar (m/s); empujón hacia delante al saltar. */ releaseUp: 2.5, jumpUp: 5.5, jumpFwd: 3,
  /** Dispersión del arma colgado (multiplicador). */ spread: 1.5,
  /** (notas 04/12) Recarga entre usos (s): cuenta desde que se suelta la cuerda. */ cooldown: 1.2,
  /** Al llegar sin mantener el botón: se suelta con un pequeño impulso hacia arriba (m/s), para subirse a lo alto. */ arriveHop: 3.2,
} as const;

export interface Rope {
  anchor: THREE.Vector3; len: number;
  /** Arrastre en curso hacia el punto (antes de colgarse). */ zip?: boolean;
  /** El punto está en un suelo: al llegar se aterriza y se suelta. */ floor?: boolean;
}

const _d = new THREE.Vector3();
/**
 * Restricción de la cuerda: si la mano está más lejos del ancla que el largo, devuelve la corrección de posición que la
 * devuelve a la esfera y quita a `vel` la componente que se aleja del ancla (la cuerda tensa). null si va floja.
 */
export function ropeConstraint(hand: THREE.Vector3, vel: THREE.Vector3, rope: Rope): THREE.Vector3 | null {
  _d.subVectors(hand, rope.anchor); const L = _d.length();
  if (L <= rope.len || L < 1e-6) return null;
  const n = _d.divideScalar(L);
  const out = vel.dot(n); if (out > 0) vel.addScaledVector(n, -out);
  return n.clone().multiplyScalar(rope.len - L);
}

/** Recoge la cuerda hasta el largo mínimo sin alargarla nunca si ya es más corta (p. ej. colgado con `cling`). */
export const reelIn = (rope: Rope, dt: number) => { rope.len = Math.max(Math.min(GRAPPLE.minLen, rope.len), rope.len - GRAPPLE.reel * Math.max(0, dt)); };

/** Velocidad al soltarse: la del balanceo más el impulso (hacia arriba y, al saltar, hacia donde miras). */
export function releaseVelocity(vel: THREE.Vector3, jump: boolean, fwd: THREE.Vector3) {
  vel.y = Math.max(vel.y, 0) + (jump ? GRAPPLE.jumpUp : GRAPPLE.releaseUp);
  if (jump) vel.addScaledVector(fwd.clone().setY(0).normalize(), GRAPPLE.jumpFwd);
  return vel;
}

const _z = new THREE.Vector3();
/** Arrastre: la velocidad apunta al punto y crece hasta `zipSpeed` (sin gravedad). Devuelve la distancia que queda. */
export function zipVelocity(hand: THREE.Vector3, vel: THREE.Vector3, anchor: THREE.Vector3, dt: number): number {
  _z.subVectors(anchor, hand); const d = _z.length(); if (d < 1e-6) return 0;
  const speed = Math.min(GRAPPLE.zipSpeed, Math.max(vel.dot(_z.divideScalar(d)), 6) + GRAPPLE.zipAccel * dt);
  vel.copy(_z).multiplyScalar(Math.min(speed, d / Math.max(dt, 1e-4))); // (no se pasa del punto)
  return d;
}

/**
 * Fin del arrastre: tras llegar, o se aterriza (punto en el suelo: devuelve null) o se queda colgado con la cuerda
 * corta. El largo nunca es menor que la distancia actual a la mano: si el arrastre se atascó lejos del ancla, la
 * cuerda no tira del jugador a través de la geometría.
 */
export function arriveRope(rope: Rope, hand: THREE.Vector3): Rope | null {
  if (rope.floor) return null;
  const d = hand.distanceTo(rope.anchor);
  return { anchor: rope.anchor, len: Math.max(GRAPPLE.cling, Number.isFinite(d) ? d : GRAPPLE.cling) };
}

/** Fases del gancho: sin cuerda, arrastre en curso y colgado (cuerda atada a un punto). */
export type GrapplePhase = "idle" | "zip" | "hang";
/** Motivo por el que se suelta la cuerda. */
export type GrappleDrop = "release" | "jump" | "crouch" | "landed" | "arrival" | "blocked" | "dead" | "invalid";

/** Estado completo del gancho (puro, sin escena): fase, cuerda, recarga y control del arrastre. */
export interface GrappleState {
  phase: GrapplePhase;
  /** Cuerda activa (null en `idle`). */
  rope: Rope | null;
  /** Recarga restante (s); empieza al soltar la cuerda. */
  cooldown: number;
  /** Tiempo de arrastre, última distancia a la mano y tiempo sin acercarse (atasco). */
  zipT: number; zipLast: number; zipStall: number;
}

export const newGrapple = (): GrappleState => ({ phase: "idle", rope: null, cooldown: 0, zipT: 0, zipLast: Infinity, zipStall: 0 });

/** El gancho se puede lanzar solo sin cuerda activa y sin recarga. */
export const canAttach = (s: GrappleState) => s.phase === "idle" && s.rope === null && s.cooldown <= 0;

/** Lo que se sabe del jugador en un paso del gancho. */
export interface GrappleCtx {
  /** Botón de equipamiento mantenido: sin él no se queda colgado. */
  held: boolean;
  jump: boolean; crouch: boolean; sprint: boolean;
  dead: boolean; onGround: boolean;
  /** Mano que sujeta la cuerda (pies + GRAPPLE.hand). */
  hand: THREE.Vector3;
}

/** Resultado de un paso: estado nuevo y lo que main.ts debe aplicar al jugador/escena. */
export interface GrappleStep {
  state: GrappleState;
  /** Motivo si la cuerda se ha soltado en este paso (null si sigue atada o no había). */
  drop: GrappleDrop | null;
  /** Acaba de llegar y quedarse colgado: frenar (×0.15). */
  hung: boolean;
  /** Llegada sin colgarse o atasco: frenar (×0.3). */
  settle: boolean;
  /** Con `settle`: saltito para subirse al punto (punto que no es suelo). */
  hop: boolean;
}

const finite = (v: number) => Number.isFinite(v);
const ropeOk = (r: Rope | null): boolean => !!r && finite(r.anchor.x + r.anchor.y + r.anchor.z) && finite(r.len) && r.len > 0;

function endRope(out: GrappleStep, why: GrappleDrop): GrappleStep {
  out.state = { ...newGrapple(), cooldown: GRAPPLE.cooldown };
  out.drop = why;
  out.hung = false;
  return out;
}

/**
 * Engancha a un punto válido a `dist` m (dentro de `range`): pasa a arrastre. Si el gancho no está listo o el punto
 * no es finito o está fuera de alcance, devuelve el estado sin tocar.
 */
export function attachGrapple(s: GrappleState, anchor: THREE.Vector3, dist: number, floor: boolean, range: number = GRAPPLE.range): GrappleState {
  if (!canAttach(s) || !ropeOk({ anchor, len: dist } as Rope) || dist > Math.max(0, range) + 1e-6) return s;
  return { phase: "zip", rope: { anchor: anchor.clone(), len: dist, zip: true, floor }, cooldown: s.cooldown, zipT: 0, zipLast: Infinity, zipStall: 0 };
}

/**
 * Un paso de la máquina de estados del gancho (lógica pura, sin escena):
 *  - idle: solo cuenta la recarga;
 *  - zip: arrastra hasta el punto; al llegar (< arrive) se cuelga SOLO si se mantiene el botón y el punto no es suelo;
 *    si no, se suelta con el saltito de llegada. Saltar pasados 0,1 s suelta con la inercia (tirachinas). Si se atasca
 *    o pasa de 5 s, se suelta (nunca se cuelga lejos ni tira del jugador a través de la geometría);
 *  - hang: colgado solo mientras se mantiene el botón; soltar, agacharse o morir lo deja caer; saltar suelta con
 *    impulso; correr recoge la cuerda; si se apoya en el suelo con holgura, se suelta.
 * Cualquier estado incoherente (fase sin cuerda, cuerda sin fase, ancla o largo no finitos) se normaliza a idle con
 * recarga: la máquina nunca se queda atascada en un estado imposible.
 */
export function stepGrapple(prev: GrappleState, dt: number, c: GrappleCtx): GrappleStep {
  const out: GrappleStep = { state: prev, drop: null, hung: false, settle: false, hop: false };
  const dts = Math.max(0, finite(dt) ? dt : 0);
  const cd = Math.max(0, finite(prev.cooldown) ? prev.cooldown - dts : 0);
  const r = prev.rope;
  if (!r) { out.state = { ...newGrapple(), cooldown: cd }; return out; } // idle (o fase imposible sin cuerda)
  if (!ropeOk(r) || prev.phase === "idle" || (prev.phase === "zip" && !r.zip) || (prev.phase === "hang" && !!r.zip)) return endRope(out, "invalid");
  if (c.dead) return endRope(out, "dead");
  const hand = c.hand, handFinite = finite(hand.x + hand.y + hand.z);
  if (!handFinite) return endRope(out, "invalid");
  const s: GrappleState = { ...prev, cooldown: cd };
  if (s.phase === "zip") {
    const rope = r;
    s.zipT = (finite(s.zipT) ? s.zipT : 0) + dts;
    const d = hand.distanceTo(rope.anchor);
    s.zipStall = d > (finite(s.zipLast) ? s.zipLast : Infinity) - 0.01 ? (finite(s.zipStall) ? s.zipStall : 0) + dts : 0;
    s.zipLast = d;
    if (c.jump && s.zipT > 0.1) return endRope(out, "jump"); // tirachinas: sueltas con la inercia del arrastre
    const reached = d < GRAPPLE.arrive;
    if (reached || s.zipStall > 0.18 || s.zipT > 5) {
      // (notas 04/12: colgarse solo si se mantiene el botón; si no, te deja allí con un saltito para subirte)
      const next = reached && c.held ? arriveRope(rope, hand) : null;
      if (next) { out.state = { phase: "hang", rope: next, cooldown: s.cooldown, zipT: 0, zipLast: Infinity, zipStall: 0 }; out.hung = true; return out; }
      out.settle = true; out.hop = !rope.floor;
      return endRope(out, reached ? (rope.floor ? "landed" : "arrival") : "blocked");
    }
    out.state = s;
    return out;
  }
  // Colgado: soltar, agacharse, morir o quedarse en el suelo con holgura sueltan; saltar da impulso; correr recoge.
  if (c.jump) return endRope(out, "jump");
  if (c.crouch) return endRope(out, "crouch");
  if (!c.held) return endRope(out, "release");
  if (c.sprint) {
    const rope = { ...r }; reelIn(rope, dts);
    out.state = { ...s, rope };
    return out;
  }
  if (c.onGround && hand.distanceTo(r.anchor) < r.len - 0.6) return endRope(out, "landed"); // (de pie bajo el punto: se suelta)
  out.state = s;
  return out;
}
