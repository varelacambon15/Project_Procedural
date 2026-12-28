// Diseños de un mismo enemigo: el de siempre (0) y tres con piezas propias (1 explorador, 2 blindado, 3 veterano), al azar al nacer.
// Solo cambia la silueta de cerca: ni vida, ni daño, ni zonas de impacto (cada pieza hereda la del hueso del que cuelga).
// Las piezas se asientan midiendo la superficie del modelo, usan sus materiales y se funden con él: ni una llamada de dibujo más.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { share } from "./dispose";

export type Diseno = 0 | 1 | 2 | 3;
export const DISENOS = ["serie", "explorador", "blindado", "veterano"] as const;
type Cara = "frente" | "atras" | "der" | "izq" | "alto" | "bajo";
/** Trozo de una pieza en el marco de su cara: x = de lado (en las laterales, hacia delante), y = arriba (en `alto` y `bajo`, hacia delante), z = hacia fuera. */
interface Trozo { ranura: string; g: THREE.BufferGeometry }
/** Pieza montada: `u` de −1 a 1 de lado, `v` de 0 a 1 de abajo arriba (de detrás adelante en `alto` y `bajo`) sobre la caja del hueso; `gira` = cuánto se tumba con la superficie. */
interface Monta { hueso: string; cara: Cara; u: number; v: number; t: Trozo[]; gira?: number; /** Placas amoldadas al cuerpo en ese mismo sitio. */ p?: Placa[] }
/** Placa que sigue la curva de lo que tapa: ancho y alto (m), grosor, centro respecto al punto de montaje, cuánto se estrecha por arriba o por abajo (−) y divisiones. */
interface Placa { ranura: string; w: number; h: number; g: number; x?: number; y?: number; ds?: number; nx?: number; ny?: number }

const plano = (P: number[]) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); return g; };
/** Bloque con el canto delantero matado, sin la cara que queda contra el cuerpo (18 triángulos). `ds` = cuánto se encoge por arriba (0..1). */
function bloque(w: number, h: number, d: number, x = 0, y = 0, z = 0, c = 0.012, ds = 0, fondo = 0.02): THREE.BufferGeometry {
  const P: number[] = [], cuad = (a: number[], b: number[], e: number[], f: number[]) => P.push(...a, ...b, ...e, ...a, ...e, ...f);
  const aro = (ex: number, z1: number) => { const X = w / 2 - ex, Y = h / 2 - ex, X1 = X * (1 - ds); return [[x - X, y - Y, z1], [x + X, y - Y, z1], [x + X1, y + Y, z1], [x - X1, y + Y, z1]]; };
  const A = aro(0, z - fondo), B = aro(0, z + d - c), C = aro(c, z + d); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; cuad(A[i], A[j], B[j], B[i]); cuad(B[i], B[j], C[j], C[i]); } cuad(C[0], C[1], C[2], C[3]); return plano(P);
}
/** Tubo de `n` caras entre dos puntos, con tapas (4n − 4 triángulos; `r1` = radio al final, `tapa` = cuáles). */
function tubo(a: [number, number, number], b: [number, number, number], r: number, n = 6, r1 = r, tapa = 2): THREE.BufferGeometry {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), D = B.clone().sub(A).normalize(), U = new THREE.Vector3(Math.abs(D.y) > 0.9 ? 1 : 0, Math.abs(D.y) > 0.9 ? 0 : 1, 0).cross(D).normalize(), W = D.clone().cross(U), P: number[] = [];
  const p = (c: THREE.Vector3, q: number, i: number) => { const t = (i / n) * Math.PI * 2; return c.clone().addScaledVector(U, Math.cos(t) * q).addScaledVector(W, Math.sin(t) * q).toArray(); };
  for (let i = 0; i < n; i++) { const a0 = p(A, r, i), a1 = p(A, r, i + 1), b0 = p(B, r1, i), b1 = p(B, r1, i + 1); P.push(...a0, ...a1, ...b1, ...a0, ...b1, ...b0); if (i > 0 && i < n - 1) { if (tapa > 0) P.push(...p(B, r1, 0), ...b0, ...b1); if (tapa > 1) P.push(...p(A, r, 0), ...a1, ...a0); } }
  return plano(P);
}
const T = (ranura: string, ...gs: THREE.BufferGeometry[]): Trozo[] => gs.map((g) => ({ ranura, g }));

// ---------- Soldados ----------
/** Con capucha: nada en la cabeza (las gafas y los cascos atravesarían la tela). */
const CAPUCHA = /francotirador/, ANDROIDE = "androide_ligero";
/** Los que ya llevan la espalda ocupada (tubos, minas, capa): nada más encima. */
const ESPALDA = /granadero|zapador|capitan/;
const OSC = "mat_oscuro", CHA = "mat_chaleco", ACE = "mat_acento", TRA = "mat_traje", VIS = "mat_visor";
function soldado(shape: string, d: Diseno): Monta[] {
  const capucha = CAPUCHA.test(shape), k = shape === ANDROIDE ? 0.86 : /pesado|berserker/.test(shape) ? 1.12 : 1, L: Monta[] = [];
  if (d === 1) { // Explorador: visor nocturno levantado sobre el casco, radio con antena y pistolera
    if (!capucha) L.push({ hueso: "mov_cabeza", cara: "frente", u: 0, v: 0.86, gira: 0.35, t: [...T(OSC, bloque(0.05, 0.05, 0.03, 0, 0, 0, 0.008), tubo([-0.034, 0.045, 0.03], [-0.034, 0.075, 0.105], 0.024, 7, 0.027), tubo([0.034, 0.045, 0.03], [0.034, 0.075, 0.105], 0.024, 7, 0.027)), ...T(VIS, tubo([-0.034, 0.0748, 0.1045], [-0.034, 0.0752, 0.1065], 0.019, 6, 0.019, 1), tubo([0.034, 0.0748, 0.1045], [0.034, 0.0752, 0.1065], 0.019, 6, 0.019, 1))] });
    L.push({ hueso: "mov_torso", cara: "atras", u: capucha ? -0.3 : 0.38, v: 0.72, t: [...T(OSC, bloque(0.12 * k, 0.2 * k, 0.07, 0, 0, 0, 0.012), tubo([0.035, 0.08, 0.035], [0.05, capucha ? 0.62 : 0.5, 0.02], 0.0075, 3, 0.003, 0)), ...T(ACE, bloque(0.07, 0.03, 0.012, -0.01, 0.045, 0.066, 0.004, 0, 0.004))] });
    L.push({ hueso: "mov_muslo_der", cara: "der", u: 0.1, v: 0.66, t: [...T(OSC, bloque(0.1, 0.19, 0.045, 0, -0.02, 0, 0.012, -0.25)), ...T(ACE, bloque(0.035, 0.06, 0.03, -0.012, 0.1, 0, 0.006))] });
    if (capucha) L.push({ hueso: "mov_torso", cara: "frente", u: -0.45, v: 0.72, t: T(OSC, bloque(0.06, 0.1, 0.035, 0, 0, 0, 0.01), tubo([0, 0.03, 0.03], [0, 0.03, 0.06], 0.017, 7, 0.021, 1)) });
  } else if (d === 2) { // Blindado: ceja, hombrera izquierda de dos láminas, muslera y espalda acorazada
    const pl = (w: number, h: number, g: number, x = 0, y = 0, ds = 0.18, nx = 3, ny = 1): Placa => ({ ranura: CHA, w: w * k, h: h * k, g, x: x * k, y: y * k, ds, nx, ny });
    if (!capucha) L.push({ hueso: "mov_cabeza", cara: "frente", u: 0, v: 0.86, t: [], p: [pl(0.2, 0.08, 0.018, 0, 0, 0.25)] });
    L.push({ hueso: "mov_brazo_izq", cara: "izq", u: 0, v: 0.72, t: [], p: [pl(0.2, 0.13, 0.03, 0, 0.03, 0.3), pl(0.17, 0.09, 0.02, 0, -0.08, -0.15, 2)] }, { hueso: "mov_torso", cara: "atras", u: 0, v: 0.6, t: [], p: [pl(0.3, 0.2, 0.03, 0, 0.02, 0.2)] }, { hueso: "mov_muslo_izq", cara: "frente", u: 0, v: 0.6, t: [], p: [pl(0.15, 0.2, 0.018, 0, 0, -0.25)] });
    if (capucha) L.push({ hueso: "mov_brazo_der", cara: "der", u: 0, v: 0.72, t: [], p: [pl(0.18, 0.13, 0.026, 0, 0.02, 0.3)] });
  } else if (d === 3) { // Veterano: cascos de radio, linterna, petate enrollado con sus correas y bolsas
    if (!capucha) for (const c of ["der", "izq"] as const) L.push({ hueso: "mov_cabeza", cara: c, u: -0.12, v: 0.5, t: [...T(OSC, tubo([0, 0, -0.03], [0, 0, 0.022], 0.047, 8, 0.036, 1)), ...(c === "izq" ? T(OSC, tubo([-0.03, 0.02, 0.01], [-0.055, 0.21, 0.02], 0.006, 3, 0.003, 0)) : T(ACE, bloque(0.075, 0.03, 0.03, 0.035, 0.085, -0.004, 0.007)))] });
    const r = 0.068 * k; L.push({ hueso: "mov_torso", cara: "atras", u: 0, v: capucha ? 0.84 : 0.2, t: [...T(TRA, tubo([-0.2 * k, 0, r * 0.72], [0.2 * k, 0, r * 0.72], r, 8)), ...[-0.11, 0.11].flatMap((x) => T(OSC, tubo([x - 0.013, 0, r * 0.72], [x + 0.013, 0, r * 0.72], r * 1.08, 8, r * 1.08, 0)))] });
    L.push({ hueso: "mov_muslo_der", cara: "der", u: 0, v: 0.62, t: T(OSC, bloque(0.12, 0.12, 0.05, 0, 0, 0, 0.012, 0.06)) }, { hueso: "mov_torso", cara: "frente", u: 0.42, v: 0.3, t: T(OSC, bloque(0.075, 0.1, 0.045, 0, 0, 0, 0.012)) });
  }
  return ESPALDA.test(shape) ? L.filter((p) => !(p.hueso === "mov_torso" && p.cara === "atras")) : L;
}

// ---------- Robots ----------
/** Nodo del que cuelgan las piezas de cada robot. Los que no están no cambian (la bola explosiva y las crías se quedan como están). */
const ROBOT: Record<string, string> = { drone: "cuerpo", spider: "cuerpo", turret: "mov_cabeza", hound: "cuerpo", repairer: "cuerpo", sentinel: "cuerpo", gunroller: "cuerpo", bomber: "cuerpo", mech: "mov_torso" };
function robot(shape: string, d: Diseno, [lx, ly, lz]: number[]): Monta[] {
  const hueso = ROBOT[shape], m = Math.cbrt(lx * ly * lz), L: Monta[] = [], P = "claro", O = "oscuro", c = m * 0.03;
  if (d === 1) { // Explorador: mástil de sensores y antena
    L.push({ hueso, cara: "alto", u: 0.3, v: 0.36, t: [...T(O, bloque(m * 0.2, m * 0.24, m * 0.08, 0, 0, 0, c, 0, m * 0.08), tubo([0, 0, m * 0.06], [0, 0, m * 0.2], m * 0.03, 6)), ...T(P, tubo([-m * 0.09, 0, m * 0.23], [m * 0.09, 0, m * 0.23], m * 0.055, 8))] });
    L.push({ hueso, cara: "alto", u: -0.38, v: 0.24, t: T(O, bloque(m * 0.1, m * 0.1, m * 0.05, 0, 0, 0, c * 0.7, 0, m * 0.06), tubo([0, 0, m * 0.04], [0, -m * 0.16, m * 0.72], m * 0.014, 4, m * 0.006, 1)) });
  } else if (d === 2) { // Blindado: faldones a los lados y lomera de dos láminas
    if (shape === "sentinel") return [{ hueso, cara: "atras", u: 0, v: 0.62, t: [], p: [{ ranura: P, w: lz * 0.34, h: ly * 0.2, g: m * 0.06, y: ly * 0.11, ds: 0.25, nx: 4, ny: 2 }, { ranura: P, w: lz * 0.3, h: ly * 0.18, g: m * 0.045, y: -ly * 0.1, ds: -0.25, nx: 4, ny: 2 }] }, { hueso, cara: "frente", u: 0, v: 0.7, t: [], p: [{ ranura: P, w: lz * 0.26, h: ly * 0.13, g: m * 0.05, ds: -0.3, nx: 4 }] }]; // (los brazos van en la misma pieza: a los lados los taparía)
    for (const c of ["der", "izq"] as const) L.push({ hueso, cara: c, u: 0, v: 0.55, t: [], p: [{ ranura: P, w: lx * 0.42, h: ly * 0.42, g: m * 0.05, ds: 0.2, nx: 4, ny: 2 }] });
    L.push({ hueso, cara: "alto", u: 0, v: 0.5, t: [], p: [{ ranura: P, w: lz * 0.36, h: lx * 0.24, g: m * 0.055, y: lx * 0.13, ds: 0.25, nx: 4, ny: 2 }, { ranura: P, w: lz * 0.36, h: lx * 0.22, g: m * 0.04, y: -lx * 0.13, ds: -0.25, nx: 4, ny: 2 }] });
  } else if (d === 3) { // Veterano: caja y botella atadas detrás, y un foco a un lado
    L.push({ hueso, cara: "alto", u: 0, v: 0.2, gira: 0.4, t: [...T(P, bloque(m * 0.34, m * 0.22, m * 0.15, 0, 0, 0, c, 0, m * 0.1)), ...T(O, tubo([-m * 0.2, m * 0.17, m * 0.04], [m * 0.2, m * 0.17, m * 0.04], m * 0.065, 8), bloque(m * 0.04, m * 0.24, m * 0.17, -m * 0.09, 0, 0, c * 0.4), bloque(m * 0.04, m * 0.24, m * 0.17, m * 0.09, 0, 0, c * 0.4))] });
    L.push({ hueso, cara: "der", u: 0.45, v: 0.72, t: [...T(O, tubo([-m * 0.05, 0, m * 0.05], [m * 0.07, 0, m * 0.05], m * 0.045, 8, m * 0.06))] });
  }
  return L;
}

/** Tono de las chapas añadidas a los robots: paneles cambiados, más oscuros en los de chapa clara y más claros en los de chapa oscura. */
const tono = (shape: string) => (/turret|mech|repairer|gunroller|sentinel/.test(shape) ? 0.42 : 1.9);

// ---------- Montaje ----------
const EJES: Record<Cara, [THREE.Vector3, THREE.Vector3, THREE.Vector3]> = { // (de lado, arriba, hacia fuera); el modelo mira a +X
  frente: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(1, 0, 0)], atras: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-1, 0, 0)],
  der: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1)], izq: [new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1)],
  alto: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, 1, 0)], bajo: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0), new THREE.Vector3(0, -1, 0)],
};
/** Triángulos de las mallas que cuelgan del propio hueso, en su marco. */
function carne(o: THREE.Object3D): Float32Array {
  const A: number[] = [], v = new THREE.Vector3(); for (const c of o.children) { const m = c as THREE.Mesh; if (!m.isMesh || !m.geometry?.attributes.position || m.userData.noHit) continue; m.updateMatrix(); const P = m.geometry.attributes.position, I = m.geometry.index, n = I ? I.count : P.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(m.matrix); A.push(v.x, v.y, v.z); } }
  return new Float32Array(A);
}
/** Placa amoldada: rejilla apoyada en la superficie, con el borde a media altura (canto) y un faldón que se mete en el cuerpo. */
function amolda(Q: Float32Array, x0: number, y0: number, z0: number, { w, h, g, ds = 0, nx = 3, ny = 1 }: Placa): THREE.BufferGeometry {
  Q = cerca(Q, x0, y0, w / 2 + 0.01, h / 2 + 0.01);
  // (dos filas y dos columnas de más: el canto)
  const c = Math.min(g * 0.7, w * 0.08), us = [-1, ...Array.from({ length: nx + 1 }, (_, i) => -1 + (2 * i) / nx), 1], vs = [-1, ...Array.from({ length: ny + 1 }, (_, i) => -1 + (2 * i) / ny), 1], W = us.length, H = vs.length, X: number[][] = [], Z: number[] = [];
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const ex = i === 0 || i === W - 1 ? 0 : c, ey = j === 0 || j === H - 1 ? 0 : c, esq = 1 - Math.max(0, ds * vs[j]) - Math.max(0, -ds * -vs[j]), x = x0 + us[i] * (w / 2 - ex) * esq, y = y0 + vs[j] * (h / 2 - ey); let z = -Infinity; for (const [a, b] of [[0, 0], [0.008, 0], [-0.008, 0], [0, 0.008], [0, -0.008]]) z = Math.max(z, toca(Q, x + a, y + b) ?? -Infinity); X.push([x, y]); Z.push(z); }
  // Donde no hay cuerpo (o se hunde de golpe) la placa sigue la curva que traía: baja como un cilindro desde el centro
  const zc = Math.max(z0, ...Z.filter((z) => z < z0 + g * 2)); for (let i = 0; i < Z.length; i++) { const u = (X[i][0] - x0) / (w / 2), v = (X[i][1] - y0) / (h / 2), piso = zc - Math.min(w, h) * (0.32 * u * u + 0.1 * v * v), techo = zc + g; Z[i] = Math.min(techo, Math.max(piso, Z[i])); }
  const S = Z.map((z, k) => { const i = k % W, j = Math.floor(k / W); let q = z * 2, n = 2; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (i + a >= 0 && i + a < W && j + b >= 0 && j + b < H) { q += Z[(j + b) * W + i + a]; n++; } return Math.max(z - g * 0.3, q / n); });
  const p = (i: number, j: number) => { const k = j * W + i, borde = i === 0 || j === 0 || i === W - 1 || j === H - 1; return [X[k][0], X[k][1], S[k] + (borde ? g * 0.35 : g)]; }, P: number[] = [], cuad = (a: number[], b: number[], e: number[], f: number[]) => P.push(...a, ...b, ...e, ...a, ...e, ...f);
  for (let j = 0; j < H - 1; j++) for (let i = 0; i < W - 1; i++) cuad(p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1));
  const baja = (a: number[]) => [a[0], a[1], a[2] - g * 1.6], falda = (a: number[], b: number[]) => cuad(baja(a), baja(b), b, a);
  falda(p(0, 0), p(W - 1, 0)); falda(p(W - 1, 0), p(W - 1, H - 1)); falda(p(W - 1, H - 1), p(0, H - 1)); falda(p(0, H - 1), p(0, 0)); return plano(P);
}
/** Solo los triángulos que caen bajo un rectángulo de la cara (una placa pregunta cientos de veces y no debe mirar el cuerpo entero cada vez). */
function cerca(Q: Float32Array, x: number, y: number, a: number, b: number): Float32Array {
  const L: number[] = []; for (let i = 0; i < Q.length; i += 9) if (Math.min(Q[i], Q[i + 3], Q[i + 6]) <= x + a && Math.max(Q[i], Q[i + 3], Q[i + 6]) >= x - a && Math.min(Q[i + 1], Q[i + 4], Q[i + 7]) <= y + b && Math.max(Q[i + 1], Q[i + 4], Q[i + 7]) >= y - b) for (let j = 0; j < 9; j++) L.push(Q[i + j]);
  return new Float32Array(L);
}
/** Lo más alto de la superficie (hacia fuera) en el punto (x, y) de una cara, o null si ahí no hay nada. */
function toca(Q: Float32Array, x: number, y: number): number | null {
  let b = -Infinity; for (let i = 0; i < Q.length; i += 9) {
    const ax = Q[i] - x, ay = Q[i + 1] - y, bx = Q[i + 3] - x, by = Q[i + 4] - y, cx = Q[i + 6] - x, cy = Q[i + 7] - y, D = (bx - ax) * (cy - ay) - (cx - ax) * (by - ay); if (Math.abs(D) < 1e-12) continue;
    const u = (bx * cy - cx * by) / D, w = (cx * ay - ax * cy) / D, t = 1 - u - w; if (u < 0 || w < 0 || t < 0) continue; b = Math.max(b, Q[i + 2] * u + Q[i + 5] * w + Q[i + 8] * t);
  }
  return b === -Infinity ? null : b;
}
interface Hecha { hueso: string; ranura: string; geo: THREE.BufferGeometry }
const CACHE = new Map<string, Hecha[]>();
/** Superficie de cada hueso, para no sacarla otra vez en cada diseño; se suelta al acabar la carga. */
const CARNES = new Map<string, Float32Array>();
export function sueltaCarnes() { CARNES.clear(); }
function piezas(root: THREE.Object3D, shape: string, d: Diseno, humanoide: boolean): Hecha[] {
  const ck = `${shape}|${d}`, ya = CACHE.get(ck); if (ya) return ya; const out: Hecha[] = [], grupos = new Map<string, THREE.BufferGeometry[]>(), nodo = (n: string) => root.getObjectByName(n), C = (n: string) => { let q = CARNES.get(`${shape}|${n}`); if (!q) { const o = nodo(n); q = o ? carne(o) : new Float32Array(0); CARNES.set(`${shape}|${n}`, q); } return q; };
  let L: Monta[]; if (humanoide) L = soldado(shape, d); else { const q = C(ROBOT[shape]); if (!q.length) return []; const b = new THREE.Box3().setFromArray(q); L = robot(shape, d, b.getSize(new THREE.Vector3()).toArray()); }
  for (const p of L) {
    const q = C(p.hueso); if (!q.length) continue; const [X, Y, Z] = EJES[p.cara], Q = new Float32Array(q.length), lo = [9e9, 9e9], hi = [-9e9, -9e9];
    for (let i = 0; i < q.length; i += 3) { const a = q[i] * X.x + q[i + 1] * X.y + q[i + 2] * X.z, b = q[i] * Y.x + q[i + 1] * Y.y + q[i + 2] * Y.z; Q[i] = a; Q[i + 1] = b; Q[i + 2] = q[i] * Z.x + q[i + 1] * Z.y + q[i + 2] * Z.z; lo[0] = Math.min(lo[0], a); hi[0] = Math.max(hi[0], a); lo[1] = Math.min(lo[1], b); hi[1] = Math.max(hi[1], b); }
    const cx = (lo[0] + hi[0]) / 2, cy = (lo[1] + hi[1]) / 2; let x = cx + p.u * (hi[0] - lo[0]) / 2, y = lo[1] + p.v * (hi[1] - lo[1]), z = toca(Q, x, y);
    for (let i = 1; z === null && i <= 8; i++) { x += (cx - x) * 0.2; y += (cy - y) * 0.2; z = toca(Q, x, y); } if (z === null) continue; // (fuera del cuerpo: se acerca al centro hasta tocar)
    const mete = (ranura: string, G: THREE.BufferGeometry, M: THREE.Matrix4) => { G.applyMatrix4(M); if (M.determinant() < 0) { const A = G.attributes.position.array as Float32Array; for (let i = 0; i < A.length; i += 9) for (let j = 0; j < 3; j++) { const s = A[i + 3 + j]; A[i + 3 + j] = A[i + 6 + j]; A[i + 6 + j] = s; } } G.computeVertexNormals(); G.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(G.attributes.position.count * 2), 2)); if (!humanoide) G.setAttribute("color", new THREE.BufferAttribute(new Float32Array(G.attributes.position.count * 3).fill(ranura === "claro" ? tono(shape) : 1), 3)); const k = `${p.hueso}|${ranura}`; (grupos.get(k) ?? grupos.set(k, []).get(k)!).push(G); };
    for (const q of p.p ?? []) { const X0 = x + (q.x ?? 0), Y0 = y + (q.y ?? 0); mete(q.ranura, amolda(Q, X0, Y0, toca(Q, X0, Y0) ?? z, q), new THREE.Matrix4().makeBasis(X, Y, Z)); }
    if (!p.t.length) continue;
    // La pieza se apoya en el plano de lo que tiene debajo: media de cuatro toques alrededor, tumbada con él lo que diga `gira`
    const pb = new THREE.Box3(); for (const t of p.t) { t.g.computeBoundingBox(); pb.union(t.g.boundingBox!); } const e = Math.min(0.35 * Math.min(pb.max.x - pb.min.x, pb.max.y - pb.min.y), 0.35 * (hi[0] - lo[0])), at = (a: number, b: number) => { const h = toca(Q, x + a, y + b); return h === null || Math.abs(h - z!) > e * 2 ? z! : h; };
    const l = at(-e, 0), r = at(e, 0), ab = at(0, -e), ar = at(0, e), g = p.gira ?? 0.25, alto = (z * 2 + l + r + ab + ar) / 6, N = new THREE.Vector3(-((r - l) / (2 * e)) * g, -((ar - ab) / (2 * e)) * g, 1).normalize(), R = new THREE.Matrix4().makeRotationFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), N));
    const M = new THREE.Matrix4().makeBasis(X, Y, Z).multiply(new THREE.Matrix4().makeTranslation(x, y, alto)).multiply(R);
    for (const t of p.t) mete(t.ranura, t.g, M);
  }
  for (const [k, gs] of grupos) { const [hueso, ranura] = k.split("|"), geo = mergeGeometries(gs, false); if (geo) out.push({ hueso, ranura, geo: share(geo) }); }
  CACHE.set(ck, out); return out;
}

let forzado: Diseno | null = null;
/** Para capturas y pruebas: todos los que nazcan llevan este diseño (`null` = al azar). */
export function forzarDiseno(d: Diseno | null) { forzado = d; }
/** Diseño de uno que nace: uno de cada tres, el de siempre. */
export function eligeDiseno(rnd: () => number = Math.random): Diseno { if (forzado !== null) return forzado; const r = rnd(); return r < 0.31 ? 0 : r < 0.54 ? 1 : r < 0.77 ? 2 : 3; }
/** ¿Este cuerpo tiene diseños? Los humanoides, solo los detallados (hoy, todos). */
export const conDisenos = (shape: string, humanoide: boolean, detallado: boolean) => (humanoide ? detallado : shape in ROBOT);

const CLARO = ["placa", "blanco", "arena", "oliva", "gris"], OSCURO = ["pavon", "negro", "gris"];
/** Cuelga las piezas del diseño en un modelo ya montado (antes de fundir sus segmentos). `zona` = zona de impacto de cada hueso. */
export function ponDiseno(root: THREE.Object3D, shape: string, d: Diseno, humanoide: boolean): THREE.Mesh[] {
  if (!d) return []; const mats = new Map<string, THREE.Material>(), out: THREE.Mesh[] = [];
  root.traverse((o) => { const m = o as THREE.Mesh, x = m.isMesh ? (m.material as THREE.Material) : null; if (x?.name && !mats.has(x.name)) mats.set(x.name, x); });
  for (const p of piezas(root, shape, d, humanoide)) {
    const hueso = root.getObjectByName(p.hueso), suyos = (hueso?.children ?? []).flatMap((c) => ((c as THREE.Mesh).isMesh ? [((c as THREE.Mesh).material as THREE.Material)] : [])), de = (L: string[]) => L.map((n) => suyos.find((m) => m.name === n)).find(Boolean) ?? L.map((n) => mats.get(n)).find(Boolean);
    const mat = p.ranura === "claro" ? de(CLARO) : p.ranura === "oscuro" ? de(OSCURO) : mats.get(p.ranura); if (!hueso || !mat) continue;
    const vecina = hueso.children.find((c) => (c as THREE.Mesh).isMesh && !c.userData.noHit), m = new THREE.Mesh(p.geo, mat); m.name = `diseno_${p.hueso}_${p.ranura}_1`; m.castShadow = m.receiveShadow = true; m.userData.zone = vecina?.userData.zone ?? "body"; m.userData.diseno = true; hueso.add(m); out.push(m);
  }
  root.updateMatrixWorld(true); return out;
}
