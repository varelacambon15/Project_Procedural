// Choque de proyectiles con la geometría del nivel: las MISMAS cajas (Box3) con las que colisiona el jugador. Se resuelve
// por segmento contra cajas (slabs), sin raycast contra las mallas de render: es barato y vale para 40+ proyectiles.
import * as THREE from "three";

/** Cajas del nivel: es el array compartido de `world.colliders` (la arena y las incursiones añaden y quitan cajas en él,
 * así que basta con guardar la referencia). Vacío = no hay obstáculos y nada bloquea. */
let level: THREE.Box3[] = [];

/** Apunta a las cajas del nivel (una vez, al arrancar el juego; también en las pruebas). */
export function setBlockers(boxes: THREE.Box3[]) { level = boxes; }

/** Cajas del nivel en uso (solo lectura, para depurar). */
export function blockers() { return level; }

/** ¿Toca esta caja un cuerpo de radio `r` y alto `top` con los pies en `y`? */
const inBox = (b: THREE.Box3, x: number, z: number, y: number, r: number, top: number) => b.max.y > y + 0.6 && b.min.y < y + top && x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r;
/** Muro: caja larga y delgada. No se sale nunca por el otro lado. */
const isWall = (b: THREE.Box3) => { const w = b.max.x - b.min.x, d = b.max.z - b.min.z; return Math.min(w, d) <= 1.3 && Math.max(w, d) >= 3 && b.max.y - b.min.y >= 1; };
/** Hueco libre más cercano (hasta 6 m) sin cruzar ningún muro; solo para cuerpos encajados entre varias cajas. */
function gapNear(p: THREE.Vector3, r: number, top: number, boxes: THREE.Box3[]): [number, number, number] | null {
  const near = boxes.filter((b) => b.max.y > p.y + 0.6 && b.min.y < p.y + top && b.min.x < p.x + 7 && b.max.x > p.x - 7 && b.min.z < p.z + 7 && b.max.z > p.z - 7), walls = near.filter(isWall), to = new THREE.Vector3(), from = p.clone().setY(p.y + 0.7);
  for (let d = 0.4; d <= 6; d += 0.4) for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2, x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d;
    if (near.some((q) => inBox(q, x, z, p.y, r, top))) continue; to.set(x, p.y + 0.7, z); if (!walls.some((w) => segmentEntersBox(from, to, w) !== null)) return [d, x, z];
  }
  return null;
}
/**
 * Saca a un punto (los pies de un enemigo) del sólido de las cajas del nivel: si su círculo de radio `r` y tronco
 * hasta `top` (ambos sobre el punto) solapa una caja que le llega al cuerpo, lo proyecta a la cara más cercana. Dos
 * pasadas, porque la primera proyección puede meterlo en otra caja (esquinas y coberturas pegadas). Muta `p` y
 * devuelve `true` si lo movió. Es la base del unstick de los enemigos (dummies.ts): el avance de la IA es directo,
 * sin física propia, y sin esto atraviesan muros y coberturas.
 */
export function unstickPoint(p: THREE.Vector3, r: number, top: number, boxes: THREE.Box3[] = level): boolean {
  let any = false;
  for (let pass = 0; pass < 2; pass++) {
    let moved = false;
    for (const b of boxes) {
      if (p.x <= b.min.x - r || p.x >= b.max.x + r || p.z <= b.min.z - r || p.z >= b.max.z + r) continue; // (lejos: casi todas)
      // (suelo, escalones y plataformas por debajo de los pies o techo por encima: no cuentan como muro)
      if (b.max.y <= p.y + 0.6 || b.min.y >= p.y + top) continue;
      const pxL = p.x - (b.min.x - r), pxR = (b.max.x + r) - p.x;
      const pzB = p.z - (b.min.z - r), pzF = (b.max.z + r) - p.z;
      const m = Math.min(pxL, pxR, pzB, pzF);
      if (m <= 0) continue; // el círculo no toca la caja
      // Por la cara más cercana que dé a un sitio libre. (Si se mira solo la más cercana, en una grada pegada al muro la
      // salida de una es el interior del otro: el enemigo rebotaba entre las dos para siempre, dentro de la pared.)
      const e = 1e-3, outs: [number, number, number][] = [[pxL, p.x - pxL - e, p.z], [pxR, p.x + pxR + e, p.z], [pzB, p.x, p.z - pzB - e], [pzF, p.x, p.z + pzF + e]];
      outs.sort((u, v) => u[0] - v[0]); const lim = isWall(b) ? Math.min(b.max.x - b.min.x, b.max.z - b.min.z) / 2 + r + 0.01 : Infinity; // (de un muro, solo por el lado en que está)
      const go = outs.find((o) => o[0] <= lim && !boxes.some((q) => q !== b && inBox(q, o[1], o[2], p.y, r, top))) ?? gapNear(p, r, top, boxes) ?? outs[0];
      p.x = go[1]; p.z = go[2]; moved = true; any = true;
    }
    if (!moved) break;
  }
  return any;
}

/**
 * Fracción `t` ∈ [0, 1] en la que el segmento `a`→`b` entra en `box` (0 si `a` ya está dentro), o `null` si pasa de
 * largo. Tocar la caja cuenta (no hace falta penetrar): se mira el intervalo recorrido, no solo el punto final.
 */
export function segmentEntersBox(a: THREE.Vector3, b: THREE.Vector3, box: THREE.Box3): number | null {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  // Caja envolvente del segmento: con esto se descartan casi todas las cajas en cuatro comparaciones
  const lx = Math.min(a.x, b.x), hx = Math.max(a.x, b.x);
  const ly = Math.min(a.y, b.y), hy = Math.max(a.y, b.y);
  const lz = Math.min(a.z, b.z), hz = Math.max(a.z, b.z);
  if (hx < box.min.x || lx > box.max.x || hy < box.min.y || ly > box.max.y || hz < box.min.z || lz > box.max.z) return null;
  // Slabs: se recorta el intervalo [t0, t1] del segmento contra cada eje; si queda vacío, el segmento no toca la caja
  let t0 = 0, t1 = 1;
  if (Math.abs(dx) < 1e-9) { if (a.x < box.min.x || a.x > box.max.x) return null; }
  else {
    let ta = (box.min.x - a.x) / dx, tb = (box.max.x - a.x) / dx;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return null;
  }
  if (Math.abs(dy) < 1e-9) { if (a.y < box.min.y || a.y > box.max.y) return null; }
  else {
    let ta = (box.min.y - a.y) / dy, tb = (box.max.y - a.y) / dy;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return null;
  }
  if (Math.abs(dz) < 1e-9) { if (a.z < box.min.z || a.z > box.max.z) return null; }
  else {
    let ta = (box.min.z - a.z) / dz, tb = (box.max.z - a.z) / dz;
    if (ta > tb) { const t = ta; ta = tb; tb = t; }
    if (ta > t0) t0 = ta; if (tb < t1) t1 = tb; if (t0 > t1) return null;
  }
  return t0;
}

/** Caja que para a un cuerpo pero no a la vista ni a las balas (una barandilla de tubo). */
export type Hueca = THREE.Box3 & { hueca?: boolean };
/**
 * Punto en el que el segmento `a`→`b` entra en la primera caja del nivel (o de `boxes`, si se pasa), o `null` si el
 * segmento va libre. Si `a` ya está dentro de una caja, devuelve `a`. Tocar una caja es bloquear (no hace falta penetrar).
 */
export function segmentBlocked(a: THREE.Vector3, b: THREE.Vector3, boxes: THREE.Box3[] = level): THREE.Vector3 | null {
  let best = Infinity;
  for (const box of boxes) {
    if ((box as Hueca).hueca) continue;
    const t = segmentEntersBox(a, b, box);
    if (t !== null && t < best) best = t;
  }
  return best < Infinity ? new THREE.Vector3(a.x + (b.x - a.x) * best, a.y + (b.y - a.y) * best, a.z + (b.z - a.z) * best) : null;
}

// Volumen del jugador para los proyectiles: los MISMOS márgenes que la comprobación punto a punto de antes (0,55 m de
// medio ancho y de medio fondo, y de 1,2 m por debajo de los ojos a 0,6 por encima), pero barridos por el segmento.
const PLAYER_HALF = 0.55, PLAYER_DOWN = 1.2, PLAYER_UP = 0.6;
const playerBox = new THREE.Box3();

/**
 * Fracción `t` ∈ [0, 1] del segmento `a`→`b` en la que el proyectil entra en el cuerpo del jugador (ojos en `eye`), o
 * `null` si pasa de largo. Se comprueba el recorrido completo del fotograma: una bala de 110 m/s (1,8 m por paso a
 * 60 fps) que cruza al jugador entre dos fotogramas también impacta.
 */
export function segmentHitsPlayer(a: THREE.Vector3, b: THREE.Vector3, eye: THREE.Vector3): number | null {
  playerBox.min.set(eye.x - PLAYER_HALF, eye.y - PLAYER_DOWN, eye.z - PLAYER_HALF);
  playerBox.max.set(eye.x + PLAYER_HALF, eye.y + PLAYER_UP, eye.z + PLAYER_HALF);
  return segmentEntersBox(a, b, playerBox);
}

/**
 * Altura de vuelo libre en (x, z): `want` si no hay losa de por medio; si un balcón o puente la corta, por debajo de él
 * (o por encima, si quien mira está arriba). Los drones vuelan a 3,2 m, la altura de los balcones: se quedaban dentro de
 * la losa, a salvo de las balas, y la sala no se podía despejar.
 */
export function clearFlight(x: number, z: number, want: number, eyeY: number, r = 0.55, h = 0.5, boxes: THREE.Box3[] = level): number {
  let y = want;
  for (let pass = 0; pass < 2; pass++) for (const b of boxes) {
    if (b.min.y < 1.6 || b.min.y >= y + h || b.max.y <= y - h || x < b.min.x - r || x > b.max.x + r || z < b.min.z - r || z > b.max.z + r) continue;
    y = eyeY > b.max.y + 0.6 ? b.max.y + h + 0.35 : b.min.y - h - 0.2;
  }
  return Math.max(1.1, y);
}

const _caja = new THREE.Box3();
/**
 * Rebote de una bola de radio `r` (granadas) que este paso ha ido de `a` a `p` con velocidad `v`: la deja apoyada en la cara que toca
 * (muro, techo o encimera) y devuelve la fuerza del golpe contra ella, o 0 si no toca nada. Muta `p` y `v`.
 */
export function rebota(a: THREE.Vector3, p: THREE.Vector3, v: THREE.Vector3, r: number, boxes: THREE.Box3[] = level): number {
  let fuerza = 0;
  for (let paso = 0; paso < 3; paso++) { // (hasta tres caras en el mismo paso: un rincón)
    let best = Infinity, cara: THREE.Box3 | null = null;
    for (const b of boxes) {
      if ((b as Hueca).hueca) continue;
      const t = segmentEntersBox(a, p, _caja.copy(b).expandByScalar(r)); if (t !== null && t < best) { best = t; cara = b; }
    }
    if (!cara) break;
    const b = _caja.copy(cara).expandByScalar(r), q = a.clone().lerp(p, best), e = 1e-3;
    // La cara: la más cercana al punto de entrada (si ya estaba dentro, la de salida más corta)
    const d = [q.x - b.min.x, b.max.x - q.x, q.y - b.min.y, b.max.y - q.y, q.z - b.min.z, b.max.z - q.z], i = d.indexOf(Math.min(...d)), eje = (["x", "y", "z"] as const)[i >> 1], s = i % 2 ? 1 : -1;
    p.copy(q); p[eje] = (s > 0 ? b.max[eje] : b.min[eje]) + s * e; const vn = v[eje] * s;
    if (vn < 0) {
      const g = -vn, suelo = eje === "y" && s > 0; fuerza = Math.max(fuerza, g); const roza = suelo ? (g > 1.5 ? 0.6 : 0.9) : 0.75;
      for (const o of ["x", "y", "z"] as const) if (o !== eje) v[o] *= roza;
      v[eje] = suelo && g <= 1.5 ? 0 : s * g * 0.35;
    }
    a = p.clone();
  }
  return fuerza;
}
