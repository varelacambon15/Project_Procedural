// E36-1: colocación de la barra de vida de los enemigos (sin DOM, para poder probarla).
import * as THREE from "three";

/** Margen superior (px): con el enemigo encima, la barra se queda en el borde en vez de salirse de la pantalla. */
export const BAR_TOP = 30;
/** Distancia máxima a la que se enseña una barra (m). */
export const BAR_FAR = 70;

/** Escala de la barra: 1 hasta 14 m y, de lejos, hasta 0,38 (antes 0,55: a 50 m la barra medía 5 veces el enemigo). */
export const barScale = (dist: number) => THREE.MathUtils.clamp(14 / dist, 0.38, 1);
/** Más allá de esta distancia (m) la barra va sin nombre: solo la franja de vida. */
export const NAME_FAR = 32;

/** Punto de pantalla (px) de un punto del mundo; null si queda detrás de la cámara o fuera por los lados. */
export function barPoint(at: THREE.Vector3, camera: THREE.Camera, w: number, h: number): { x: number; y: number; nx: number; ny: number; dist: number } | null {
  camera.updateWorldMatrix(true, false); // (en una cámara, también rehace matrixWorldInverse)
  const dist = at.distanceTo(new THREE.Vector3().setFromMatrixPosition(camera.matrixWorld)), p = at.clone().applyMatrix4(camera.matrixWorldInverse);
  if (p.z >= -0.05) return null;
  p.applyMatrix4(camera.projectionMatrix); if (Math.abs(p.x) > 1.15) return null;
  return { x: (p.x * 0.5 + 0.5) * w, y: Math.max(BAR_TOP, (-p.y * 0.5 + 0.5) * h), nx: p.x, ny: p.y, dist };
}

/**
 * Altura (m, sobre los pies y sin escala) de la barra en los tipos cuyo `top` no coincide con su malla: `top` también manda
 * en el corte de aparición, así que no se toca. Medido con la malla ya cargada: el condensador la llevaba 1,05 m por
 * encima de la cabeza, el dron 0,53 y la araña 0,34; al pilón y a cuatro humanoides les cortaba la parte de arriba.
 */
const BAR_AT: Record<string, number> = { condenser: 1.66, drone: 0.3, spider: 0.98, pylon: 3.15, caster: 2.05, cyberrifle: 2.12, cyberpistol: 2.03, cyberblade: 2.03, glitch: 2.1, nodule: 0.92, coremod: 0.92, roller: 0.92 };
export const barHeight = (k: { key: string; top?: number; scale?: number }) => (BAR_AT[k.key] ?? k.top ?? 2.45) * (k.scale ?? 1);
