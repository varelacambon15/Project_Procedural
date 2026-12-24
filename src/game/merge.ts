// Fusión de mallas estáticas por material (rendimiento): cientos de mallas pequeñas con el mismo material se convierten
// en una sola, de modo que cada material cuesta una llamada de dibujo en vez de una por pieza. Lo que se anima por
// separado (piezas móviles, visibilidad propia) se deja fuera con `skip`.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Sonda del interior de prep/fuse (solo medición, tools/merge-prep-costes.ts): apagada por defecto;
 *  la arma raid.ts solo en su llamada principal de buildMap y acumula ms/conteos por subfase de prep. */
export const mergeProbe = {
  on: false, armed: false,
  headerMs: 0, cloneMs: 0, attrsMs: 0, applyMs: 0, prepMs: 0, totalMs: 0,
  calls: 0, groups: 0, pieces: 0, verts: 0, deindexed: 0, normals: 0,
  reset() { this.headerMs = this.cloneMs = this.attrsMs = this.applyMs = this.prepMs = this.totalMs = 0; this.calls = this.groups = this.pieces = this.verts = this.deindexed = this.normals = 0; },
};
const measuring = () => mergeProbe.on && mergeProbe.armed;

/** Funde `list` (mallas que comparten material, sombra y orden) en una sola malla hija de `root`, en su espacio local. */
function fuse(root: THREE.Object3D, list: THREE.Mesh[]): THREE.Mesh | null {
  const fp0 = measuring() ? performance.now() : 0;
  const inv = root.matrixWorld.clone().invert();
  // Mismos atributos en todas: posición y normal siempre; UV y color solo si todas los tienen
  const has = (k: string) => list.every((m) => !!m.geometry.attributes[k]);
  const keepUv = has("uv"), keepColor = list.some((m) => !!m.geometry.attributes.color);
  const mpF = measuring(); let pieceT = mpF ? performance.now() : 0;
  if (mpF) mergeProbe.headerMs += pieceT - fp0;
  const geos = list.map((m) => {
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    if (mpF) { const t = performance.now(); mergeProbe.cloneMs += t - pieceT; mergeProbe.pieces++; mergeProbe.verts += g.attributes.position.count; if (m.geometry.index) mergeProbe.deindexed++; pieceT = t; }
    for (const k of Object.keys(g.attributes)) if (!(k === "position" || k === "normal" || (k === "uv" && keepUv) || (k === "color" && keepColor))) g.deleteAttribute(k);
    if (!g.attributes.normal) { g.computeVertexNormals(); if (mpF) mergeProbe.normals++; }
    if (keepColor && !g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    if (mpF) { const t = performance.now(); mergeProbe.attrsMs += t - pieceT; pieceT = t; }
    g.applyMatrix4(inv.clone().multiply(m.matrixWorld));
    g = g.index ? g.toNonIndexed() : g;
    if (mpF) { const t = performance.now(); mergeProbe.applyMs += t - pieceT; pieceT = t; }
    return g;
  });
  if (mpF) mergeProbe.prepMs += performance.now() - fp0;
  const merged = mergeGeometries(geos, false);
  if (!merged) return null;
  const first = list[0];
  const mesh = new THREE.Mesh(merged, first.material);
  mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
  root.add(mesh);
  // La pieza suelta sigue en `shootables` como sombra de impacto: se le pasa su transformación de mundo a la local,
  // para que si algo le recalcula la matriz (Box3.setFromObject, worldToLocal…) no salte a coordenadas del padre.
  for (const m of list) { m.parent?.remove(m); m.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.updateMatrix(); }
  return mesh;
}

/** Fusiona las mallas bajo `root` (sin entrar en `skip`) que comparten material, sombra y orden de dibujo. */
export function mergeStatic(root: THREE.Object3D, skip: Set<THREE.Object3D> = new Set()): number {
  const mp = measuring(), m0 = mp ? performance.now() : 0;
  root.updateMatrixWorld(true);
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
  let removed = 0;
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    if (fuse(root, list)) removed += list.length;
  }
  if (mp) { mergeProbe.totalMs += performance.now() - m0; mergeProbe.calls++; mergeProbe.groups += groups.size; }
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
