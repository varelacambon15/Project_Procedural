// Casquillos y cartuchos torneados (con pestaña, garganta y cuello): los que saltan por la ventana y los que lleva la mano.
import * as THREE from "three";

/** Perfil [radio, altura, ¿latón?] de abajo (culote) arriba (boca), en metros; el cuerpo queda centrado en el origen. */
type Punto = [number, number, 0 | 1];
const LATON = new THREE.Color(0xc8a050), PLASTICO = new THREE.Color(0x8e2018), HONDO = new THREE.Color(0x2a0d0a);
function torno(p: Punto[], lados: number, colores: boolean): THREE.BufferGeometry {
  const alto = p[p.length - 1][1], g = new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y - alto / 2)), lados);
  if (colores) {
    const n = p.length, c = new Float32Array((lados + 1) * n * 3);
    for (let i = 0; i <= lados; i++) for (let j = 0; j < n; j++) (p[j][2] ? LATON : p[j][0] < 0.004 && j > n / 2 ? HONDO : PLASTICO).toArray(c, (i * n + j) * 3);
    g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  }
  return g;
}
export type CasquilloKind = "small" | "big" | "shell";
export const CASQUILLOS: Record<CasquilloKind, THREE.BufferGeometry> = {
  // pistola: recto, con ranura de extracción
  small: torno([[0, 0.0006, 1], [0.0018, 0, 1], [0.0048, 0, 1], [0.0048, 0.0012, 1], [0.0040, 0.0016, 1], [0.0040, 0.0025, 1], [0.0048, 0.0034, 1], [0.0045, 0.0195, 1], [0.0039, 0.0195, 1], [0.0037, 0.008, 1]], 10, false),
  // fusil: abotellado
  big: torno([[0, 0.0008, 1], [0.0025, 0, 1], [0.0062, 0, 1], [0.0062, 0.0014, 1], [0.0052, 0.002, 1], [0.0052, 0.0032, 1], [0.0062, 0.0044, 1], [0.0058, 0.036, 1], [0.0039, 0.0415, 1], [0.0038, 0.05, 1], [0.0032, 0.05, 1], [0.003, 0.02, 1]], 10, false),
  // escopeta: culote de latón, cuerpo de plástico y boca plegada hacia dentro
  shell: torno([[0, 0.0012, 1], [0.003, 0, 1], [0.0108, 0, 1], [0.0108, 0.0016, 1], [0.0099, 0.0022, 1], [0.0099, 0.0150, 1], [0.0097, 0.0156, 1], [0.0097, 0.0156, 0], [0.0095, 0.0165, 0], [0.0095, 0.0625, 0], [0.0088, 0.0652, 0], [0.0070, 0.0660, 0], [0.0036, 0.0632, 0], [0, 0.0625, 0]], 16, true),
};
export const LATON_MAT = new THREE.MeshStandardMaterial({ color: 0xc8a050, metalness: 0.85, roughness: 0.3, side: THREE.DoubleSide });
export const CARTUCHO_MAT = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.15, roughness: 0.42 });
