/**
 * Piezas de transición entre piezas de armas distintas (22/12). Culata y guardamanos ya se tocan con el cajón (`pegar.ts`),
 * pero si uno es más alto o más ancho que el otro la unión quedaba en un escalón seco, de bloque pegado a bloque. Aquí se
 * miden las dos secciones de verdad, a los lados de la junta, y se pone entre ellas una embocadura: un aro a la medida de
 * la pieza grande que baja en rampa suave hasta abrazar a la pequeña, como las tuercas de cañón y los adaptadores reales.
 */
import * as THREE from "three";
import { screw, tag } from "./detail";
import { crease } from "./loft";

/** Sección maciza de una pieza en un plano del cañón (m): abajo, arriba, medio ancho y radio de las esquinas. */
export interface Seccion { b: number; t: number; w: number; r: number }
type Seg = [number, number, number, number]; // y0, z0, y1, z1

/** Triángulos en el espacio del arma, solo lo visible (para cortar varias veces sin recorrer la malla). */
function sopa(o: THREE.Object3D, x0: number, x1: number): Float32Array {
  o.updateMatrixWorld(true); const out: number[] = [], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  o.traverseVisible((q) => {
    const m = q as THREE.Mesh, p = m.isMesh ? m.geometry.attributes.position : null; if (!p) return; const ix = m.geometry.index, n = ix ? ix.count : p.count;
    for (let i = 0; i < n; i += 3) { for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(p as THREE.BufferAttribute, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld); if (Math.max(v[0].x, v[1].x, v[2].x) < x0 || Math.min(v[0].x, v[1].x, v[2].x) > x1) continue; for (const a of v) out.push(a.x, a.y, a.z); }
  });
  return Float32Array.from(out);
}
function corte(T: Float32Array, x: number): Seg[] {
  const out: Seg[] = []; for (let i = 0; i < T.length; i += 9) {
    const h: number[] = []; for (let k = 0; k < 3; k++) { const a = i + k * 3, b = i + ((k + 1) % 3) * 3, da = T[a] - x, db = T[b] - x; if (da < 0 === db < 0) continue; const t = da / (da - db); h.push(T[a + 1] + (T[b + 1] - T[a + 1]) * t, T[a + 2] + (T[b + 2] - T[a + 2]) * t); }
    if (h.length === 4) out.push(h as Seg);
  }
  return out;
}
/** Cuerpo de la sección: el tramo de alturas ancho de verdad (sin raíles, gatillo, palancas de un solo lado ni aletas). */
export function seccion(segs: Seg[]): Seccion | null {
  if (segs.length < 3) return null; let y0 = Infinity, y1 = -Infinity; for (const s of segs) { y0 = Math.min(y0, s[0], s[2]); y1 = Math.max(y1, s[0], s[2]); } if (y1 - y0 < 0.008) return null;
  const N = Math.min(120, Math.max(8, Math.round((y1 - y0) / 0.0012))), hi = new Float64Array(N).fill(-Infinity), lo = new Float64Array(N).fill(Infinity), at = (y: number) => Math.min(N - 1, Math.max(0, Math.floor(((y - y0) / (y1 - y0)) * N)));
  for (const [ya, za, yb, zb] of segs) { const a = at(Math.min(ya, yb)), b = at(Math.max(ya, yb)); for (let k = a; k <= b; k++) { const y = y0 + ((k + 0.5) / N) * (y1 - y0), t = Math.abs(yb - ya) < 1e-6 ? -1 : Math.min(1, Math.max(0, (y - ya) / (yb - ya))); for (const z of t < 0 ? [za, zb] : [za + (zb - za) * t]) { if (z > hi[k]) hi[k] = z; if (z < lo[k]) lo[k] = z; } } }
  const w = Array.from({ length: N }, (_, k) => Math.max(0, Math.min(hi[k], -lo[k]))), orden = [...w].sort((a, b) => a - b), W = orden[Math.floor(N * 0.8)]; if (!(W > 0.004)) return null;
  // tramo seguido más alto (se perdonan 4 mm sin pared: ventanas y ranuras)
  let best: [number, number] = [0, -1], a = -1, z = -1; const sal = Math.ceil(0.004 / ((y1 - y0) / N)); for (let k = 0; k < N; k++) if (w[k] >= W * 0.72) { if (a < 0 || k - z > sal) a = k; z = k; if (z - a > best[1] - best[0]) best = [a, z]; }
  const dy = (y1 - y0) / N, h = (best[1] - best[0] + 1) * dy; if (h < 0.008) return null; const r = Math.min(W * 0.45, h * 0.3), ex = r * 0.12;
  return { b: Math.max(y0, y0 + best[0] * dy - ex), t: Math.min(y1, y0 + (best[1] + 1) * dy + ex), w: W, r };
}
const PUNTOS = 28;
/** Contorno de esquinas redondeadas como pares (y, z), siempre en el mismo orden: del costado derecho hacia arriba. */
function aro(s: Seccion): [number, number][] {
  const o: [number, number][] = [], r = Math.min(s.r, s.w * 0.95, (s.t - s.b) * 0.48), q = PUNTOS / 4, c: [number, number][] = [[s.t - r, s.w - r], [s.t - r, r - s.w], [s.b + r, r - s.w], [s.b + r, s.w - r]];
  c.forEach(([cy, cz], i) => { for (let k = 0; k < q; k++) { const a = ((i + k / (q - 1)) * Math.PI) / 2; o.push([cy + r * Math.sin(a), cz + r * Math.cos(a)]); } }); return o;
}
const suave = (t: number) => t * t * (3 - 2 * t), mez = (a: Seccion, b: Seccion, t: number): Seccion => ({ b: a.b + (b.b - a.b) * t, t: a.t + (b.t - a.t) * t, w: a.w + (b.w - a.w) * t, r: a.r + (b.r - a.r) * t });
const crece = (s: Seccion, d: number): Seccion => ({ b: s.b - d, t: s.t + d, w: s.w + d, r: s.r + d });
/** La mayor en cada lado, para no meterse nunca dentro de ninguna de las dos. */
const fuera = (a: Seccion, b: Seccion): Seccion => ({ b: Math.min(a.b, b.b), t: Math.max(a.t, b.t), w: Math.max(a.w, b.w), r: Math.max(a.r, b.r) });

/** Aro de la sección `g` (en x0) a la `p` (a `L` metros, hacia `dir`): labio, rampa suave y labio final con su canto. */
function rampa(g: Seccion, p: Seccion, x0: number, L: number, dir: 1 | -1): THREE.BufferGeometry {
  const labio = Math.min(0.0035, L * 0.2), est: [number, Seccion][] = [[-0.0012, crece(g, -0.0016)], [0, g], [labio, g], [labio + 0.0005, crece(g, -0.0007)]];
  for (let k = 1; k <= 4; k++) est.push([labio + 0.0005 + (L - labio * 2 - 0.0005) * (k / 4), crece(mez(g, p, suave(k / 4)), k < 4 ? -0.0007 : 0)]);
  est.push([L, p], [L, crece(p, -0.0022)]);
  const R = est.map(([d, s]) => aro(s).map(([y, z]) => [x0 + dir * d, y, z])), pos: number[] = [], cara = (a: number[], b: number[], c: number[]) => { if (dir > 0) pos.push(...a, ...c, ...b); else pos.push(...a, ...b, ...c); };
  for (let i = 0; i < R.length - 1; i++) for (let k = 0; k < PUNTOS; k++) { const j = (k + 1) % PUNTOS; cara(R[i][k], R[i][j], R[i + 1][k]); cara(R[i][j], R[i + 1][j], R[i + 1][k]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); return crease(geo) ?? geo;
}

export interface EncajeOpts {
  /** Hasta dónde se puede cubrir el cajón por delante de la junta (cargador, gatillo…): sitio libre en metros. */
  sitio?: number;
  /** Escalón (m) a partir del cual hace falta la pieza. */
  min?: number;
}
/**
 * Embocadura entre el cajón y la pieza que sale de él hacia `dir` (1 = guardamanos, -1 = culata), con la junta en `jx`.
 * Null si las dos secciones ya casan (menos de `min` de escalón) o no se pueden medir.
 */
export function embocadura(recv: THREE.Object3D, pieza: THREE.Object3D, jx: number, dir: 1 | -1, o: EncajeOpts = {}): THREE.Group | null {
  const T = sopa(recv, jx - 0.06, jx + 0.06), P = sopa(pieza, jx - 0.06, jx + 0.06), min = o.min ?? 0.003, S = (X: Float32Array, d: number) => seccion(corte(X, jx + dir * d + 1e-5));
  // dónde acaba de verdad el cajón: el último corte que aún tiene más del 60 % de su cuerpo
  const base = [-0.024, -0.018, -0.012].map((d) => S(T, d)).filter((q): q is Seccion => !!q); if (!base.length) return null; const alto = Math.max(...base.map((q) => q.t - q.b)), ancho = Math.max(...base.map((q) => q.w));
  let fin = -Infinity, R: Seccion | null = null; for (let d = -0.03; d <= 0.0361; d += 0.003) { const q = S(T, d); if (q && q.t - q.b > alto * 0.6 && q.w > ancho * 0.6) { fin = d; R = q; } } if (!R || fin > 0.033) return null;
  let a = fin, b = fin + 0.003; for (let i = 0; i < 6; i++) { const m = (a + b) / 2, q = S(T, m); if (q && q.t - q.b > alto * 0.6 && q.w > ancho * 0.6) { a = m; R = q; } else b = m; } fin = a;
  const F0 = S(P, fin + 0.003) ?? S(P, fin + 0.006); if (!F0) return null;
  const lados = (g: Seccion, p: Seccion) => [g.t - p.t, p.b - g.b, g.w - p.w], G = new THREE.Group(); G.name = "embocadura";
  /** De la sección grande `g` a la pequeña `p`, sobre la pieza pequeña (`X`, desde la junta hacia `s`). */
  const pon = (g: Seccion, p0: Seccion, X: Float32Array, s: 1 | -1, tope: number) => {
    const e = lados(g, p0), mayor = Math.max(...e); if (mayor < min) return; const L = Math.min(tope, Math.max(0.01, Math.min(0.03, mayor * 1.25))); if (L < 0.008) return;
    let p = p0; for (const f of [0.35, 0.7, 1]) { const q = S(X, fin + (dir * s) * (L * f)); if (!q) continue; p = fuera(p, { ...q, b: Math.max(q.b, p0.b - 0.004), t: Math.min(q.t, p0.t + 0.004), w: Math.min(q.w, p0.w + 0.003) }); } p = crece(p, 0.0007);
    // (nunca más empinada que unos 45°: si la cara grande sigue mucho más allá, la rampa muere contra ella)
    const ini = fuera({ b: Math.max(g.b + 0.0006, p.b - L * 0.95), t: Math.min(g.t - 0.0006, p.t + L * 0.7), w: g.w - 0.0005, r: Math.min(g.r, (g.t - g.b) * 0.3) }, p);
    const m = new THREE.Mesh(rampa(ini, p, jx + dir * fin, L, (dir * s) as 1 | -1), tag("embocadura")); m.castShadow = true; G.add(m); G.userData.escalon = Math.max(G.userData.escalon ?? 0, mayor);
    if (L > 0.016 && ini.w - p.w < 0.006) for (const z of [1, -1]) screw(G, jx + dir * fin + dir * s * L * 0.5, (ini.b + ini.t) / 2, z * ((ini.w + p.w) / 2 - 0.0002), z, 0.0024);
  };
  pon(R, F0, P, 1, 0.03); pon(F0, R, T, -1, Math.min(0.022, o.sitio ?? 0.022));
  return G.children.length ? G : null;
}

/**
 * Tapa trasera para un cajón abierto por detrás (los del pack, que esperan su propia culata): cierra la última sección con una
 * placa de canto matado y dos tornillos. Devuelve también dónde queda su cara, para arrimar ahí la culata.
 */
export function tapaTrasera(recv: THREE.Object3D, jx: number): { g: THREE.Group; x: number } | null {
  const T = sopa(recv, jx - 0.03, jx + 0.08); let fin = 0, R: Seccion | null = null, alto = 0; const Q: [number, Seccion][] = [];
  for (let d = -0.024; d <= 0.07; d += 0.003) { const q = seccion(corte(T, jx + d + 1e-5)); if (q) { Q.push([d, q]); alto = Math.max(alto, q.t - q.b); } }
  for (const [d, q] of Q) if (q.t - q.b > alto * 0.8) { fin = d; R = q; break; } if (!R) return null;
  const x = jx + fin, pos: number[] = [], est: [number, Seccion][] = [[0.004, crece(R, -0.0012)], [-0.002, crece(R, 0.0007)], [-0.0048, crece(R, 0.0007)], [-0.006, crece(R, -0.0007)]], A = est.map(([d, s]) => aro(s).map(([y, z]) => [x + d, y, z])), c = [x - 0.006, (R.b + R.t) / 2, 0];
  for (let i = 0; i < 3; i++) for (let k = 0; k < PUNTOS; k++) { const j = (k + 1) % PUNTOS; pos.push(...A[i][k], ...A[i][j], ...A[i + 1][k], ...A[i][j], ...A[i + 1][j], ...A[i + 1][k]); }
  for (let k = 0; k < PUNTOS; k++) pos.push(...A[3][k], ...A[3][(k + 1) % PUNTOS], ...c);
  const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals(); const g = new THREE.Group(); g.name = "tapa"; g.add(new THREE.Mesh(crease(geo) ?? geo, tag("embocadura")));
  return { g, x: x - 0.006 };
}
