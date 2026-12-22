/**
 * Vuelos de la familia de armas lanzables (E40): Bumerán, Patas y Órbita. Solo matemática, sin Three.js: `gun.ts` mueve la copia
 * del arma, dispara y explota con lo que sale de aquí.
 */
export interface P3 { x: number; y: number; z: number }

export const BOOMERANG = {
  /** Alcance máximo (m), anchura del arco a cada lado (m) y duración de la vuelta completa (s). */
  reach: 9, width: 3, seconds: 2.5,
  /** Fracción de la vuelta en la que explota: ya de regreso, a unos 3 m del jugador y no en su cara. */
  boomAt: 0.8,
} as const;

/** Desvío del bumerán respecto a la mano en la fracción `u` de la vuelta: `fwd` hacia delante y `side` hacia la derecha. */
export function boomerangAt(u: number, reach: number = BOOMERANG.reach, width: number = BOOMERANG.width) {
  const a = Math.min(1, Math.max(0, u)) * Math.PI * 2;
  return { fwd: reach * (1 - Math.cos(a)) / 2, side: width * Math.sin(a) };
}

/** Rumbo del arma con patas: recto si hay sitio; si no, el lado más despejado; en un callejón, media vuelta. */
export function legsHeading(yaw: number, free: (yaw: number) => number, need = 0.9): number {
  if (free(yaw) >= need) return yaw;
  const l = free(yaw + Math.PI / 2), r = free(yaw - Math.PI / 2);
  if (Math.max(l, r) < need) return yaw + Math.PI;
  return l >= r ? yaw + Math.PI / 2 : yaw - Math.PI / 2;
}

/** Velocidad de la esfera: gira hacia el objetivo sin pasar de `speed`; sin objetivo, se frena y flota. */
export function orbitVelocity(vel: P3, pos: P3, target: P3 | null, speed: number, dt: number): P3 {
  let want = { x: 0, y: 0, z: 0 };
  if (target) {
    const x = target.x - pos.x, y = target.y - pos.y, z = target.z - pos.z, l = Math.hypot(x, y, z) || 1;
    want = { x: x / l * speed, y: y / l * speed, z: z / l * speed };
  }
  const k = Math.min(1, dt * 6);
  return { x: vel.x + (want.x - vel.x) * k, y: vel.y + (want.y - vel.y) * k, z: vel.z + (want.z - vel.z) * k };
}
