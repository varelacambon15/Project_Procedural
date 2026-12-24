// Suelo de los enemigos (04/12, ProcNet con varias alturas): por defecto el piso (y = 0); la incursión lo sustituye
// mientras está montada por «lo más alto que haya bajo (x, z) sin pasar de y» (balcones, puentes, azoteas, escalones),
// para que los enemigos puedan apostarse en alto y caer al bajar de un borde.
export interface GroundPoint { x: number; z: number; y: number }
export const enemyGround: {
  at: ((x: number, z: number, maxY: number) => number) | null;
  /** Paso hacia un objetivo en alto (escaleras/pasarelas): lo fija la incursión al montar el mapa. */
  climb: ((from: GroundPoint, to: GroundPoint) => { x: number; z: number } | null) | null;
  /** Camino entre plantas (niveles a mano): siguiente punto hacia el destino, o null si se va derecho. */
  nav: ((from: GroundPoint, to: { x: number; z: number }) => { x: number; z: number } | null) | null;
} = { at: null, climb: null, nav: null };
/** Altura del suelo de un enemigo en (x, z) que no pase de `maxY` (0 sin incursión). */
export const groundY = (x: number, z: number, maxY: number) => enemyGround.at?.(x, z, maxY) ?? 0;
/** Siguiente punto de subida si el objetivo está en alto y se puede alcanzar por escalones (null = ir directo). */
export const climbStep = (from: GroundPoint, to: GroundPoint) => enemyGround.climb?.(from, to) ?? null;
