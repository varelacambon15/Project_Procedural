// Gancho para quedar colgado (contenido 03/12, punto 4). Lógica pura de la cuerda (sin escena; la usan player.ts y
// main.ts; tests en tests/grapple.test.ts):
//  - el gancho de siempre te lleva hacia donde apuntas; si MANTIENES el botón, además quedas atado al punto con una
//    cuerda que se recoge hasta `minLen`;
//  - colgado te balanceas con el movimiento (fuerza horizontal), disparas con más dispersión y al soltar el botón te
//    sueltas con la inercia del balanceo y un pequeño impulso hacia arriba; saltar te suelta con más impulso.
//  - la cuerda solo tira (nunca empuja): si estás más cerca del punto que su largo, va floja.
import * as THREE from "three";

export const GRAPPLE = {
  /** Altura de la mano que cuelga sobre los pies (m). */ hand: 1.55,
  /** Largo mínimo al recoger y velocidad de recogida (m, m/s). */ minLen: 2.0, reel: 9,
  /** Ventana para mantener el botón tras lanzar el gancho (s). */ holdWindow: 0.45,
  /** Fuerza del balanceo con el movimiento (m/s²) y amortiguación (1/s). */ swing: 10, damping: 0.15,
  /** Impulso hacia arriba al soltar y al saltar (m/s); empujón hacia delante al saltar. */ releaseUp: 2.5, jumpUp: 5.5, jumpFwd: 3,
  /** Dispersión del arma colgado (multiplicador). */ spread: 1.5,
  /** Largo máximo con el que se engancha (más lejos no se cuelga: solo te acerca). */ maxLen: 22,
} as const;

export interface Rope { anchor: THREE.Vector3; len: number }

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
