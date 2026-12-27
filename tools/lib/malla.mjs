// Operaciones de malla para modelos de fuera (los hechos con IA traen de 5.000 a 2.000.000 de triángulos, superficies onduladas y
// piezas fundidas). Una malla es { P: coordenadas xyz, T: índices, R: etiqueta por triángulo (pieza o color) }.
import * as THREE from "three";

export const cajaDe = (P, T = null) => { const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], n = T ? T.length : P.length / 3; for (let q = 0; q < n; q++) { const i = (T ? T[q] : q) * 3; for (let c = 0; c < 3; c++) { if (P[i + c] < lo[c]) lo[c] = P[i + c]; if (P[i + c] > hi[c]) hi[c] = P[i + c]; } } return { lo, hi }; };
/** Normal sin normalizar (largo = 2·área) del triángulo t. */
const nor = (P, T, t, o) => { const a = T[t * 3] * 3, b = T[t * 3 + 1] * 3, c = T[t * 3 + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2]; o[0] = uy * vz - uz * vy; o[1] = uz * vx - ux * vz; o[2] = ux * vy - uy * vx; return Math.hypot(o[0], o[1], o[2]); };

/** Suelda vértices a menos de `tol` y quita triángulos repetidos o sin superficie. `porEtiqueta`: no suelda piezas distintas entre sí. */
export function soldar({ P, T, R }, tol, porEtiqueta = false) {
  const { lo } = cajaDe(P), map = new Map(), id = new Int32Array(P.length / 3).fill(-1), Q = [], ek = (i, r) => { const x = Math.round((P[i * 3] - lo[0]) / tol), y = Math.round((P[i * 3 + 1] - lo[1]) / tol), z = Math.round((P[i * 3 + 2] - lo[2]) / tol); return (x * 131071 + y) * 131071 + z + (porEtiqueta ? `:${r}` : 0); };
  const T2 = [], R2 = [], ver = new Set();
  for (let t = 0; t < T.length / 3; t++) {
    const r = R ? R[t] : 0, v = [0, 1, 2].map((c) => { const i = T[t * 3 + c]; if (!porEtiqueta && id[i] >= 0) return id[i]; const k = ek(i, r); let q = map.get(k); if (q === undefined) { map.set(k, (q = Q.length / 3)); Q.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); } return (id[i] = q); });
    if (v[0] === v[1] || v[1] === v[2] || v[0] === v[2]) continue; const s = [...v].sort((a, b) => a - b), k = (s[0] * 4194304 + s[1]) + "," + s[2]; if (ver.has(k)) continue; ver.add(k); T2.push(...v); R2.push(r);
  }
  return { P: Float64Array.from(Q), T: Int32Array.from(T2), R: Int32Array.from(R2) };
}

/** Vecinos por canto: para cada triángulo, sus tres vecinos (-1 = borde o canto con más de dos caras). */
export function vecinos(T) {
  const m = new Map(), n = new Int32Array(T.length).fill(-1), K = (a, b) => (a < b ? a * 67108864 + b : b * 67108864 + a);
  for (let e = 0; e < T.length; e++) { const a = T[e], b = T[e - (e % 3) + ((e + 1) % 3)], k = K(a, b), q = m.get(k); if (q === undefined) m.set(k, e); else if (q >= 0) { n[e] = (q / 3) | 0; n[q] = (e / 3) | 0; m.set(k, -1 - q); } else { const p = -1 - q; if (n[p] >= 0) { const o = [0, 1, 2].map((c) => n[p] * 3 + c).find((x) => n[x] === ((p / 3) | 0)); if (o !== undefined) n[o] = -1; n[p] = -1; } } }
  return n;
}
/** Trozos sueltos (por vértices compartidos): etiqueta por triángulo y lista de { tris, area, lo, hi }. */
export function componentes({ P, T }) {
  const par = Int32Array.from({ length: P.length / 3 }, (_, i) => i), f = (x) => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; }; for (let t = 0; t < T.length; t += 3) { const a = f(T[t]); par[f(T[t + 1])] = a; par[f(T[t + 2])] = a; }
  const ids = new Map(), C = new Int32Array(T.length / 3), L = [], o = [0, 0, 0]; for (let t = 0; t < C.length; t++) { const r = f(T[t * 3]); let k = ids.get(r); if (k === undefined) { ids.set(r, (k = L.length)); L.push({ tris: 0, area: 0, lo: [Infinity, Infinity, Infinity], hi: [-Infinity, -Infinity, -Infinity] }); } C[t] = k; const q = L[k]; q.tris++; q.area += nor(P, T, t, o) / 2; for (let c = 0; c < 9; c++) { const x = P[T[t * 3 + ((c / 3) | 0)] * 3 + (c % 3)]; q.lo[c % 3] = Math.min(q.lo[c % 3], x); q.hi[c % 3] = Math.max(q.hi[c % 3], x); } }
  return { C, L };
}
export const quedarse = ({ P, T, R }, ok) => { const T2 = [], R2 = []; for (let t = 0; t < T.length / 3; t++) if (ok(t)) { T2.push(T[t * 3], T[t * 3 + 1], T[t * 3 + 2]); R2.push(R ? R[t] : 0); } return { P, T: Int32Array.from(T2), R: Int32Array.from(R2) }; };
/** Fuera las motas: trozos sueltos cuya caja mide menos de `min` por todos los lados. */
export function sinMotas(m, min) { const { C, L } = componentes(m), malo = L.map((q) => Math.hypot(q.hi[0] - q.lo[0], q.hi[1] - q.lo[1], q.hi[2] - q.lo[2]) < min); return { m: malo.some(Boolean) ? quedarse(m, (t) => !malo[C[t]]) : m, quitadas: malo.filter(Boolean).length }; }

/** Da la vuelta a los trozos cerrados que vienen del revés (volumen negativo). Devuelve cuántos. */
export function enderezar(m) { const { C, L } = componentes(m), V = new Float64Array(L.length), { P, T } = m, G = L.map((q) => q.lo.map((v, i) => (v + q.hi[i]) / 2)); for (let t = 0; t < C.length; t++) { // (volumen desde el centro de cada trozo: en los abiertos, medirlo desde el origen daba la vuelta a cachas buenas)
     const [a, b, c] = [0, 1, 2].map((k) => T[t * 3 + k] * 3), g = G[C[t]], A = [P[a] - g[0], P[a + 1] - g[1], P[a + 2] - g[2]], B = [P[b] - g[0], P[b + 1] - g[1], P[b + 2] - g[2]], D = [P[c] - g[0], P[c + 1] - g[1], P[c + 2] - g[2]]; V[C[t]] += A[0] * (B[1] * D[2] - B[2] * D[1]) + A[1] * (B[2] * D[0] - B[0] * D[2]) + A[2] * (B[0] * D[1] - B[1] * D[0]); }
  // (los trozos con volumen negativo dentro de otro son huecos de verdad: solo se gira el que no está metido en ninguno)
  const dentro = L.map((q, i) => L.some((p, k) => k !== i && V[k] > 0 && [0, 1, 2].every((c) => p.lo[c] <= q.lo[c] && p.hi[c] >= q.hi[c]))), mal = L.map((q, i) => V[i] < 0 && !dentro[i]); for (let t = 0; t < C.length; t++) if (mal[C[t]]) { const x = T[t * 3 + 1]; T[t * 3 + 1] = T[t * 3 + 2]; T[t * 3 + 2] = x; } return mal.filter(Boolean).length; }

/**
 * Quita el aspecto de plastilina: filtra las normales de los triángulos respetando los cantos (cada cara solo se promedia con las
 * que miran casi igual) y mueve los vértices hasta que cuadran. `tope` = lo máximo que se mueve un punto (m).
 */
export function alisar(m, { pasadas = 8, umbral = 0.55, vertices = 12, tope = Infinity } = {}) {
  const { P, T } = m, n = T.length / 3, V = P.length / 3, o = [0, 0, 0]; let N = new Float64Array(n * 3), M = new Float64Array(n * 3); const A = new Float64Array(n);
  for (let t = 0; t < n; t++) { const l = nor(P, T, t, o); A[t] = l; for (let c = 0; c < 3; c++) N[t * 3 + c] = l ? o[c] / l : 0; }
  const cab = new Int32Array(V + 1); for (const v of T) cab[v + 1]++; for (let i = 0; i < V; i++) cab[i + 1] += cab[i]; const pon = cab.slice(), L = new Int32Array(T.length); for (let e = 0; e < T.length; e++) L[pon[T[e]]++] = (e / 3) | 0;
  for (let k = 0; k < pasadas; k++) { for (let t = 0; t < n; t++) { const x = N[t * 3], y = N[t * 3 + 1], z = N[t * 3 + 2]; let sx = 0, sy = 0, sz = 0; for (let c = 0; c < 3; c++) { const v = T[t * 3 + c]; for (let q = cab[v]; q < cab[v + 1]; q++) { const u = L[q], d = x * N[u * 3] + y * N[u * 3 + 1] + z * N[u * 3 + 2] - umbral; if (d > 0) { const w = d * d * A[u]; sx += N[u * 3] * w; sy += N[u * 3 + 1] * w; sz += N[u * 3 + 2] * w; } } } const l = Math.hypot(sx, sy, sz); if (l > 0) { M[t * 3] = sx / l; M[t * 3 + 1] = sy / l; M[t * 3 + 2] = sz / l; } else { M[t * 3] = x; M[t * 3 + 1] = y; M[t * 3 + 2] = z; } } [N, M] = [M, N]; }
  // (los bordes abiertos no se tocan: son donde encaja la pieza de al lado)
  const fijo = new Uint8Array(V), nb = vecinos(T); for (let e = 0; e < T.length; e++) if (nb[e] < 0) { fijo[T[e]] = 1; fijo[T[e - (e % 3) + ((e + 1) % 3)]] = 1; }
  const P0 = P.slice(); for (let k = 0; k < vertices; k++) { for (let v = 0; v < V; v++) { if (fijo[v]) continue; const a = cab[v], b = cab[v + 1]; if (a === b) continue; let dx = 0, dy = 0, dz = 0; for (let q = a; q < b; q++) { const t = L[q], [i, j, h] = [T[t * 3] * 3, T[t * 3 + 1] * 3, T[t * 3 + 2] * 3], w = N[t * 3] * ((P[i] + P[j] + P[h]) / 3 - P[v * 3]) + N[t * 3 + 1] * ((P[i + 1] + P[j + 1] + P[h + 1]) / 3 - P[v * 3 + 1]) + N[t * 3 + 2] * ((P[i + 2] + P[j + 2] + P[h + 2]) / 3 - P[v * 3 + 2]); dx += N[t * 3] * w; dy += N[t * 3 + 1] * w; dz += N[t * 3 + 2] * w; } P[v * 3] += dx / (b - a); P[v * 3 + 1] += dy / (b - a); P[v * 3 + 2] += dz / (b - a); } }
  if (tope < Infinity) for (let v = 0; v < V; v++) { const d = Math.hypot(P[v * 3] - P0[v * 3], P[v * 3 + 1] - P0[v * 3 + 1], P[v * 3 + 2] - P0[v * 3 + 2]); if (d > tope) for (let c = 0; c < 3; c++) P[v * 3 + c] = P0[v * 3 + c] + ((P[v * 3 + c] - P0[v * 3 + c]) * tope) / d; }
  return m;
}

/**
 * Caras planas de verdad: junta los triángulos que casi comparten plano, ajusta un plano a cada grupo grande (a escuadra si le
 * faltan menos de `escuadra` grados) y lleva sus puntos encima. En los cantos, el punto acaba donde se cortan los planos.
 */
export function aplanar(m, { grados = 7, desvio = 0.0011, area = 0.00012, escuadra = 2.5, tope = 0.0014, canto = 0.0012, anillos = 2 } = {}) {
  const { P, T } = m, n = T.length / 3, nb = vecinos(T), o = [0, 0, 0], N = new Float64Array(n * 3), A = new Float64Array(n), F = new Int32Array(n).fill(-1), cos = Math.cos((grados * Math.PI) / 180), ce = Math.cos((escuadra * Math.PI) / 180);
  for (let t = 0; t < n; t++) { const l = nor(P, T, t, o); A[t] = l / 2; for (let c = 0; c < 3; c++) N[t * 3 + c] = l ? o[c] / l : 0; }
  const planos = [], orden = Array.from({ length: n }, (_, i) => i).sort((a, b) => A[b] - A[a]);
  for (const s of orden) {
    if (F[s] !== -1) continue; const id = planos.length, st = [s]; F[s] = id; let sx = 0, sy = 0, sz = 0, px = 0, py = 0, pz = 0, S = 0, nx = N[s * 3], ny = N[s * 3 + 1], nz = N[s * 3 + 2]; const L = [];
    while (st.length) { const t = st.pop(), a = A[t]; L.push(t); const g = [0, 1, 2].map((c) => (P[T[t * 3] * 3 + c] + P[T[t * 3 + 1] * 3 + c] + P[T[t * 3 + 2] * 3 + c]) / 3); sx += N[t * 3] * a; sy += N[t * 3 + 1] * a; sz += N[t * 3 + 2] * a; px += g[0] * a; py += g[1] * a; pz += g[2] * a; S += a; const l = Math.hypot(sx, sy, sz) || 1; nx = sx / l; ny = sy / l; nz = sz / l; const d0 = S ? (px * nx + py * ny + pz * nz) / S : 0;
      for (let c = 0; c < 3; c++) { const u = nb[t * 3 + c]; if (u < 0 || F[u] !== -1 || N[u * 3] * nx + N[u * 3 + 1] * ny + N[u * 3 + 2] * nz < cos) continue; let lejos = false; for (let k = 0; k < 3; k++) { const i = T[u * 3 + k] * 3; if (Math.abs(P[i] * nx + P[i + 1] * ny + P[i + 2] * nz - d0) > desvio) lejos = true; } if (!lejos) { F[u] = id; st.push(u); } } }
    // (en un tubo también salen tiras casi planas, pero por los lados siguen en curva suave: si buena parte del borde es así, no es una cara)
    let curva = 0, filo = 0; if (S >= area) for (const t of L) for (let c = 0; c < 3; c++) { const u = nb[t * 3 + c]; if (u >= 0 && F[u] === id) continue; const p = T[t * 3 + c] * 3, q = T[t * 3 + ((c + 1) % 3)] * 3, l = Math.hypot(P[p] - P[q], P[p + 1] - P[q + 1], P[p + 2] - P[q + 2]); filo += l; if (u >= 0 && N[u * 3] * nx + N[u * 3 + 1] * ny + N[u * 3 + 2] * nz > 0.93) curva += l; }
    if (S < area || curva > filo * 0.45) { for (const t of L) F[t] = -2; continue; } // (demasiado pequeña o curva: se queda como está)
    let v = [nx, ny, nz]; for (let c = 0; c < 3; c++) if (Math.abs(v[c]) > ce) v = [0, 1, 2].map((k) => (k === c ? Math.sign(v[c]) : 0)); planos.push({ v, d: (px * v[0] + py * v[1] + pz * v[2]) / S });
  }
  // planos de cada vértice: los de sus caras y, en los cantos redondeados o comidos, también los de los vértices de alrededor que le
  // pasen a menos de `canto` metros: así el canto vuelve a ser una línea recta
  const V = P.length / 3, de = Array.from({ length: V }, () => new Set()), ani = Array.from({ length: V }, () => []); for (let t = 0; t < n; t++) for (let c = 0; c < 3; c++) { const v = T[t * 3 + c]; if (F[t] >= 0) de[v].add(F[t]); ani[v].push(T[t * 3 + ((c + 1) % 3)]); }
  const lejos = (v, f) => Math.abs(P[v * 3] * planos[f].v[0] + P[v * 3 + 1] * planos[f].v[1] + P[v * 3 + 2] * planos[f].v[2] - planos[f].d); for (let k = 0; k < anillos; k++) { const mas = de.map((S, v) => { const L = []; for (const u of ani[v]) for (const f of de[u]) if (!S.has(f) && !L.includes(f) && lejos(v, f) < canto) L.push(f); return L; }); mas.forEach((L, v) => { for (const f of L) if (de[v].size < 3) de[v].add(f); }); }
  const P0 = P.slice(); for (let v = 0; v < V; v++) { const S = de[v]; if (!S.size) continue; const q = [P[v * 3], P[v * 3 + 1], P[v * 3 + 2]]; for (let k = 0; k < 40; k++) for (const f of S) { const { v: w, d } = planos[f], e = q[0] * w[0] + q[1] * w[1] + q[2] * w[2] - d; for (let c = 0; c < 3; c++) q[c] -= e * w[c]; } const d = Math.hypot(q[0] - P[v * 3], q[1] - P[v * 3 + 1], q[2] - P[v * 3 + 2]); if (d < tope) for (let c = 0; c < 3; c++) P[v * 3 + c] = q[c]; }
  // donde un triángulo se daría la vuelta, sus vértices se quedan como estaban
  for (let k = 0; k < 6; k++) { let mal = 0; for (let t = 0; t < n; t++) { const l = nor(P, T, t, o); if (l > 1e-12 && o[0] * N[t * 3] + o[1] * N[t * 3 + 1] + o[2] * N[t * 3 + 2] < 0.1 * l) { mal++; for (let c = 0; c < 3; c++) { const v = T[t * 3 + c]; for (let e = 0; e < 3; e++) P[v * 3 + e] = P0[v * 3 + e]; } } } if (!mal) break; }
  return planos.length;
}

/**
 * Reduce triángulos por contracción de cantos con cuádricas de error (Garland y Heckbert): lo plano se queda en pocos triángulos
 * y el detalle se conserva. Los bordes abiertos y las fronteras entre etiquetas `R` pesan más, y ningún triángulo se da la vuelta.
 * `largo(x, y, z)` encarece los cantos largos donde haga falta malla densa (las articulaciones de una malla con esqueleto).
 * Para al llegar a `meta` triángulos o cuando el siguiente recorte desviaría la superficie más de `error` metros.
 */
export function reducir(m, meta, { error = Infinity, borde = 40, peso = null, largo = null } = {}) {
  const { P, T, R } = m, n = T.length / 3, V = P.length / 3, Q = new Float64Array(V * 10), viva = new Uint8Array(n).fill(1), o = [0, 0, 0], LT = Array.from({ length: V }, () => []); let quedan = n;
  const suma = (v, a, b, c, d, w) => { const q = v * 10; Q[q] += a * a * w; Q[q + 1] += a * b * w; Q[q + 2] += a * c * w; Q[q + 3] += a * d * w; Q[q + 4] += b * b * w; Q[q + 5] += b * c * w; Q[q + 6] += b * d * w; Q[q + 7] += c * c * w; Q[q + 8] += c * d * w; Q[q + 9] += d * d * w; };
  const nb = vecinos(T);
  for (let t = 0; t < n; t++) { const l = nor(P, T, t, o); for (let c = 0; c < 3; c++) LT[T[t * 3 + c]].push(t); if (!l) continue; const a = o[0] / l, b = o[1] / l, c = o[2] / l, i = T[t * 3] * 3, d = -(a * P[i] + b * P[i + 1] + c * P[i + 2]), w = (l / 6) * (peso ? peso(R ? R[t] : 0, t) : 1); for (let k = 0; k < 3; k++) suma(T[t * 3 + k], a, b, c, d, w);
    for (let k = 0; k < 3; k++) { const u = nb[t * 3 + k]; if (u >= 0 && (!R || R[u] === R[t])) continue; const p = T[t * 3 + k], q = T[t * 3 + ((k + 1) % 3)], ex = P[q * 3] - P[p * 3], ey = P[q * 3 + 1] - P[p * 3 + 1], ez = P[q * 3 + 2] - P[p * 3 + 2]; let fx = ey * c - ez * b, fy = ez * a - ex * c, fz = ex * b - ey * a; const g = Math.hypot(fx, fy, fz); if (!g) continue; fx /= g; fy /= g; fz /= g; const dd = -(fx * P[p * 3] + fy * P[p * 3 + 1] + fz * P[p * 3 + 2]), ww = (ex * ex + ey * ey + ez * ez) * (u < 0 ? borde : borde / 8); suma(p, fx, fy, fz, dd, ww); suma(q, fx, fy, fz, dd, ww); } }
  // (área de alrededor: pasa el error de la cuádrica a metros)
  const AR = new Float64Array(V); for (let v = 0; v < V; v++) AR[v] = Q[v * 10] + Q[v * 10 + 4] + Q[v * 10 + 7];
  const E = (a, b, x, y, z) => { const p = a * 10, q = b * 10, s = (k) => Q[p + k] + Q[q + k]; return Math.max(0, s(0) * x * x + 2 * s(1) * x * y + 2 * s(2) * x * z + 2 * s(3) * x + s(4) * y * y + 2 * s(5) * y * z + 2 * s(6) * y + s(7) * z * z + 2 * s(8) * z + s(9)); };
  const sol = [0, 0, 0], optimo = (a, b) => { const p = a * 10, q = b * 10, s = (k) => Q[p + k] + Q[q + k], A = s(0), B = s(1), C = s(2), D = s(4), F = s(5), G = s(7), x = -s(3), y = -s(6), z = -s(8), det = A * (D * G - F * F) - B * (B * G - F * C) + C * (B * F - D * C), tr = A + D + G, mx = (P[a * 3] + P[b * 3]) / 2, my = (P[a * 3 + 1] + P[b * 3 + 1]) / 2, mz = (P[a * 3 + 2] + P[b * 3 + 2]) / 2, L = Math.hypot(P[a * 3] - P[b * 3], P[a * 3 + 1] - P[b * 3 + 1], P[a * 3 + 2] - P[b * 3 + 2]); let e = Infinity;
    if (det > 1e-7 * tr * tr * tr) { const X = (x * (D * G - F * F) - B * (y * G - F * z) + C * (y * F - D * z)) / det, Y = (A * (y * G - F * z) - x * (B * G - F * C) + C * (B * z - y * C)) / det, Z = (A * (D * z - y * F) - B * (B * z - y * C) + x * (B * F - D * C)) / det; if (Math.hypot(X - mx, Y - my, Z - mz) < 1.2 * L) { sol[0] = X; sol[1] = Y; sol[2] = Z; e = E(a, b, X, Y, Z); } }
    if (e === Infinity) for (const f of [0.5, 0, 1]) { const X = P[a * 3] + (P[b * 3] - P[a * 3]) * f, Y = P[a * 3 + 1] + (P[b * 3 + 1] - P[a * 3 + 1]) * f, Z = P[a * 3 + 2] + (P[b * 3 + 2] - P[a * 3 + 2]) * f, h = E(a, b, X, Y, Z); if (h < e) { e = h; sol[0] = X; sol[1] = Y; sol[2] = Z; } }
    return e + 1e-12 * L * L * tr + (largo ? largo(mx, my, mz) * L * L * L * L : 0); };
  // montículo binario con entradas caducadas por versión de vértice
  const ver = new Int32Array(V); let hc = new Float64Array(1 << 16), ha = new Int32Array(1 << 16), hb = new Int32Array(1 << 16), hv = new Int32Array(1 << 16), hn = 0;
  const mete = (a, b) => { const c = optimo(a, b); if (hn === hc.length) { const g = (X, K) => { const Y = new K(X.length * 2); Y.set(X); return Y; }; hc = g(hc, Float64Array); ha = g(ha, Int32Array); hb = g(hb, Int32Array); hv = g(hv, Int32Array); } let i = hn++; const s = ver[a] + ver[b]; while (i) { const p = (i - 1) >> 1; if (hc[p] <= c) break; hc[i] = hc[p]; ha[i] = ha[p]; hb[i] = hb[p]; hv[i] = hv[p]; i = p; } hc[i] = c; ha[i] = a; hb[i] = b; hv[i] = s; };
  const saca = () => { const r = [hc[0], ha[0], hb[0], hv[0]]; hn--; const c = hc[hn], a = ha[hn], b = hb[hn], s = hv[hn]; let i = 0; for (;;) { let k = 2 * i + 1; if (k >= hn) break; if (k + 1 < hn && hc[k + 1] < hc[k]) k++; if (hc[k] >= c) break; hc[i] = hc[k]; ha[i] = ha[k]; hb[i] = hb[k]; hv[i] = hv[k]; i = k; } hc[i] = c; ha[i] = a; hb[i] = b; hv[i] = s; return r; };
  for (let e = 0; e < T.length; e++) { const a = T[e], b = T[e - (e % 3) + ((e + 1) % 3)]; if (a < b || nb[e] < 0) mete(Math.min(a, b), Math.max(a, b)); }
  const muerto = new Uint8Array(V), p0 = [0, 0, 0], sello = new Int32Array(V); let marca = 0;
  while (quedan > meta && hn) {
    const [c, a, b, s] = saca(); if (muerto[a] || muerto[b] || ver[a] + ver[b] !== s) continue; if (error < Infinity && Math.sqrt(c / (AR[a] + AR[b] || 1)) > error) break; optimo(a, b); const X = sol[0], Y = sol[1], Z = sol[2];
    // no se pliega nada ni cambia la forma de la malla: los vecinos comunes de a y b han de ser los de las caras que desaparecen
    let mal = false, comunes = 0, caras = 0; marca++; for (const t of LT[a]) if (viva[t]) for (let k = 0; k < 3; k++) sello[T[t * 3 + k]] = marca; const vis = marca + 1; marca++;
    for (const t of LT[b]) if (viva[t]) { let tiene = false; for (let k = 0; k < 3; k++) if (T[t * 3 + k] === a) tiene = true; if (tiene) caras++; for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; if (v !== a && v !== b && sello[v] === marca - 1) { comunes++; sello[v] = vis; } } }
    if (comunes > caras) mal = true;
    for (const [v, w] of [[a, b], [b, a]]) { if (mal) break; for (const t of LT[v]) { if (!viva[t]) continue; const i = T[t * 3], j = T[t * 3 + 1], h = T[t * 3 + 2]; if (i === w || j === w || h === w) continue; const l0 = nor(P, T, t, p0), g = (u, k) => (u === v ? [X, Y, Z][k] : P[u * 3 + k]), ux = g(j, 0) - g(i, 0), uy = g(j, 1) - g(i, 1), uz = g(j, 2) - g(i, 2), vx = g(h, 0) - g(i, 0), vy = g(h, 1) - g(i, 1), vz = g(h, 2) - g(i, 2), x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l1 = Math.hypot(x, y, z), lm = Math.max(ux * ux + uy * uy + uz * uz, vx * vx + vy * vy + vz * vz); if (l1 < 0.02 * lm || (l0 > 0 && x * p0[0] + y * p0[1] + z * p0[2] < 0.35 * l0 * l1)) { mal = true; break; } } }
    if (mal) continue;
    P[a * 3] = X; P[a * 3 + 1] = Y; P[a * 3 + 2] = Z; for (let k = 0; k < 10; k++) Q[a * 10 + k] += Q[b * 10 + k]; AR[a] += AR[b]; muerto[b] = 1; ver[a]++;
    for (const t of LT[b]) { if (!viva[t]) continue; let q = -1, ya = false; for (let k = 0; k < 3; k++) { if (T[t * 3 + k] === b) q = k; if (T[t * 3 + k] === a) ya = true; } if (ya) { viva[t] = 0; quedan--; } else { T[t * 3 + q] = a; LT[a].push(t); } } LT[b] = []; LT[a] = LT[a].filter((t) => viva[t]);
    marca++; for (const t of LT[a]) for (let k = 0; k < 3; k++) { const v = T[t * 3 + k]; if (v !== a && sello[v] !== marca) { sello[v] = marca; mete(Math.min(a, v), Math.max(a, v)); } }
  }
  return compactar(quedarse(m, (t) => viva[t]));
}
/** Quita los vértices que ya no usa nadie. */
export function compactar({ P, T, R }) { const id = new Int32Array(P.length / 3).fill(-1), Q = [], T2 = T.map((v) => { if (id[v] < 0) { id[v] = Q.length / 3; Q.push(P[v * 3], P[v * 3 + 1], P[v * 3 + 2]); } return id[v]; }); return { P: Float64Array.from(Q), T: T2, R }; }

/** Parte por el plano {eje c = v} los triángulos que lo cruzan. */
export function partir({ P, T, R }, c, v) {
  const Q = Array.from(P), T2 = [], R2 = [], cruz = new Map(), eps = 1e-6, s = (i) => { const d = Q[i * 3 + c] - v; return Math.abs(d) < eps ? 0 : Math.sign(d); };
  for (let i = 0; i < Q.length / 3; i++) if (Math.abs(Q[i * 3 + c] - v) < eps) Q[i * 3 + c] = v;
  const X = (a, b) => { const k = a < b ? a * 67108864 + b : b * 67108864 + a; let q = cruz.get(k); if (q === undefined) { const [i, j] = a < b ? [a, b] : [b, a], f = (v - Q[i * 3 + c]) / (Q[j * 3 + c] - Q[i * 3 + c]); q = Q.length / 3; for (let e = 0; e < 3; e++) Q.push(e === c ? v : Q[i * 3 + e] + (Q[j * 3 + e] - Q[i * 3 + e]) * f); cruz.set(k, q); } return q; };
  for (let t = 0; t < T.length / 3; t++) { const q = [T[t * 3], T[t * 3 + 1], T[t * 3 + 2]], S = q.map(s), r = R ? R[t] : 0, pon = (...i) => { T2.push(...i); R2.push(r); };
    if (Math.min(...S) >= 0 || Math.max(...S) <= 0) { pon(...q); continue; }
    const z = S.indexOf(0); if (z >= 0) { const [a, b, d] = [q[z], q[(z + 1) % 3], q[(z + 2) % 3]], x = X(b, d); pon(a, b, x); pon(a, x, d); continue; }
    const k = S.findIndex((e, i) => e !== S[(i + 1) % 3] && e !== S[(i + 2) % 3]), [a, b, d] = [q[k], q[(k + 1) % 3], q[(k + 2) % 3]], x = X(a, b), y = X(a, d); pon(a, x, y); pon(x, b, d); pon(x, d, y); }
  return { P: Float64Array.from(Q), T: Int32Array.from(T2), R: Int32Array.from(R2) };
}

/**
 * Tapa los agujeros: encadena los bordes abiertos en bucles, junta los que están en el mismo plano (un tubo cortado son dos,
 * uno dentro de otro) y los rellena. `max` = perímetro máximo (m). Devuelve cuántos tapó.
 */
export function tapar(m, { max = Infinity, plano = 0.12 } = {}) {
  const { P, T, R } = m, nb = vecinos(T), sig = new Map(), et = new Map(); for (let e = 0; e < T.length; e++) if (nb[e] < 0) { const a = T[e], b = T[e - (e % 3) + ((e + 1) % 3)]; (sig.get(b) ?? sig.set(b, []).get(b)).push(a); et.set(b * 67108864 + a, R[(e / 3) | 0]); } // (el borde de la tapa va al revés)
  const B = []; for (const [ini, L] of sig) while (L.length) { const c = [ini]; let v = L.pop(), ok = true; const pos = new Map([[ini, 0]]); while (v !== ini) { if (pos.has(v)) { const l = c.splice(pos.get(v)); for (const x of l) pos.delete(x); if (l.length > 2) B.push(l); } // (un ocho: el lazo pequeño se tapa aparte)
      pos.set(v, c.length); c.push(v); const N = sig.get(v); if (!N?.length) { ok = false; break; } v = N.pop(); } if (ok && c.length > 2) B.push(c); }
  const V = (i) => new THREE.Vector3(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]), inf = B.map((c) => { const p = c.map(V), n = new THREE.Vector3(), g = new THREE.Vector3(); let per = 0; p.forEach((a, i) => { const b = p[(i + 1) % p.length]; n.x += (a.y - b.y) * (a.z + b.z); n.y += (a.z - b.z) * (a.x + b.x); n.z += (a.x - b.x) * (a.y + b.y); g.add(a); per += a.distanceTo(b); }); const l = n.length(); g.divideScalar(p.length); if (l) n.divideScalar(l); return { c, p, n, g, per, area: l / 2, des: Math.max(...p.map((q) => Math.abs(q.clone().sub(g).dot(n)))) }; }).filter((q) => q.per < max && q.area > 1e-10).sort((a, b) => b.area - a.area);
  // (la triangulación se come el último punto si repite el primero y descuadra los índices)
  for (const q of inf) while (q.c.length > 3 && q.p[0].distanceToSquared(q.p.at(-1)) < 1e-16) { q.c.pop(); q.p.pop(); }
  const T2 = [], R2 = []; let n = 0; const usado = new Set();
  inf.forEach((a, i) => { if (usado.has(i)) return; usado.add(i); const u = new THREE.Vector3(), w = new THREE.Vector3(); (Math.abs(a.n.y) < 0.9 ? u.set(0, 1, 0) : u.set(1, 0, 0)).cross(a.n).normalize(); w.crossVectors(a.n, u); const f = (p) => new THREE.Vector2(p.clone().sub(a.g).dot(u), p.clone().sub(a.g).dot(w)), C = a.p.map(f), ag = []; if (C[0].equals(C.at(-1))) return;
    const dentro = (q) => { let r = false; for (let k = 0, h = C.length - 1; k < C.length; h = k++) if (C[k].y > q.y !== C[h].y > q.y && q.x < ((C[h].x - C[k].x) * (q.y - C[k].y)) / (C[h].y - C[k].y) + C[k].x) r = !r; return r; };
    if (a.des < plano * Math.sqrt(a.area)) inf.forEach((b, k) => { if (usado.has(k) || b.n.dot(a.n) > -0.9 || Math.abs(b.g.clone().sub(a.g).dot(a.n)) > 0.002 || !dentro(f(b.p[0])) || f(b.p[0]).equals(f(b.p.at(-1)))) return; usado.add(k); ag.push(b); }); // (los de dentro giran al revés: son agujeros)
    let tri; try { tri = THREE.ShapeUtils.triangulateShape(C, ag.map((b) => b.p.map(f))); } catch { return; } const id = [a.c, ...ag.map((b) => b.c)].flat(), r = et.get(a.c[0] * 67108864 + a.c[1]) ?? 0;
    // (earcut devuelve el contorno en antihorario; la tapa mira hacia donde gira el bucle)
    for (const [x, y, z] of tri) { const p = [x, y, z].map((q) => f(V(id[q]))), s = (p[1].x - p[0].x) * (p[2].y - p[0].y) - (p[1].y - p[0].y) * (p[2].x - p[0].x); if (Math.abs(s) < 1e-14) continue; T2.push(id[x], ...(s > 0 ? [id[y], id[z]] : [id[z], id[y]])); R2.push(r); } n++; });
  m.T = Int32Array.from([...m.T, ...T2]); m.R = Int32Array.from([...m.R, ...R2]); return n;
}
/** Cantos abiertos que quedan, sobre el total. */
export const abiertos = (T) => { const n = vecinos(T); let a = 0; for (const x of n) if (x < 0) a++; return a / (n.length || 1); };
/** Desviación de la malla `b` respecto a `a` (muestreo de los vértices de b contra las caras de a): media, percentil 95 y máximo, en m. */
export function desviacion(a, b, celda = 0.006) {
  const G = new Map(), K = (x, y, z) => (x + 2048) * 16777216 + (y + 2048) * 4096 + z + 2048, F = (x) => Math.floor(x / celda), tr = new THREE.Triangle(), q = new THREE.Vector3(), p = new THREE.Vector3(), va = (i, v) => v.set(a.P[i * 3], a.P[i * 3 + 1], a.P[i * 3 + 2]);
  for (let t = 0; t < a.T.length / 3; t++) { const b2 = cajaDe(a.P, a.T.subarray(t * 3, t * 3 + 3)), l = b2.lo.map(F), h = b2.hi.map(F); for (let x = l[0]; x <= h[0]; x++) for (let y = l[1]; y <= h[1]; y++) for (let z = l[2]; z <= h[2]; z++) { const k = K(x, y, z); (G.get(k) ?? G.set(k, []).get(k)).push(t); } }
  const D = [], nv = b.P.length / 3, paso = Math.max(1, Math.floor(nv / 6000)); for (let i = 0; i < nv; i += paso) { p.set(b.P[i * 3], b.P[i * 3 + 1], b.P[i * 3 + 2]); let m = celda; const c = [F(p.x), F(p.y), F(p.z)]; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) for (const t of G.get(K(c[0] + x, c[1] + y, c[2] + z)) ?? []) { va(a.T[t * 3], tr.a); va(a.T[t * 3 + 1], tr.b); va(a.T[t * 3 + 2], tr.c); tr.closestPointToPoint(p, q); m = Math.min(m, q.distanceTo(p)); } D.push(m); }
  D.sort((x, y) => x - y); return { media: D.reduce((s, x) => s + x, 0) / D.length, p95: D[Math.floor(D.length * 0.95)], max: D.at(-1) };
}

/**
 * Normales de una malla reducida tomadas de la fina de la que sale: en cada esquina se promedian las caras finas de alrededor
 * (hasta `radio`) que miran como la cara reducida. El relieve perdido sigue viéndose en la luz y no salen aristas falsas.
 */
/** Sombreado pesado por el área de las caras (dentro de `ang` grados): las caras planas quedan planas y solo se redondean los
 *  chaflanes. Para mallas limpias (sin alisar): tomar el sombreado de la malla fina abolla las caras grandes. */
export function normalesArea(P, ang = 40) {
  const cos = Math.cos((ang * Math.PI) / 180), n = P.length / 9, F = new Float64Array(n * 3), G = new Map(), K = (i) => `${Math.round(P[i] * 5e4)},${Math.round(P[i + 1] * 5e4)},${Math.round(P[i + 2] * 5e4)}`, S = new Array(P.length), ks = new Array(n * 3);
  for (let t = 0; t < n; t++) { const i = t * 9, u = [0, 1, 2].map((k) => P[i + 3 + k] - P[i + k]), v = [0, 1, 2].map((k) => P[i + 6 + k] - P[i + k]); F[t * 3] = u[1] * v[2] - u[2] * v[1]; F[t * 3 + 1] = u[2] * v[0] - u[0] * v[2]; F[t * 3 + 2] = u[0] * v[1] - u[1] * v[0]; for (let c = 0; c < 3; c++) { const k = (ks[t * 3 + c] = K(i + c * 3)); (G.get(k) ?? G.set(k, []).get(k)).push(t); } }
  for (let t = 0; t < n; t++) { const a = F[t * 3], b = F[t * 3 + 1], c = F[t * 3 + 2], l = Math.hypot(a, b, c) || 1; for (let q = 0; q < 3; q++) { let x = 0, y = 0, z = 0; for (const o of G.get(ks[t * 3 + q])) { const d = F[o * 3], e = F[o * 3 + 1], f = F[o * 3 + 2], m = Math.hypot(d, e, f); if (m && a * d + b * e + c * f >= cos * l * m) { x += d; y += e; z += f; } } const m = Math.hypot(x, y, z), w = m ? [x / m, y / m, z / m] : [a / l, b / l, c / l]; S[t * 9 + q * 3] = w[0]; S[t * 9 + q * 3 + 1] = w[1]; S[t * 9 + q * 3 + 2] = w[2]; } }
  return S;
}
export function normalesDe(alta, P, radio, ang = 42) {
  const cos = Math.cos((ang * Math.PI) / 180), G = new Map(), K = (x, y, z) => (x + 4096) * 67108864 + (y + 4096) * 8192 + z + 4096, F = (x) => Math.floor(x / radio), n = alta.T.length / 3, N = new Float64Array(n * 3), C = new Float64Array(n * 3), o = [0, 0, 0];
  for (let t = 0; t < n; t++) { nor(alta.P, alta.T, t, o); for (let c = 0; c < 3; c++) { N[t * 3 + c] = o[c]; C[t * 3 + c] = (alta.P[alta.T[t * 3] * 3 + c] + alta.P[alta.T[t * 3 + 1] * 3 + c] + alta.P[alta.T[t * 3 + 2] * 3 + c]) / 3; } const k = K(F(C[t * 3]), F(C[t * 3 + 1]), F(C[t * 3 + 2])); (G.get(k) ?? G.set(k, []).get(k)).push(t); }
  const S = new Array(P.length), memo = new Map(); for (let q = 0; q < P.length; q += 9) {
    const ux = P[q + 3] - P[q], uy = P[q + 4] - P[q + 1], uz = P[q + 5] - P[q + 2], vx = P[q + 6] - P[q], vy = P[q + 7] - P[q + 1], vz = P[q + 8] - P[q + 2]; let a = uy * vz - uz * vy, b = uz * vx - ux * vz, c = ux * vy - uy * vx; const l = Math.hypot(a, b, c) || 1; a /= l; b /= l; c /= l;
    for (let k = 0; k < 9; k += 3) { const x = P[q + k], y = P[q + k + 1], z = P[q + k + 2], key = `${Math.round(x * 1e5)},${Math.round(y * 1e5)},${Math.round(z * 1e5)},${Math.round(a * 12)},${Math.round(b * 12)},${Math.round(c * 12)}`; let r = memo.get(key);
      if (!r) { let sx = 0, sy = 0, sz = 0; const cx = F(x), cy = F(y), cz = F(z); for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let h = -1; h < 2; h++) for (const t of G.get(K(cx + i, cy + j, cz + h)) ?? []) { const nx = N[t * 3], ny = N[t * 3 + 1], nz = N[t * 3 + 2], m = Math.hypot(nx, ny, nz); if (!m || nx * a + ny * b + nz * c < cos * m) continue; const d = Math.hypot(C[t * 3] - x, C[t * 3 + 1] - y, C[t * 3 + 2] - z), w = 1 - d / radio; if (w > 0) { sx += nx * w; sy += ny * w; sz += nz * w; } } const m = Math.hypot(sx, sy, sz); r = m > 0 ? [sx / m, sy / m, sz / m] : null; if (r) memo.set(key, r); }
      const v = r ?? [a, b, c]; S[q + k] = v[0]; S[q + k + 1] = v[1]; S[q + k + 2] = v[2]; } }
  return S;
}
