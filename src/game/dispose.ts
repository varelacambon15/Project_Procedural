// Liberación de recursos al desmontar un nivel (hall → incursión → hall). Un nivel crea geometrías, materiales y
// texturas propias; si no se liberan, cada visita deja basura en la GPU y en la RAM hasta que el navegador pierde el
// contexto WebGL (el «se me ha congelado el juego»).
// Aquí está la cuenta y la liberación en un solo sitio, y se prueba en Node con objetos de Three.js reales.

import * as THREE from "three";

/** Ranuras de textura de los materiales de Three.js (r160) que hay que liberar. */
const TEXTURE_SLOTS = [
  "map", "roughnessMap", "metalnessMap", "normalMap", "bumpMap", "displacementMap", "alphaMap", "aoMap", "lightMap",
  "emissiveMap", "envMap", "specularMap", "clearcoatMap", "clearcoatNormalMap", "clearcoatRoughnessMap",
  "sheenColorMap", "sheenRoughnessMap", "transmissionMap", "thicknessMap", "iridescenceMap",
  "iridescenceThicknessMap", "anisotropyMap",
] as const;

const SHARED = new WeakSet<object>();
/** Marca un recurso de caché (geometría de un GLB, material por color…): lo usan muchos objetos y no se libera con ninguno. */
export const share = <T extends object>(r: T): T => { SHARED.add(r); return r; };
export const isShared = (r: object): boolean => SHARED.has(r);
/** Marca como de caché todas las geometrías que cuelgan de un modelo base (sus copias las comparten). */
export function shareGeometry(root: THREE.Object3D): void { root.traverse((o) => { const g = geometryOf(o); if (g) SHARED.add(g); }); }

interface ResourceCounts { geometries: number; materials: number; textures: number }

type AnyObject = THREE.Object3D & {
  geometry?: THREE.BufferGeometry;
  material?: THREE.Material | THREE.Material[];
};

const geometryOf = (o: THREE.Object3D): THREE.BufferGeometry | null => {
  // (la geometría de un Sprite es interna y compartida por todos: liberarla rompería los demás)
  if ((o as THREE.Sprite).isSprite) return null;
  const g = (o as AnyObject).geometry;
  return g && typeof g.dispose === "function" ? g : null;
};

const materialsOf = (o: THREE.Object3D): THREE.Material[] => {
  const m = (o as AnyObject).material;
  if (!m) return [];
  return (Array.isArray(m) ? m : [m]).filter((x): x is THREE.Material => !!x && typeof x.dispose === "function");
};

const texturesOf = (m: THREE.Material): THREE.Texture[] => {
  const slots = m as unknown as Record<string, unknown>;
  const out: THREE.Texture[] = [];
  for (const key of TEXTURE_SLOTS) {
    const t = slots[key];
    if (t && (t as THREE.Texture).isTexture) out.push(t as THREE.Texture);
  }
  return out;
};

/** Las mallas instanciadas guardan además sus matrices y colores en la gráfica: no se van con la geometría. */
const disposeInstances = (o: THREE.Object3D) => { if ((o as THREE.InstancedMesh).isInstancedMesh) (o as THREE.InstancedMesh).dispose(); };

/** Recursos únicos (geometrías, materiales y texturas) que cuelgan de un objeto. */
export function countResources(root: THREE.Object3D): ResourceCounts {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), texs = new Set<THREE.Texture>();
  root.traverse((o) => {
    const g = geometryOf(o); if (g) geos.add(g);
    for (const m of materialsOf(o)) { mats.add(m); for (const t of texturesOf(m)) texs.add(t); }
  });
  return { geometries: geos.size, materials: mats.size, textures: texs.size };
}

/**
 * Libera un objeto suelto que se retira de la escena (proyectiles, avisos, chispazos de un enemigo). Los materiales
 * suelen ser nuevos por disparo: si no se liberan, cada oleada deja basura en la GPU. La geometría solo se libera si
 * no es una de las compartidas que se pasan en `sharedGeometry`.
 */
export function disposeLoose(root: THREE.Object3D, sharedGeometry?: ReadonlySet<THREE.BufferGeometry>): void {
  root.traverse((o) => {
    const g = geometryOf(o);
    if (g && !SHARED.has(g) && !sharedGeometry?.has(g)) g.dispose();
    for (const m of materialsOf(o)) if (!SHARED.has(m)) m.dispose();
    disposeInstances(o);
  });
  root.removeFromParent();
}

/**
 * Libera todo lo que cuelga de `root` (menos lo marcado con `share`) y lo quita de su padre. Deduplica: una geometría o textura compartida por
 * varias piezas se libera una sola vez. Devuelve cuántos recursos únicos se han liberado.
 */
export function disposeObject3D(root: THREE.Object3D): ResourceCounts {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), texs = new Set<THREE.Texture>();
  root.traverse((o) => {
    const g = geometryOf(o); if (g && !SHARED.has(g)) geos.add(g);
    for (const m of materialsOf(o)) if (!SHARED.has(m)) { mats.add(m); for (const t of texturesOf(m)) if (!SHARED.has(t)) texs.add(t); }
  });
  for (const g of geos) g.dispose();
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
  root.traverse(disposeInstances);
  root.removeFromParent();
  root.clear();
  return { geometries: geos.size, materials: mats.size, textures: texs.size };
}
/** Libera los búferes propios del modelo y sus pantallas de canvas.
 * Los materiales de acabado y las texturas de entorno son comunes. */
export function liberaArma(root: THREE.Object3D) {
  const propias = new Set<THREE.BufferGeometry>();
  root.traverse(o => {
    const g = geometryOf(o);
    if (g && !isShared(g)) propias.add(g);
    if (!o.userData.pantalla) return;
    for (const mat of materialsOf(o)) {
      const map = (mat as THREE.MeshBasicMaterial).map;
      if (map instanceof THREE.CanvasTexture) map.dispose();
      mat.dispose();
    }
  });
  for (const g of propias) g.dispose();
}
