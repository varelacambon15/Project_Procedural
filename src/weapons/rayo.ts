// Three r160: un rayo que toca un triángulo casi sin área deja la interpolación en null y `Raycaster` lanza una excepción
// («Cannot read properties of null (reading 'dot')») en vez de seguir. Aquí devuelve el vector a cero que ya había rellenado.
import * as THREE from "three";

type Interpola = (...a: unknown[]) => unknown;
const T = THREE.Triangle as unknown as { getInterpolation: Interpola & { seguro?: boolean } };
if (!T.getInterpolation.seguro) {
  const real = T.getInterpolation;
  const segura: Interpola & { seguro?: boolean } = function (this: unknown, ...a: unknown[]) { return real.apply(T, a) ?? a[a.length - 1]; };
  segura.seguro = true;
  T.getInterpolation = segura;
}

// ---------------------------------------------------------------------------------------------------------------
// Índice de triángulos (24/12). Three prueba TODOS los triángulos de la malla en cada rayo; montar un arma lanza cientos
// contra piezas de miles de triángulos y se llevaba la mitad del tiempo (varios segundos en una consola portátil). Aquí cada
// geometría guarda un árbol de cajas la segunda vez que se la toca, y solo los triángulos que el rayo puede cruzar pasan
// por el código original de Three: el resultado es el mismo, con sus normales, UV y orden.
interface Arbol { caja: Float32Array; hijo: Int32Array; n: Int32Array; tri: Uint32Array; p: Float32Array }
interface Ficha { pos: unknown; vp: number; ind: unknown; vi: number; usos: number; arbol: Arbol | null }
const fichas = new WeakMap<THREE.BufferGeometry, Ficha>();
const MIN_TRI = 48, HOJA = 5;
const version = (a: THREE.BufferAttribute | THREE.InterleavedBufferAttribute) => ((a as THREE.InterleavedBufferAttribute).isInterleavedBufferAttribute ? (a as THREE.InterleavedBufferAttribute).data.version : (a as THREE.BufferAttribute).version);

/** Árbol de cajas de una geometría (partiendo por la media del eje más largo). */
export function indexa(g: THREE.BufferGeometry): Arbol {
  const pos = g.attributes.position, ind = g.index, T = Math.floor((ind ? ind.count : pos.count) / 3), V = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { V[i * 3] = pos.getX(i); V[i * 3 + 1] = pos.getY(i); V[i * 3 + 2] = pos.getZ(i); }
  const p = new Float32Array(T * 9), c = new Float32Array(T * 3), tri = new Uint32Array(T);
  for (let t = 0; t < T; t++) { tri[t] = t; for (let k = 0; k < 3; k++) { const v = (ind ? ind.getX(t * 3 + k) : t * 3 + k) * 3; for (let a = 0; a < 3; a++) { p[t * 9 + k * 3 + a] = V[v + a]; c[t * 3 + a] += V[v + a] / 3; } } }
  const M = Math.max(1, T * 2), caja = new Float32Array(M * 6), hijo = new Int32Array(M), n = new Int32Array(M); let libre = 1;
  const pila: number[] = [0, 0, T];
  while (pila.length) {
    const b = pila.pop()!, a = pila.pop()!, nodo = pila.pop()!, o = nodo * 6; const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], m = [0, 0, 0];
    for (let i = a; i < b; i++) { const t = tri[i]; for (let k = 0; k < 9; k++) { const v = p[t * 9 + k], e = k % 3; if (v < lo[e]) lo[e] = v; if (v > hi[e]) hi[e] = v; } m[0] += c[t * 3]; m[1] += c[t * 3 + 1]; m[2] += c[t * 3 + 2]; }
    for (let e = 0; e < 3; e++) { const pad = 1e-6 + (hi[e] - lo[e]) * 1e-6 + Math.max(Math.abs(hi[e]), Math.abs(lo[e])) * 1e-6; caja[o + e] = lo[e] - pad; caja[o + 3 + e] = hi[e] + pad; }
    if (b - a <= HOJA) { hijo[nodo] = a; n[nodo] = b - a; continue; }
    const s = [hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]], e = s[0] >= s[1] && s[0] >= s[2] ? 0 : s[1] >= s[2] ? 1 : 2, corte = m[e] / (b - a); let i = a, j = b - 1;
    while (i <= j) { if (c[tri[i] * 3 + e] < corte) i++; else { const x = tri[i]; tri[i] = tri[j]; tri[j] = x; j--; } }
    if (i === a || i === b) i = (a + b) >> 1;
    const h = libre; libre += 2; hijo[nodo] = h; pila.push(h, a, i, h + 1, i, b);
  }
  return { caja: caja.slice(0, libre * 6), hijo: hijo.slice(0, libre), n: n.slice(0, libre), tri, p };
}
/** Triángulos que el rayo cruza (con un margen mínimo: decide después el código de Three), en orden de malla. */
export function cruza(A: Arbol, o: THREE.Vector3, d: THREE.Vector3, sale: number[]): number[] {
  sale.length = 0; const ix = 1 / d.x, iy = 1 / d.y, iz = 1 / d.z, { caja, hijo, n, tri, p } = A, pila = [0];
  while (pila.length) {
    const k = pila.pop()!, q = k * 6; let a = -Infinity, b = Infinity;
    // (dirección 0 en un eje: el rayo tiene que estar dentro de la caja en ese eje)
    for (let e = 0; e < 3; e++) { const og = e === 0 ? o.x : e === 1 ? o.y : o.z, inv = e === 0 ? ix : e === 1 ? iy : iz; if (!Number.isFinite(inv)) { if (og < caja[q + e] || og > caja[q + 3 + e]) { b = -Infinity; break; } continue; } let u = (caja[q + e] - og) * inv, v = (caja[q + 3 + e] - og) * inv; if (u > v) { const x = u; u = v; v = x; } if (u > a) a = u; if (v < b) b = v; }
    if (b < a || b < 0) continue;
    if (!n[k]) { pila.push(hijo[k], hijo[k] + 1); continue; }
    for (let i = hijo[k]; i < hijo[k] + n[k]; i++) {
      const t = tri[i], w = t * 9, ax = p[w], ay = p[w + 1], az = p[w + 2], e1x = p[w + 3] - ax, e1y = p[w + 4] - ay, e1z = p[w + 5] - az, e2x = p[w + 6] - ax, e2y = p[w + 7] - ay, e2z = p[w + 8] - az;
      const hx = d.y * e2z - d.z * e2y, hy = d.z * e2x - d.x * e2z, hz = d.x * e2y - d.y * e2x, det = e1x * hx + e1y * hy + e1z * hz;
      if (det !== 0) { const f = 1 / det, sx = o.x - ax, sy = o.y - ay, sz = o.z - az, u = f * (sx * hx + sy * hy + sz * hz); if (u < -1e-3 || u > 1.001) continue; const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x, v = f * (d.x * qx + d.y * qy + d.z * qz); if (v < -1e-3 || u + v > 1.001) continue; }
      sale.push(t);
    }
  }
  return sale.length > 1 ? sale.sort((x, y) => x - y) : sale;
}
type Calcula = (r: THREE.Raycaster, out: THREE.Intersection[], local: THREE.Ray) => void;
const P = THREE.Mesh.prototype as unknown as { _computeIntersections: Calcula & { indice?: boolean } };
/** Para comparar con el cálculo de Three (pruebas). */ export const indice = { activo: true };
if (P._computeIntersections && !P._computeIntersections.indice) {
  const real = P._computeIntersections, sale: number[] = [];
  const rapido: Calcula & { indice?: boolean } = function (this: THREE.Mesh, r, out, local) {
    const g = this.geometry, pos = g.attributes.position, ind = g.index, dr = g.drawRange, total = pos ? (ind ? ind.count : pos.count) : 0;
    if (!indice.activo || total < MIN_TRI * 3 || (this as unknown as THREE.SkinnedMesh).isSkinnedMesh || g.morphAttributes.position || dr.start !== 0 || dr.count < total) return real.call(this, r, out, local);
    let f = fichas.get(g); const vp = version(pos), vi = ind ? ind.version : -1;
    if (!f || f.pos !== pos || f.vp !== vp || f.ind !== ind || f.vi !== vi) fichas.set(g, (f = { pos, vp, ind, vi, usos: 0, arbol: null }));
    if (!f.arbol) { if (++f.usos < 2) return real.call(this, r, out, local); f.arbol = indexa(g); }
    const s0 = dr.start, c0 = dr.count;
    try { for (const t of cruza(f.arbol, local.origin, local.direction, sale)) { dr.start = t * 3; dr.count = 3; real.call(this, r, out, local); } } finally { dr.start = s0; dr.count = c0; }
  };
  rapido.indice = true; P._computeIntersections = rapido;
}
