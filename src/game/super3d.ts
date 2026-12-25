// Modelos de las súperes que invocan algo con cuerpo (assets/supers3d): guantelete, leviatán (cabeza y vértebra) y disco.
// Sus súperes están retiradas: solo se piden si alguna llega a invocarse (antes, 1,2 MB en cada arranque); si alguno falta, la súper funciona igual con una forma sencilla.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type Pieza3d = "puno" | "leviatan_cabeza" | "leviatan_vertebra" | "disco";
/** Giro (grados, sobre Z y luego sobre Y) que deja cada pieza mirando a +Z y con +Y arriba. El disco, tumbado. */
const GIRO: Record<Pieza3d, [number, number]> = { puno: [0, 0], leviatan_cabeza: [30, -90], leviatan_vertebra: [0, 0], disco: [90, 0] };
const listas = new Map<Pieza3d, THREE.BufferGeometry>(), pedidas = new Set<Pieza3d>();
/** Pide los modelos (una vez). */
export function preparaSuper3d(...cuales: Pieza3d[]) {
  if (typeof document === "undefined") return;
  for (const k of cuales) { if (pedidas.has(k)) continue; pedidas.add(k);
    void new GLTFLoader().loadAsync(`./supers3d/${k}.glb`).then((g) => { let geo: THREE.BufferGeometry | null = null; g.scene.updateMatrixWorld(true); g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !geo) geo = m.geometry.clone().applyMatrix4(m.matrixWorld); });
      if (geo) { const [z, y] = GIRO[k], q = geo as THREE.BufferGeometry; q.rotateZ(THREE.MathUtils.degToRad(z)).rotateY(THREE.MathUtils.degToRad(y)); listas.set(k, q); } }).catch(() => pedidas.delete(k)); }
}
const simple: Partial<Record<Pieza3d, THREE.BufferGeometry>> = {};
/** Geometría de la pieza (compartida: no se destruye) o su forma sencilla si aún no ha cargado. */
export function pieza3d(k: Pieza3d): THREE.BufferGeometry {
  preparaSuper3d(k);
  return listas.get(k) ?? (simple[k] ??= k === "puno" ? new THREE.BoxGeometry(2, 2, 6, 4, 4, 8) : k === "disco" ? new THREE.CylinderGeometry(0.4, 0.4, 0.07, 24) : k === "leviatan_cabeza" ? new THREE.ConeGeometry(0.9, 3, 10).rotateX(Math.PI / 2) : new THREE.CylinderGeometry(0.35, 0.35, 1.5, 12).rotateX(Math.PI / 2));
}
