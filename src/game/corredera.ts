// Pieza que se mueve al disparar en las armas importadas. En esos modelos la corredera viene fundida con la delantera o con
// el cajón; aquí se reconoce o se corta por el raíl, y se dice qué más viaja con ella (alza, punto, marcas).
import * as THREE from "three";
import { MARTILLO_DOBLE, MARTILLO_FUNDIDO, TAMBOR_CAJON, cortarMartillo, separarPieza } from "./hammer";
import type { AssembledWeapon, AssembledPart } from "../weapons/assembler";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Zona del cajón que es corredera (metros, coordenadas del propio modelo): por encima de `y`, por detrás de `x1` y por delante de `x0`. */
export interface Corte { y?: number; x0?: number; x1?: number; /** Se queda la delantera quieta (solo se mueve el bloque de atrás). */ solo?: boolean; viaje?: number }
export const CORTES: Record<string, Corte> = {
  "x-p4-hk45": { y: 0.0337 },
  "x-p2-sg-226": { y: 0.0382, x0: -0.0832 },
  "x-pistol-1": { y: 0.0315, x1: -0.0385, solo: true, viaje: 0.022 },
  "x-pistol-2": { y: 0.0205, x1: -0.0285, solo: true, viaje: 0.022 },
  "x-pistol-5": { x1: -0.0815, solo: true, viaje: 0.022 },
};
const GRIS = new THREE.MeshStandardMaterial({ color: 0x2b2e32, metalness: 0.7, roughness: 0.4, side: THREE.DoubleSide });

/** Parte una sopa de triángulos por el plano `n·p = d`. Devuelve los dos lados, y la tapa del corte ya triangulada. */
export function partir(pos: Float32Array, ats: { a: Float32Array; n: number }[], eje: 0 | 1, d: number): { si: number[][]; no: number[][]; borde: [number, number, number][][] } {
  const si: number[][] = [[], ...ats.map(() => [])], no: number[][] = [[], ...ats.map(() => [])], seg: [number, number, number][][] = [];
  const lee = (k: number) => [[pos[k * 3], pos[k * 3 + 1], pos[k * 3 + 2]], ...ats.map(({ a, n }) => Array.from(a.subarray(k * n, k * n + n)))];
  const mete = (L: number[][], v: number[][]) => v.forEach((q, i) => L[i].push(...q));
  for (let t = 0; t < pos.length / 3; t += 3) {
    const D = [0, 1, 2].map((c) => pos[(t + c) * 3 + eje] - d);
    if (D.every((x) => x >= 0) || D.every((x) => x < 0)) { const L = D[0] >= 0 ? si : no; for (let c = 0; c < 3; c++) mete(L, lee(t + c)); continue; }
    const V = [lee(t), lee(t + 1), lee(t + 2)], A: number[][][] = [], B: number[][][] = [], cruce: [number, number, number][] = [];
    for (let c = 0; c < 3; c++) {
      const e = (c + 1) % 3; (D[c] >= 0 ? A : B).push(V[c]);
      if (D[c] >= 0 !== D[e] >= 0) { const k = D[c] / (D[c] - D[e]), m = V[c].map((q, i) => q.map((x, j) => x + (V[e][i][j] - x) * k)); A.push(m); B.push(m); cruce.push(m[0] as [number, number, number]); }
    }
    for (const [P, L] of [[A, si], [B, no]] as const) for (let c = 1; c + 1 < P.length; c++) { mete(L, P[0]); mete(L, P[c]); mete(L, P[c + 1]); }
    if (cruce.length === 2) seg.push(cruce);
  }
  return { si, no, borde: seg };
}
/** Cose los segmentos del corte en contornos y los rellena (triángulos sueltos, a las dos caras). */
export function tapa(seg: [number, number, number][][], eje: 0 | 1): Float32Array {
  const u = eje === 0 ? 1 : 0, cl = (p: number[]) => `${Math.round(p[u] * 4e3)},${Math.round(p[2] * 4e3)}`, de = new Map<string, { p: [number, number, number]; con: Set<string> }>();
  for (const [a, b] of seg) { const A = cl(a), B = cl(b); if (A === B) continue; for (const [k, p, q] of [[A, a, B], [B, b, A]] as [string, [number, number, number], string][]) { let e = de.get(k); if (!e) de.set(k, e = { p, con: new Set() }); e.con.add(q); } }
  const out: number[] = [];
  while (de.size) {
    const [ini] = de.keys(); let k = ini; const lazo: [number, number, number][] = [];
    for (let vuelta = 0, tope = de.size + 1; vuelta < tope; vuelta++) { const e = de.get(k); if (!e) break; lazo.push(e.p); de.delete(k); const s = [...e.con].find((q) => de.has(q)); if (!s) break; k = s; }
    if (lazo.length < 6) continue;
    for (const f of THREE.ShapeUtils.triangulateShape(lazo.map((p) => new THREE.Vector2(p[u], p[2])), [])) for (const i of f) out.push(...lazo[i]);
  }
  return new Float32Array(out);
}

/** Corta las mallas de `cajon` y cuelga lo de dentro de la zona en un pivote `mov_corredera_arma`. `dy`,`dx`: colocación del modelo en su pieza. */
export function cortar(cajon: THREE.Object3D, c: Corte): THREE.Group | null {
  const ya = cajon.getObjectByName("mov_corredera_arma"); if (ya) return ya as THREE.Group;
  const mallas: THREE.Mesh[] = []; cajon.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.visible) mallas.push(m); });
  cajon.updateMatrixWorld(true); const inv = cajon.matrixWorld.clone().invert(), piv = new THREE.Group(); piv.name = "mov_corredera_arma";
  const planos: [0 | 1, number, boolean][] = []; if (c.x1 !== undefined) planos.push([0, c.x1, false]); if (c.x0 !== undefined) planos.push([0, c.x0, true]); if (c.y !== undefined) planos.push([1, c.y, true]);
  const bordes: [0 | 1, [number, number, number][]][][] = planos.map(() => []); const v = new THREE.Vector3();
  for (const m of mallas) {
    const M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry, p = g.attributes.position, pos = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) v.fromBufferAttribute(p as THREE.BufferAttribute, k).applyMatrix4(M).toArray(pos, k * 3);
    const nombres = Object.keys(g.attributes).filter((n) => n !== "position"), items = nombres.map((n) => g.attributes[n].itemSize), norm = new THREE.Matrix3().getNormalMatrix(M);
    let ats = nombres.map((n) => { const a = g.attributes[n] as THREE.BufferAttribute, L = new Float32Array(a.count * a.itemSize); for (let k = 0; k < a.count; k++) for (let j = 0; j < a.itemSize; j++) L[k * a.itemSize + j] = a.getComponent(k, j); if (n === "normal") for (let k = 0; k < a.count; k++) v.fromArray(L, k * 3).applyMatrix3(norm).normalize().toArray(L, k * 3); return L; });
    let dentro = pos; const fuera: number[][] = [[], ...nombres.map(() => [])];
    planos.forEach(([eje, d, arriba], q) => {
      const r = partir(dentro, ats.map((a, i) => ({ a, n: items[i] })), eje, d), D = arriba ? r.si : r.no, F = arriba ? r.no : r.si;
      F.forEach((L, i) => { for (const x of L) fuera[i].push(x); }); dentro = new Float32Array(D[0]); ats = D.slice(1).map((L) => new Float32Array(L)); for (const s of r.borde) bordes[q].push([eje, s]);
    });
    if (!dentro.length) continue;
    const geo = (P: ArrayLike<number>, A: ArrayLike<number>[]) => { const h = new THREE.BufferGeometry(); h.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); nombres.forEach((n, i) => h.setAttribute(n, new THREE.BufferAttribute(new Float32Array(A[i]), items[i]))); return h; };
    const h = new THREE.Mesh(geo(dentro, ats), m.material); h.name = m.name; h.castShadow = m.castShadow; h.receiveShadow = m.receiveShadow; Object.assign(h.userData, m.userData); h.userData.noMerge = true; piv.add(h);
    // (el resto se queda en la malla de siempre, ya en el espacio del cajón)
    m.geometry = geo(fuera[0], fuera.slice(1)); m.geometry.applyMatrix4(M.clone().invert());
  }
  if (!piv.children.length) return null;
  bordes.forEach((L) => { if (!L.length) return; const t = tapa(L.map(([, s]) => s), L[0][0]); if (!t.length) return; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(t, 3)); g.computeVertexNormals(); for (const en of [piv, cajon]) { const q = new THREE.Mesh(g, GRIS); q.userData.noMerge = true; en.add(q); } });
  cajon.add(piv); return piv;
}

/** Lo que viaja con la corredera de una pistola importada (vacío si no tiene): objetos y recorrido máximo en metros. */
export function correderaDe(m: AssembledWeapon, hierro: boolean): { objetos: THREE.Object3D[]; viaje: number } {
  const nada = { objetos: [] as THREE.Object3D[], viaje: 0 }, cajon = m.parts.find((p) => p.role === "receiver"), frente = m.parts.find((p) => p.role === "front"), propia = m.parts.find((p) => p.role === "slide");
  m.group.updateWorldMatrix(true, true); const gi = m.group.matrixWorld.clone().invert(), caja = (o: THREE.Object3D) => { o.updateWorldMatrix(true, true); return new THREE.Box3().setFromObject(o).applyMatrix4(gi); };
  const objetos: THREE.Object3D[] = []; let viaje = 0.03, zona: THREE.Box3 | null = null;
  if (propia) zona = caja(propia.object);
  else if (cajon) {
    const f = frente && caja(frente.object), r = caja(cajon.object), c = CORTES[cajon.from.id];
    if (f && f.max.x - f.min.x > 0.6 * (r.max.x - r.min.x) && f.min.x < r.min.x + 0.35 * (r.max.x - r.min.x)) { objetos.push(frente!.object); zona = f; }
    else if (c) { const p = cortar(cajon.object, c); if (!p) return nada; objetos.push(p); zona = caja(p); if (frente && !c.solo) { objetos.push(frente.object); zona.union(f!); } viaje = c.viaje ?? viaje; }
  }
  if (!zona) return nada;
  // Alza y punto van montados en ella; una óptica va al armazón con su montura y no se mueve
  const sube = (p: AssembledPart) => p.role === "scope" ? hierro : p.role === "charging" && p.from.pack === "proc";
  for (const p of m.parts) if (sube(p)) { const b = caja(p.object); if (b.min.y > zona.min.y - 0.001 && b.min.x > zona.min.x - 0.02 && b.max.x < zona.max.x + 0.02) objetos.push(p.object); }
  return { objetos, viaje };
}
/** Cañón que queda a la vista al irse atrás la corredera. */
export function canonFijo(m: AssembledWeapon, desde: number, hasta: number, y: number, r = 0.0062): THREE.Mesh | null {
  if (hasta - desde < 0.02) return null;
  const g = new THREE.CylinderGeometry(r, r, hasta - desde, 14).rotateZ(-Math.PI / 2), c = new THREE.Mesh(g, GRIS); c.position.set((desde + hasta) / 2, y, 0); c.name = "canon_fijo"; c.userData.noMerge = true; m.group.add(c); return c;
}

/** Recorrido de la palanca de montar de las armas largas (m). */
export const VIAJE_PALANCA = 0.036;
const NEGRO = new THREE.MeshStandardMaterial({ color: 0x0b0c0e, metalness: 0.3, roughness: 0.8 });
const ACERO = new THREE.MeshStandardMaterial({ color: 0x7b8087, metalness: 0.8, roughness: 0.34 });
/** Tiradores que el modelo ya trae sueltos en su ranura (caja que los contiene, en metros del modelo). */
const TIRADORES: Record<string, { lo: [number, number, number]; hi: [number, number, number]; eje: [number, number] }> = {
  "w-xm8": { lo: [0.045, 0.046, -0.045], hi: [0.0595, 0.0605, -0.015], eje: [0.052, 0.0535] },
};
/** Palanca de montar para las armas largas que no la traen: una ranura con su marco en la pared izquierda del cajón y un tirador que
 *  corre por ella. Solo donde la pared es lisa; null si no cabe. `x` = por dónde montaba la mano. */
export function palancaDe(m: AssembledWeapon, x: number): { objeto: THREE.Object3D; mano: THREE.Vector3 } | null {
  const ya = m.group.getObjectByName("mov_palanca"); if (ya) return { objeto: ya, mano: (ya.userData.mano as THREE.Vector3).clone() };
  const cajon = m.parts.find((p) => p.role === "receiver" || p.role === "body"); if (!cajon) return null;
  m.group.updateWorldMatrix(true, true); const gi = m.group.matrixWorld.clone().invert(), caja = (o: THREE.Object3D) => new THREE.Box3().setFromObject(o).applyMatrix4(gi);
  const suyo = TIRADORES[cajon.from.id] && separarPieza(cajon.object, TIRADORES[cajon.from.id], "mov_palanca"); if (suyo) { const c = caja(suyo); suyo.userData.mano = new THREE.Vector3((c.min.x + c.max.x) / 2, (c.min.y + c.max.y) / 2, c.min.z); return { objeto: suyo, mano: suyo.userData.mano.clone() }; }
  const b = caja(cajon.object), H = b.max.y - b.min.y, L = VIAJE_PALANCA + 0.02;
  const lib = m.parts.filter((p) => p !== cajon && !p.from.id.startsWith("sim-mark") && ["charging", "accessory", "device"].includes(p.role)).map((p) => caja(p.object)); for (const o of m.group.children) if (!m.parts.some((p) => p.object === o)) lib.push(caja(o)); // (pantallas y demás añadidos)
  const libre = (cx: number, y: number, z: number) => !lib.some((q) => q.min.x < cx + L / 2 && q.max.x > cx - L / 2 && q.min.y < y + 0.006 && q.max.y > y - 0.006 && q.min.z < z - 0.0005 && q.max.z > z - 0.02);
  // Relieve del costado izquierdo en una rejilla de 2 mm (una sola pasada por los triángulos)
  const E = 0.002, nx = Math.ceil((b.max.x - b.min.x) / E), ny = Math.ceil(H / E), R = new Float32Array(nx * ny).fill(1), v = new THREE.Vector3(), M = new THREE.Matrix4();
  for (const pz of m.parts) if (pz === cajon || ["front", "stock", "grip", "scope", "magazine", "receiver"].includes(pz.role)) pz.object.traverse((o) => {
    const q = o as THREE.Mesh; if (!q.isMesh || !q.visible) return; const p = q.geometry.attributes.position, ix = q.geometry.index, n = ix ? ix.count : p.count, P = new Float32Array(p.count * 3); M.multiplyMatrices(gi, q.matrixWorld);
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p as THREE.BufferAttribute, i).applyMatrix4(M).toArray(P, i * 3);
    for (let t = 0; t + 2 < n; t += 3) {
      const [A, B, C] = [0, 1, 2].map((k) => (ix ? ix.getX(t + k) : t + k) * 3), ax = P[A], ay = P[A + 1], bx = P[B], by = P[B + 1], cx = P[C], cy = P[C + 1]; if (Math.min(P[A + 2], P[B + 2], P[C + 2]) > 0) continue;
      const D = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy); if (Math.abs(D) < 1e-12) continue;
      const i0 = Math.max(0, Math.ceil((Math.min(ax, bx, cx) - b.min.x) / E - 0.5)), i1 = Math.min(nx - 1, Math.floor((Math.max(ax, bx, cx) - b.min.x) / E - 0.5)), j0 = Math.max(0, Math.ceil((Math.min(ay, by, cy) - b.min.y) / E - 0.5)), j1 = Math.min(ny - 1, Math.floor((Math.max(ay, by, cy) - b.min.y) / E - 0.5));
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x0 = b.min.x + (i + 0.5) * E, y0 = b.min.y + (j + 0.5) * E, w = ((by - cy) * (x0 - cx) + (cx - bx) * (y0 - cy)) / D, u = ((cy - ay) * (x0 - cx) + (ax - cx) * (y0 - cy)) / D; if (w < -0.001 || u < -0.001 || w + u > 1.001) continue; const z = w * P[A + 2] + u * P[B + 2] + (1 - w - u) * P[C + 2]; if (z < R[j * nx + i]) R[j * nx + i] = z; }
    }
  });
  let mejor: { n: number; x: number; y: number; z: number; d: number } | null = null; const wx = Math.ceil((L + 0.006) / E), wy = 4;
  for (let j = Math.floor(ny * 0.45); j + wy < ny - 1; j += 1) for (let i = 1; i + wx < nx; i += 2) {
    let lo = Infinity, hi = -Infinity, hu = 0; for (let q = 0; q <= wy && hu < 9; q++) for (let k = 0; k <= wx; k++) { const z = R[(j + q) * nx + i + k]; if (z > -0.005) { hu++; continue; } if (z < lo) lo = z; if (z > hi) hi = z; }
    if (hu >= 9 || hi - lo > 0.011) continue; // (hueco, canto del lomo o demasiado relieve)
    const cx = b.min.x + (i + wx / 2) * E, y = b.min.y + (j + 0.5 + wy / 2) * E; if (!libre(cx, y, lo)) continue;
    const n = Math.abs(cx - x) * 4 + Math.abs(b.max.y - H * 0.26 - y) * 6 + (hi - lo) * 90 + hu * 0.03; if (!mejor || n < mejor.n) mejor = { n, x: cx, y, z: lo, d: hi - lo };
  }
  if (!mejor) return null;
  const caj = (w: number, h: number, d: number, X: number, Y: number, Z: number) => new THREE.BoxGeometry(w, h, d).translate(X, Y, Z), c = mejor, H2 = 0.0052;
  const marco = new THREE.Mesh(mergeGeometries([caj(L + 0.006, 0.0014, 0.0016, 0, H2 / 2 + 0.0007, -0.0008), caj(L + 0.006, 0.0014, 0.0016, 0, -H2 / 2 - 0.0007, -0.0008), caj(0.0024, H2, 0.0016, L / 2 + 0.0018, 0, -0.0008), caj(0.0024, H2, 0.0016, -L / 2 - 0.0018, 0, -0.0008)])!, GRIS);
  const fondo = new THREE.Mesh(caj(L + 0.002, H2, 0.0006, 0, 0, -0.0003), NEGRO), base = new THREE.Mesh(caj(L + 0.008, H2 + 0.0034, c.d + 0.001, 0, 0, (c.d + 0.001) / 2), GRIS); for (const q of [marco, fondo, base]) { q.position.set(c.x, c.y, c.z); q.userData.noMerge = true; m.group.add(q); }
  // Tirador: vástago, cuerpo inclinado con tres estrías y remate
  const pieza = mergeGeometries([
    caj(0.0075, H2 - 0.0008, 0.0075, 0, 0, -0.0037), new THREE.CylinderGeometry(0.0046, 0.0052, 0.013, 12).rotateX(Math.PI / 2).translate(0, 0, -0.0125),
    ...[-0.0085, -0.0117, -0.0149].map((z) => new THREE.TorusGeometry(0.0051, 0.0007, 6, 14).translate(0, 0, z)), new THREE.CylinderGeometry(0.0034, 0.0046, 0.002, 12).rotateX(Math.PI / 2).rotateY(Math.PI).translate(0, 0, -0.02),
  ].map((g) => (g.index ? g.toNonIndexed() : g)))!;
  const t = new THREE.Mesh(pieza, ACERO); t.name = "mov_palanca"; t.userData.noMerge = true; t.position.set(c.x + VIAJE_PALANCA / 2, c.y, c.z); t.userData.mano = new THREE.Vector3(t.position.x, c.y, c.z - 0.012); m.group.add(t);
  return { objeto: t, mano: (t.userData.mano as THREE.Vector3).clone() };
}

/** Cerrojos manuales: cómo es la manilla de cada uno. `largo`: lo más que mide (m) una pieza suelta que viaja con ella (si el cuerpo del cerrojo está
 *  a la vista, entra). `alza`: cuánto gira al levantarla (rad). `eje`: por dónde gira ([y, z] del cajón) si no es el del cañón. `nueva`: el modelo no la trae. */
const CERROJOS: Record<string, { largo?: number; alza?: number; eje?: [number, number]; nueva?: boolean; /** Lo más ancha que es una pieza de la manilla. */ ancho?: number }> = {
  "x-p4-m24": { largo: 0.21 }, "x-sniper-2": { largo: 0.11, eje: [0.029, 0.037] }, "x-sniper-0": { alza: 0, ancho: 0.025 }, "x-p5-duplet": { alza: 0 }, "x-sniper-1": { nueva: true, alza: 0.25 },
};
/** Trozos sueltos de una malla (triángulos que comparten vértices), con su caja en el espacio de `M`. */
export function islas(g: THREE.BufferGeometry, M: THREE.Matrix4): { caja: THREE.Box3; tris: number[] }[] {
  const P = g.attributes.position, I = g.index, n = I ? I.count : P.count, v = new THREE.Vector3(), ids = new Map<string, number>(), par: number[] = [], de: number[] = [], pos: THREE.Vector3[] = [];
  const raiz = (a: number) => { while (par[a] !== a) a = par[a] = par[par[a]]; return a; };
  for (let k = 0; k < n; k++) {
    v.fromBufferAttribute(P as THREE.BufferAttribute, I ? I.getX(k) : k).applyMatrix4(M); const c = `${Math.round(v.x * 2e4)},${Math.round(v.y * 2e4)},${Math.round(v.z * 2e4)}`; let q = ids.get(c);
    if (q === undefined) { ids.set(c, q = par.length); par.push(q); pos.push(v.clone()); } de.push(q); if (k % 3 === 2) { par[raiz(de[k])] = raiz(de[k - 1]); par[raiz(de[k - 1])] = raiz(de[k - 2]); }
  }
  const out = new Map<number, { caja: THREE.Box3; tris: number[] }>(); for (let t = 0; t < n / 3; t++) { const r = raiz(de[t * 3]); let e = out.get(r); if (!e) out.set(r, e = { caja: new THREE.Box3(), tris: [] }); e.tris.push(t); for (let j = 0; j < 3; j++) e.caja.expandByPoint(pos[de[t * 3 + j]]); }
  return [...out.values()];
}
export interface Cerrojo { o: THREE.Object3D; x0: number; alza: number; /** La bola de la manilla en reposo, en el espacio del pivote. */ bola: THREE.Vector3 }
/** Manilla del cerrojo manual como pieza que gira y retrocede (null: el modelo no deja separarla). `bola`: dónde la coge la mano (espacio del cajón). */
export function cerrojoDe(m: AssembledWeapon, bola: THREE.Vector3): Cerrojo | null {
  const pieza = m.parts.find((p) => p.role === "receiver"); if (!pieza) return null; const cajon = pieza.object, F = CERROJOS[pieza.from.id] ?? {}, eje = F.eje ?? [m.muzzle.y - cajon.position.y, 0], alza = F.alza ?? 0.6;
  const fin = (o: THREE.Object3D): Cerrojo => ({ o, x0: (o.userData.x0 ??= o.position.x) as number, alza, bola: bola.clone().sub(new THREE.Vector3(o.userData.x0 as number, eje[0], eje[1])) });
  const ya = cajon.getObjectByName("mov_cerrojo"); if (ya) return fin(ya);
  const piv = new THREE.Group(); piv.name = "mov_cerrojo"; piv.position.set(bola.x, eje[0], eje[1]); cajon.updateWorldMatrix(true, true); const inv = cajon.matrixWorld.clone().invert(), aP = new THREE.Matrix4().makeTranslation(-bola.x, -eje[0], -eje[1]);
  if (F.nueva) {
    const vastago = new THREE.Mesh(new THREE.CylinderGeometry(0.0042, 0.005, 0.034, 12).rotateX(Math.PI / 2), ACERO), pomo = new THREE.Mesh(new THREE.SphereGeometry(0.0085, 16, 12), ACERO); vastago.position.set(0, bola.y - eje[0], bola.z - eje[1] - 0.017); pomo.position.set(0, bola.y - eje[0], bola.z - eje[1]);
    for (const q of [vastago, pomo]) { q.userData.noMerge = true; piv.add(q); } cajon.add(piv); return fin(piv);
  }
  const mallas: THREE.Mesh[] = []; cajon.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh && q.visible) mallas.push(q); });
  for (const q of mallas) {
    const M = new THREE.Matrix4().multiplyMatrices(inv, q.matrixWorld), tam = new THREE.Vector3(), c = new THREE.Vector3(), suyas = new Set<number>();
    for (const e of islas(q.geometry, M)) { e.caja.getSize(tam); e.caja.getCenter(c); const cuerpo = F.largo !== undefined && tam.x <= F.largo && e.caja.min.x < bola.x && e.caja.max.x > bola.x;
      if ((Math.abs(c.x - bola.x) < 0.03 && tam.x < (F.ancho ?? 0.07) && (F.ancho === undefined || tam.x > 0.008) || cuerpo) && e.caja.max.z > bola.z - (cuerpo ? 0.034 : 0.03) && e.caja.min.y < bola.y + 0.03 && e.caja.max.y > bola.y - 0.03 && (cuerpo || tam.y < 0.07)) for (const t of e.tris) suyas.add(t); }
    if (!suyas.size) continue;
    const g = q.geometry.index ? q.geometry.toNonIndexed() : q.geometry, si = new THREE.BufferGeometry(), no = new THREE.BufferGeometry(), total = g.attributes.position.count / 3;
    for (const [n, a] of Object.entries(g.attributes) as [string, THREE.BufferAttribute][]) { const w = a.itemSize * 3, A: number[] = [], B: number[] = []; for (let t = 0; t < total; t++) { const L = suyas.has(t) ? A : B; for (let k = 0; k < 3; k++) for (let j = 0; j < a.itemSize; j++) L.push(a.getComponent(t * 3 + k, j)); } void w; si.setAttribute(n, new THREE.BufferAttribute(new Float32Array(A), a.itemSize)); no.setAttribute(n, new THREE.BufferAttribute(new Float32Array(B), a.itemSize)); }
    si.applyMatrix4(new THREE.Matrix4().multiplyMatrices(aP, M)); const h = new THREE.Mesh(si, q.material); h.name = q.name; h.castShadow = q.castShadow; h.receiveShadow = q.receiveShadow; Object.assign(h.userData, q.userData); h.userData.noMerge = true; piv.add(h); q.geometry = no;
  }
  if (!piv.children.length) return null;
  // El cuerpo del cerrojo va por dentro del cajón y asoma al tirar de él; el vástago lo une con la bola
  if (alza > 0 && F.largo === undefined) { const r = new THREE.Vector3(0, bola.y - eje[0], bola.z - eje[1]), L = r.length(), v = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0042, L, 10), ACERO), c = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0085, 0.1, 18).rotateZ(-Math.PI / 2), ACERO); v.position.copy(r).multiplyScalar(0.5); v.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), r.clone().normalize()); c.position.x = 0.044; for (const q of [v, c]) { q.userData.noMerge = true; piv.add(q); } }
  cajon.add(piv); return fin(piv);
}

/** Eje de giro de un tambor de revólver en su propio espacio (null si no es redondo: lleva la grúa o el extractor fundidos y girarían con él). */
export function ejeTambor(o: THREE.Object3D): { y: number; z: number } | null {
  o.updateWorldMatrix(true, true); const inv = o.matrixWorld.clone().invert(), b = new THREE.Box3();
  o.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; m.geometry.computeBoundingBox(); b.union(m.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld))); });
  if (b.isEmpty()) return null; const h = b.max.y - b.min.y, w = b.max.z - b.min.z; return Math.abs(h - w) > 0.07 * Math.max(h, w) ? null : { y: (b.max.y + b.min.y) / 2, z: (b.max.z + b.min.z) / 2 };
}

/** Martillo de los revólveres de doble acción: suelto en el cajón, fundido con él (se corta) o, en los generados, dentro de la pieza del gatillo. */
export function martilloDoble(m: AssembledWeapon): THREE.Object3D | null {
  const caj = m.parts[0]; if (!caj) return null; const id = caj.from.id; if (MARTILLO_DOBLE[id]) return separarPieza(caj.object, MARTILLO_DOBLE[id], "mov_martillo"); if (MARTILLO_FUNDIDO[id]) return cortarMartillo(caj.object, MARTILLO_FUNDIDO[id]);
  const pieza = id.startsWith("pp-") ? m.parts.find((p) => p.role === "trigger") : undefined; if (!pieza) return null;
  const o = pieza.object, ya = o.getObjectByName("mov_martillo"); if (ya) return ya; o.updateWorldMatrix(true, true); const inv = o.matrixWorld.clone().invert(), b = new THREE.Box3(), alto = m.muzzle.y - o.position.y;
  const L: THREE.Box3[] = []; o.traverse((q) => { const k = q as THREE.Mesh; if (k.isMesh) for (const e of islas(k.geometry, new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld))) L.push(e.caja); });
  const x0 = Math.min(...L.map((e) => e.min.x)); for (const e of L) if (e.max.y > alto - 0.012 && e.max.x < x0 + 0.05) b.union(e); if (b.isEmpty()) return null; b.expandByScalar(0.0005);
  return separarPieza(o, { lo: b.min.toArray(), hi: b.max.toArray(), eje: [b.max.x - 0.004, b.min.y + 0.004] }, "mov_martillo");
}
/** Tambor que va dentro del cajón (sin pieza propia): pivote que gira con cada tiro. */
export function tamborCajon(m: AssembledWeapon): THREE.Object3D | null { const c = m.parts[0], d = c && TAMBOR_CAJON[c.from.id]; return d ? separarPieza(c.object, d, "mov_tambor") : null; }
