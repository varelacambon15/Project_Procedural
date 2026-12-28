import { marcaDe } from "./zonas";
import * as THREE from "three";
import type { Malla } from "../../tools/lib/malla.mjs";
import { aligera } from "./aligera";
import { enHilo } from "./hilo";
import { VertexPbrMaterial } from "../game/vcmerge";

/** Triángulos de un arma vista de lejos (la de un enemigo): la del jugador lleva 12.000-24.000. */
export const TRIS_LIGERA = 4000;
/** Todas las armas ligeras comparten material: color, rugosidad y brillo van en los vértices. */
const mat = new VertexPbrMaterial();

/**
 * Versión de lejos de un arma ensamblada: una sola malla (una llamada de dibujo, en vez de una por pieza) y como mucho
 * `meta` triángulos. Quita la tornillería menuda y reduce el resto conservando la silueta. No toca el arma original.
 * Mismo espacio que `group`: los agarres de la original valen para esta.
 */
export function ligera(group: THREE.Object3D, meta = TRIS_LIGERA): THREE.Group {
  const { cruda, acaba } = prepara(group); return acaba(cruda.T.length ? aligera(cruda, meta) : null);
}
/** Igual, con la reducción (~0,1 s, bastante más en una consola portátil) en otro hilo. */
export async function ligeraAsync(group: THREE.Object3D, meta = TRIS_LIGERA): Promise<THREE.Group> {
  const { cruda, acaba } = prepara(group); if (!cruda.T.length) return acaba(null);
  return acaba((await enHilo<Malla>({ que: "ligera", datos: cruda, meta }, 0)) ?? aligera(cruda, meta));
}
function prepara(group: THREE.Object3D): { cruda: Malla; acaba: (s: Malla | null) => THREE.Group } {
  group.updateMatrixWorld(true);
  // (el estrechado del arma va en la escala del grupo y aquí no se devuelve ese grupo: si no se cuece en la malla, la ligera sale hasta un 60 % más gruesa)
  const inv = group.matrixWorld.clone().invert().premultiply(new THREE.Matrix4().makeScale(group.scale.x, group.scale.y, group.scale.z)), v = new THREE.Vector3(), M = new THREE.Matrix4();
  const P: number[] = [], T: number[] = [], R: number[] = [], mats: THREE.MeshStandardMaterial[] = [];
  // Oclusión y desgaste que ya van en los vértices de la original: media por celda de 5 mm, para pintar la reducida
  const celda = new Map<string, [number, number, number, number]>(), K = (x: number, y: number, z: number) => `${Math.round(x / 0.005)},${Math.round(y / 0.005)},${Math.round(z / 0.005)}`;
  const ve = (o: THREE.Object3D) => { for (let q: THREE.Object3D | null = o; q && q !== group.parent; q = q.parent) if (!q.visible) return false; return true; };
  group.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || m.userData.soloDetalle || !ve(m)) return;
    const mt = (Array.isArray(m.material) ? m.material[0] : m.material) as THREE.MeshStandardMaterial; if (!mt?.color || (mt.transparent && mt.opacity < 0.3)) return;
    let r = mats.indexOf(mt); if (r < 0) r = mats.push(mt) - 1;
    const g = m.geometry, pos = g.attributes.position, col = mt.vertexColors ? g.attributes.color : undefined, base = P.length / 3; if (!pos) return;
    M.multiplyMatrices(inv, m.matrixWorld);
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(M); P.push(v.x, v.y, v.z);
      if (col) { const k = `${r}:${K(v.x, v.y, v.z)}`, c = celda.get(k) ?? celda.set(k, [0, 0, 0, 0]).get(k)!; c[0] += col.getX(i); c[1] += col.getY(i); c[2] += col.getZ(i); c[3]++; }
    }
    const n = g.index ? g.index.count : pos.count, giro = M.determinant() < 0;
    for (let i = 0; i + 2 < n; i += 3) { const a = g.index ? [g.index.getX(i), g.index.getX(i + 1), g.index.getX(i + 2)] : [i, i + 1, i + 2]; T.push(base + a[0], base + a[giro ? 2 : 1], base + a[giro ? 1 : 2]); R.push(r); }
  });
  const cruda: Malla = { P: Float64Array.from(P), T: Int32Array.from(T), R: Int32Array.from(R) };
  return { cruda, acaba: (s) => pinta(s, mats, celda, K) };
}
function pinta(s: Malla | null, mats: THREE.MeshStandardMaterial[], celda: Map<string, [number, number, number, number]>, K: (x: number, y: number, z: number) => string): THREE.Group {
  const out = new THREE.Group(), v = new THREE.Vector3(); if (!s) return out;
  // Normales por vértice con canto vivo a partir de 42°
  const nt = s.T.length / 3, F = new Float32Array(nt * 3), de: number[][] = Array.from({ length: s.P.length / 3 }, () => []), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), at = (i: number, q: THREE.Vector3) => q.set(s.P[i * 3], s.P[i * 3 + 1], s.P[i * 3 + 2]);
  for (let t = 0; t < nt; t++) { at(s.T[t * 3], a); at(s.T[t * 3 + 1], b).sub(a); at(s.T[t * 3 + 2], c).sub(a); b.cross(c).toArray(F, t * 3); for (let k = 0; k < 3; k++) de[s.T[t * 3 + k]].push(t); }
  const pos = new Float32Array(nt * 9), nor = new Float32Array(nt * 9), color = new Float32Array(nt * 9), rm = new Float32Array(nt * 6), em = new Float32Array(nt * 9), cos = Math.cos(42 * THREE.MathUtils.DEG2RAD);
  for (let t = 0; t < nt; t++) {
    const m = mats[s.R[t]], e = m.emissive && m.emissiveIntensity > 0 ? m.emissiveIntensity : 0; a.fromArray(F, t * 3); const la = a.length() || 1;
    for (let k = 0; k < 3; k++) {
      const i = s.T[t * 3 + k], j = (t * 3 + k) * 3; at(i, v); v.toArray(pos, j);
      c.set(0, 0, 0); for (const u of de[i]) { b.fromArray(F, u * 3); if (b.dot(a) >= cos * (b.length() || 1) * la) c.add(b); } c.normalize().toArray(nor, j);
      const h = celda.get(`${s.R[t]}:${K(v.x, v.y, v.z)}`), w = h ? 1 / h[3] : 1;
      const ao = h ? h[0] * w : 1, mc = m.userData.metalC as THREE.Color | undefined, z = h && mc ? marcaDe(h[0], h[2]) : 0, C = mc && z > 0.5 ? mc : m.color; // (cañón y piezas de metal: zonas.ts)
      color[j] = C.r * ao; color[j + 1] = C.g * (h ? h[1] * w : 1); color[j + 2] = C.b * (mc ? ao : h ? h[2] * w : 1);
      rm[(t * 3 + k) * 2] = m.roughness ?? 0.6; rm[(t * 3 + k) * 2 + 1] = m.metalness ?? 0;
      if (e) { em[j] = m.emissive.r * e; em[j + 1] = m.emissive.g * e; em[j + 2] = m.emissive.b * e; }
    }
  }
  const g = new THREE.BufferGeometry();
  for (const [n, d, w] of [["position", pos, 3], ["normal", nor, 3], ["color", color, 3], ["rm", rm, 2], ["em", em, 3]] as const) g.setAttribute(n, new THREE.BufferAttribute(d, w));
  g.computeBoundingSphere(); out.add(mallaLigera(g));
  return out;
}
/** Malla con el material común de las armas de lejos. */
export function mallaLigera(g: THREE.BufferGeometry): THREE.Mesh { const m = new THREE.Mesh(g, mat); m.castShadow = true; m.receiveShadow = true; m.name = "arma_ligera"; return m; }
