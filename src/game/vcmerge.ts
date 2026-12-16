// Fusión por color de vértice (02/12, rendimiento): las piezas de un mismo segmento de un humanoide que solo se
// diferencian en color, rugosidad y metalicidad (traje, chaleco, oscuro, acento) se dibujan como UNA malla con un
// material que lee esos tres valores de cada vértice. Se ve igual (mismos valores por píxel) y cuesta una llamada de
// dibujo en vez de cuatro, en la pasada normal y en la de sombras.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/**
 * Material estándar con color, rugosidad y metalicidad por vértice (atributos `color` y `rm`). Es una clase (no un
 * `onBeforeCompile` suelto) para que `clone()` —trozos desmembrados que se funden— conserve el parche del shader.
 */
export class VertexPbrMaterial extends THREE.MeshStandardMaterial {
  constructor() { super({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1 }); this.name = "mat_fusion"; }
  onBeforeCompile(sh: THREE.WebGLProgramParametersWithUniforms) {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec2 rm;\nvarying vec2 vRm;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvRm = rm;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec2 vRm;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vRm.x;") // (sin mapas: el include solo leía el uniforme)
      .replace("#include <metalnessmap_fragment>", "float metalnessFactor = vRm.y;");
  }
  customProgramCacheKey() { return "vpbr"; }
}

/**
 * Fusiona `meshes` (hermanas: mismo padre) en una malla hija de ese padre, con el color, la rugosidad y la metalicidad
 * de cada material horneados en sus vértices. Devuelve null si no se puede (atributos incompatibles).
 */
export function mergeByVertexPbr(meshes: THREE.Mesh[], mat: THREE.Material): THREE.Mesh | null {
  if (meshes.length < 2) return null;
  const parent = meshes[0].parent; if (!parent) return null;
  // (16/12 pase 3: si todas las piezas traen UV se conserva — la textura procedural del acabado va como `map`
  // del material fundido; si alguna no trae, se quitan todas para que `mergeGeometries` no descarte el grupo)
  const conUv = meshes.every((m) => !!m.geometry.attributes.uv);
  const geos: THREE.BufferGeometry[] = [];
  for (const m of meshes) {
    const src = m.material as THREE.MeshStandardMaterial;
    let g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal" && !(conUv && k === "uv")) g.deleteAttribute(k);
    if (!g.attributes.normal) g.computeVertexNormals();
    m.updateMatrix(); g.applyMatrix4(m.matrix); // (al espacio del padre)
    const n = g.attributes.position.count, col = new Float32Array(n * 3), rm = new Float32Array(n * 2);
    const c = src.color ?? new THREE.Color(1, 1, 1);
    for (let i = 0; i < n; i++) { col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; rm[i * 2] = src.roughness ?? 1; rm[i * 2 + 1] = src.metalness ?? 0; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); g.setAttribute("rm", new THREE.BufferAttribute(rm, 2));
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  for (const g of geos) g.dispose();
  if (!merged) return null;
  merged.computeBoundingBox();
  // (el origen de la malla, en el centro de sus piezas: `getWorldPosition` sigue dando dónde está la pieza)
  const ctr = merged.boundingBox!.getCenter(new THREE.Vector3());
  merged.translate(-ctr.x, -ctr.y, -ctr.z); merged.computeBoundingSphere();
  const out = new THREE.Mesh(merged, mat);
  out.position.copy(ctr); out.name = `${parent.name}_f`;
  out.castShadow = meshes.some((m) => m.castShadow); out.receiveShadow = meshes.some((m) => m.receiveShadow);
  parent.add(out);
  for (const m of meshes) parent.remove(m);
  return out;
}
