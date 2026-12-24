// Orientar y repartir en piezas un arma que viene de fuera: girada como sea, sin escala y, a veces, en una sola malla.
import * as THREE from "three";
import { cajaDe } from "./malla.mjs";

export const LARGO = { lmg: 1.15, pistol: 0.22, revolver: 0.26, smg: 0.5, rifle: 0.9, bullpup: 0.75, shotgun: 1.0, sniper: 1.2 }; // (como `TARGET_LENGTH` del conversor)
export const corta = (tipo) => tipo === "pistol" || tipo === "revolver";

/** Silueta de perfil: rejilla XY ocupada, y por columna su punto más alto y más bajo. */
export function silueta({ P, T }, nx = 420) {
  const { lo, hi } = cajaDe(P, T), g = (hi[0] - lo[0]) / nx, ny = Math.ceil((hi[1] - lo[1]) / g) + 1, m = new Uint8Array((nx + 1) * ny);
  for (let t = 0; t < T.length; t += 3) {
    const p = [0, 1, 2].map((k) => [(P[T[t + k] * 3] - lo[0]) / g, (P[T[t + k] * 3 + 1] - lo[1]) / g]), [a, b, c] = p, d = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    for (let k = 0; k < 3; k++) { const u = p[k], v = p[(k + 1) % 3], n = Math.ceil(Math.max(Math.abs(u[0] - v[0]), Math.abs(u[1] - v[1])) * 1.5) + 1; for (let i = 0; i <= n; i++) m[Math.min(nx, Math.floor(u[0] + ((v[0] - u[0]) * i) / n)) * ny + Math.floor(u[1] + ((v[1] - u[1]) * i) / n)] = 1; }
    if (Math.abs(d) < 1e-9) continue; for (let x = Math.ceil(Math.min(a[0], b[0], c[0])); x <= Math.max(a[0], b[0], c[0]); x++) for (let y = Math.ceil(Math.min(a[1], b[1], c[1])); y <= Math.max(a[1], b[1], c[1]); y++) { const f = ((x - a[0]) * (c[1] - a[1]) - (y - a[1]) * (c[0] - a[0])) / d, h = ((b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0])) / d; if (f >= 0 && h >= 0 && f + h <= 1) m[Math.min(nx, x) * ny + y] = 1; }
  }
  const top = new Float64Array(nx), bot = new Float64Array(nx); for (let x = 0; x < nx; x++) { let a = ny, b = -1; for (let y = 0; y < ny; y++) if (m[x * ny + y]) { if (y < a) a = y; b = y; } top[x] = lo[1] + (b + 1) * g; bot[x] = lo[1] + a * g; if (b < 0) { top[x] = top[x - 1] ?? lo[1]; bot[x] = bot[x - 1] ?? lo[1]; } }
  return { nx, ny, g, m, lo, hi, top, bot };
}
const pct = (a, q) => { const s = Float64Array.from(a).sort(); return s[Math.min(s.length - 1, Math.floor(s.length * q))]; }, media = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
export const girar = (m, M) => { const v = new THREE.Vector3(); for (let i = 0; i < m.P.length; i += 3) v.fromArray(m.P, i).applyMatrix4(M).toArray(m.P, i); return m; };

/** Lleva el arma a +X = boca, +Y = arriba, z = 0 = plano de simetría. `giro` (grados, XYZ) anula lo automático. Devuelve notas y confianza. */
export function orientar(m, { giro = null, voltear = "" } = {}) {
  const M = new THREE.Matrix4(), notas = []; let conf = 1; const aplica = (R) => { girar(m, R); M.premultiply(R); };
  if (giro) { const r = giro.map((g) => (g * Math.PI) / 180); aplica(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...r))); notas.push(`giro a mano ${giro}`); }
  else {
    const X = new THREE.Vector3(1, 0, 0), ejes = [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], C = tensor(m), V = propios(C);
    // eje largo → X; si casi coincide con un eje del archivo se usa ese (el resto del giro se afina con las caras planas)
    const ajusta = (v) => { const e = ejes.map((x) => [Math.abs(v.dot(x)), x]).sort((a, b) => b[0] - a[0])[0]; return e[0] > Math.cos(0.36) ? e[1].clone().multiplyScalar(Math.sign(v.dot(e[1]))) : v; };
    const Y0 = new THREE.Vector3(0, 1, 0); let u = ajusta(V[0]), z = ajusta(V[2]); z.addScaledVector(u, -z.dot(u)).normalize();
    // (si las caras planas ya miran a los ejes del archivo, mandan los ejes: en una pistola el eje de masas va en diagonal)
    if (escuadra(m, ejes) > 0.85 * escuadra(m, [u, z, new THREE.Vector3().crossVectors(z, u)])) { const b = cajaDe(m.P, m.T), o = [0, 1, 2].sort((i, k) => b.hi[k] - b.lo[k] - (b.hi[i] - b.lo[i])); u = ejes[o[0]].clone(); z = ejes[o[2]].clone(); }
    let y = new THREE.Vector3().crossVectors(z, u); const yArriba = y.dot(Y0); if (yArriba < -0.5) { y.negate(); z.negate(); }
    aplica(new THREE.Matrix4().makeBasis(u, y, z).transpose()); const sabeArriba = Math.abs(yArriba) > 0.8;
    for (let k = 0; k < 2; k++) for (const [a, b, ax] of [[0, 2, "y"], [1, 2, "x"], [0, 1, "z"]]) { const d = desvio(m, a, b); if (Math.abs(d) > 0.0005) aplica(new THREE.Matrix4()[ax === "x" ? "makeRotationX" : ax === "y" ? "makeRotationY" : "makeRotationZ"](ax === "y" ? d : -d)); }
    // ¿boca abajo? ¿mira hacia atrás?
    const S = silueta(m), H = S.hi[1] - S.lo[1], n = S.nx, cae = (f) => { const b = pct(f, 0.3); return media(Array.from(f, (x) => Math.max(0, x - b))) / H; }, abajo = cae(S.bot.map((x) => -x)), arriba = cae(S.top), sv = abajo - arriba + (sabeArriba ? 0.25 : 0);
    if (sv < 0) { aplica(new THREE.Matrix4().makeRotationX(Math.PI)); notas.push("venía boca abajo"); } conf = Math.min(conf, Math.min(1, Math.abs(sv) / 0.05));
    const s = silueta(m), alto = (a, b) => media(Array.from({ length: Math.max(1, Math.round((b - a) * n)) }, (_, i) => { const x = Math.min(n - 1, Math.round(a * n) + i); return s.top[x] - s.bot[x]; })) / H;
    // la culata o la empuñadura están detrás y la boca es lo fino; además lo que cuelga (empuñadura, cargador) suele ir hacia atrás y la boca queda alta
    const base = pct(s.bot, 0.65); let w = 0, cx = 0; for (let x = 0; x < n; x++) { const d = Math.max(0, base - s.bot[x] - H * 0.12); w += d; cx += d * ((x + 0.5) / n - 0.5); } cx = w ? cx / w : 0;
    const fr = alto(0, 0.1) - alto(0.9, 1) - 1.1 * cx + (0.6 * (media(Array.from(s.bot.slice(-Math.round(n * 0.08)))) - media(Array.from(s.bot.slice(0, Math.round(n * 0.08)))))) / H; if (fr < 0) { aplica(new THREE.Matrix4().makeRotationY(Math.PI)); notas.push("miraba hacia atrás"); } conf = Math.min(conf, Math.min(1, Math.abs(fr) / 0.25));
  }
  if (/x|boca/.test(voltear)) { aplica(new THREE.Matrix4().makeRotationY(Math.PI)); notas.push("boca invertida a mano"); } if (/y|arriba/.test(voltear)) { aplica(new THREE.Matrix4().makeRotationX(Math.PI)); notas.push("arriba invertido a mano"); }
  return { M, notas, conf };
}
/** Parte de la superficie que mira a alguno de los tres ejes dados (a menos de 14°). */
function escuadra({ P, T }, E) { let a = 0, s = 0; const u = new THREE.Vector3(), v = new THREE.Vector3(), o = new THREE.Vector3(); for (let t = 0; t < T.length; t += 3) { o.fromArray(P, T[t] * 3); u.fromArray(P, T[t + 1] * 3).sub(o); v.fromArray(P, T[t + 2] * 3).sub(o); u.cross(v); const l = u.length(); s += l; if (E.some((e) => Math.abs(u.dot(e)) > 0.97 * l)) a += l; } return a / (s || 1); }
/** Covarianza por área; ejes propios de mayor a menor (rotaciones de Jacobi). */
function tensor({ P, T }) { let S = 0; const g = [0, 0, 0], C = [0, 0, 0, 0, 0, 0], L = []; for (let t = 0; t < T.length; t += 3) { const [a, b, c] = [0, 1, 2].map((k) => new THREE.Vector3().fromArray(P, T[t + k] * 3)), q = a.clone().add(b).add(c).divideScalar(3), s = b.sub(a).cross(c.sub(a)).length(); S += s; g[0] += q.x * s; g[1] += q.y * s; g[2] += q.z * s; L.push([q, s]); } const G = new THREE.Vector3(...g).divideScalar(S); for (const [q, s] of L) { q.sub(G); C[0] += q.x * q.x * s; C[1] += q.x * q.y * s; C[2] += q.x * q.z * s; C[3] += q.y * q.y * s; C[4] += q.y * q.z * s; C[5] += q.z * q.z * s; } return C.map((x) => x / S); }
function propios([a, b, c, d, e, f]) { const A = [[a, b, c], [b, d, e], [c, e, f]], V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (let k = 0; k < 40; k++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) { if (Math.abs(A[p][q]) < 1e-18) continue; const t = 0.5 * Math.atan2(2 * A[p][q], A[p][p] - A[q][q]), c = Math.cos(t), s = Math.sin(t); for (let i = 0; i < 3; i++) { const x = A[i][p], y = A[i][q]; A[i][p] = c * x + s * y; A[i][q] = -s * x + c * y; } for (let i = 0; i < 3; i++) { const x = A[p][i], y = A[q][i]; A[p][i] = c * x + s * y; A[q][i] = -s * x + c * y; const u = V[i][p], v = V[i][q]; V[i][p] = c * u + s * v; V[i][q] = -s * u + c * v; } } return [0, 1, 2].sort((i, j) => A[j][j] - A[i][i]).map((i) => new THREE.Vector3(V[0][i], V[1][i], V[2][i])); }
/** Ángulo (rad, hasta ±12°) que les falta a las caras planas para quedar a escuadra en el plano de los ejes a y b. */
export function desvio({ P, T }, a, b) { const N = 720, H = new Float64Array(N); let S = 0; for (let t = 0; t < T.length; t += 3) { const [i, j, k] = [T[t] * 3, T[t + 1] * 3, T[t + 2] * 3], u = [0, 1, 2].map((c) => P[j + c] - P[i + c]), v = [0, 1, 2].map((c) => P[k + c] - P[i + c]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n), p = Math.hypot(n[a], n[b]); if (!l || p / l < 0.8) continue; let g = Math.atan2(n[b], n[a]); g = ((g % (Math.PI / 2)) + Math.PI / 2) % (Math.PI / 2); H[Math.min(N - 1, Math.floor((g / (Math.PI / 2)) * N))] += l; S += l; }
  const F = H.map((_, i) => { let s = 0; for (let k = -6; k <= 6; k++) s += H[(i + k + N) % N] * (7 - Math.abs(k)); return s; }), lim = Math.round(N * (12 / 90)); let m = 0, mi = 0; for (let k = -lim; k <= lim; k++) { const x = F[(k + N) % N] * (1 - 0.15 * Math.abs(k / lim)); if (x > m) { m = x; mi = k; } } if (!S || m / (S * 7) < 0.06) return 0; let s = 0, w = 0; for (let k = -6; k <= 6; k++) { const h = H[(mi + k + N) % N]; s += h * (mi + k + 0.5); w += h; } return ((s / (w || 1)) / N) * (Math.PI / 2); }

/** Escala al largo del tipo, centra en X e Y y pone en z = 0 el plano de simetría (mediana de los centros, sin contar palancas de un lado). */
export function encuadrar(m, tipo, factor = 1) {
  const b = cajaDe(m.P, m.T), k = ((LARGO[tipo] ?? 0.9) * factor) / (b.hi[0] - b.lo[0]), g = (b.hi[0] - b.lo[0]) / 200, C = new Map(); for (const v of m.T) { const q = Math.floor(m.P[v * 3] / g) * 4096 + Math.floor(m.P[v * 3 + 1] / g), z = m.P[v * 3 + 2], c = C.get(q); if (!c) C.set(q, [z, z]); else { if (z < c[0]) c[0] = z; if (z > c[1]) c[1] = z; } }
  const L = [...C.values()].filter((c) => c[1] - c[0] > g * 2).map((c) => (c[0] + c[1]) / 2), z0 = L.length ? pct(L, 0.5) : (b.lo[2] + b.hi[2]) / 2; const M = new THREE.Matrix4().makeScale(k, k, k).multiply(new THREE.Matrix4().makeTranslation(-(b.lo[0] + b.hi[0]) / 2, -(b.lo[1] + b.hi[1]) / 2, -z0)); girar(m, M); return { M, k };
}

/**
 * Busca en la silueta dónde empieza cada pieza. Devuelve cortes en metros del arma ya encuadrada:
 * { culata: x, guardamanos: x, empunadura: { x0, x1, y }, cargador: { x0, x1, y }, mira: { x0, x1, y } } (null = no la hay).
 */
export function buscarCortes(m, tipo) {
  const S = silueta(m), { nx, ny, g, lo, m: K, top, bot } = S, L = S.hi[0] - S.lo[0], H = S.hi[1] - S.lo[1], X = (i) => lo[0] + i * g, I = (x) => Math.max(0, Math.min(nx - 1, Math.round((x - lo[0]) / g))), Yi = (y) => Math.max(0, Math.min(ny - 1, Math.floor((y - lo[1]) / g))), avisos = [], hand = corta(tipo);
  const alto = Array.from(top, (t, i) => t - bot[i]);
  // Línea de abajo del cajón: el bajo más repetido entre el 12 % y el 85 % del arma, sin contar lo que cuelga
  const ini = Math.round(nx * 0.12), fin = Math.round(nx * (hand ? 0.98 : 0.85)), B = Array.from(bot.slice(ini, fin)), base = pct(B, hand ? 0.8 : 0.72);
  // Lo que cuelga, a varias alturas: tramos de columnas ocupadas por debajo del cajón
  const tramos = (y) => { const j = Yi(y), R = []; let a = -1; for (let x = 0; x <= nx; x++) { const o = x < nx && bot[x] < y && K[x * ny + j]; if (o && a < 0) a = x; if (!o && a >= 0) { if ((x - a) * g > L * 0.02) R.push([a, x - 1]); a = -1; } } return R; };
  const min = Math.min(...B), hondo = base - min; let R = []; for (const f of [0.5, 0.4, 0.3]) { const T = tramos(base - hondo * f); for (const t of T) if (!R.some((r) => r[0] <= t[1] && t[0] <= r[1])) R.push([...t, f]); } R.sort((a, b) => a[0] - b[0]);
  // (el guardamonte y las culatas de varilla también cuelgan, pero son casi todo aire)
  const macizo = (r) => { let n = 0, s = 0; for (let x = r[0]; x <= r[1]; x++) { let a = -1; for (let y = 0; y < Yi(base); y++) if (K[x * ny + y]) { if (a < 0) a = y; n++; } if (a >= 0) s += Yi(base) - a; } return n / (s || 1); }, hmax = Math.max(0, ...R.filter((r) => r[0] > nx * 0.04 && macizo(r) > 0.6).map((r) => base - Math.min(...bot.slice(r[0], r[1] + 1))));
  R = R.filter((r) => { const c = (r[0] + r[1]) / 2 / nx, y = Math.min(...bot.slice(r[0], r[1] + 1)); return base - y > Math.max(H * 0.1, hmax * 0.42) && macizo(r) > (r[2] > 0.45 ? 0.55 : 0.7) && (hand || (r[0] > nx * 0.04 && c > 0.1 && c < 0.8)) && (r[1] - r[0]) * g < L * (hand ? 0.6 : 0.3); });
  if (!hand && tipo !== "bullpup" && R.length > 2 && (R[0][0] + R[0][1]) / 2 < nx * 0.16) R.shift(); // (apoyo bajo la culata)
  let emp = null, car = null; const prof = (r) => base - Math.min(...bot.slice(r[0], r[1] + 1));
  if (hand) emp = R.sort((a, b) => prof(b) - prof(a))[0] ?? null;
  else if (tipo === "bullpup") { car = R.filter((r) => (r[0] + r[1]) / 2 < nx * 0.5).sort((a, b) => prof(b) - prof(a))[0] ?? null; emp = R.find((r) => car && r[0] > car[1]) ?? null; }
  else if (R.length >= 2) { [emp, car] = R; if ((emp[0] + emp[1]) / 2 > nx * 0.55) { car = emp; emp = null; } else if (tipo === "smg" && (car[0] + car[1]) / 2 > nx * 0.64) car = null; } // (subfusil con el cargador dentro de la empuñadura: lo de delante es el agarre)
  else if (R.length === 1) { const c = (R[0][0] + R[0][1]) / 2 / nx; if (c < 0.46) emp = R[0]; else car = R[0]; }
  // Sube cada tramo hasta el cajón siguiendo su inclinación; se para donde se ensancha de golpe (la boca del pozo) o al llegar a la base
  const sube = (r, tope) => { let [a, b] = r, y = Yi(base - hondo * r[2]), w0 = b - a, A = a, Z = b, f = null; const Y1 = Yi(tope); for (; y < Y1; y++) { let u = a, v = b; while (u > 0 && K[(u - 1) * ny + y] && bot[u - 1] < lo[1] + y * g + g) u--; while (v < nx - 1 && K[(v + 1) * ny + y] && bot[v + 1] < lo[1] + y * g + g) v++; while (u < v && !K[u * ny + y]) u++; while (v > u && !K[v * ny + y]) v--; if (v - u > w0 * 1.3 + 2 && f === null) f = [y, a, b]; if (f === null) { a = u; b = v; w0 = Math.max(w0, Math.min(v - u, w0 * 1.05)); A = Math.min(A, u); Z = Math.max(Z, v); } } return { a, b, A, Z, salto: f && lo[1] + f[0] * g }; };
  const baja = (r) => { let y = Yi(base - hondo * r[2]), [a, b] = r, A = a, Z = b; for (; y > 0; y--) { let u = a, v = b; const mid = [...Array(b - a + 1)].map((_, i) => a + i).filter((x) => K[x * ny + y]); if (!mid.length) break; u = mid[0]; v = mid.at(-1); while (u > 0 && K[(u - 1) * ny + y]) u--; while (v < nx - 1 && K[(v + 1) * ny + y]) v++; a = u; b = v; A = Math.min(A, a); Z = Math.max(Z, b); } return [A, Z]; };
  const zona = (r) => { const s = sube(r, base), [A, Z] = baja(r); return { s, A: Math.min(A, s.A), Z: Math.max(Z, s.Z) }; }, pad = 0.0015;
  let cargador = null, empunadura = null; const zc = car && zona(car), ze = emp && zona(emp);
  // (la base local: el bajo del cajón justo delante y detrás del cargador puede estar más abajo que la general)
  const local = (z) => { const W = Math.round(nx * 0.05), v = [...bot.slice(Math.max(0, z.s.a - W), Math.max(0, z.s.a - 1)), ...bot.slice(z.s.b + 2, z.s.b + W)].filter((y) => y > base - hondo * 0.35); return v.length ? pct(v, 0.7) : base; };
  if (zc) { let y = Math.min(base, local(zc)); if (zc.s.salto && zc.s.salto > y - H * 0.22) y = Math.min(y, zc.s.salto); cargador = { x0: X(zc.A) - pad, x1: X(zc.Z + 1) + pad, y, s0: X(zc.s.a), s1: X(zc.s.b + 1) }; }
  if (ze) { const y = hand ? alturaCorta(S, ze) : Math.max(base, Math.min(local(ze), base + H * 0.08)); const guarda = cargador && cargador.x0 > X(ze.Z) ? Math.min(cargador.s0, cargador.x0 + (cargador.s0 - cargador.x0)) : X(ze.Z + 1) + L * (hand ? 0.3 : 0.09); empunadura = { x0: X(ze.A) - pad, x1: guarda, y, s0: X(ze.s.a), s1: X(ze.s.b + 1) }; }
  // Saltos de altura de la silueta: donde el cajón pasa a culata y a guardamanos
  const W = Math.max(3, Math.round(nx * 0.012)), salto = (x) => media(alto.slice(x, x + W)) - media(alto.slice(Math.max(0, x - W), x));
  let culata = null, guardamanos = null;
  if (!hand) {
    const tras = tipo === "bullpup" ? (cargador ? cargador.x0 : 0) : empunadura ? empunadura.s0 : cargador ? cargador.x0 - L * 0.16 : X(nx * 0.35), a = I(tras - L * 0.13), b = I(tras + L * 0.03); let m1 = 0, xi = I(tras - L * 0.012);
    for (let x = Math.max(W, a); x < b; x++) { const s = Math.abs(salto(x)) * (1 - Math.abs(x - I(tras - L * 0.03)) / (nx * 0.2)); if (s > m1) { m1 = s; xi = x; } } if (m1 < H * 0.05) xi = I(tras - L * 0.012);
    if (tras - lo[0] > L * 0.1) culata = X(xi); else avisos.push("no se ve culata: el arma queda sin ranura de culata");
    const del = tipo === "bullpup" ? (empunadura ? empunadura.s1 + L * 0.05 : 0) : cargador ? cargador.s1 : empunadura ? empunadura.s1 + L * 0.12 : X(nx * 0.5), c = I(del - L * 0.01), d = I(del + L * 0.14); let m2 = 0, xj = I(del + L * 0.012); for (let x = c; x < d; x++) { const s = Math.abs(salto(x)) * (1 - (Math.abs(x - I(del + L * 0.015)) / (nx * 0.16)) * 0.8); if (s > m2) { m2 = s; xj = x; } } if (m2 < H * 0.05) xj = I(del + L * 0.012); guardamanos = X(xj);
  } else { const e = empunadura; guardamanos = lo[0] + L * 0.93; if (!e) avisos.push("no se ve la empuñadura"); }
  // Mira: bulto estrecho sobre el cajón
  let mira = null; { const a = I(culata ?? lo[0]), b = I(guardamanos ?? S.hi[0]), t = Array.from(top.slice(a, b + 1)), h = pct(t, 0.35); let u = -1, mejor = null; for (let x = a; x <= b + 1; x++) { const o = x <= b && top[x] > h + Math.max(0.016, H * 0.07); if (o && u < 0) u = x; if (!o && u >= 0) { const w = (x - u) * g; if (w > 0.018 && w < L * 0.42 && (!mejor || w > mejor.w)) mejor = { u, v: x, w }; u = -1; } } if (mejor && !hand) mira = { x0: X(mejor.u) - 0.004, x1: X(mejor.v) + 0.004, y: h + 0.0015 }; }
  return { culata, guardamanos, empunadura, cargador, mira, base, avisos };
}
/** En pistolas, la altura donde la empuñadura pasa a armazón: el bajo del armazón por delante del guardamonte. */
function alturaCorta(S, z) { const { nx, bot, top } = S, v = Array.from(bot.slice(Math.min(nx - 2, z.s.b + Math.round(nx * 0.18)), Math.round(nx * 0.97))); const f = v.length ? pct(v, 0.6) : S.lo[1] + (S.hi[1] - S.lo[1]) * 0.6; return Math.min(f, pct(top, 0.5) - (S.hi[1] - S.lo[1]) * 0.12); }

/** Pieza que toca en el punto (x, y) según los cortes. */
export function piezaEn(c, tipo, x, y) {
  const en = (r) => r && x > r.x0 && x < r.x1; if (c.corredera && x > c.corredera.x0 && y > c.corredera.y) return "front"; if (c.mira && en(c.mira) && y > c.mira.y) return "scope";
  if (c.cargador && en(c.cargador) && y < c.cargador.y && !(c.empunadura && c.empunadura.x1 <= c.cargador.s0 + 1e-9 && x < c.cargador.x0)) return "magazine"; if (c.empunadura && en(c.empunadura) && y < c.empunadura.y) return "grip";
  if (c.culata !== null && c.culata !== undefined && x < c.culata) return "stock"; if (c.guardamanos !== null && x > c.guardamanos) return "front"; return "receiver";
}
/** Planos por los que hay que partir la malla: [eje, valor]. */
export const planos = (c) => { const L = []; if (c.corredera) L.push([1, c.corredera.y], [0, c.corredera.x0]); if (c.culata != null) L.push([0, c.culata]); if (c.guardamanos != null) L.push([0, c.guardamanos]); for (const r of [c.empunadura, c.cargador, c.mira]) if (r) L.push([1, r.y], [0, r.x0], [0, r.x1]); return L; };
