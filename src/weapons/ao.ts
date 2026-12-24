// Oclusión de contacto entre piezas, calculada una vez al montar el arma (coste por fotograma: cero).
// Cada pieza trae horneada su propia oclusión (conversor); aquí se añade la que le hacen las piezas vecinas:
// uniones, bajo la mira, alrededor del cargador o de un accesorio. Se multiplica sobre el color de vértice.
// Desde el 24/12 el cálculo (0,3–1 s por arma en un procesador de portátil) se hace en otro hilo: ver `aocalc.ts`.
import * as THREE from "three";
import { pasosAO, type AoDatos } from "./aocalc";
import { enHilo } from "./hilo";

// Resultados por arma (misma especificación = mismas piezas en el mismo orden): el arma del suelo, la equipada, el
// inventario y la tienda montan la misma arma varias veces; el cálculo solo se hace la primera.
const memoAO = new Map<string, (Float32Array | null)[]>();
const MEMO_MAX = 32;

const mallasDe = (parts: THREE.Object3D[]) => { const out: THREE.Mesh[] = []; for (const p of parts) p.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh && m.geometry.attributes.position) out.push(m); }); return out; };

function deMemoria(parts: THREE.Object3D[], cacheKey?: string): boolean {
  const cached = cacheKey !== undefined ? memoAO.get(cacheKey) : undefined; if (!cached) return false;
  const ms = mallasDe(parts); if (ms.length !== cached.length || !ms.every((m, i) => !cached[i] || cached[i]!.length === m.geometry.attributes.position.count * 3)) return false;
  ms.forEach((m, i) => { const c = cached[i]; if (c) { m.geometry = m.geometry.clone(); m.geometry.setAttribute("color", new THREE.BufferAttribute(c.slice(), 3)); } });
  memoAO.delete(cacheKey!); memoAO.set(cacheKey!, cached); return true;
}

/** Piezas (dentro de `root`, sin centrar) en números sueltos. Las matrices se toman aquí: si luego el arma se mueve, da igual. */
function extrae(root: THREE.Object3D, parts: THREE.Object3D[], maxDist: number, rays: number, strength: number) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), M = new THREE.Matrix4(), N = new THREE.Matrix3(), v = new THREE.Vector3(), ms: THREE.Mesh[] = [], datos: AoDatos = { mallas: [], maxDist, rays, strength };
  parts.forEach((p, parte) => p.traverse((o) => {
    const m = o as THREE.Mesh, g = m.geometry; if (!m.isMesh || !g.attributes.position) return;
    M.multiplyMatrices(inv, m.matrixWorld); N.getNormalMatrix(M); const P = g.attributes.position, Q = g.attributes.normal, n = P.count, pos = new Float64Array(n * 3), nor = Q ? new Float64Array(n * 3) : null, ind = g.index, c = ind ? ind.count : n, tri = new Uint32Array(c - (c % 3));
    for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, i).applyMatrix4(M).toArray(pos, i * 3); if (nor) v.fromBufferAttribute(Q, i).applyMatrix3(N).normalize().toArray(nor, i * 3); }
    for (let i = 0; i < tri.length; i++) tri[i] = ind ? ind.getX(i) : i;
    ms.push(m); datos.mallas.push({ parte, pos, nor, tri });
  }));
  return { ms, datos };
}

function aplica(ms: THREE.Mesh[], fs: (Float32Array | null)[], parts: THREE.Object3D[], cacheKey?: string) {
  ms.forEach((m, i) => {
    const f = fs[i], g = m.geometry, n = g.attributes.position?.count ?? 0; if (!f || f.length !== n) return;
    // La geometría es compartida (caché): se copia antes de oscurecerla
    m.geometry = g.clone(); const base = m.geometry.attributes.color as THREE.BufferAttribute | undefined, col = new Float32Array(n * 3);
    for (let k = 0; k < n; k++) { const ok = base?.itemSize === 3; for (let a = 0; a < 3; a++) col[k * 3 + a] = (base ? (ok ? base.array[k * 3 + a] : base.getX(k)) : 1) * f[k]; }
    m.geometry.setAttribute("color", new THREE.BufferAttribute(col, 3)); m.geometry.userData.aoOwn = true;
  });
  if (cacheKey === undefined) return;
  memoAO.set(cacheKey, mallasDe(parts).map((m) => (m.geometry.attributes.color && m.geometry.userData.aoOwn ? (m.geometry.attributes.color.array as Float32Array).slice() : null)));
  while (memoAO.size > MEMO_MAX) memoAO.delete(memoAO.keys().next().value!);
}

/**
 * `parts`: objetos ya colocados dentro de `root` (sin centrar). Oscurece los vértices de cada pieza según cuántos
 * rayos cortos (hasta `maxDist`) chocan con OTRAS piezas. Solo se copian las geometrías que cambian.
 */
export function contactAO(root: THREE.Object3D, parts: THREE.Object3D[], maxDist = 0.022, rays = 10, strength = 0.6, cacheKey?: string) {
  if (deMemoria(parts, cacheKey)) return;
  const { ms, datos } = extrae(root, parts, maxDist, rays, strength), it = pasosAO(datos); let r = it.next(); while (!r.done) r = it.next();
  aplica(ms, r.value, parts, cacheKey);
}

/**
 * Igual que `contactAO`, pero sin parar el juego: el arma aparece al momento y la oclusión se le aplica en cuanto
 * termina (mismo resultado). En otro hilo; si no puede ser, en tramos de ~`budget` ms entre fotogramas.
 */
export async function contactAOAsync(root: THREE.Object3D, parts: THREE.Object3D[], maxDist = 0.022, rays = 10, strength = 0.6, cacheKey?: string, budget = 5, prio = 1) {
  if (deMemoria(parts, cacheKey)) return;
  const { ms, datos } = extrae(root, parts, maxDist, rays, strength); let f = await enHilo<(Float32Array | null)[]>({ que: "ao", datos }, prio);
  if (!f) {
    const it = pasosAO(datos); let t0 = performance.now(), r = it.next();
    while (!r.done) { if (performance.now() - t0 > budget) { await new Promise((k) => setTimeout(k, 0)); t0 = performance.now(); } r = it.next(); }
    f = r.value;
  }
  aplica(ms, f, parts, cacheKey);
}
