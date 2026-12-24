// Utilidades de los tests de humanoides de 16/12 (`peana1612`, `pose1612`, `arma1612`): leer los GLB de
// `assets/enemigos/` sin WebGL ni DOM y reconstruir el árbol de nodos que monta `wrap()`
// (`src/game/enemymodels.ts`), para medir la pose y el agarre del arma sobre los vértices reales del modelo.
// No es un test: archivo de apoyo (como `fakedom.ts`).
import { readFileSync } from "node:fs";
import * as THREE from "three";
import type { HumanoidShape } from "../src/game/enemymodels";

interface Prim { attributes: Record<string, number>; indices?: number }
interface Gltf {
  nodes: { name?: string; translation?: number[]; rotation?: number[]; scale?: number[]; mesh?: number; children?: number[] }[];
  meshes: { primitives: Prim[] }[];
  accessors: { componentType?: number; count: number; bufferView?: number; byteOffset?: number }[];
  bufferViews: { byteOffset?: number; byteStride?: number }[];
  scenes?: { nodes?: number[] }[];
}
export interface Glb { json: Gltf; buf: Buffer; binStart: number }

export const glb = (shape: HumanoidShape): Glb => {
  const buf = readFileSync(new URL(`../assets/enemigos/${shape}.glb`, import.meta.url));
  let off = 12, json: Gltf | null = null, binStart = 0;
  while (off + 8 <= buf.length) {
    const len = buf.readUInt32LE(off), type = buf.readUInt32LE(off + 4);
    if (type === 0x4e4f534a) json = JSON.parse(buf.subarray(off + 8, off + 8 + len).toString("utf8")) as Gltf;
    if (type === 0x004e4942) binStart = off + 8;
    off += 8 + len;
  }
  if (!json) throw new Error(`${shape}: sin chunk JSON`);
  return { json, buf, binStart };
};

/** Vértices POSITION de un primitivo, en el espacio local del nodo. */
export function positions(g: Glb, accessor: number | undefined): number[][] {
  const out: number[][] = [];
  const a = accessor == null ? undefined : g.json.accessors[accessor];
  if (!a || a.bufferView == null) return out;
  const bv = g.json.bufferViews[a.bufferView];
  const base = (bv.byteOffset || 0) + (a.byteOffset || 0);
  // (modelos detallados de Tripo: posiciones comprimidas en enteros de 16 bits)
  if (a.componentType === 5122) { for (let k = 0; k < a.count; k++) { const o = g.binStart + base + k * (bv.byteStride ?? 6); out.push([0, 2, 4].map((q) => Math.max(g.buf.readInt16LE(o + q) / 32767, -1))); } return out; }
  if (a.componentType !== 5126) return out;
  for (let k = 0; k < a.count; k++) {
    const o = g.binStart + base + k * 12;
    out.push([g.buf.readFloatLE(o), g.buf.readFloatLE(o + 4), g.buf.readFloatLE(o + 8)]);
  }
  return out;
}

export interface Built { root: THREE.Group; rig: Map<string, THREE.Object3D> }

/**
 * Vértices locales de cada malla construida. En un `WeakMap` y no en `userData` porque `Dummy.useModel` reescribe
 * el `userData` de todas las mallas del modelo (cajas de impacto) y se lo llevaría puesto.
 */
const LOCAL = new WeakMap<THREE.Object3D, number[][]>();

/**
 * Lo mismo que hace `wrap` al cargar un GLB humanoide: jerarquía del archivo, −90° en Y (el frente del modelo pasa
 * a +Z del juego) y los brazos colgando del torso con el antebrazo colgando del brazo. La pose base
 * (`humanoidBasePose`) NO se aplica aquí: la aplican los tests que la necesiten, sobre `root` y `rig`.
 */
export function buildHumanoid(shape: HumanoidShape): Built {
  const g = glb(shape);
  const root = new THREE.Group(); root.name = `modelo_${shape}`;
  const inner = new THREE.Group();
  inner.rotation.y = -Math.PI / 2;
  root.add(inner);
  const mat = new THREE.MeshStandardMaterial();
  const made: THREE.Object3D[] = g.json.nodes.map((n, i) => {
    const o = new THREE.Object3D();
    o.name = n.name ?? `nodo${i}`;
    if (n.translation) o.position.fromArray(n.translation);
    if (n.rotation) o.quaternion.fromArray(n.rotation);
    if (n.scale && !(n.mesh != null && g.json.accessors[g.json.meshes[n.mesh].primitives[0].attributes.POSITION].componentType === 5122)) o.scale.fromArray(n.scale);
    if (n.mesh != null) {
      for (const p of g.json.meshes[n.mesh]?.primitives || []) {
        const pts = positions(g, p.attributes.POSITION), comprimido = g.json.accessors[p.attributes.POSITION].componentType === 5122;
        if (!pts.length) continue;
        // (como `sinEscala` en el juego: la escala de la compresión pasa del nodo a los vértices)
        if (comprimido && n.scale) for (const q of pts) for (let c = 0; c < 3; c++) q[c] *= n.scale[c];
        const geo = new THREE.BufferGeometry();
        geo.setAttribute("position", new THREE.Float32BufferAttribute(pts.flat(), 3));
        if (comprimido && p.indices != null) { const ia = g.json.accessors[p.indices], ib = g.binStart + (g.json.bufferViews[ia.bufferView!].byteOffset || 0) + (ia.byteOffset || 0); geo.setIndex(Array.from({ length: ia.count }, (_, k) => (ia.componentType === 5125 ? g.buf.readUInt32LE(ib + k * 4) : g.buf.readUInt16LE(ib + k * 2)))); }
        const m = new THREE.Mesh(geo, mat);
        LOCAL.set(m, pts);
        o.add(m);
      }
    }
    inner.add(o);
    return o;
  });
  g.json.nodes.forEach((n, i) => { for (const c of n.children || []) made[i].add(made[c]); });
  const rig = new Map<string, THREE.Object3D>();
  root.traverse((o) => { if (/^mov_|^pieza_|^pelvis$/.test(o.name)) rig.set(o.name, o); });
  root.updateMatrixWorld(true);
  const torso = rig.get("mov_torso");
  if (torso) for (const n of ["mov_brazo_der", "mov_brazo_izq"]) { const a = rig.get(n); if (a) torso.attach(a); }
  root.updateMatrixWorld(true);
  for (const s of ["der", "izq"]) {
    const a = rig.get("mov_brazo_" + s), b = rig.get("mov_antebrazo_" + s);
    if (a && b && b.parent !== a) a.attach(b);
  }
  return { root, rig };
}

/** Vértices de un subárbol en coordenadas del juego (con las transformadas actuales del nodo). */
export function worldVerts(node: THREE.Object3D): THREE.Vector3[] {
  node.updateWorldMatrix(true, true);
  const out: THREE.Vector3[] = [];
  node.traverse((o) => {
    const local = LOCAL.get(o as THREE.Mesh);
    if (!local) return;
    for (const p of local) out.push(new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4((o as THREE.Mesh).matrixWorld));
  });
  return out;
}
/** Vértices de las mallas del propio nodo (sin hijos): la caja de impacto de `useModel` no vale para medir el torso. */
export function ownVerts(node: THREE.Object3D): THREE.Vector3[] {
  node.updateWorldMatrix(true, true);
  const out: THREE.Vector3[] = [];
  for (const c of node.children) {
    const local = LOCAL.get(c as THREE.Mesh);
    if (!local) continue;
    for (const p of local) out.push(new THREE.Vector3(p[0], p[1], p[2]).applyMatrix4(c.matrixWorld));
  }
  return out;
}
/** Lateral respecto al eje del cuerpo (el envoltorio gira −90°: el lado del modelo es X del mundo). */
export const lado = (v: THREE.Vector3) => Math.abs(v.x);

export interface Caja { min: THREE.Vector3; max: THREE.Vector3 }
/** Caja ajustada de unos vértices. */
export function cajaDe(vs: THREE.Vector3[]): Caja {
  const min = new THREE.Vector3(Infinity, Infinity, Infinity), max = new THREE.Vector3(-Infinity, -Infinity, -Infinity);
  for (const v of vs) { min.min(v); max.max(v); }
  return { min, max };
}
/** Distancia de un punto a una caja (0 si está dentro). */
export function distCaja(v: THREE.Vector3, b: Caja): number {
  const d = (a: "x" | "y" | "z") => Math.max(b.min[a] - v[a], 0, v[a] - b.max[a]);
  return Math.hypot(d("x"), d("y"), d("z"));
}
/** Hasta qué profundidad se mete un punto dentro de la caja (0 si está fuera). */
export function fondo(v: THREE.Vector3, b: Caja): number {
  if (distCaja(v, b) > 0) return 0;
  return Math.min(b.max.x - v.x, v.x - b.min.x, b.max.y - v.y, v.y - b.min.y, b.max.z - v.z, v.z - b.min.z);
}
/** Mano: últimos 12 cm del antebrazo del modelo (nodos `mov_*`), en coordenadas del juego. */
export function manoDe(built: Built, side: "der" | "izq") {
  const vs = worldVerts(built.rig.get("mov_antebrazo_" + side)!);
  const y0 = Math.min(...vs.map((v) => v.y));
  const mano = vs.filter((v) => v.y <= y0 + 0.12);
  return { vs, mano, centro: mano.reduce((a, v) => a.add(v), new THREE.Vector3()).divideScalar(mano.length) };
}
