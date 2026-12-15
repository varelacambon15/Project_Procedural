// Liberación de recursos al desmontar un nivel (hall → incursión → hall). Un nivel crea geometrías, materiales y
// texturas propias; si no se liberan, cada visita deja basura en la GPU y en la RAM hasta que el navegador pierde el
// contexto WebGL (el «se me ha congelado el juego»).
// Aquí está la cuenta y la liberación en un solo sitio, y se prueba en Node con objetos de Three.js reales.

import * as THREE from "three";

/** Ranuras de textura de los materiales de Three.js (r160) que hay que liberar. */
export const TEXTURE_SLOTS = [
  "map", "roughnessMap", "metalnessMap", "normalMap", "bumpMap", "displacementMap", "alphaMap", "aoMap", "lightMap",
  "emissiveMap", "envMap", "specularMap", "clearcoatMap", "clearcoatNormalMap", "clearcoatRoughnessMap",
  "sheenColorMap", "sheenRoughnessMap", "transmissionMap", "thicknessMap", "iridescenceMap",
  "iridescenceThicknessMap", "anisotropyMap",
] as const;

export interface ResourceCounts { geometries: number; materials: number; textures: number }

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
    if (g && !sharedGeometry?.has(g)) g.dispose();
    for (const m of materialsOf(o)) m.dispose();
  });
  root.removeFromParent();
}

/**
 * Libera todo lo que cuelga de `root` y lo quita de su padre. Deduplica: una geometría o textura compartida por
 * varias piezas se libera una sola vez. Devuelve cuántos recursos únicos se han liberado.
 */
export function disposeObject3D(root: THREE.Object3D): ResourceCounts {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>(), texs = new Set<THREE.Texture>();
  root.traverse((o) => {
    const g = geometryOf(o); if (g) geos.add(g);
    for (const m of materialsOf(o)) { mats.add(m); for (const t of texturesOf(m)) texs.add(t); }
  });
  for (const g of geos) g.dispose();
  for (const t of texs) t.dispose();
  for (const m of mats) m.dispose();
  root.removeFromParent();
  root.clear();
  return { geometries: geos.size, materials: mats.size, textures: texs.size };
}