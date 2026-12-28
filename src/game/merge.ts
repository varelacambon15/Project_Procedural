// Fusión de mallas estáticas por material (rendimiento): cientos de mallas pequeñas con el mismo material se convierten
// en una sola, de modo que cada material cuesta una llamada de dibujo en vez de una por pieza. Lo que se anima por
// separado (piezas móviles, visibilidad propia) se deja fuera con `skip`.
import * as THREE from "three";
import { coloca, suelta } from "./geomrapida";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const M = new THREE.Matrix4();
/** Funde `list` (mallas que comparten material, sombra y orden) en una sola malla hija de `root`, en su espacio local. */
function fuse(root: THREE.Object3D, list: THREE.Mesh[], conservar = false): THREE.Mesh | null {
  const inv = root.matrixWorld.clone().invert();
  // Mismos atributos en todas: posición y normal siempre; UV y color solo si todas los tienen
  const has = (k: string) => list.every((m) => !!m.geometry.attributes[k]);
  const keepUv = has("uv"), keepColor = list.some((m) => !!m.geometry.attributes.color);
  const kc = keepColor ? Math.max(...list.map((m) => m.geometry.attributes.color?.itemSize ?? 0)) : 0, keys = ["position", "normal", ...(keepUv ? ["uv"] : []), ...(keepColor ? ["color"] : [])];
  const geos = list.map((m) => {
    const g = suelta(m.geometry, keys);
    if (!g.attributes.normal) g.computeVertexNormals();
    if (keepColor && !g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * kc).fill(1), kc));
    coloca(g, M.multiplyMatrices(inv, m.matrixWorld)); return g;
  });
  const merged = mergeGeometries(geos, false);
  if (!merged) return null;
  const first = list[0];
  const mesh = new THREE.Mesh(merged, first.material);
  // (qué vértices de la fundida son de cada pieza: lo usan las coberturas que se rompen para despegarse, breakables.ts)
  if (!conservar) { let at = 0; list.forEach((m, i) => { const n = geos[i].attributes.position.count; m.userData.slot = { mesh, start: at, count: n }; at += n; }); }
  mesh.castShadow = first.castShadow; mesh.receiveShadow = first.receiveShadow; mesh.renderOrder = first.renderOrder;
  root.add(mesh);
  if (conservar) return mesh;
  // La pieza suelta sigue en `shootables` como sombra de impacto: se le pasa su transformación de mundo a la local,
  // para que si algo le recalcula la matriz (Box3.setFromObject, worldToLocal…) no salte a coordenadas del padre.
  for (const m of list) { m.parent?.remove(m); m.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.updateMatrix(); }
  return mesh;
}

/** Fusiona las mallas bajo `root` (sin entrar en `skip`) que comparten material, sombra y orden de dibujo. */
export function mergeStatic(root: THREE.Object3D, skip: Set<THREE.Object3D> = new Set()): number {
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

/** Un objeto que se mueve entero (un ventilador, una noria): sus mallas sueltas del mismo material pasan a ser una. */
export function compacta(g: THREE.Object3D): THREE.Object3D {
  const pos = g.position.clone(), rot = g.quaternion.clone(), por = new Map<string, THREE.Mesh[]>(); g.position.set(0, 0, 0); g.quaternion.identity(); g.updateMatrixWorld(true);
  for (const o of g.children) { const m = o as THREE.Mesh; if (!m.isMesh || Array.isArray(m.material) || m.children.length || !m.visible) continue; const k = `${m.material.uuid}|${m.castShadow}|${m.receiveShadow}|${m.geometry.index ? 1 : 0}`; (por.get(k) ?? por.set(k, []).get(k)!).push(m); }
  for (const l of por.values()) if (l.length > 1) { const m = fuse(g, l); if (m) m.userData.noMerge = true; }
  g.position.copy(pos); g.quaternion.copy(rot); g.updateMatrixWorld(true); return g;
}

/** Mantiene los originales para la geometría de agarre y las pruebas de rayos.
 * Solo se dibuja su copia común, en coordenadas del arma. */
export function agrupaFijas(root: THREE.Object3D, fijas: THREE.Object3D[], ao?: Promise<void>) {
  const copias: THREE.Mesh[] = [], originales: { mesh: THREE.Mesh; mat: THREE.Material }[] = [];
  const lotes = new Map<string, THREE.Mesh[]>();
  root.updateWorldMatrix(true, true);
  const visita = (o: THREE.Object3D) => {
    if (!o.visible || o.userData.noMerge || o.name.startsWith("mov_") || o.name === "eje_gatillo") return;
    for (const hijo of o.children) visita(hijo);
    if (!(o instanceof THREE.Mesh) || o instanceof THREE.SkinnedMesh || o instanceof THREE.InstancedMesh || o.morphTargetInfluences || o.userData.agrupada) return;
    const mat = o.material;
    if (Array.isArray(mat) || !mat.visible || mat.transparent || !mat.isMeshStandardMaterial) return;
    const key = [mat.uuid, o.castShadow, o.receiveShadow, o.renderOrder, !!o.geometry.attributes.uv,
      o.geometry.attributes.color?.itemSize ?? 0].join("|");
    const lista = lotes.get(key) ?? [];
    lista.push(o);
    lotes.set(key, lista);
  };
  for (const fija of fijas) visita(fija);
  for (const lista of lotes.values()) {
    if (lista.length < 2) continue;
    const copia = fuse(root, lista, true);
    if (!copia) continue;
    copias.push(copia);
    // El worker sustituye la geometría de cada original al acabar la oclusión.
    // La copia conjunta está desindexada, así que hay que expandir esos colores.
    if (ao && copia.geometry.attributes.color?.itemSize === 3) void ao.then(() => {
      const color = copia.geometry.attributes.color;
      let base = 0;
      for (const mesh of lista) {
        const {index, attributes, userData} = mesh.geometry;
        const n = index?.count ?? attributes.position.count, c = attributes.color;
        if (userData.aoOwn && c) {
          for (let i = 0; i < n; i++) {
            const j = index ? index.getX(i) : i;
            color.setXYZ(base + i, c.getX(j), c.getY(j), c.getZ(j));
          }
          color.needsUpdate = true;
        }
        base += n;
      }
    });
    for (const o of lista) {
      originales.push({ mesh: o, mat: o.material as THREE.Material });
      o.material = oculto;
      o.userData.agrupada = true;
    }
  }
  if (!copias.length) return;
  let juntas = true;
  lotesArma.set(root, activar => {
    if (activar === juntas) return;
    juntas = activar;
    for (const copia of copias) copia.visible = activar;
    for (const {mesh, mat} of originales) mesh.material = activar ? oculto : mat;
  });
}

// El cargador y la culata recuperan sus materiales antes de animarse.
const lotesArma = new WeakMap<THREE.Object3D, (activar: boolean) => void>();
export function agrupaEnReposo(root: THREE.Object3D, activar: boolean) {
  lotesArma.get(root)?.(activar);
}

const oculto = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide });
