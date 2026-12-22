// Piezas propias de enemigos hechas por código: escudo del guardián y carcasa de la araña. Cada grupo de material se
// funde en una sola malla (pocas llamadas de dibujo) y todo cabe de sobra en el presupuesto (robots ≤ 3.500 triángulos).
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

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
