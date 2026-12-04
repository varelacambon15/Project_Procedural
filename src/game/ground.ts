// Suelo de los enemigos (04/12, ProcNet con varias alturas): por defecto el piso (y = 0); la incursión lo sustituye
// mientras está montada por «lo más alto que haya bajo (x, z) sin pasar de y» (balcones, puentes, azoteas, escalones),
// para que los enemigos puedan apostarse en alto y caer al bajar de un borde.
export const enemyGround: { at: ((x: number, z: number, maxY: number) => number) | null } = { at: null };
/** Altura del suelo de un enemigo en (x, z) que no pase de `maxY` (0 sin incursión). */
export const groundY = (x: number, z: number, maxY: number) => enemyGround.at?.(x, z, maxY) ?? 0;
