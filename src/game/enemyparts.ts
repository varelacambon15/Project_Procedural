// Piezas propias de enemigos hechas por código: escudo del guardián y carcasa de la araña. Cada grupo de material se
// funde en una sola malla (pocas llamadas de dibujo) y todo cabe de sobra en el presupuesto (robots ≤ 3.500 triángulos).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

import type { Mochila } from "./enemyvariant";
const at = (g: THREE.BufferGeometry, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
const box = (w: number, h: number, d: number, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => at(new THREE.BoxGeometry(w, h, d), x, y, z, rx, ry, rz).toNonIndexed();
const cyl = (r: number, h: number, x: number, y: number, z: number, rx = 0, rz = 0, n = 8) => at(new THREE.CylinderGeometry(r, r, h, n), x, y, z, rx, 0, rz).toNonIndexed();
const merge = (gs: THREE.BufferGeometry[]) => { const g = mergeGeometries(gs, false)!; for (const x of gs) x.dispose(); return g; };
/** Chapa recortada (contorno en X-Y) con bisel, centrada en z = 0. */
function plate(pts: [number, number][], depth: number, hole?: [number, number][]): THREE.BufferGeometry {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  if (hole) s.holes.push(new THREE.Path(hole.map(([x, y]) => new THREE.Vector2(x, y))));
  const g = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1, curveSegments: 1 });
  g.translate(0, 0, -depth / 2);
  // (UV en metros del contorno: la textura de metal no se estira)
  return g;
}

const frameMat = new THREE.MeshStandardMaterial({ name: "escudo_marco", color: 0x20252c, roughness: 0.5, metalness: 0.7 });
const glassMat = new THREE.MeshStandardMaterial({ name: "escudo_mirilla", color: 0x0a141c, roughness: 0.15, metalness: 0.2, emissive: 0x2a7ab0, emissiveIntensity: 0.35 });
const stripMat = () => new THREE.MeshStandardMaterial({ name: "escudo_luz", color: 0x220806, emissive: 0xff7a2a, emissiveIntensity: 1.4 });

/**
 * Escudo balístico (0,9 × 1,3 m, el mismo hueco que la placa de antes): placa central con esquinas cortadas y mirilla,
 * dos alas inclinadas hacia atrás, marco y nervios oscuros con remates, y una línea de luz. Todo lo macizo es zona
 * «shield» (las balas rebotan); mirilla y luz no cuentan como impacto.
 */
export function guardShield(paint: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const mesh = (geo: THREE.BufferGeometry, m: THREE.Material, solid: boolean) => { const o = new THREE.Mesh(geo, m); if (solid) { o.userData.zone = "shield"; o.castShadow = true; } else o.userData.noHit = true; g.add(o); return o; };
  const core = plate([[-0.27, -0.63], [0.27, -0.63], [0.3, -0.58], [0.3, 0.58], [0.23, 0.64], [-0.23, 0.64], [-0.3, 0.58], [-0.3, -0.58]], 0.05, [[-0.17, 0.33], [-0.17, 0.46], [0.17, 0.46], [0.17, 0.33]]);
  const wing = (s: number) => at(plate(s > 0 ? [[0, -0.56], [0.13, -0.42], [0.16, -0.1], [0.16, 0.36], [0, 0.56]] : [[0, 0.56], [-0.16, 0.36], [-0.16, -0.1], [-0.13, -0.42], [0, -0.56]], 0.04), s * 0.3, 0, -0.01, 0, s * 0.42, 0);
  mesh(merge([core, wing(1), wing(-1)]), paint, true);
  const f: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    f.push(box(0.05, 1.12, 0.05, s * 0.285, 0, 0.035)); // montantes
    f.push(box(0.03, 0.17, 0.05, s * 0.185, 0.395, 0.035)); // laterales de la mirilla
    for (const y of [-0.48, -0.12, 0.2, 0.52]) f.push(cyl(0.017, 0.02, s * 0.285, y, 0.066, Math.PI / 2)); // remates
    f.push(box(0.035, 0.42, 0.03, s * 0.12, -0.32, 0.04, 0, 0, s * 0.32)); // nervios en V
  }
  f.push(box(0.4, 0.035, 0.05, 0, 0.485, 0.035), box(0.4, 0.035, 0.05, 0, 0.305, 0.035)); // marco de la mirilla
  f.push(box(0.56, 0.06, 0.045, 0, -0.58, 0.035), box(0.56, 0.035, 0.035, 0, 0.12, 0.035)); // refuerzo inferior y travesaño
  f.push(box(0.05, 0.34, 0.05, 0, 0.0, -0.1), box(0.05, 0.05, 0.1, 0, 0.16, -0.06), box(0.05, 0.05, 0.1, 0, -0.16, -0.06)); // asa por detrás
  mesh(merge(f), frameMat, true);
  mesh(new THREE.BoxGeometry(0.36, 0.15, 0.012), glassMat, false);
  g.children[2].position.set(0, 0.395, 0);
  const strip = mesh(new THREE.BoxGeometry(0.44, 0.022, 0.012), stripMat(), false); strip.position.set(0, 0.12, 0.058);
  return g;
}

/**
 * Carcasa de la araña: sustituye a la cúpula lisa. Devuelve las geometrías por material (chapa, metal, oscuro y luz), ya
 * colocadas: abdomen facetado con placas solapadas y espina, tórax con hombros y rejillas de ventilación.
 */
export function spiderShell(): { plate: THREE.BufferGeometry; metal: THREE.BufferGeometry; dark: THREE.BufferGeometry; glow: THREE.BufferGeometry } {
  const bulb = (rx: number, ry: number, rz: number, y: number, z: number, t0: number, t1: number) => { const g = new THREE.SphereGeometry(1, 8, 4, 0, Math.PI * 2, t0, t1); g.scale(rx, ry, rz); g.translate(0, y, z); const n = g.toNonIndexed(); n.computeVertexNormals(); return n; };
  const plates = [bulb(0.33, 0.25, 0.27, 0.57, -0.06, 0, Math.PI * 0.42), bulb(0.29, 0.23, 0.25, 0.56, -0.27, 0, Math.PI * 0.42), bulb(0.21, 0.19, 0.2, 0.545, -0.46, 0, Math.PI * 0.42)];
  const dark = [bulb(0.29, 0.2, 0.42, 0.55, -0.2, Math.PI * 0.35, Math.PI * 0.62)];
  for (const s of [-1, 1]) for (let i = 0; i < 3; i++) dark.push(box(0.1, 0.014, 0.03, s * 0.1, 0.672, 0.12 + i * 0.05)); // rejillas
  const metal = [box(0.05, 0.05, 0.5, 0, 0.79, -0.16, -0.24), box(0.3, 0.16, 0.32, 0, 0.58, 0.2), box(0.16, 0.05, 0.12, 0, 0.67, 0.31, 0.35)];
  for (const s of [-1, 1]) metal.push(box(0.09, 0.13, 0.5, s * 0.19, 0.57, 0.04, 0, 0, s * 0.25), cyl(0.012, 0.26, s * 0.07, 0.74, 0.36, -0.7, s * 0.3, 5)); // hombros y antenas
  const glow = [box(0.012, 0.02, 0.3, -0.236, 0.62, 0.04), box(0.012, 0.02, 0.3, 0.236, 0.62, 0.04)];
  return { plate: merge(plates), metal: merge(metal), dark: merge(dark), glow: merge(glow) };
}

/**
 * Prisma facetado: contorno abierto `pts` (en −1..1, la cara que falta es la que queda contra el cuerpo) extruido entre
 * −1 y 1, con el contorno encogido en cada punta (`t0`, `t1`) hacia `c`. Cuesta 2·(n−1) + 2·(n−2) triángulos.
 */
function prism(pts: [number, number][], map: (a: number, b: number, l: number) => [number, number, number], t0: number, t1: number, c: [number, number]): THREE.BufferGeometry {
  const P: number[] = [], uv: number[] = [], end = (l: number, t: number) => pts.map(([a, b]) => map(c[0] + (a - c[0]) * t, c[1] + (b - c[1]) * t, l));
  const A = end(-1, t0), B = end(1, t1), n = pts.length;
  const tri = (a: number[], b: number[], d: number[]) => { P.push(...a, ...b, ...d); uv.push(0, 0, 1, 0, 1, 1); };
  for (let i = 0; i < n - 1; i++) { tri(A[i], B[i], B[i + 1]); tri(A[i], B[i + 1], A[i + 1]); }
  for (let i = 1; i < n - 1; i++) { tri(A[0], A[i], A[i + 1]); tri(B[0], B[i + 1], B[i]); }
  // (el mapa de ejes puede invertir el sentido: las caras miran siempre hacia fuera)
  let vol = 0; const m = map(c[0], c[1], 0);
  for (let i = 0; i < P.length; i += 9) { const q = (k: number) => P[i + k] - m[k % 3]; vol += q(0) * (q(4) * q(8) - q(5) * q(7)) - q(1) * (q(3) * q(8) - q(5) * q(6)) + q(2) * (q(3) * q(7) - q(4) * q(6)); }
  if (vol < 0) for (let i = 0; i < P.length; i += 9) for (let k = 0; k < 3; k++) { const s = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = s; }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}

/**
 * Prenda de un humanoide con forma propia y dentro de la misma caja `tam` ([frente, alto, lado], centrada): mochila de
 * cantos cortados, placa de pecho en cuña, hombrera curva, capucha, cresta, visera y antena. Los cuerpos ya rondan los
 * 3.930 triángulos de 4.000, así que cada una cuesta entre 7 y 18 (la caja lisa de antes, 12).
 */
export function gearGeometry(hueso: string, cara: string, tam: [number, number, number], mochila: Mochila = "caja"): THREE.BufferGeometry {
  const [x, y, z] = [tam[0] / 2, tam[1] / 2, tam[2] / 2], out = cara === "izq" ? -1 : 1, head = /cabeza/.test(hueso), arm = /brazo/.test(hueso);
  // Antena o varilla: tres caras que se afinan
  if (tam[0] <= 0.035 && tam[2] <= 0.035) return prism([[-1, -1], [1, -1], [0, 1], [-1, -1]], (a, b, l) => [a * x, l * y, b * z], 1, 0.35, [0, -0.3]);
  if (cara === "alto") {
    const s = /izq/.test(hueso) ? -1 : 1;
    // Hombrera: sube pegada al cuello, dobla y cae hacia fuera; más estrecha por detrás
    if (arm) return prism([[-1, -1], [-0.95, 0.35], [-0.35, 1], [0.45, 0.55], [1, -1]], (a, b, l) => [l * x, b * y, a * z * s], 0.86, 1, [0, -1]);
    // Cresta: aleta que nace baja delante y se afila arriba
    if (Math.min(tam[0], tam[2]) <= 0.07) { const longX = tam[0] >= tam[2]; return prism([[-1, -1], [-0.7, 0.75], [-0.25, 1], [0.95, -0.35], [1, -1]], (a, b, l) => { const w = l * (b > 0 ? 0.45 : 1); return longX ? [a * x, b * y, w * z] : [w * x, b * y, a * z]; }, 1, 1, [0, -1]); }
    // Capucha: bóveda que por detrás cae hasta la nuca, tapa las sienes y deja libre el visor
    return prism([[-1, -1], [-0.86, 0.3], [-0.4, 1], [0.4, 1], [0.86, 0.3], [1, -1]], (a, b, l) => [l * x, (b < -0.5 ? (l < 0 ? -2.8 : -1.9) : b) * y, a * z], 0.94, 0.8, [0, -1]);
  }
  if (cara === "der" || cara === "izq") {
    // Hombrera o brazalete: placa que abomba hacia fuera y se recoge por abajo
    return prism([[-1, 1], [0.35, 0.8], [1, 0.1], [0.7, -1], [-1, -1]], (a, b, l) => [l * x, b * y, a * z * out], 0.84, 1, [-1, 0]);
  }
  const f = cara === "atras" ? -1 : 1;
  // Visera o protector de cara: cuña que cae hacia delante
  if (head) return prism([[-1, 1], [0.55, 0.35], [1, -0.7], [-1, -1]], (a, b, l) => [a * x, b * y, l * z], 0.8, 0.8, [-1, 0]);
  // Mochila según el sitio, con las mismas caras que la de siempre: botella, petate atravesado, concha o bastidor
  if (cara === "atras" && mochila !== "caja" && /torso/.test(hueso)) {
    if (mochila === "tubo") return prism([[-1, 0.62], [0.2, 0.95], [1, 0.4], [1, -0.4], [0.2, -0.95], [-1, -0.62]], (a, b, l) => [-a * x, l * y, b * z * 0.86], 0.78, 0.55, [-0.2, 0]);
    if (mochila === "rollo") return prism([[-1, 0.7], [0.3, 1], [1, 0.45], [1, -0.45], [0.3, -1], [-1, -0.7]], (a, b, l) => [-a * x, b * y * 0.72 + y * 0.2, l * z], 0.82, 0.82, [-0.2, 0]);
    if (mochila === "concha") return prism([[-1, 1], [0.35, 0.7], [1, 0.2], [1, -0.2], [0.35, -0.7], [-1, -1]], (a, b, l) => [-a * x, l * y, b * z], 0.55, 0.96, [-1, 0]);
    return prism([[-1, 0.92], [0.9, 0.92], [1, 0.8], [1, -0.8], [0.9, -0.92], [-1, -0.92]], (a, b, l) => [-a * x, l * y, b * z], 1, 1, [-1, 0]);
  }
  // Mochila (atrás) o placa de pecho: cantos verticales cortados, y tapa y fondo más recogidos que el centro
  const cut = cara === "atras" ? 0.62 : 0.5;
  return prism([[-1, 1], [cut, 1], [1, 0.62], [1, -0.62], [cut, -1], [-1, -1]], (a, b, l) => [a * x * f, l * y, b * z], cara === "atras" ? 1 : 0.8, cara === "atras" ? 0.86 : 1, [-1, 0]);
}

/**
 * Peto balístico del soldado de placa (0,5 × 0,66 m): dos hojas en quilla con las esquinas matadas, gorguera que tapa el mentón, faldón
 * articulado, marco remachado y una franja de luz. Lo macizo es zona «shield». Origen en el centro del pecho, +Z al frente.
 */
export function chestPlate(paint: THREE.Material): THREE.Group {
  const g = new THREE.Group(), mesh = (geo: THREE.BufferGeometry, m: THREE.Material, solid: boolean) => { const o = new THREE.Mesh(geo, m); if (solid) { o.userData.zone = "shield"; o.castShadow = true; } else o.userData.noHit = true; g.add(o); return o; };
  const hoja = (s: number) => { const p: [number, number][] = [[0, -0.2], [0.2, -0.16], [0.25, -0.04], [0.25, 0.16], [0.17, 0.27], [0, 0.27]]; return at(plate(s > 0 ? p : p.map(([x, y]) => [-x, y] as [number, number]).reverse(), 0.035), 0, 0, 0, 0, s * 0.36, 0); };
  const gola = (s: number) => { const p: [number, number][] = [[0, 0], [0.12, 0.01], [0.15, 0.06], [0.1, 0.115], [0, 0.1]]; return at(plate(s > 0 ? p : p.map(([x, y]) => [-x, y] as [number, number]).reverse(), 0.026), 0, 0.27, 0.005, -0.12, s * 0.55, 0); };
  const falda = (s: number, i: number) => at(plate([[-0.085 + i * 0.008, -0.045], [0.085 - i * 0.008, -0.045], [0.095, 0.045], [-0.095, 0.045]], 0.026), s * 0.095, -0.245 - i * 0.082, 0.0 - i * 0.012, 0.08, s * 0.3, 0);
  mesh(merge([hoja(1), hoja(-1), gola(1), gola(-1), falda(1, 0), falda(-1, 0), falda(1, 1), falda(-1, 1)]), paint, true);
  const f: THREE.BufferGeometry[] = [box(0.035, 0.44, 0.05, 0, 0.03, 0.028), box(0.36, 0.03, 0.03, 0, -0.2, 0.012)];
  for (const s of [-1, 1]) { f.push(box(0.03, 0.2, 0.05, s * 0.232, 0.06, -0.075, 0, s * 0.36, 0), box(0.15, 0.022, 0.03, s * 0.1, 0.2, -0.012, 0, s * 0.36, 0), box(0.14, 0.02, 0.03, s * 0.1, -0.1, -0.012, 0, s * 0.36, 0), box(0.045, 0.05, 0.2, s * 0.2, 0.24, -0.15, -0.25, 0, 0)); // cantoneras, nervios y tirantes
    for (const [x, y] of [[0.06, 0.24], [0.17, 0.2], [0.21, -0.02], [0.06, -0.15], [0.17, -0.13]]) f.push(cyl(0.012, 0.016, s * x, y, 0.024 - Math.abs(x) * 0.376, Math.PI / 2)); }
  mesh(merge(f), frameMat, true);
  const l = [1, -1].map((s) => box(0.12, 0.014, 0.012, s * 0.095, 0.05, -0.006, 0, s * 0.36, 0)); mesh(merge(l), stripMat(), false); return g;
}
