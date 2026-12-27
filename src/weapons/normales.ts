// Normales ponderadas: en los modelos antiguos cada vértice promediaba por igual la cara grande y el bisel de al lado, y las
// caras planas salían con manchas de luz (aspecto de plastilina). Aquí manda la cara grande: lo plano queda plano y la
// curva de luz se reparte solo por el bisel.
import * as THREE from "three";
import { clavePos } from "./leer";

/** Triángulos agrupados en paños: vecinos por una arista cuyo ángulo no pasa de `ang` (rad). */
function mide(P: THREE.BufferAttribute, ind: ArrayLike<number> | null) {
  const n = ind ? ind.length : P.count, T = Math.floor(n / 3), ids = new Map<number, number>(), v = new Int32Array(T * 3), N = new Float32Array(T * 3), area = new Float32Array(T), de = (i: number) => (ind ? ind[i] : i), lug = new Int32Array(P.count).fill(-1);
  for (let i = 0; i < T * 3; i++) { const j = de(i); if (lug[j] < 0) { const k = clavePos(P.getX(j), P.getY(j), P.getZ(j), 2e4); let q = ids.get(k); if (q === undefined) ids.set(k, q = ids.size); lug[j] = q; } v[i] = lug[j]; }
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
  for (let t = 0; t < T; t++) { a.fromBufferAttribute(P, de(t * 3)); b.fromBufferAttribute(P, de(t * 3 + 1)).sub(a); c.fromBufferAttribute(P, de(t * 3 + 2)).sub(a); b.cross(c); const L = b.length(); area[t] = L / 2; if (L > 0) b.divideScalar(L); N[t * 3] = b.x; N[t * 3 + 1] = b.y; N[t * 3 + 2] = b.z; }
  const punto = (s: number, t: number) => N[s * 3] * N[t * 3] + N[s * 3 + 1] * N[t * 3 + 1] + N[s * 3 + 2] * N[t * 3 + 2], V = ids.size, aris = new Map<number, number>(), pares: number[] = [];
  for (let t = 0; t < T; t++) if (area[t] > 0) for (let e = 0; e < 3; e++) { const p = v[t * 3 + e], q = v[t * 3 + (e + 1) % 3], k = Math.min(p, q) * V + Math.max(p, q), o = aris.get(k); if (o === undefined) aris.set(k, t); else pares.push(o, t); }
  const panos = (cos: number) => { const par = Int32Array.from({ length: T }, (_, t) => t), raiz = (t: number) => { while (par[t] !== t) t = par[t] = par[par[t]]; return t; }; for (let k = 0; k < pares.length; k += 2) if (punto(pares[k], pares[k + 1]) > cos) par[raiz(pares[k + 1])] = raiz(pares[k]); return par.map((_, t) => raiz(t)); };
  return { T, V, v, N, area, punto, panos, de };
}

/**
 * Rehace una malla por paños: `marca` (0..1 por vértice) pasa a ser la misma en todo el paño (la que cubra más superficie) y, si `cresta` > 0,
 * las normales se ponderan por el tamaño de la cara (con `respeta`, las aristas vivas que ya traía siguen vivas). Solo se repiten los vértices que hacen falta. Devuelve la marca de cada vértice nuevo.
 */
export function porPanos(g: THREE.BufferGeometry, marca: ArrayLike<number>, cresta = 0, respeta = false): Uint8Array {
  const P = g.attributes.position as THREE.BufferAttribute, ind = g.index ? (g.index.array as ArrayLike<number>) : null, m = mide(P, ind), { T, V, v, N, area, punto, de } = m;
  const R = m.panos(0.88), suma = new Float64Array(T), total = new Float64Array(T), mt = new Uint8Array(T);
  for (let t = 0; t < T; t++) { total[R[t]] += area[t]; suma[R[t]] += area[t] * (marca[de(t * 3)] + marca[de(t * 3 + 1)] + marca[de(t * 3 + 2)]) / 3; }
  for (let t = 0; t < T; t++) mt[t] = suma[R[t]] > total[R[t]] * 0.5 ? 1 : 0;
  let nor: Float32Array | null = null;
  if (cresta > 0) {
    nor = new Float32Array(T * 9); const F = m.panos(0.999), A = new Float64Array(T), lim = Math.cos(cresta), ini = new Int32Array(V + 1), cae = new Int32Array(T * 3), vistos: number[] = []; for (let t = 0; t < T; t++) A[F[t]] += area[t];
    for (let i = 0; i < T * 3; i++) ini[v[i] + 1]++; for (let i = 0; i < V; i++) ini[i + 1] += ini[i]; const pon = ini.slice(); for (let i = 0; i < T * 3; i++) cae[pon[v[i]]++] = i;
    const O = g.attributes.normal, igual = (i: number, k: number) => { const a = de(i), b = de(k); return a === b || O.getX(a) * O.getX(b) + O.getY(a) * O.getY(b) + O.getZ(a) * O.getZ(b) > 0.97; };
    for (let i = 0; i < T * 3; i++) { const t = (i / 3) | 0; let x = 0, y = 0, z = 0; vistos.length = 0;
      for (let k = ini[v[i]]; k < ini[v[i] + 1]; k++) { const o = (cae[k] / 3) | 0; if (!area[o] || punto(o, t) < lim || vistos.includes(F[o]) || (respeta && !igual(i, cae[k]))) continue; vistos.push(F[o]); const w = A[F[o]]; x += N[o * 3] * w; y += N[o * 3 + 1] * w; z += N[o * 3 + 2] * w; }
      const L = Math.hypot(x, y, z) || 1; nor[i * 3] = x / L; nor[i * 3 + 1] = y / L; nor[i * 3 + 2] = z / L; }
  }
  // Se vuelven a juntar los vértices iguales (mismo original, misma marca, misma normal)
  const nuevos = new Map<number, number>(), viejo: number[] = [], mk: number[] = [], nn: number[] = [], I = new Uint32Array(T * 3);
  for (let i = 0; i < T * 3; i++) { const j = de(i), k = ((nor ? v[i] : j) * 2 + mt[(i / 3) | 0]) * 1e9 + (nor ? (Math.round(nor[i * 3] * 499) + 500) * 1e6 + (Math.round(nor[i * 3 + 1] * 499) + 500) * 1e3 + Math.round(nor[i * 3 + 2] * 499) + 500 : 0); let q = nuevos.get(k); if (q === undefined) { nuevos.set(k, q = viejo.length); viejo.push(j); mk.push(mt[(i / 3) | 0]); if (nor) nn.push(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]); } I[i] = q; }
  for (const [n, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const S = a.itemSize, d = new Float32Array(viejo.length * S); for (let q = 0; q < viejo.length; q++) for (let c = 0; c < S; c++) d[q * S + c] = a.getComponent(viejo[q], c); g.setAttribute(n, new THREE.BufferAttribute(d, S)); }
  if (nor) g.setAttribute("normal", new THREE.BufferAttribute(new Float32Array(nn), 3));
  g.setIndex(new THREE.BufferAttribute(viejo.length > 65535 ? I : new Uint16Array(I), 1)); return Uint8Array.from(mk);
}

/**
 * Más triángulos donde la forma es curva: parte por la mitad las aristas cuyas dos puntas miran a sitios distintos y saca el
 * punto medio a la curva que marcan las normales (triángulos PN). Los cañones de 10 lados pasan a 20 y los biseles se
 * redondean; las caras planas (todas sus puntas miran igual) no cambian. La decisión y el punto son de la arista, no de la
 * cara, así que no se abren grietas. Espera una malla con normales ya ponderadas y el resto de atributos por vértice.
 */
export function redondea(g: THREE.BufferGeometry, tope: number, minimo = 0.13): boolean {
  const P = g.attributes.position as THREE.BufferAttribute, N = g.attributes.normal as THREE.BufferAttribute, ind = g.index!.array as ArrayLike<number>, T = ind.length / 3; if (T >= tope) return false;
  const p = P.array as Float32Array, n = N.array as Float32Array, ids = new Map<number, number>(), w = new Int32Array(P.count);
  for (let i = 0; i < P.count; i++) { const k = clavePos(p[i * 3], p[i * 3 + 1], p[i * 3 + 2], 2e4); let q = ids.get(k); if (q === undefined) ids.set(k, q = ids.size); w[i] = q; }
  const V = ids.size, lado = new Map<number, number>(), sx: number[] = [], sy: number[] = [], sz: number[] = [], cuantos: number[] = [], lim = Math.cos(minimo), viva = Math.cos(1.15), de = new Int32Array(T * 3);
  for (let t = 0; t < T; t++) for (let e = 0; e < 3; e++) {
    const a = ind[t * 3 + e], b = ind[t * 3 + (e + 1) % 3], k = Math.min(w[a], w[b]) * V + Math.max(w[a], w[b]); let q = lado.get(k); if (q === undefined) { lado.set(k, q = sx.length); sx.push(0); sy.push(0); sz.push(0); cuantos.push(0); } de[t * 3 + e] = q; if (w[a] === w[b]) continue;
    const d = n[a * 3] * n[b * 3] + n[a * 3 + 1] * n[b * 3 + 1] + n[a * 3 + 2] * n[b * 3 + 2]; if (d >= lim || d < viva) continue;
    const x = p[b * 3] - p[a * 3], y = p[b * 3 + 1] - p[a * 3 + 1], z = p[b * 3 + 2] - p[a * 3 + 2], wa = (x * n[a * 3] + y * n[a * 3 + 1] + z * n[a * 3 + 2]) / 8, wb = -(x * n[b * 3] + y * n[b * 3 + 1] + z * n[b * 3 + 2]) / 8;
    // (sale como mucho un 12 % de lo que mide la arista: una normal rara no saca pinchos)
    let ox = -(wa * n[a * 3] + wb * n[b * 3]), oy = -(wa * n[a * 3 + 1] + wb * n[b * 3 + 1]), oz = -(wa * n[a * 3 + 2] + wb * n[b * 3 + 2]); const o = Math.hypot(ox, oy, oz), m = Math.hypot(x, y, z) * 0.12; if (o > m) { ox *= m / o; oy *= m / o; oz *= m / o; }
    sx[q] += ox; sy[q] += oy; sz[q] += oz; cuantos[q]++;
  }
  // Más triángulos solo donde hay curva; si aun así no caben, se queda como estaba
  let mas = 0; for (let i = 0; i < T * 3; i++) if (cuantos[de[i]]) mas++; if (!mas || T + mas > tope) return false;
  const at = Object.entries(g.attributes) as [string, THREE.BufferAttribute][], ext: Record<string, number[]> = {}; for (const [k] of at) ext[k] = []; let sig = P.count; const nuevos = new Map<number, number>(), I: number[] = [], big = P.count + 1;
  const medio = (a: number, b: number, q: number) => { const k = Math.min(a, b) * big + Math.max(a, b); let r = nuevos.get(k); if (r !== undefined) return r; r = sig++; nuevos.set(k, r); const c = cuantos[q];
    for (const [nom, A] of at) { const S = A.itemSize, v: number[] = []; for (let i = 0; i < S; i++) v.push((A.getComponent(a, i) + A.getComponent(b, i)) / 2); if (nom === "position") { v[0] += sx[q] / c; v[1] += sy[q] / c; v[2] += sz[q] / c; } else if (nom === "normal") { const L = Math.hypot(v[0], v[1], v[2]) || 1; v[0] /= L; v[1] /= L; v[2] /= L; } ext[nom].push(...v); } return r; };
  for (let t = 0; t < T; t++) {
    const v = [ind[t * 3], ind[t * 3 + 1], ind[t * 3 + 2]], c = [0, 1, 2].map((e) => (cuantos[de[t * 3 + e]] ? medio(v[e], v[(e + 1) % 3], de[t * 3 + e]) : -1)), k = c.filter((x) => x >= 0).length;
    if (!k) I.push(...v); else if (k === 3) I.push(v[0], c[0], c[2], c[0], v[1], c[1], c[2], c[1], v[2], c[0], c[1], c[2]);
    else if (k === 1) { const e = c.findIndex((x) => x >= 0), a = v[e], b = v[(e + 1) % 3], o = v[(e + 2) % 3]; I.push(a, c[e], o, c[e], b, o); }
    else { const e = c.findIndex((x) => x < 0), a = v[e], b = v[(e + 1) % 3], o = v[(e + 2) % 3], m1 = c[(e + 1) % 3], m2 = c[(e + 2) % 3]; I.push(m1, o, m2, a, b, m1, a, m1, m2); }
  }
  for (const [k, A] of at) { const S = A.itemSize, d = new Float32Array(sig * S); for (let i = 0; i < P.count; i++) for (let j = 0; j < S; j++) d[i * S + j] = A.getComponent(i, j); d.set(ext[k], P.count * S); g.setAttribute(k, new THREE.BufferAttribute(d, S)); }
  g.setIndex(new THREE.BufferAttribute(sig > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1)); return true;
}
/** Normales ponderadas y dos pasadas de redondeo para una pieza suelta (miras, silenciadores, empuñaduras del kit). */
export function pule(g: THREE.BufferGeometry, tope = 5000) {
  if (!g.attributes.position || !g.attributes.normal || g.userData.pulida || g.morphAttributes.position) return; g.userData.pulida = true;
  if (g.groups.length > 1 || (g.index?.count ?? g.attributes.position.count) > tope * 3) return; g.clearGroups(); porPanos(g, new Uint8Array(g.attributes.position.count), 1.1, true); redondea(g, tope) && redondea(g, tope, 0.22); g.computeBoundingBox(); g.computeBoundingSphere();
}
