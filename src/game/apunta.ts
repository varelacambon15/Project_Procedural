import * as THREE from "three";
import { segmentBlocked } from "./projblock";
import { sueloBajo } from "./animefx";

export interface Blanco { alive: boolean; center: THREE.Vector3; group: { position: THREE.Vector3 }; kind: { scale?: number } }

/** Suelo que hay debajo de un punto (con 30 cm de margen: un escalón cuenta); sobre una caja, 2 cm por encima para que ella misma no tape la vista. */
export const alSuelo = (p: THREE.Vector3) => { const y = sueloBajo(p.clone().setY(p.y + 0.3)); p.y = y > 0 ? y + 0.02 : y; return p; };

/**
 * Punto del suelo al que se mira, hasta `max` metros: a los pies del enemigo que esté en la mira, delante del muro que corte la vista o
 * donde la mirada toca el suelo (del piso que sea). Lo usan las súperes que caen lejos.
 */
export function puntoMirado(eye: THREE.Vector3, dir: THREE.Vector3, max: number, foes: readonly Blanco[] = []): THREE.Vector3 {
  const fin = eye.clone().addScaledVector(dir, dir.y < -0.02 ? Math.min(max, Math.max(0, eye.y) / -dir.y) : max), h = segmentBlocked(eye, fin);
  let lejos = h ? h.distanceTo(eye) : fin.distanceTo(eye), foe: Blanco | null = null;
  for (const d of foes) {
    if (!d.alive) continue; const q = d.center.clone().sub(eye), a = q.dot(dir);
    if (a > 1 && a < lejos && q.addScaledVector(dir, -a).length() < 0.75 * Math.max(1, d.kind.scale ?? 1)) { lejos = a; foe = d; }
  }
  if (foe) return alSuelo(foe.group.position.clone());
  const p = eye.clone().addScaledVector(dir, lejos); if (h) { const encima = sueloBajo(p.clone().setY(p.y + 0.05)); if (Math.abs(p.y - encima) < 0.1) return p.setY(encima); p.addScaledVector(dir, -Math.min(0.5, lejos)); } // (muro: medio metro antes)
  return p.setY(sueloBajo(p));
}

/** Sitio para plantar algo `dist` metros por delante de los pies: se queda antes del muro y baja al suelo que haya. */
export function delante(feet: THREE.Vector3, f: THREE.Vector3, dist: number): THREE.Vector3 {
  const a = feet.clone().setY(feet.y + 0.9), h = segmentBlocked(a, a.clone().addScaledVector(f, dist + 0.15)), d = h ? Math.max(0, h.distanceTo(a) - 0.15) : dist;
  return alSuelo(feet.clone().addScaledVector(f, Math.min(dist, d)));
}
