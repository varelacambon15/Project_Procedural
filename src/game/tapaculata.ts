// Al apuntar se esconde la culata (queda pegada al ojo) y en bastantes armas el cajón es hueco por detrás: se veía la mano por
// dentro. Aquí se saca una tapa del contorno trasero del cajón, metida 4 mm: donde ya está cerrado queda dentro y no se ve.
import * as THREE from "three";
import { leeXYZ } from "../weapons/leer";

const MAT = new THREE.MeshBasicMaterial({ color: 0x222327, fog: false });
/** Contorno convexo de unos puntos (z, y), en sentido antihorario. */
export function contorno(P: [number, number][]): [number, number][] {
  const L = [...P].sort((a, b) => a[0] - b[0] || a[1] - b[1]), giro = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const medio = (Q: [number, number][]) => { const h: [number, number][] = []; for (const p of Q) { while (h.length > 1 && giro(h[h.length - 2], h[h.length - 1], p) <= 1e-12) h.pop(); h.push(p); } h.pop(); return h; };
  return [...medio(L), ...medio(L.reverse())];
}
/** Tapa para la trasera de `cajon`, en coordenadas de `raiz`; null si por detrás acaba en punta o en un tubo fino. */
export function tapaCulata(cajon: THREE.Object3D, raiz: THREE.Object3D): THREE.Mesh | null {
  raiz.updateMatrixWorld(true); const inv = raiz.matrixWorld.clone().invert(), M = new THREE.Matrix4(), v = new THREE.Vector3(), P: number[] = []; let x0 = Infinity, capa: THREE.Layers | null = null;
  cajon.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return; M.multiplyMatrices(inv, m.matrixWorld); const V = leeXYZ(m.geometry.attributes.position), I = m.geometry.index, n = I ? I.count : V.length / 3; capa ??= m.layers;
    for (let k = 0; k < n; k++) { const i = (I ? I.getX(k) : k) * 3; v.set(V[i], V[i + 1], V[i + 2]).applyMatrix4(M); P.push(v.x, v.y, v.z); if (v.x < x0) x0 = v.x; } });
  const cerca: [number, number][] = []; for (let i = 0; i < P.length; i += 3) if (P[i] < x0 + 0.006) cerca.push([P[i + 2], P[i + 1]]);
  if (cerca.length < 6) return null; const C = contorno(cerca); let area = 0; for (let i = 0; i < C.length; i++) { const a = C[i], b = C[(i + 1) % C.length]; area += (a[0] * b[1] - a[1] * b[0]) / 2; }
  if (C.length < 3 || Math.abs(area) < 4e-4) return null;
  const cz = C.reduce((q, c) => q + c[0], 0) / C.length, cy = C.reduce((q, c) => q + c[1], 0) / C.length, pos: number[] = []; const p = (c: [number, number]) => pos.push(x0 + 0.004, cy + (c[1] - cy) * 0.94, cz + (c[0] - cz) * 0.94);
  for (let i = 1; i < C.length - 1; i++) { p(C[0]); p(C[i]); p(C[i + 1]); }
  const g = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); // (antihorario en z,y mira hacia −x)
  const t = new THREE.Mesh(g, MAT); t.name = "tapa_culata"; t.visible = false; t.castShadow = false; if (capa) t.layers.mask = (capa as THREE.Layers).mask; raiz.add(t); return t;
}
