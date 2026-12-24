// Fusión de mallas estáticas por material (rendimiento): cientos de mallas pequeñas con el mismo material se convierten
// en una sola, de modo que cada material cuesta una llamada de dibujo en vez de una por pieza. Lo que se anima por
// separado (piezas móviles, visibilidad propia) se deja fuera con `skip`.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Sonda de mergeStatic (solo medición, tools/merge-costes.ts): apagada por defecto y sin coste medible
 *  apagada; la arma raid.ts solo en su llamada principal de buildMap y acumula ms por fase de fuse/mergeStatic. */
export const mergeProbe = {
  on: false, armed: false,
  matrixMs: 0, walkMs: 0, prepMs: 0, mergeMs: 0, meshMs: 0, totalMs: 0,
  calls: 0, groups: 0, mergedMeshes: 0, removed: 0,
  reset() { this.matrixMs = this.walkMs = this.prepMs = this.mergeMs = this.meshMs = this.totalMs = 0; this.calls = this.groups = this.mergedMeshes = this.removed = 0; },
};
const measuring = () => mergeProbe.on && mergeProbe.armed;

/** Funde `list` (mallas que comparten material, sombra y orden) en una sola malla hija de `root`, en su espacio local. */
function fuse(root: THREE.Object3D, list: THREE.Mesh[]): THREE.Mesh | null {
  const fp0 = measuring() ? performance.now() : 0;
  const inv = root.matrixWorld.clone().invert();
  // Mismos atributos en todas: posición y normal siempre; UV y color solo si todas los tienen
  const has = (k: string) => list.every((m) => !!m.geometry.attributes[k]);
  const keepUv = has("uv"), keepColor = list.some((m) => !!m.geometry.attributes.color);
  const geos = list.map((m) => {
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (!(k === "position" || k === "normal" || (k === "uv" && keepUv) || (k === "color" && keepColor))) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (keepColor && !g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    g = g.index ? g.toNonIndexed() : g;
    return g;
  });
  const fp1 = measuring() ? performance.now() : 0;
  if (measuring()) mergeProbe.prepMs += fp1 - fp0;
  const merged = mergeGeometries(geos, false);
  const fp2 = measuring() ? performance.now() : 0;
  if (measuring()) mergeProbe.mergeMs += fp2 - fp1;
  if (!merged) return null;
  const first = list[0];
  const mesh = new THREE.Mesh(merged, first.material);
  mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
  root.add(mesh);
  // La pieza suelta sigue en `shootables` como sombra de impacto: se le pasa su transformación de mundo a la local,
  // para que si algo le recalcula la matriz (Box3.setFromObject, worldToLocal…) no salte a coordenadas del padre.
  for (const m of list) { m.parent?.remove(m); m.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.updateMatrix(); }
  if (measuring()) mergeProbe.meshMs += performance.now() - fp2;
  return mesh;
}

/** Fusiona las mallas bajo `root` (sin entrar en `skip`) que comparten material, sombra y orden de dibujo. */
export function mergeStatic(root: THREE.Object3D, skip: Set<THREE.Object3D> = new Set()): number {
  const mp = measuring(), m0 = mp ? performance.now() : 0;
  root.updateMatrixWorld(true);
  const m1 = mp ? performance.now() : 0;
  if (mp) mergeProbe.matrixMs += m1 - m0;
  const groups = new Map<string, THREE.Mesh[]>();
  const walk = (o: THREE.Object3D) => {
    if (skip.has(o)) return;
    for (const c of o.children) walk(c);
    const m = o as THREE.Mesh;
    if (!m.isMesh || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || !m.visible || m.userData.noMerge) return;
    const key = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}|${m.renderOrder}|${m.geometry.index ? 1 : 0}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(m);
  };
  walk(root);
  if (mp) { mergeProbe.walkMs += performance.now() - m1; mergeProbe.calls++; mergeProbe.groups += groups.size; }
  let removed = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    if (fuse(root, list)) { removed += list.length; if (mp) { mergeProbe.mergedMeshes++; mergeProbe.removed += list.length; } }
  }
  if (mp) mergeProbe.totalMs += performance.now() - m0;
  return removed;
}

/**
 * Fusiona una lista de objetos que se encienden y apagan juntos (p. ej. los `dayOnly` del hall): las mallas sueltas
 * que comparten padre, material, sombra y orden pasan a ser una sola malla por grupo, hija del mismo padre (si el
 * padre se mueve u oculta, la fusionada lo sigue). Devuelve la lista nueva (fusionadas + lo que no se pudo fusionar),
 * para seguir alternando su visibilidad igual que antes. Solo para piezas estaticas sin colisión/disparo propios.
 */
export function mergeList(list: THREE.Object3D[]): THREE.Object3D[] {
  const groups = new Map<string, THREE.Mesh[]>();
  const out: THREE.Object3D[] = [];
  for (const o of list) {
    const m = o as THREE.Mesh;
    if (!m.isMesh || !m.parent || (m as unknown as THREE.InstancedMesh).isInstancedMesh || Array.isArray(m.material) || m.children.length || m.userData.noMerge) { out.push(o); continue; }
    const key = `${m.parent.uuid}|${m.material.uuid}|${m.castShadow}|${m.receiveShadow}|${m.renderOrder}|${m.visible}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(m);
  }
  for (const g of groups.values()) {
    if (g.length < 2) { out.push(...g); continue; }
    const parent = g[0].parent!; parent.updateMatrixWorld(true);
    const mesh = fuse(parent, g);
    if (mesh) { mesh.visible = g[0].visible; out.push(mesh); } else out.push(...g);
  }
  return out;
}
