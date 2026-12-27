// Lo que se ve más allá del borde en los niveles al aire libre: siluetas grandes con sus luces, en una sola malla sin luz ni niebla.
// La fundición: el horno alto (la meta de la etapa, se ve desde todos sus niveles), las estufas, las chimeneas y las naves.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Nivel } from "../../data/niveles/tipos";

const NOCHE = new THREE.Color(0x0c1119), BORDE = new THREE.Color(0x3a4c62), ASCUA = new THREE.Color(0x7c4a2c);
export function horizonte(n: Nivel): THREE.Group {
  const g = new THREE.Group(), hechos: THREE.BufferGeometry[] = [], luces: THREE.BufferGeometry[] = [], c = new THREE.Color();
  /** Pinta un cuerpo: más claro por arriba y por el lado de la luna, y teñido de ascua cerca de `calor`. */
  const cuerpo = (q: THREE.BufferGeometry, calor = 0) => { q = q.index ? q.toNonIndexed() : q; q.deleteAttribute("uv"); q.computeVertexNormals(); const p = q.attributes.position, m = q.attributes.normal, a = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { c.copy(NOCHE).lerp(BORDE, Math.max(0, m.getY(i)) * 0.6 + Math.max(0, -m.getX(i)) * 0.45 + 0.1).lerp(ASCUA, calor * Math.max(0, 1 - p.getY(i) / 62) * (0.12 + 0.75 * Math.max(0, m.getZ(i)))); c.toArray(a, i * 3); } q.setAttribute("color", new THREE.BufferAttribute(a, 3)); hechos.push(q); };
  const luz = (x: number, y: number, z: number, w: number, h: number, hex: number, k: number) => { const q = new THREE.PlaneGeometry(w, h).toNonIndexed().translate(x, y, z); q.deleteAttribute("uv"); q.deleteAttribute("normal"); c.setHex(hex).multiplyScalar(k); q.setAttribute("color", new THREE.BufferAttribute(new Float32Array(Array.from({ length: 6 }, () => c.toArray()).flat()), 3)); luces.push(q); };
  const caja = (x: number, y: number, z: number, w: number, h: number, d: number, calor = 0, giro = 0) => cuerpo(new THREE.BoxGeometry(w, h, d).rotateZ(giro).translate(x, y + h / 2, z), calor), tubo = (x: number, y: number, z: number, r0: number, r1: number, h: number, calor = 0, s = 20) => cuerpo(new THREE.CylinderGeometry(r1, r0, h, s).translate(x, y + h / 2, z), calor);
  const X = n.ancho * 0.66, Z = -58;
  // Horno alto: crisol, vientre, cuba, tragante, bajante de gases y el plano inclinado por donde sube la carga
  tubo(X, 0, Z, 9.5, 9.5, 9, 1); tubo(X, 9, Z, 8, 10.5, 7, 0.8, 24); tubo(X, 16, Z, 10.5, 6.4, 26, 0.35, 24); tubo(X, 42, Z, 5, 5, 6); caja(X, 48, Z, 14, 1.2, 14); caja(X - 4, 49, Z, 3, 11, 3); caja(X + 4, 49, Z, 3, 11, 3); tubo(X, 49, Z, 2.4, 1.4, 15); caja(X, 60, Z, 12, 1, 2);
  for (const y of [12, 19, 26, 33, 40]) { caja(X, y, Z, 23 - y * 0.2, 0.6, 23 - y * 0.2, 0.4); for (let i = 0; i < 6; i++) luz(X - 9 + i * 3.6 + (y % 2), y + 1.7, Z + 12 - y * 0.1, 1, 0.55, 0xffd9a0, 2.4); for (let i = 0; i < 24; i++) caja(X - 11.5 + y * 0.1 + i, y + 0.6, Z + 11.5 - y * 0.1, 0.08, 1.2, 0.08); caja(X, y + 1.8, Z + 11.5 - y * 0.1, 23 - y * 0.2, 0.1, 0.1, 0.4); }
  luz(X, 58, Z + 3, 2.2, 5.5, 0xff8a2a, 3.2); luz(X, 57, Z + 3.1, 1.1, 3, 0xffe0a0, 4); for (const x of [-5, 5]) luz(X + x, 61.8, Z + 1.4, 0.9, 0.9, 0xff2a18, 3);
  for (const [x, z] of [[-11, 11], [11, 11], [-11, -11], [11, -11]]) caja(X + x, 0, Z + z, 1.3, 48, 1.3, 0.3); cuerpo(new THREE.BoxGeometry(3.4, 74, 3).rotateZ(-0.86).translate(X - 33, 25, Z), 0.2); for (let i = 0; i < 9; i++) luz(X - 58 + i * 6.3, 4.6 + i * 5.4, Z + 1.7, 0.45, 0.45, 0xfff0c8, 1.6);
  cuerpo(new THREE.CylinderGeometry(1.5, 1.5, 40, 14).rotateZ(-0.52).translate(X + 15, 44, Z)); tubo(X + 25, 0, Z, 5, 5, 25); tubo(X + 25, 25, Z, 5, 1, 4);
  luz(X, 5.4, Z + 9.7, 9, 3.2, 0xff6a1c, 2.2); luz(X, 5.2, Z + 9.8, 5.5, 1.6, 0xffc060, 3.2); luz(X - 6, 1.6, Z + 9.9, 14, 0.9, 0xff5210, 1.8);
  // Estufas de viento y chimeneas con su baliza
  for (let i = 0; i < 3; i++) { const x = X - 62 - i * 10; tubo(x, 0, Z - 6, 4, 4, 30); cuerpo(new THREE.SphereGeometry(4, 18, 8, 0, 6.3, 0, 1.57).translate(x, 30, Z - 6)); caja(x, 0, Z - 1.5, 1.2, 28, 1.2); luz(x, 24, Z - 1.9, 0.5, 0.4, 0xffd9a0, 1.5); }
  for (const [x, z, h] of [[X - 48, Z - 22, 66], [X + 44, Z - 12, 58], [X + 56, Z - 20, 72], [-46, 6, 50]]) { tubo(x, 0, z, 3, 1.8, h); caja(x, h - 9, z, 5, 0.4, 5); luz(x, h - 7.6, z + 2.4, 0.8, 0.8, 0xff2a18, 2.6); luz(x, h * 0.55, z + 2.7, 0.7, 0.7, 0xff2a18, 2); }
  // Naves a los lados: dientes de sierra con los lucernarios encendidos
  for (const [x0, z, w, h] of [[-52, -14, 44, 17], [n.ancho + 10, -10, 52, 19], [-60, 34, 40, 13], [n.ancho + 14, 40, 44, 14]] as const) { caja(x0 + w / 2, 0, z - 8, w, h, 16, 0.05); for (let i = 0; i < Math.floor(w / 7); i++) { const x = x0 + 3.5 + i * 7; cuerpo(new THREE.CylinderGeometry(4, 4, 15, 3).rotateX(Math.PI / 2).scale(1, 0.62, 1).translate(x, h + 0.6, z - 8), 0); luz(x, h * 0.55, z + 0.1, 4.6, h * 0.24, 0xff8a3a, 0.75 + ((i * 7) % 5) * 0.12); } }
  // Puentes de tubería al fondo
  for (const y of [15, 17.2]) { cuerpo(new THREE.CylinderGeometry(1, 1, 190, 12).rotateZ(Math.PI / 2).translate(n.ancho / 2, y + 6, -34)); } for (let i = 0; i < 9; i++) caja(n.ancho / 2 - 88 + i * 22, 0, -34, 0.9, 21, 2.4);
  const capa = (l: THREE.BufferGeometry[], orden: number) => { const m = new THREE.Mesh(mergeGeometries(l)!, new THREE.MeshBasicMaterial({ vertexColors: true, fog: false })); m.name = "horizonte"; m.frustumCulled = false; m.renderOrder = orden; m.raycast = () => {}; m.userData.noMerge = m.userData.noBlock = true; m.matrixAutoUpdate = false; g.add(m); };
  for (const [q, de] of [[hechos, 0], [luces, 0]] as const) for (const m of q) { void de; const p = m.attributes.position; for (let i = 0; i < p.count; i++) if (p.getZ(i) < -36 && Math.abs(p.getX(i) - X) < 62) p.setXYZ(i, X + (p.getX(i) - X) * 1.25, p.getY(i) * 1.25, p.getZ(i)); }
  capa(hechos, 1); capa(luces, 2); g.name = "horizonte"; return g;
}
