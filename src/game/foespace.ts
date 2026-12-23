// Dónde se oye a un enemigo: distancia, aire, paredes, detrás y arriba. Matemática pura y barata: unas cuentas por voz y,
// como mucho, dos segmentos contra las cajas del nivel por enemigo y consulta (las mismas cajas que paran las balas).
import * as THREE from "three";
import { segmentEntersBox } from "./projblock";
import type { Group } from "./voicepool";

export interface P3 { x: number; y: number; z: number }
export interface Ear3 { pos: P3; quat: { x: number; y: number; z: number; w: number } }
/** Caída con la distancia: volumen entero hasta `ref` m, `roll` de pendiente y silencio en `far` m (con salida suave). */
export interface Fall { ref: number; roll: number; far: number }
export const FALL: Record<Group, Fall> = {
  // (los disparos y las frases caen como hasta ahora: mismos números que `playSampleAt`)
  aviso: { ref: 3, roll: 0.55, far: 80 }, disparo: { ref: 3, roll: 0.7, far: 90 }, radio: { ref: 3, roll: 0.7, far: 80 },
  voz: { ref: 3, roll: 0.8, far: 48 }, motor: { ref: 2.5, roll: 1, far: 32 }, paso: { ref: 2.5, roll: 1.05, far: 28 },
};
/** Los pesados se oyen desde más lejos. */
export const BIG_FALL: Fall = { ref: 4, roll: 0.75, far: 46 };
export function distanceGain(d: number, f: Fall): number {
  if (d >= f.far) return 0; const g = d <= f.ref ? 1 : f.ref / (f.ref + f.roll * (d - f.ref)), edge = f.far * 0.75;
  return d > edge ? g * (1 - (d - edge) / (f.far - edge)) : g;
}

/** Tapado: 0 a la vista, 0,5 solo tapado por abajo (asoma por encima de una cobertura), 1 una pared, 1,5 dos o más. */
export type Cover = number;
const _a = new THREE.Vector3(), _b = new THREE.Vector3();
export function coverBetween(ear: P3, at: P3, boxes: readonly THREE.Box3[]): Cover {
  _a.set(ear.x, ear.y, ear.z); _b.set(at.x, at.y, at.z); let n = 0;
  for (const b of boxes) if (segmentEntersBox(_a, _b, b) !== null && ++n > 1) break;
  if (!n) return 0;
  _a.y += 0.5; _b.y += 1.3; // (¿pasa el sonido por encima de una cobertura baja?)
  let over = true; for (const b of boxes) if (segmentEntersBox(_a, _b, b) !== null) { over = false; break; }
  return over ? 0.5 : n > 1 ? 1.5 : 1;
}
const at = (c: Cover, v: [number, number, number, number]) => { const i = Math.min(2, Math.floor(c * 2)), k = Math.min(1, c * 2 - i); return v[i] + (v[i + 1] - v[i]) * k; };
/** Lo que quita una pared: volumen y agudos. */
export const occlusionGain = (c: Cover) => Math.pow(10, at(c, [0, -2.5, -6, -10]) / 20);
export const occlusionCut = (c: Cover) => Math.exp(at(c, [Math.log(15000), Math.log(4200), Math.log(1250), Math.log(700)]));
/** Agudos que se come el aire: nada hasta 6 m, unos 4,5 kHz a 35 m. */
export const airCut = (d: number) => Math.max(2500, 15000 * Math.exp(-Math.max(0, d - 6) / 24));

/** Dirección (unitaria) en el espacio del oyente: −Z delante, +X derecha, +Y arriba. */
export function direction(p: P3, e: Ear3): P3 & { d: number } {
  const dx = p.x - e.pos.x, dy = p.y - e.pos.y, dz = p.z - e.pos.z, x = -e.quat.x, y = -e.quat.y, z = -e.quat.z, w = e.quat.w;
  const tx = 2 * (y * dz - z * dy), ty = 2 * (z * dx - x * dz), tz = 2 * (x * dy - y * dx), d = Math.hypot(dx, dy, dz);
  if (d < 1e-4) return { x: 0, y: 0, z: -1, d: 0 };
  // (a menos de metro y medio se recoge hacia el centro: pegado a ti no salta de un oído a otro)
  const k = Math.min(1, d / 1.5), vx = ((dx + w * tx + (y * tz - z * ty)) / d) * k, vy = (dy + w * ty + (z * tx - x * tz)) / d, vz = (dz + w * tz + (x * ty - y * tx)) / d;
  return { x: vx, y: vy, z: Math.abs(vz) < 0.05 ? -0.05 : vz, d };
}
/** Realce de agudos según de dónde viene: detrás se apaga (la oreja tapa), arriba brilla un poco y abajo se oscurece (dB). */
export const shelfOf = (dir: P3) => -7.5 * Math.max(0, dir.z) + (dir.y > 0 ? 4 * dir.y : 2.5 * dir.y);
