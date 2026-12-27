// Zonas de material dentro de una misma malla (25/12). Los modelos traen el cañón fundido con el guardamanos, el guardamonte
// con la empuñadura y los tornillos con la chapa, y salía todo del mismo color, como de plastilina. Aquí se marca qué
// vértices son metal; el acabado (finish.ts) los pinta de metal en el mismo material: ni mallas ni dibujos de más.
//
// La marca viaja en el color de vértice, que ya llevaba la oclusión en gris: R y G siguen siendo la oclusión y
// B = oclusión × (1 − 0,9 × marca). Multiplicar los tres por lo mismo (oclusión de contacto) no la cambia.
import * as THREE from "three";
import { clavePos, leeXYZ } from "./leer";
import { porPanos, redondea } from "./normales";

/** Cuánto baja el azul donde es metal del todo. */ export const MARCA = 0.9;
export const marcaDe = (r: number, b: number) => (r > 1e-4 ? Math.max(0, Math.min(1, (1 - b / r) / MARCA)) : 0);
/** Hasta cuántos triángulos puede crecer cada pieza de un modelo antiguo al redondearla. */ const TOPE_PIEZA = 6000;
export interface Boca { pos: readonly number[]; diameter?: number }

/** Grupos de triángulos sueltos: índice de grupo por vértice (los vértices en el mismo sitio cuentan como uno). */
function grupos(pos: ArrayLike<number>, n: number, ind: ArrayLike<number> | null) {
  const id = new Map<number, number>(), w = new Int32Array(n), par: number[] = []; for (let i = 0; i < n; i++) { const k = clavePos(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2], 2e4); let v = id.get(k); if (v === undefined) { v = par.length; par.push(v); id.set(k, v); } w[i] = v; }
  const raiz = (x: number) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; }, m = ind ? ind.length : n;
  for (let i = 0; i + 2 < m; i += 3) { const a = raiz(w[ind ? ind[i] : i]), b = raiz(w[ind ? ind[i + 1] : i + 1]); par[b] = a; par[raiz(w[ind ? ind[i + 2] : i + 2])] = raiz(a); }
  return w.map((v) => raiz(v));
}

/**
 * Vértices de metal (0 o 1) de una pieza.
 * - Guardamanos: lo que va pegado al eje del cañón y todo lo que asoma por delante de la parte ancha.
 * - Empuñadura y cajón: lo fino (gatillo y guardamonte), separado de lo grueso.
 * - Cualquiera: grupos sueltos pequeños (tornillos, pasadores, botones, selectores).
 */
export function zonasMetal(role: string, pos: ArrayLike<number>, ind: ArrayLike<number> | null, boca?: Boca): Uint8Array {
  const n = pos.length / 3, out = new Uint8Array(n); if (!n) return out;
  const X = (i: number) => pos[i * 3], Y = (i: number) => pos[i * 3 + 1], Z = (i: number) => pos[i * 3 + 2];
  if (role === "front" && boca) {
    const [, by, bz] = boca.pos, R = Math.max(0.009, Math.min(0.019, (boca.diameter ?? 0.024) * 0.55 + 0.001)), P = 0.004; let x0 = Infinity, x1 = -Infinity; for (let i = 0; i < n; i++) { x0 = Math.min(x0, X(i)); x1 = Math.max(x1, X(i)); }
    const k = Math.max(1, Math.ceil((x1 - x0) / P)), w = new Float32Array(k + 1); for (let i = 0; i < n; i++) { const b = Math.floor((X(i) - x0) / P); w[b] = Math.max(w[b], Math.abs(Z(i) - bz)); }
    let fin = k; while (fin > 0 && w[fin] < 0.0175) fin--; const corte = fin > k * 0.15 ? x0 + (fin + 1) * P + 0.001 : Infinity;
    for (let i = 0; i < n; i++) if (X(i) > corte || Math.hypot(Y(i) - by, Z(i) - bz) < R) out[i] = 1;
  }
  if (role === "grip" || role === "receiver") {
    const C = 0.003, key = (x: number, y: number) => x * 4096 + y, g = new Map<number, number>(), cx = (i: number) => Math.round(X(i) / C) + 2048, cy = (i: number) => Math.round(Y(i) / C) + 2048, gordo = new Set<number>();
    for (let i = 0; i < n; i++) { const c = key(cx(i), cy(i)); g.set(c, Math.max(g.get(c) ?? 0, Math.abs(Z(i)))); }
    for (const [c, z] of g) if (z > 0.0105) { const x = Math.floor(c / 4096), y = c % 4096; for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) gordo.add(key(x + a, y + b)); }
    for (let i = 0; i < n; i++) if (!gordo.has(key(cx(i), cy(i)))) out[i] = 1;
  }
  const G = grupos(pos, n, ind), caja = new Map<number, number[]>(); for (let i = 0; i < n; i++) { let c = caja.get(G[i]); if (!c) caja.set(G[i], (c = [1, 1, 1, -1, -1, -1].map((s) => s * 1e9))); for (let a = 0; a < 3; a++) { const v = pos[i * 3 + a]; if (v < c[a]) c[a] = v; if (v > c[a + 3]) c[a + 3] = v; } }
  if (caja.size > 1) for (let i = 0; i < n; i++) { const c = caja.get(G[i])!; if (Math.hypot(c[3] - c[0], c[4] - c[1], c[5] - c[2]) < 0.026) out[i] = 1; }
  return out;
}

/** Apunta las zonas de una pieza en el color de vértice de sus mallas (una vez por geometría; las copias lo heredan). */
export function marcaZonas(root: THREE.Object3D, role: string, boca?: Boca, cresta = 0) {
  root.traverse((o) => {
    const m = o as THREE.Mesh, g = m.geometry; if (!m.isMesh || !g?.attributes.position || g.userData.zonas) return; g.userData.zonas = true;
    const mat = (Array.isArray(m.material) ? m.material[0] : m.material)?.name ?? ""; if (/laton_cinta|Lens|Glass/i.test(mat)) return;
    const pos = new Float32Array(leeXYZ(g.attributes.position));
    // (por paños enteros: marcado vértice a vértice, el metal se difuminaba por mitad de las caras y salían manchas)
    const z = porPanos(g, zonasMetal(role, pos, g.index ? (g.index.array as ArrayLike<number>) : null, boca), cresta), n = z.length, base = g.attributes.color, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = base ? base.getX(i) : 1; col[i * 3] = col[i * 3 + 1] = v; col[i * 3 + 2] = v * (1 - MARCA * z[i]); } g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    if (cresta > 0) { g.computeBoundingSphere(); redondea(g, TOPE_PIEZA) && redondea(g, TOPE_PIEZA, 0.22); g.computeBoundingBox(); g.computeBoundingSphere(); }
  });
}
