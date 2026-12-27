// «Brote»: el bicho vivo del biolaboratorio (27/12). Un cultivo que se ha salido del tanque: un nudo de músculo con las
// costillas por fuera, cuatro patas carnosas que se arrastran de dos en dos y dos látigos con los que golpea desde
// lejos. El hocico son cuatro pétalos con dientes: se abren para pegar y dejan ver la garganta, que es su punto débil.
// Si lo dejas tranquilo unos segundos, se regenera.
// Todo sale por código, en el espacio de los GLB (+X al frente, +Y arriba, origen en el suelo) y con pivotes `mov_*`.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { share } from "./dispose";

/** Regeneración: tras `espera` s sin recibir daño recupera `ritmo` de su vida por segundo. */
export const BROTE = { espera: 3.2, ritmo: 0.07 };
const TRAMOS = 5, PATAS: [number, number, number][] = [[0.2, 0.36, 0.75], [0.2, -0.36, -0.75], [-0.26, 0.33, 2.25], [-0.26, -0.33, -2.25]];

const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Pinta los vértices: `f` da el color según el punto y la normal. */
function pinta(g: THREE.BufferGeometry, f: (p: THREE.Vector3, n: THREE.Vector3) => THREE.Color) {
  const P = g.attributes.position, N = g.attributes.normal, c = new Float32Array(P.count * 3), p = new THREE.Vector3(), n = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) { f(p.fromBufferAttribute(P, i), n.fromBufferAttribute(N, i)).toArray(c, i * 3); } g.setAttribute("color", new THREE.BufferAttribute(c, 3)); for (const k of Object.keys(g.attributes)) if (!["position", "normal", "color", "uv"].includes(k)) g.deleteAttribute(k); return g;
}
const C = (h: number) => new THREE.Color(h), PALIDA = C(0xac8072), CARNE = C(0x7e2f2b), OSCURA = C(0x1c0b10), HUESO = C(0xc9b594), AMORATADA = C(0x43213a);
const mez = (a: THREE.Color, b: THREE.Color, k: number) => a.clone().lerp(b, Math.max(0, Math.min(1, k)));

/** Normales suaves sumando por posición: las costuras de la textura (vértices repetidos) no se notan. */
function suaves(g: THREE.BufferGeometry) {
  g.computeVertexNormals(); const P = g.attributes.position, N = g.attributes.normal, m = new Map<string, THREE.Vector3>(), k = (i: number) => `${Math.round(P.getX(i) * 1e4)},${Math.round(P.getY(i) * 1e4)},${Math.round(P.getZ(i) * 1e4)}`;
  for (let i = 0; i < P.count; i++) { const v = m.get(k(i)) ?? new THREE.Vector3(); v.x += N.getX(i); v.y += N.getY(i); v.z += N.getZ(i); m.set(k(i), v); } for (const v of m.values()) v.normalize(); for (let i = 0; i < P.count; i++) { const v = m.get(k(i))!; N.setXYZ(i, v.x, v.y, v.z); } return g;
}
/** Relieve de la piel: fibras largas, poros y bultos (gris, se repite sin costura). */
let relieveT: THREE.DataTexture | null = null;
function relieve(): THREE.DataTexture {
  if (relieveT) return relieveT; const n = 128, d = new Uint8Array(n * n * 4), T = Math.PI * 2;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, o = 0.5 * Math.sin(T * (u * 2 + 0.3 * Math.sin(T * v * 3))) + 0.35 * Math.sin(T * (u * 5 - v)), f = Math.abs(Math.sin(T * (v * 9 + 0.35 * o))) ** 0.5, b = Math.sin(T * (u * 6 + v * 5)) * Math.sin(T * (v * 7 - u * 4)), q = Math.max(0, Math.min(1, 0.5 * f + 0.22 * (b * 0.5 + 0.5) + 0.28 * hash(x, y, 3))), i = (y * n + x) * 4; d[i] = d[i + 1] = d[i + 2] = q * 255; d[i + 3] = 255; }
  relieveT = new THREE.DataTexture(d, n, n); relieveT.wrapS = relieveT.wrapT = THREE.RepeatWrapping; relieveT.magFilter = THREE.LinearFilter; relieveT.minFilter = THREE.LinearMipmapLinearFilter; relieveT.generateMipmaps = true; relieveT.anisotropy = 4; relieveT.needsUpdate = true; return relieveT;
}

/** Tubo que sigue unos puntos con un grosor por punto; `aro` ondula la superficie (anillos de músculo). */
function tubo(pts: THREE.Vector3[], radio: (t: number) => number, lados: number, pasos: number, aro = 0, aros = 0): THREE.BufferGeometry {
  const cur = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(cur, pasos, 1, lados, false), P = g.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
  for (let i = 0; i <= pasos; i++) { const t = i / pasos; cur.getPointAt(t, c); const r = radio(t) * (1 + aro * Math.sin(t * aros * Math.PI * 2)); for (let j = 0; j <= lados; j++) { const k = i * (lados + 1) + j; v.fromBufferAttribute(P, k).sub(c).multiplyScalar(r).add(c); P.setXYZ(k, v.x, v.y, v.z); } }
  for (const k of ["normal", "uv"]) g.deleteAttribute(k); const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); m.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(m.attributes.position.count * 2).map((_, i) => m.attributes.position.array[(i >> 1) * 3 + (i & 1)] * 7), 2)); return m;
}
/** Cuerpo: elipsoide con lóbulos de músculo, lomo alto detrás y morro delante. */
function cuerpo(): THREE.BufferGeometry {
  const m = new THREE.SphereGeometry(1, 30, 20); m.rotateZ(Math.PI / 2); /* (polos en el hocico y la cola: las fibras corren a lo largo) */ const P = m.attributes.position, v = new THREE.Vector3(), U = m.attributes.uv; for (let i = 0; i < U.count; i++) U.setXY(i, U.getY(i) * 2, U.getX(i) * 4);
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i); const a = Math.atan2(v.z, v.y), haz = Math.abs(Math.sin(a * 3.5 + v.x * 1.6)), lob = 0.13 * haz ** 0.6 + 0.05 * Math.sin(v.x * 7 + a * 2) + 0.03 * (hash(Math.round(v.x * 9), Math.round(v.y * 9), Math.round(v.z * 9)) - 0.5), k = 1 + lob;
    P.setXYZ(i, v.x * 0.46 * k, (v.y * (0.25 + 0.05 * Math.max(0, -v.x)) + 0.05 * Math.max(0, v.y) * (1 - v.x)) * k, v.z * (0.33 - 0.07 * Math.max(0, v.x)) * k);
  }
  suaves(m); const piel = pinta(m, (p, n) => { const a = Math.atan2(p.z, p.y), surco = 1 - Math.abs(Math.sin(a * 3.5 + p.x / 0.46 * 1.6)); return mez(mez(mez(CARNE, PALIDA, 0.25 + 0.75 * n.y), AMORATADA, hash(Math.round(p.x * 14), Math.round(p.y * 14), Math.round(p.z * 14)) * 0.45), OSCURA, surco ** 3 * 0.75 + Math.max(0, -n.y) * 0.5); });
  // Tendones y venas gruesas pegados a la carne: van del hocico al lomo y a los hombros
  const L: THREE.BufferGeometry[] = [piel]; for (const s of [1, -1]) for (const [a0, a1, r, c] of [[0.5, 0.95, 0.017, PALIDA], [1.15, 1.35, 0.02, PALIDA], [1.75, 1.6, 0.014, AMORATADA], [2.3, 2.05, 0.018, PALIDA]] as const) {
    const pts = [0.4, 0.27, 0.12, -0.05, -0.22, -0.36].map((x, i) => { const t = i / 5, a = s * (a0 + (a1 - a0) * t + 0.12 * Math.sin(i * 2.1 + a0 * 5)), v = Math.sqrt(Math.max(0, 1 - (x / 0.49) ** 2)), vy = Math.cos(a) * v, vz = Math.sin(a) * v, u = x / 0.46; return V(x, (vy * (0.25 + 0.05 * Math.max(0, -u)) + 0.05 * Math.max(0, vy) * (1 - u)) * 1.09, vz * (0.33 - 0.07 * Math.max(0, u)) * 1.09); });
    L.push(pinta(tubo(pts, (t) => r * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08))), 5, 12), (_, n) => mez(mez(CARNE, c, 0.75), OSCURA, 0.35 - n.y * 0.4)));
  } return mergeGeometries(L, false)!;
}
/** Costillas por fuera, espinazo y tendones: hueso sucio que abraza el lomo. */
function costillas(): THREE.BufferGeometry {
  const L: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) for (const s of [1, -1]) { const x = 0.24 - i * 0.13, w = 0.285 - Math.abs(i - 2) * 0.034, h = 0.315 + i * 0.012; L.push(tubo([V(x, h, 0), V(x - 0.02, h - 0.05, s * w * 0.62), V(x - 0.05, h - 0.2, s * (w + 0.05)), V(x - 0.02, h - 0.36, s * (w + 0.015)), V(x + 0.02, h - 0.44, s * (w - 0.08))], (t) => 0.021 * (1 - t * 0.72) * (1 + 0.12 * Math.sin(t * 17 + i * 2)), 6, 9)); }
  for (let i = 0; i < 8; i++) { const x = 0.3 - i * 0.092, alto = 0.07 + 0.07 * Math.sin((i / 7) * Math.PI), g = new THREE.ConeGeometry(0.03, alto, 6, 2); g.scale(1.25, 1, 0.7); g.translate(0, alto * 0.32, 0); g.rotateZ(0.75); g.translate(x, 0.29 + 0.06 * Math.sin((i / 7) * Math.PI), 0); L.push(suaves(g)); }
  return pinta(mergeGeometries(L.map((q) => (q.index ? q.toNonIndexed() : q)), false)!, (p, n) => mez(HUESO, CARNE, 0.55 - n.y * 0.5 + hash(Math.round(p.x * 40), Math.round(p.y * 40), Math.round(p.z * 40)) * 0.3));
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Tramo de extremidad a lo largo de +X, del radio `a` al `b`, con las puntas redondeadas para que los codos no se abran. */
function tramo(L: number, a: number, b: number, punta: boolean): THREE.BufferGeometry {
  const n = 7, lados = 8, pts: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, x = -a * 0.7 + t * (L + a * 0.7 + (punta ? 0 : b * 0.7)), dentro = Math.max(0, Math.min(1, x / L)), base = a + (b - a) * dentro, tapa = x < 0 ? Math.sqrt(Math.max(0.02, 1 - (x / a) ** 2)) : punta ? Math.max(0.05, 1 - t ** 3) : x > L ? Math.sqrt(Math.max(0.02, 1 - ((x - L) / b) ** 2)) : 1;
    for (let j = 0; j <= lados; j++) { const q = ((j % lados) / lados) * Math.PI * 2, mus = 1 + 0.1 * Math.sin(dentro * Math.PI) * (1 + Math.sin(q * 3)) + 0.035 * Math.sin(t * 19 + a * 90); pts.push(x, Math.cos(q) * base * tapa * mus, Math.sin(q) * base * tapa * mus); uv.push(x * 5, (j / lados) * 2); }
  }
  for (let i = 0; i < n; i++) for (let j = 0; j < lados; j++) { const W = lados + 1, p = i * W + j, q = p + 1; idx.push(p, p + W, q, q, p + W, q + W); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx.reverse()); return suaves(g);
}
const pielTramo = (k0: number, k1: number, L: number) => (p: THREE.Vector3, n: THREE.Vector3) => mez(mez(mez(CARNE, PALIDA, 0.25 + n.y * 0.65), OSCURA, (k0 + (k1 - k0) * Math.max(0, Math.min(1, p.x / L))) * 0.8), AMORATADA, hash(Math.round(p.x * 38), Math.round(p.y * 50), Math.round(p.z * 50)) * 0.6);
/** Pétalo del hocico con su fila de dientes; bisagra en el origen, cerrado hacia +X. */
function petalo(): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 10, 7, 0, Math.PI, 0, Math.PI / 2); for (const k of ["normal", "uv"]) g.deleteAttribute(k); g.rotateZ(-Math.PI / 2); g.rotateX(-Math.PI / 2); // (media cúpula alargada hacia delante)
  const P = g.attributes.position; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i); P.setXYZ(i, x * 0.24, y * 0.085 * (1 - 0.3 * x), z * 0.1 * (1 - 0.45 * x)); }
  const L: THREE.BufferGeometry[] = [mergeVertices(g, 1e-5)]; for (const s of [1, -1]) for (let i = 0; i < 4; i++) { const d = new THREE.ConeGeometry(0.0095, 0.05 - i * 0.004, 5); for (const k of ["normal", "uv"]) d.deleteAttribute(k); d.rotateX(Math.PI); d.translate(0.05 + i * 0.05, -0.012, s * (0.088 - i * 0.014)); L.push(mergeVertices(d, 1e-5)); }
  const nc = L[0].attributes.position.count; for (const q of L) q.computeVertexNormals(); const m = mergeGeometries(L, false)!; { const P2 = m.attributes.position; m.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(P2.count * 2).map((_, k) => (k & 1 ? P2.getZ(k >> 1) : P2.getX(k >> 1)) * 7), 2)); } let i = 0;
  return pinta(m, (p, n) => (i++ < nc ? mez(mez(CARNE, PALIDA, 0.3 + n.y * 0.6), OSCURA, p.x * 1.6) : mez(HUESO, C(0xe8dcc0), 0.5)));
}

interface Piezas { cuerpo: THREE.BufferGeometry; costillas: THREE.BufferGeometry; pata: THREE.BufferGeometry[]; latigo: THREE.BufferGeometry[]; petalo: THREE.BufferGeometry; saco: THREE.BufferGeometry; garganta: THREE.BufferGeometry }
let piezas: Piezas | null = null; const LP = [0.2, 0.22, 0.2, 0.17, 0.15], LL = [0.18, 0.2, 0.2, 0.19, 0.24];
function hechas(): Piezas {
  if (piezas) return piezas; const rp = [0.088, 0.074, 0.06, 0.047, 0.034, 0.012], rl = [0.062, 0.052, 0.043, 0.035, 0.027, 0.008], lim = (g: THREE.BufferGeometry) => { for (const k of ["normal", "uv"]) g.deleteAttribute(k); const m = mergeVertices(g, 1e-5); m.computeVertexNormals(); return m; };
  const saco = pinta(lim(new THREE.SphereGeometry(1, 14, 10)), (_, n) => mez(C(0x6f8f2c), C(0xf0ffb0), n.y * 0.6 + 0.1 - hash(Math.round(_.x * 5), Math.round(_.y * 5), Math.round(_.z * 5)) * 0.35)), garganta = pinta(lim(new THREE.SphereGeometry(0.052, 14, 10)), (p) => mez(C(0x3a0d08), C(0xffffff), 0.5 + p.x * 9 + 0.35 * Math.sin(Math.atan2(p.y, p.z) * 5)));
  piezas = { cuerpo: cuerpo(), costillas: costillas(), pata: LP.map((L, i) => pinta(tramo(L, rp[i], rp[i + 1], i === TRAMOS - 1), pielTramo(i / 5, (i + 1) / 5, L))), latigo: LL.map((L, i) => pinta(tramo(L, rl[i], rl[i + 1], i === TRAMOS - 1), pielTramo(0.2 + i / 6, 0.2 + (i + 1) / 6, L))), petalo: petalo(), saco, garganta };
  for (const g of [piezas.cuerpo, piezas.costillas, ...piezas.pata, ...piezas.latigo, piezas.petalo, piezas.saco, piezas.garganta]) share(g); return piezas;
}

/** Monta el Brote (materiales nuevos por copia; las geometrías se comparten). */
export function buildBrote(): THREE.Group {
  const g = new THREE.Group(), q = hechas(), M = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o });
  const piel = M({ name: "brote_piel", roughness: 0.29, bumpMap: relieve(), bumpScale: 2.2 }), hueso = M({ name: "brote_hueso", roughness: 0.6 }), luz = M({ name: "luz_brote", roughness: 0.25, emissive: 0x9dff3a, emissiveIntensity: 0.55 }), boca = M({ name: "luz_garganta", roughness: 0.3, color: 0x5a1408, emissive: 0xff7a2a, emissiveIntensity: 0.45 }), hocico = M({ name: "brote_hocico", roughness: 0.34, bumpMap: relieve(), bumpScale: 1.6, side: THREE.DoubleSide });
  const malla = (n: string, geo: THREE.BufferGeometry, mt: THREE.Material, p: THREE.Object3D) => { const m = new THREE.Mesh(geo, mt); m.name = n; p.add(m); return m; }, nodo = (n: string, p: THREE.Object3D, x: number, y: number, z: number) => { const o = new THREE.Group(); o.name = n; o.position.set(x, y, z); p.add(o); return o; };
  const tronco = nodo("mov_tronco", g, 0, 0.385, 0); malla("carne", q.cuerpo, piel, tronco); malla("costillar", q.costillas, hueso, tronco);
  [[-0.3, 0.27, 0.1, 0.1], [-0.36, 0.2, -0.13, 0.085], [-0.17, 0.31, -0.11, 0.07], [-0.42, 0.06, 0.09, 0.075], [-0.06, 0.28, 0.13, 0.052]].forEach(([x, y, z, r], i) => { const s = nodo(`mov_saco_${i + 1}`, tronco, x, y, z); const m = malla(`saco_${i + 1}`, q.saco, luz, s); m.scale.set(r, r * 0.9, r); });
  const boquera = nodo("mov_boca", tronco, 0.4, 0.02, 0); malla("garganta", q.garganta, boca, boquera).position.x = 0.07;
  for (let i = 0; i < 4; i++) { const eje = nodo(`eje_petalo_${i + 1}`, boquera, 0, 0, 0); eje.rotation.x = Math.PI / 4 + (i * Math.PI) / 2; const b = nodo(`mov_petalo_${i + 1}`, eje, 0, 0.035, 0); malla(`petalo_${i + 1}`, q.petalo, hocico, b); }
  // Patas: hombro en el costado; el primer tramo sube hacia fuera y los demás caen hasta el suelo
  PATAS.forEach(([x, z, yaw], k) => { const raiz = nodo(`raiz_pata_${k + 1}`, tronco, x, -0.02, z * 0.78); raiz.rotation.y = -yaw; let p: THREE.Object3D = raiz; q.pata.forEach((geo, i) => { p = nodo(`mov_pata_${k + 1}_${i + 1}`, p, i ? LP[i - 1] : 0, 0, 0); p.rotation.z = [0.62, -0.72, -0.72, -0.5, 0.75][i]; malla(`pata_${k + 1}_${i + 1}`, geo, piel, p); }); });
  // Látigos: salen del lomo, se alzan en arco por encima y apuntan al frente
  [1, -1].forEach((s, k) => { const raiz = nodo(`raiz_latigo_${k + 1}`, tronco, 0.06, 0.24, s * 0.17); raiz.rotation.y = -s * 0.35; let p: THREE.Object3D = raiz; q.latigo.forEach((geo, i) => { p = nodo(`mov_latigo_${k + 1}_${i + 1}`, p, i ? LL[i - 1] : 0, 0, 0); p.rotation.z = [1.75, -0.35, -0.6, -0.65, -0.35][i]; malla(`latigo_${k + 1}_${i + 1}`, geo, piel, p); }); });
  return g;
}

/**
 * Nódulo del jefe del biolaboratorio (stageboss.ts): una vaina que late plantada en el suelo. Raíces, un tallo de músculo
 * retorcido y tres valvas de carne entreabiertas; por las rendijas asoma la yema que brilla, su punto débil.
 */
let vaina: { tallo: THREE.BufferGeometry; valva: THREE.BufferGeometry; yema: THREE.BufferGeometry } | null = null;
export function buildNodulo(): THREE.Group {
  if (!vaina) {
    const q = hechas(), L: THREE.BufferGeometry[] = [tubo([V(0, 0, 0), V(0.05, 0.2, 0.03), V(-0.03, 0.42, -0.02), V(0, 0.66, 0)], (t) => 0.13 - 0.045 * Math.sin(t * Math.PI) + 0.05 * t, 9, 16, 0.07, 6)];
    for (let i = 0; i < 6; i++) { const a = (i / 6) * Math.PI * 2 + hash(i, 1, 2) * 0.5, r = 0.42 + hash(i, 3, 1) * 0.28, c = Math.cos(a), s = Math.sin(a); L.push(tubo([V(c * 0.05, 0.2, s * 0.05), V(c * r * 0.4, 0.13, s * r * 0.4), V(c * r * 0.75 - s * 0.06, 0.035, s * r * 0.75 + c * 0.06), V(c * r, 0.012, s * r)], (t) => 0.062 * (1 - t * 0.85), 6, 9, 0.08, 4)); }
    for (let i = 0; i < 3; i++) { const g = i * 2.1; L.push(tubo([0, 0.33, 0.66, 1].map((t) => V(Math.cos(g + t * 2.6) * (0.125 - 0.02 * t), 0.08 + t * 0.6, Math.sin(g + t * 2.6) * (0.125 - 0.02 * t))), () => 0.016, 5, 12)); } // (venas que suben enroscadas)
    const tallo = pinta(mergeGeometries(L, false)!, (p, n) => mez(mez(CARNE, PALIDA, 0.2 + n.y * 0.5 + p.y * 0.3), OSCURA, 0.6 - p.y * 1.1));
    // Valva: gajo grueso con el labio vuelto hacia fuera
    const v = new THREE.SphereGeometry(1, 11, 14, 0, Math.PI * 0.62, 0.12, Math.PI * 0.8), P = v.attributes.position, U = v.attributes.uv, o = new THREE.Vector3();
    for (let i = 0; i < P.count; i++) { const u = Math.abs(U.getX(i) * 2 - 1), w = U.getY(i); o.fromBufferAttribute(P, i); const k = 1 + 0.12 * u ** 4 + 0.05 * Math.sin(w * 21 + u * 4) + 0.1 * Math.max(0, w - 0.8) * 5 * u; P.setXYZ(i, o.x * 0.27 * k, o.y * 0.36 + 0.03 * u, o.z * 0.27 * k); U.setXY(i, U.getX(i) * 2, w * 2); }
    v.computeVertexNormals(); v.rotateY(Math.PI * 0.31); // (bisagra en el eje, abierta hacia +X)
    const valva = pinta(v, (p, n) => mez(mez(CARNE, PALIDA, 0.3 + n.y * 0.6), AMORATADA, hash(Math.round(p.x * 30), Math.round(p.y * 30), Math.round(p.z * 30)) * 0.45));
    vaina = { tallo, valva, yema: q.saco }; share(tallo); share(valva);
  }
  const g = new THREE.Group(), M = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o }), piel = M({ name: "brote_piel", roughness: 0.3, bumpMap: relieve(), bumpScale: 2, side: THREE.DoubleSide }), luz = M({ name: "luz_brote", roughness: 0.22, emissive: 0x9dff3a, emissiveIntensity: 0.9 });
  const nodo = (n: string, p: THREE.Object3D, y: number) => { const x = new THREE.Group(); x.name = n; x.position.y = y; p.add(x); return x; }, malla = (n: string, geo: THREE.BufferGeometry, mt: THREE.Material, p: THREE.Object3D) => { const m = new THREE.Mesh(geo, mt); m.name = n; p.add(m); return m; };
  malla("tallo", vaina.tallo, piel, g); const cab = nodo("mov_vaina", g, 0.95), y = nodo("mov_yema", cab, 0); malla("yema", vaina.yema, luz, y).scale.set(0.21, 0.3, 0.21);
  for (let i = 0; i < 3; i++) { const eje = nodo(`eje_valva_${i + 1}`, cab, 0); eje.rotation.y = (i / 3) * Math.PI * 2; malla(`valva_${i + 1}`, vaina.valva, piel, nodo(`mov_valva_${i + 1}`, eje, -0.3)).position.y = 0.3; }
  return g;
}
/** Late: la vaina respira, las valvas se abren un poco y la yema se hincha. */
export function animaNodulo(rig: Map<string, THREE.Object3D>, t: number) {
  const k = Math.max(0, Math.sin(t * 2.4)) ** 3, v = rig.get("mov_vaina"), y = rig.get("mov_yema"); if (v) { v.rotation.x = 0.06 * Math.sin(t * 1.1); v.rotation.z = 0.05 * Math.sin(t * 0.83 + 1); v.scale.setScalar(1 + 0.045 * k); } if (y) y.scale.setScalar(1 + 0.12 * k);
  for (let i = 1; i <= 3; i++) { const p = rig.get(`mov_valva_${i}`); if (p) p.rotation.z = -0.1 - 0.13 * k - 0.03 * Math.sin(t * 1.7 + i * 2); }
}

/**
 * Movimiento: nada va recto ni a ritmo fijo. `t` reloj de paso, `anda` 0..1, `aviso` 0..1 (echa los látigos atrás y abre el
 * hocico), `golpe` 0..1 (los suelta hacia delante), `cura` 0..1 (se encoge y los sacos laten deprisa).
 */
export function animaBrote(rig: Map<string, THREE.Object3D>, o: { t: number; anda: number; aviso: number; golpe: number; cura: number }) {
  const R = (n: string) => { const x = rig.get(n); return x ? { x, r: (x.userData.rest as { p: THREE.Vector3; r: THREE.Euler }) } : null; }, { t, anda, aviso, golpe, cura } = o, w = t * 2.7, aire = Math.sin(t * 1.9);
  const tr = R("mov_tronco"); if (tr) { const tira = Math.sin(w * 2); tr.x.position.y = tr.r.p.y + 0.018 * aire - 0.05 * anda * (0.5 + 0.5 * tira) - 0.1 * aviso - 0.07 * cura; tr.x.position.x = 0.05 * anda * tira - 0.12 * aviso + 0.2 * golpe; tr.x.rotation.set(0.07 * Math.sin(w) * anda, 0.09 * Math.sin(w + 0.6) * anda, 0.05 * Math.sin(w * 2 + 1) * anda + 0.16 * aviso - 0.2 * golpe); tr.x.scale.set(1 - 0.012 * aire, 1 + 0.03 * aire + 0.05 * aviso, 1 + 0.02 * aire); }
  for (let k = 0; k < 4; k++) { // (en diagonal: 1 y 4 contra 2 y 3; cada tramo llega un poco más tarde que el anterior)
    const f = w + (k === 0 || k === 3 ? 0 : Math.PI) + (k > 1 ? 0.5 : 0), s = k % 2 ? 1 : -1, delante = k < 2 ? 1 : -1;
    for (let i = 0; i < TRAMOS; i++) { const n = R(`mov_pata_${k + 1}_${i + 1}`); if (!n) continue; const d = f - i * 0.55, alza = Math.max(0, Math.cos(d)); n.x.rotation.y = n.r.r.y + (s * delante * Math.sin(d) * 0.26 * anda + 0.05 * Math.sin(t * 1.3 + k * 2 + i * 0.8)) * (i < 3 ? 1 : 0.6); n.x.rotation.z = n.r.r.z + (i === 0 ? 0.4 : i < 3 ? 0.12 : -0.1) * alza * anda + 0.03 * Math.sin(t * 1.7 + k + i) + (i === 0 ? 0.1 * aviso : 0); }
  }
  for (let k = 0; k < 2; k++) for (let i = 0; i < TRAMOS; i++) { // (reposo: ondulan; aviso: se recogen atrás como un muelle; golpe: restallan)
    const n = R(`mov_latigo_${k + 1}_${i + 1}`); if (!n) continue; const s = k ? -1 : 1, on = 1 - Math.max(aviso, golpe);
    n.x.rotation.z = n.r.r.z + 0.13 * Math.sin(t * 2.1 - i * 0.8 + k * 1.7) * on + aviso * (i === 0 ? 0.75 : 0.32) + golpe * [-1.45, 0.12, 0.42, 0.5, 0.3][i]; n.x.rotation.y = n.r.r.y + 0.17 * Math.sin(t * 1.6 - i * 0.7 + k * 2.4) * on + s * 0.05 * aviso - s * 0.06 * golpe;
  }
  const abre = Math.max(0.07 + 0.05 * Math.sin(t * 2.3), aviso * 0.95, golpe * 1.1) * (1 - cura * 0.8); for (let i = 1; i <= 4; i++) { const n = R(`mov_petalo_${i}`); if (n) n.x.rotation.z = n.r.r.z + abre * (1 + 0.1 * Math.sin(t * 9 + i)); }
  for (let i = 1; i <= 5; i++) { const n = R(`mov_saco_${i}`); if (n) n.x.scale.setScalar(1 + (0.07 + 0.12 * cura) * Math.sin(t * (2.6 + cura * 7) + i * 1.3)); }
}
