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

/** Recoge la cuerda (mientras se mantiene el botón) hasta el largo mínimo. */
export const reelIn = (rope: Rope, dt: number) => { rope.len = Math.max(GRAPPLE.minLen, rope.len - GRAPPLE.reel * dt); };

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
 * Fin del arrastre: tras llegar (o si se atasca contra algo), o se aterriza (punto en el suelo: devuelve null) o se
 * queda colgado con la cuerda corta.
 */
export function arriveRope(rope: Rope, hand: THREE.Vector3): Rope | null {
  if (rope.floor) return null;
  return { anchor: rope.anchor, len: Math.max(GRAPPLE.cling, Math.min(hand.distanceTo(rope.anchor), GRAPPLE.cling + 0.5)) };
}
