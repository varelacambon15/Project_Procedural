// Modelos de los coleccionables y de la medalla de jefe (assets/coleccionables/<id>.glb: una malla con textura, lado mayor = 1).
// La pieza se crea con su forma sencilla y se viste al llegar el modelo; si falta, se queda la sencilla.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

type Pieza = { geo: THREE.BufferGeometry; mat: THREE.MeshStandardMaterial };
const pedidas = new Map<string, Promise<Pieza | null>>();
function pieza(id: string): Promise<Pieza | null> {
  let p = pedidas.get(id);
  if (!p) pedidas.set(id, (p = new GLTFLoader().loadAsync(`./coleccionables/${id}.glb`).then((g) => {
    let out: Pieza | null = null;
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && !out) out = { geo: m.geometry.clone().applyMatrix4(m.matrixWorld), mat: m.material as THREE.MeshStandardMaterial }; });
    return out;
  }).catch(() => { pedidas.delete(id); return null; })));
  return p;
}
/**
 * Cambia la forma sencilla de `m` por el modelo `id`, a la mayor escala que cabe en `caja` (ancho, alto, fondo en metros) y de frente a +Z.
 * `suelo`: altura local donde apoya (sin él, se queda centrado). `aviva`: brillo propio de la textura. `tinte`: color encima.
 */
export function vistePieza(m: THREE.Mesh, id: string, caja: [number, number, number], { suelo, aviva = 0, tinte }: { suelo?: number; aviva?: number; tinte?: number } = {}) {
  if (typeof document === "undefined") return;
  void pieza(id).then((p) => {
    if (!p) return;
    const geo = p.geo.clone().rotateY(-Math.PI / 2); geo.computeBoundingBox(); // (los modelos vienen mirando a +X)
    const s = geo.boundingBox!.getSize(new THREE.Vector3()), k = Math.min(caja[0] / s.x, caja[1] / s.y, caja[2] / s.z);
    geo.center().scale(k, k, k);
    const mat = p.mat.clone(); if (tinte !== undefined) mat.color.setHex(tinte);
    if (aviva) { mat.emissive.setRGB(1, 1, 1); mat.emissiveMap = mat.map; mat.emissiveIntensity = aviva; }
    m.geometry.dispose(); (m.material as THREE.Material).dispose();
    m.geometry = geo; m.material = mat; m.rotation.set(0, 0, 0); if (suelo !== undefined) m.position.y = suelo + (s.y * k) / 2;
  });
}
