// SHAFT// — cuerpo del Purgador (28/12, el usuario: «muchísimo más impresionante y amenazante», con una imagen de referencia).
// Un gigante mecánico esquelético de más de tres metros: cráneo de metal alargado con dos ascuas por ojos, hombreras redondas,
// costillar abierto con las tripas de cable a la vista, discos en la cadera, brazos hasta la rodilla con garras larguísimas y
// tendones rojos colgando. A la espalda, atados, los cascos de los que ha cazado. Todo por código, sin texturas: el óxido, la
// mugre y los churretes van en el color de los vértices. Mira a +Z, en metros, con el origen en el suelo.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { EnemyModel } from "./enemymodels";
import { mulberry32 } from "../weapons/rng";

type Mat = "metal" | "osc" | "carne" | "ojo" | "casco";
export const HUESOS = ["cadera", "torso", "cabeza", "mandibula", "brazo_izq", "antebrazo_izq", "mano_izq", "brazo_der", "antebrazo_der", "mano_der", "muslo_izq", "espinilla_izq", "pie_izq", "muslo_der", "espinilla_der", "pie_der"] as const;
export type Hueso = (typeof HUESOS)[number];
/** Dónde cuelga cada hueso y de quién. */
const ARBOL: Record<Hueso, [Hueso | null, number, number, number]> = {
  cadera: [null, 0, 1.78, 0], torso: ["cadera", 0, 0.16, -0.02], cabeza: ["torso", 0, 1.02, 0.3], mandibula: ["cabeza", 0, 0.05, 0.08],
  brazo_izq: ["torso", 0.56, 0.84, 0.04], antebrazo_izq: ["brazo_izq", 0.03, -0.8, 0], mano_izq: ["antebrazo_izq", 0, -0.78, 0], brazo_der: ["torso", -0.56, 0.84, 0.04], antebrazo_der: ["brazo_der", -0.03, -0.8, 0], mano_der: ["antebrazo_der", 0, -0.78, 0],
  muslo_izq: ["cadera", 0.21, -0.05, 0], espinilla_izq: ["muslo_izq", 0, -0.82, 0.02], pie_izq: ["espinilla_izq", 0, -0.83, -0.02], muslo_der: ["cadera", -0.21, -0.05, 0], espinilla_der: ["muslo_der", 0, -0.82, 0.02], pie_der: ["espinilla_der", 0, -0.83, -0.02],
};
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Ruido suave 3D (0-1). */
function ruido(x: number, y: number, z: number) { const h = (a: number, b: number, c: number) => { const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return s - Math.floor(s); }, i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), u = x - i, v = y - j, w = z - k, L = (a: number, b: number, t: number) => a + (b - a) * t * t * (3 - 2 * t);
  return L(L(L(h(i, j, k), h(i + 1, j, k), u), L(h(i, j + 1, k), h(i + 1, j + 1, k), u), v), L(L(h(i, j, k + 1), h(i + 1, j, k + 1), u), L(h(i, j + 1, k + 1), h(i + 1, j + 1, k + 1), u), v), w); }
/** Tubo con radio propio en cada punto (huesos, garras, cables, tendones). */
function tubo(p: THREE.Vector3[], r: number[], lados = 6, tramos = Math.max(3, p.length * 2)) {
  lados = Math.max(3, Math.round(lados * 0.66)); tramos = Math.max(p.length > 2 ? 2 : 1, Math.round(tramos * 0.55)); // (presupuesto de jefe: 6.000 triángulos)
  const c = new THREE.CatmullRomCurve3(p), F = c.computeFrenetFrames(tramos, false), P: number[] = [], I: number[] = [], q = new THREE.Vector3();
  for (let i = 0; i <= tramos; i++) { const t = i / tramos, f = t * (r.length - 1), a = Math.min(r.length - 2, Math.floor(f)), R = r[a] + (r[a + 1] - r[a]) * (f - a); c.getPoint(t, q); for (let j = 0; j < lados; j++) { const an = (j / lados) * Math.PI * 2, n = F.normals[i], b = F.binormals[i]; P.push(q.x + (n.x * Math.cos(an) + b.x * Math.sin(an)) * R, q.y + (n.y * Math.cos(an) + b.y * Math.sin(an)) * R, q.z + (n.z * Math.cos(an) + b.z * Math.sin(an)) * R); } }
  for (let i = 0; i < tramos; i++) for (let j = 0; j < lados; j++) { const a = i * lados + j, b = i * lados + ((j + 1) % lados), d = a + lados, e = b + lados; I.push(a, d, b, b, d, e); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g;
}
/** Funda torneada de un miembro: perfil [y, radio] de arriba abajo, aplastada en X y Z. */
const funda = (perfil: [number, number][], ex = 1, ez = 1, lados = 10) => { lados = Math.ceil(lados * 0.75); const g = new THREE.LatheGeometry(perfil.map(([y, r]) => new THREE.Vector2(r, y)).reverse(), lados); g.scale(ex, 1, ez); return g; };
/** Bloque con la cara de arriba más estrecha (placas de blindaje). */
function placa(w: number, h: number, d: number, tx = 0.8, tz = 0.8) { const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) P.setXYZ(i, P.getX(i) * tx, P.getY(i), P.getZ(i) * tz); g.computeVertexNormals(); return g; }
const disco = (r: number, h: number, lados = 16) => new THREE.CylinderGeometry(r, r * 1.04, h, Math.ceil(lados * 0.68));
const TONO: Record<Mat, number> = { metal: 0x8d8171, osc: 0x1b1716, carne: 0x6d1216, ojo: 0xffffff, casco: 0x4b5148 };

let hecho: Map<Hueso, Map<Mat, THREE.BufferGeometry>> | null = null;
function esculpe() {
  if (hecho) return hecho; const piezas = new Map<Hueso, Map<Mat, THREE.BufferGeometry[]>>(), az = mulberry32(77);
  const pon = (h: Hueso, m: Mat, g: THREE.BufferGeometry, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s: number | [number, number, number] = 1) => {
    g.applyMatrix4(new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), typeof s === "number" ? V(s, s, s) : V(...s)));
    const n = g.index ? g.toNonIndexed() : g; n.deleteAttribute("uv"); const P = n.attributes.position, C = new Float32Array(P.count * 3), base = new THREE.Color(TONO[m]), sangre = new THREE.Color(0x4a0b0e), mugre = new THREE.Color(0x2a1d17), c = new THREE.Color();
    for (let i = 0; i < P.count; i++) {
      const X = P.getX(i), Y = P.getY(i), Z = P.getZ(i); c.copy(base);
      if (m === "metal" || m === "casco") { c.lerp(mugre, Math.max(0, ruido(X * 7, Y * 7, Z * 7) - 0.36) * 1.9); const chorro = Math.max(0, ruido(X * 13, Y * 1.6 + 3, Z * 13) - 0.42) * (m === "casco" ? 0.7 : 2.1); c.lerp(sangre, Math.min(0.85, chorro)); c.multiplyScalar(0.75 + 0.5 * ruido(X * 21, Y * 21, Z * 21)); }
      else if (m === "carne") c.multiplyScalar(0.55 + 0.9 * ruido(X * 17, Y * 4, Z * 17)); c.toArray(C, i * 3);
    }
    n.setAttribute("color", new THREE.BufferAttribute(C, 3)); const M = piezas.get(h) ?? piezas.set(h, new Map()).get(h)!; (M.get(m) ?? M.set(m, []).get(m)!).push(n);
  };
  /** Tendón que cuelga con su peso desde un punto. */
  const cuelga = (h: Hueso, x: number, y: number, z: number, largo: number, r = 0.012, dx = 0, dz = 0) => pon(h, "carne", tubo([V(x, y, z), V(x + dx * 0.6 + (az() - 0.5) * 0.04, y - largo * 0.45, z + dz * 0.6 + (az() - 0.5) * 0.04), V(x + dx, y - largo, z + dz)], [r * 1.7, r, r * 0.25], 4, 4));
  const cable = (h: Hueso, m: Mat, p: [number, number, number][], r: number, lados = 5) => pon(h, m, tubo(p.map((q) => V(...q)), [r, r, r], lados, p.length * 2));

  // ---- Cadera: cuenco, pubis de placas y un disco de rueda a cada lado
  pon("cadera", "osc", new THREE.SphereGeometry(0.2, 8, 5), 0, 0, 0, 0, 0, 0, [1.15, 0.72, 0.85]);
  pon("cadera", "metal", placa(0.17, 0.3, 0.12, 1.5, 1.1), 0, -0.1, 0.13, -0.15); pon("cadera", "metal", placa(0.3, 0.1, 0.14, 0.8, 0.8), 0, 0.1, 0.13); pon("cadera", "osc", placa(0.09, 0.14, 0.03), 0, -0.08, 0.2, -0.15);
  for (const s of [-1, 1]) {
    pon("cadera", "metal", disco(0.2, 0.1, 18), s * 0.27, 0.03, 0.02, 0, 0, Math.PI / 2); pon("cadera", "osc", disco(0.145, 0.12, 14), s * 0.28, 0.03, 0.02, 0, 0, Math.PI / 2); pon("cadera", "metal", new THREE.TorusGeometry(0.105, 0.016, 3, 10), s * 0.34, 0.03, 0.02, 0, Math.PI / 2); pon("cadera", "metal", disco(0.045, 0.14, 8), s * 0.3, 0.03, 0.02, 0, 0, Math.PI / 2);
    for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.5; pon("cadera", "metal", new THREE.BoxGeometry(0.02, 0.06, 0.03), s * 0.34, 0.03 + Math.sin(a) * 0.075, 0.02 + Math.cos(a) * 0.075, -a); }
    cable("cadera", "osc", [[s * 0.12, 0.14, 0.12], [s * 0.24, 0.24, 0.13], [s * 0.2, 0.3, -0.05]], 0.026); cuelga("cadera", s * 0.12, -0.08, 0.14, 0.5, 0.014, s * 0.03); cuelga("cadera", s * 0.3, -0.1, 0.06, 0.62, 0.012, s * 0.02); cuelga("cadera", s * 0.05, -0.14, -0.12, 0.4, 0.012);
  }
  // ---- Torso: columna, costillar abierto, esternón partido, entrañas de cable y collar
  for (let i = 0; i < 7; i++) { const y = 0.02 + i * 0.13, z = -0.13 - Math.sin(i / 6 * Math.PI) * 0.07; pon("torso", "metal", placa(0.13, 0.085, 0.13, 0.75, 0.9), 0, y, z); pon("torso", "metal", new THREE.ConeGeometry(0.03, 0.13, 4, 1, true), 0, y + 0.01, z - 0.11, -Math.PI / 2 - 0.35); }
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) {
    const y = 0.3 + i * 0.095, w = 0.2 + Math.sin((i + 1) / 7 * Math.PI) * 0.16, f = 0.19 + i * 0.012, corta = i === 1 && s > 0;
    pon("torso", "metal", tubo([V(s * 0.05, y + 0.05, -0.17), V(s * w * 0.9, y + 0.04, -0.12), V(s * w * 1.12, y - 0.02, 0.05), ...(corta ? [] : [V(s * w * 0.62, y - 0.07, f), V(s * 0.09, y - 0.05, f + 0.05)])], corta ? [0.024, 0.03, 0.01] : [0.022, 0.03, 0.034, 0.026, 0.016], 5, corta ? 5 : 8));
    if (i < 4) cuelga("torso", s * w * 0.8, y - 0.06, f * 0.8, 0.2 + az() * 0.34, 0.01 + az() * 0.006);
  }
  pon("torso", "metal", placa(0.2, 0.36, 0.09, 1.3, 1.1), 0, 0.66, 0.29, -0.12); pon("torso", "osc", placa(0.1, 0.09, 0.03), 0, 0.75, 0.345, -0.12); pon("torso", "osc", placa(0.12, 0.05, 0.03), 0, 0.62, 0.335, -0.12); pon("torso", "metal", placa(0.11, 0.16, 0.06, 1.5, 1), 0, 0.43, 0.26, 0.1);
  pon("torso", "ojo", new THREE.SphereGeometry(0.055, 6, 4), 0.02, 0.36, 0.05); pon("torso", "osc", new THREE.SphereGeometry(0.15, 8, 5), 0, 0.62, 0.05, 0, 0, 0, [1.3, 1.4, 0.95]);
  for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2, x = Math.cos(a) * 0.12, z = Math.sin(a) * 0.08; cable("torso", i % 3 ? "osc" : "carne", [[x * 0.8, -0.05, z], [x * 1.3 + (az() - 0.5) * 0.08, 0.16, z * 1.5 + 0.03], [x * 0.9 + (az() - 0.5) * 0.1, 0.36, z + 0.02], [x * 1.2, 0.56, z * 0.8]], 0.017 + az() * 0.017); }
  for (let i = 0; i < 4; i++) cable("torso", "carne", [[-0.1 + i * 0.06, 0.18 + i * 0.03, 0.1], [0.08 - i * 0.05, 0.12 - i * 0.02, 0.15], [0.1, 0.24, 0.1]], 0.022);
  for (const s of [-1, 1]) {
    // Hombrera redonda con su aro y su rueda, clavícula y cables del cuello
    pon("torso", "metal", tubo([V(s * 0.06, 0.9, 0.2), V(s * 0.28, 0.98, 0.12), V(s * 0.5, 0.9, 0.04)], [0.035, 0.05, 0.06], 7, 5)); pon("torso", "metal", placa(0.22, 0.2, 0.09, 0.7, 0.8), s * 0.24, 0.8, 0.25, -0.2, s * 0.45, s * -0.15); pon("torso", "osc", placa(0.1, 0.03, 0.04), s * 0.25, 0.82, 0.305, -0.2, s * 0.45); pon("torso", "metal", placa(0.3, 0.42, 0.08, 0.7, 0.8), s * 0.2, 0.72, -0.2, 0.15, s * -0.4);
    for (let i = 0; i < 3; i++) cable("torso", i === 1 ? "carne" : "osc", [[s * (0.04 + i * 0.05), 0.84, 0.1 - i * 0.05], [s * (0.09 + i * 0.05), 1.0, 0.16], [s * (0.03 + i * 0.02), 1.12, 0.25 - i * 0.03]], 0.02); cuelga("torso", s * 0.32, 0.72, 0.24, 0.55, 0.014); cuelga("torso", s * 0.12, 0.52, 0.3, 0.42, 0.011);
  }
  // A la espalda, atados con cable: cascos, una hombrera y un petate de los que han caído (trofeos)
  const casco = (x: number, y: number, z: number, rx: number, ry: number, rz: number, k = 1) => { const m = new THREE.Matrix4().compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V(k, k, k)), q = (g: THREE.BufferGeometry, mt: Mat) => pon("torso", mt, g.applyMatrix4(m)); q(new THREE.SphereGeometry(0.15, 8, 5, 0, Math.PI * 2, 0, 1.95).scale(0.92, 1.05, 1.12), "casco"); q(new THREE.BoxGeometry(0.2, 0.07, 0.05).translate(0, 0.0, 0.14), "osc"); q(new THREE.BoxGeometry(0.05, 0.12, 0.13).translate(0.13, -0.05, 0), "casco"); q(new THREE.BoxGeometry(0.05, 0.12, 0.13).translate(-0.13, -0.05, 0), "casco"); };
  casco(0.17, 1.02, -0.36, -0.5, 2.5, 0.3); casco(-0.18, 0.95, -0.42, 0.4, 3.6, -0.5, 1.05); casco(0.02, 0.66, -0.47, -0.2, 3.0, 1.1, 0.95);
  pon("torso", "casco", placa(0.34, 0.26, 0.14, 0.8, 0.7), 0.24, 0.62, -0.36, 0.5, 0.5, 0.5); pon("torso", "osc", new THREE.CylinderGeometry(0.1, 0.1, 0.52, 9), 0, 0.42, -0.38, 0, 0.2, Math.PI / 2 - 0.15);
  for (const [a, b, c] of [[[-0.36, 0.42, -0.2], [0, 0.7, -0.66], [0.36, 1.0, -0.2]], [[0.36, 0.4, -0.2], [0.02, 0.74, -0.64], [-0.36, 1.02, -0.2]], [[-0.3, 0.36, -0.2], [0, 0.4, -0.54], [0.3, 0.36, -0.2]]] as [number, number, number][][]) cable("torso", "osc", [a, [(a[0] + b[0]) / 2 * 1.1, (a[1] + b[1]) / 2, -0.52], b, [(c[0] + b[0]) / 2 * 1.1, (c[1] + b[1]) / 2, -0.52], c], 0.013, 4);

  // ---- Cabeza: cráneo largo hacia arriba y atrás, cuencas hundidas con ascuas, pómulos y dientes
  { const g = new THREE.SphereGeometry(0.17, 14, 10), P = g.attributes.position; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const k = y / 0.17; if (k > 0) { y *= 1.95; z -= k * 0.05; x *= 1 + 0.08 * k; } else { x *= 1 + k * 0.42; z *= 1 + k * 0.12; y *= 0.85; } if (z > 0.05 && Math.abs(y - 0.0) < 0.07) { const ojo = Math.exp(-(((Math.abs(x) - 0.066) / 0.04) ** 2) - ((y - 0.005) / 0.045) ** 2); z -= ojo * 0.06; } if (z > 0.1 && Math.abs(x) < 0.03 && y < -0.02 && y > -0.1) z -= 0.03; P.setXYZ(i, x, y, z * 1.06); } g.computeVertexNormals(); pon("cabeza", "metal", g, 0, 0.2, 0.09); }
  pon("cabeza", "osc", funda([[0.14, 0.075], [0.02, 0.06], [-0.12, 0.085]], 1, 1, 8), 0, 0.03, -0.01, 0.35);
  for (const s of [-1, 1]) {
    pon("cabeza", "osc", new THREE.SphereGeometry(0.05, 7, 4), s * 0.066, 0.2, 0.204, 0, 0, s * 0.25, [1.1, 0.85, 0.5]); pon("cabeza", "ojo", new THREE.SphereGeometry(0.0165, 6, 4), s * 0.061, 0.198, 0.228);
    pon("cabeza", "metal", placa(0.105, 0.03, 0.075, 0.9, 0.7), s * 0.066, 0.238, 0.222, 0.35, s * 0.35, s * 0.42); // (ceño: tapa la cuenca por arriba)
    pon("cabeza", "metal", tubo([V(s * 0.16, 0.16, 0.06), V(s * 0.135, 0.135, 0.18), V(s * 0.06, 0.12, 0.245)], [0.016, 0.026, 0.014], 5, 4)); pon("cabeza", "metal", placa(0.03, 0.2, 0.11, 1, 0.7), s * 0.165, 0.29, 0.02, 0, 0, s * -0.05); pon("cabeza", "metal", tubo([V(s * 0.125, 0.258, 0.2), V(s * 0.06, 0.248, 0.262), V(s * 0.012, 0.226, 0.258)], [0.012, 0.022, 0.012], 5, 4));
    cuelga("cabeza", s * 0.09, 0.17, 0.225, 0.27, 0.012, 0, -0.03); cuelga("cabeza", s * 0.13, 0.12, 0.12, 0.34, 0.013);
  }
  for (let i = 0; i < 7; i++) { const a = (i - 3) * 0.21; pon("cabeza", "metal", new THREE.ConeGeometry(0.0125, 0.055, 3, 1, true), Math.sin(a) * 0.105, 0.052, 0.115 + Math.cos(a) * 0.115, Math.PI, 0, 0); pon("mandibula", "metal", new THREE.ConeGeometry(0.0115, 0.05, 3, 1, true), Math.sin(a) * 0.092, -0.012, 0.03 + Math.cos(a) * 0.105, 0, 0, 0); }
  pon("mandibula", "metal", tubo([V(-0.125, 0.07, -0.05), V(-0.1, -0.05, 0.05), V(0, -0.062, 0.135), V(0.1, -0.05, 0.05), V(0.125, 0.07, -0.05)], [0.02, 0.026, 0.034, 0.026, 0.02], 5, 10)); cuelga("mandibula", 0.03, -0.07, 0.13, 0.26, 0.012); cuelga("mandibula", -0.05, -0.06, 0.11, 0.18, 0.01);

  // ---- Brazos: hombrera en bola, húmero con funda, codo de rueda, antebrazo partido y mano huesuda con garras
  for (const [L, s] of [["izq", 1], ["der", -1]] as const) {
    const b = `brazo_${L}` as Hueso, a = `antebrazo_${L}` as Hueso, m = `mano_${L}` as Hueso;
    pon(b, "metal", new THREE.SphereGeometry(0.205, 12, 6, 0, Math.PI * 2, 0, 1.85), s * 0.02, 0.0, 0, 0, 0, s * -0.42); pon(b, "osc", new THREE.SphereGeometry(0.15, 7, 4), 0, -0.02, 0); pon(b, "metal", new THREE.TorusGeometry(0.195, 0.02, 3, 12), s * 0.045, -0.05, 0, Math.PI / 2, s * 0.42); pon(b, "metal", disco(0.075, 0.06, 12), s * 0.02, -0.02, 0.185, Math.PI / 2); pon(b, "osc", disco(0.045, 0.07, 10), s * 0.02, -0.02, 0.192, Math.PI / 2);
    pon(b, "metal", funda([[-0.14, 0.05], [-0.18, 0.082], [-0.3, 0.09], [-0.52, 0.075], [-0.62, 0.05], [-0.7, 0.045]], 1, 1.2, 9)); pon(b, "osc", new THREE.BoxGeometry(0.02, 0.24, 0.05), s * 0.088, -0.38, 0.02); pon(b, "metal", tubo([V(s * -0.075, -0.16, -0.07), V(s * -0.085, -0.7, -0.06)], [0.017, 0.017], 6, 2)); pon(b, "osc", tubo([V(s * -0.075, -0.12, -0.07), V(s * -0.08, -0.46, -0.065)], [0.028, 0.028], 6, 1));
    cuelga(b, s * 0.05, -0.2, 0.12, 0.6, 0.014, s * 0.02); cuelga(b, s * -0.08, -0.16, 0.09, 0.42, 0.011); cuelga(b, 0, -0.5, 0.09, 0.36, 0.012); pon(b, "carne", tubo([V(s * -0.02, -0.1, -0.12), V(s * 0.06, -0.4, -0.12), V(0, -0.78, -0.07)], [0.03, 0.036, 0.012], 5, 5));
    pon(a, "metal", disco(0.098, 0.15, 14), 0, 0, 0, 0, 0, Math.PI / 2); pon(a, "osc", disco(0.06, 0.17, 10), 0, 0, 0, 0, 0, Math.PI / 2); pon(a, "metal", disco(0.028, 0.18, 7), 0, 0, 0, 0, 0, Math.PI / 2);
    for (const q of [-1, 1]) pon(a, "metal", tubo([V(q * 0.05, -0.08, 0), V(q * 0.068, -0.26, 0.012), V(q * 0.05, -0.52, 0.006), V(q * 0.022, -0.7, 0)], [0.036, 0.05, 0.034, 0.026], 6, 6)); pon(a, "osc", tubo([V(0, -0.06, 0), V(0, -0.72, 0)], [0.03, 0.024], 6, 1)); pon(a, "metal", placa(0.1, 0.38, 0.05, 1.25, 1.2), 0, -0.31, 0.075, -0.05); pon(a, "osc", placa(0.03, 0.2, 0.02, 1, 1), 0, -0.32, 0.105, -0.05); pon(a, "metal", new THREE.ConeGeometry(0.03, 0.26, 4, 1, true), 0, -0.07, -0.13, 2.6);
    pon(a, "metal", disco(0.048, 0.1, 10), 0, -0.735, 0, 0, 0, Math.PI / 2); cuelga(a, s * 0.06, -0.4, 0.05, 0.5, 0.012); cuelga(a, s * -0.05, -0.18, -0.05, 0.55, 0.013); cuelga(a, 0, -0.6, 0.06, 0.4, 0.01);
    pon(m, "metal", placa(0.13, 0.17, 0.055, 0.55, 1), 0, -0.1, 0); pon(m, "osc", placa(0.08, 0.1, 0.03), 0, -0.1, 0.03);
    for (let i = 0; i < 4; i++) { const x = (i - 1.5) * 0.038, ab = (i - 1.5) * 0.075, l = [0.9, 1.06, 1.0, 0.82][i]; pon(m, "metal", tubo([V(x, -0.17, 0), V(x + ab * 0.45, -0.17 - 0.15 * l, 0.035), V(x + ab * 0.85, -0.17 - 0.29 * l, 0.05), V(x + ab, -0.17 - 0.43 * l, 0.03), V(x + ab * 0.95, -0.17 - 0.66 * l, -0.05 + 0.0)], [0.017, 0.015, 0.024, 0.013, 0.021, 0.012, 0.018, 0.012, 0.001], 5, 10).rotateY(0)); }
    pon(m, "metal", tubo([V(s * -0.05, -0.05, 0.01), V(s * -0.13, -0.14, 0.05), V(s * -0.18, -0.27, 0.07), V(s * -0.16, -0.45, 0.03)], [0.02, 0.015, 0.023, 0.014, 0.018, 0.001], 5, 8)); cuelga(m, 0.02, -0.2, 0.03, 0.4, 0.009); cuelga(m, -0.05, -0.18, 0.02, 0.3, 0.008);

    // ---- Piernas: muslo con placas y pistones, rodilla de rueda, espinilla larguísima y pie de pinza
    const mu = `muslo_${L}` as Hueso, e = `espinilla_${L}` as Hueso, p = `pie_${L}` as Hueso;
    pon(mu, "metal", funda([[0.02, 0.05], [-0.06, 0.115], [-0.25, 0.125], [-0.52, 0.09], [-0.68, 0.07], [-0.74, 0.05]], 0.92, 1.12, 10)); pon(mu, "osc", new THREE.BoxGeometry(0.035, 0.36, 0.03), s * 0.035, -0.34, 0.125, 0.09); pon(mu, "metal", placa(0.1, 0.42, 0.04, 1.2, 1), s * 0.105, -0.32, 0.02, 0, s * 1.35, 0); pon(mu, "metal", tubo([V(s * 0.12, -0.08, -0.07), V(s * 0.1, -0.72, -0.06)], [0.017, 0.015], 6, 1)); pon(mu, "osc", tubo([V(s * 0.12, -0.06, -0.07), V(s * 0.107, -0.44, -0.065)], [0.03, 0.03], 6, 1));
    for (let i = 0; i < 5; i++) { const an = az() * Math.PI * 2; cuelga(mu, Math.cos(an) * 0.1, -0.3 - az() * 0.3, Math.sin(an) * 0.11, 0.34 + az() * 0.4, 0.012 + az() * 0.007); } pon(mu, "carne", tubo([V(s * -0.06, 0, 0.08), V(s * -0.09, -0.35, 0.1), V(s * -0.03, -0.8, 0.06)], [0.03, 0.042, 0.014], 5, 5));
    pon(e, "metal", disco(0.092, 0.14, 14), 0, 0, 0, 0, 0, Math.PI / 2); pon(e, "osc", disco(0.055, 0.16, 10), 0, 0, 0, 0, 0, Math.PI / 2); pon(e, "metal", placa(0.12, 0.2, 0.06, 0.7, 0.8), 0, 0.02, 0.105, -0.1); pon(e, "metal", funda([[-0.04, 0.045], [-0.1, 0.085], [-0.26, 0.088], [-0.55, 0.05], [-0.74, 0.036], [-0.8, 0.045]], 0.85, 1.15, 9)); pon(e, "osc", new THREE.BoxGeometry(0.024, 0.4, 0.03), 0, -0.3, 0.09, 0.1);
    pon(e, "metal", tubo([V(0, -0.12, -0.11), V(0, -0.78, -0.05)], [0.016, 0.013], 5, 1)); for (let i = 0; i < 3; i++) cuelga(e, (az() - 0.5) * 0.12, -0.1 - az() * 0.12, 0.08, 0.36 + az() * 0.3, 0.011);
    pon(p, "metal", disco(0.05, 0.12, 10), 0, 0, 0, 0, 0, Math.PI / 2); pon(p, "metal", placa(0.13, 0.08, 0.16, 0.6, 0.6), 0, -0.05, 0.03); for (const q of [-1, 1]) { pon(p, "metal", placa(0.05, 0.07, 0.2, 0.7, 0.55), q * 0.045, -0.085, 0.16, 0, q * 0.16); pon(p, "metal", new THREE.ConeGeometry(0.028, 0.12, 4, 1, true), q * 0.066, -0.098, 0.29, Math.PI / 2); } pon(p, "metal", placa(0.05, 0.06, 0.15, 0.6, 0.5), 0, -0.09, -0.1);
  }
  hecho = new Map(); for (const [h, M] of piezas) { const o = new Map<Mat, THREE.BufferGeometry>(); for (const [m, l] of M) { const g = mergeGeometries(l)!; g.userData.shared = true; o.set(m, g); } hecho.set(h, o); } return hecho;
}
/** Materiales de una copia (los ojos se avivan por separado). */
const materiales = (): Record<Mat, THREE.MeshStandardMaterial> => ({
  metal: new THREE.MeshStandardMaterial({ name: "purga_metal", vertexColors: true, metalness: 0.42, roughness: 0.58 }), osc: new THREE.MeshStandardMaterial({ name: "purga_oscuro", vertexColors: true, metalness: 0.5, roughness: 0.6 }),
  carne: new THREE.MeshStandardMaterial({ name: "purga_tendon", vertexColors: true, metalness: 0.05, roughness: 0.24 }), casco: new THREE.MeshStandardMaterial({ name: "purga_trofeo", vertexColors: true, metalness: 0.2, roughness: 0.7 }), ojo: new THREE.MeshStandardMaterial({ name: "purga_ojo", color: 0x2a0204, emissive: 0xff0002, emissiveIntensity: 4.5 }),
});
export const TALLA = 1.1;
/** Modelo listo para `Dummy.ponCuerpo`: un nodo por hueso y una malla por material. */
export function purgadorModel(): EnemyModel {
  const G = esculpe(), M = materiales(), rig = new Map<string, THREE.Object3D>(), root = new THREE.Group(); root.name = "modelo_purgador"; root.scale.setScalar(TALLA);
  for (const h of HUESOS) { const [de, x, y, z] = ARBOL[h], o = new THREE.Group(); o.name = `purga_${h}`; o.position.set(x, y, z); (de ? rig.get(de)! : root).add(o); rig.set(h, o); for (const [m, g] of G.get(h)!) { const k = new THREE.Mesh(g, M[m]); k.castShadow = m !== "ojo"; k.userData = { shared: true, zone: /cabeza|mandibula/.test(h) ? "head" : /cadera|torso/.test(h) ? "body" : "limb" }; o.add(k); } }
  return { root, rig, fromGlb: false, humanoid: false };
}
export function triangulos() { let n = 0; for (const M of esculpe().values()) for (const g of M.values()) n += g.attributes.position.count / 3; return n; }

export interface Gesto { /** Fase del paso (rad) y cuánto anda (0-1). */ paso: number; anda: number; /** Tiempo (s). */ t: number; /** Zarpazo: −1 no; 0-1 de la preparación al final. */ garra: number; mano: 1 | -1; /** Orbe: −1 no; 0-1. */ orbe: number; /** Encogido para pasar por una puerta (0-1). */ agacha: number; /** Se levanta del suelo (0-1). */ alza: number; furia: number }
const suave = (a: number, b: number, x: number) => { const k = Math.min(1, Math.max(0, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
/** Pose de cada fotograma: paso pesado y largo, brazos muertos que se balancean tarde, cabeza que se quiebra a tirones. */
export function posa(rig: Map<string, THREE.Object3D>, g: Gesto) {
  const R = (h: Hueso) => rig.get(h)!, { paso, anda: k, t } = g, s = Math.sin(paso), resp = Math.sin(t * 1.3);
  const enc = g.agacha + (1 - g.alza) * 1.2, tic = Math.max(0, Math.sin(t * 0.83) * Math.sin(t * 2.17) - 0.62) * 2.6, tiembla = Math.sin(t * 61) * tic * 0.12;
  const G = g.garra, prep = G >= 0 ? suave(0, 0.42, G) * (1 - suave(0.46, 0.6, G)) : 0, tajo = G >= 0 ? suave(0.46, 0.6, G) * (1 - suave(0.72, 1, G)) : 0, O = g.orbe, sube = O >= 0 ? suave(0, 0.4, O) * (1 - suave(0.82, 1, O)) : 0, echa = O >= 0 ? suave(0.7, 0.78, O) * (1 - suave(0.86, 1, O)) : 0;
  const cad = R("cadera"); cad.position.set(s * 0.05 * k, 1.78 - enc * 0.5 - 0.035 * k + Math.abs(Math.cos(paso)) * 0.05 * k + resp * 0.006, -enc * 0.12 + tajo * 0.22); cad.rotation.set(0.05 * k, -s * 0.12 * k, -s * 0.05 * k);
  R("torso").rotation.set(0.3 + enc * 0.55 + resp * 0.02 + 0.08 * k - prep * 0.28 + tajo * 0.42 - sube * 0.2 + echa * 0.3 + g.furia * 0.06, s * 0.16 * k + (prep * -0.55 + tajo * 0.75) * -g.mano, s * 0.05 * k + tiembla * 0.3);
  R("cabeza").rotation.set(-0.24 - enc * 0.5 + resp * 0.03 - prep * 0.1 + 0.05 * Math.sin(paso * 2) * k, tiembla * 2 + Math.sin(t * 0.47) * 0.12 - s * 0.1 * k, 0.16 * Math.sin(t * 0.31) + tic * 0.4 + tiembla); R("mandibula").rotation.x = 0.1 + 0.05 * resp + 0.4 * Math.max(prep, sube) + 0.65 * Math.max(tajo, echa) + tic * 0.2;
  for (const [L, m] of [["izq", 1], ["der", -1]] as const) {
    const ot = Math.sin(paso - 0.7) * m, mio = g.mano === m, P = mio ? prep : 0, T = mio ? tajo : 0, B = R(`brazo_${L}`), A = R(`antebrazo_${L}`), H = R(`mano_${L}`);
    B.rotation.set(-0.34 + ot * 0.3 * k + resp * 0.02 - enc * 0.35 - P * 2.25 - T * 1.15 - sube * (1.05 + 0.25 * m), T * -0.75 * m + sube * -0.25 * m, m * (0.13 + 0.02 * resp + P * 0.55 - T * 0.25 + sube * 0.2 + enc * 0.12));
    A.rotation.set(-0.3 - Math.max(0, ot) * 0.25 * k - P * 0.9 + T * 0.12 - sube * 0.75 + echa * 0.6 - enc * 0.5, 0, m * -0.05); H.rotation.set(0.12 + 0.06 * Math.sin(t * 1.9 + m) - P * 0.7 + T * 0.55 - sube * 0.5 + echa * 0.3, m * 0.35, 0);
    const f = paso + (m > 0 ? 0 : Math.PI), av = Math.sin(f), al = Math.max(0, Math.cos(f)); // (av: adelante/atrás; al: levanta el pie al pasar)
    R(`muslo_${L}`).rotation.set(-0.12 - av * 0.42 * k - al * 0.28 * k - enc * 0.95, 0, m * 0.035); R(`espinilla_${L}`).rotation.x = 0.2 + al * 0.75 * k + enc * 1.5; R(`pie_${L}`).rotation.x = -0.08 + av * 0.3 * k - al * 0.2 * k - enc * 0.55;
  }
}
