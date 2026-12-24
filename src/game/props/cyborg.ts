// Cyborgs a medio montar para los tanques del laboratorio. Son los soldados del juego a mitad de fabricación: las placas,
// el casco y los brazos salen de sus mismos modelos (cortados por donde falta), con su mismo acabado (enemydetail.ts); lo
// demás es el cuerpo que llevan dentro: piel pálida cosida, ojos cerrados, fibra a la vista en las juntas y tubos.
// Pies en y = 0, 1,85 m, mirando a +Z. Dos mallas por cuerpo (chapa y carne) y sin luces reales.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { humanoidModelNow, loadHumanoidModel, type HumanoidShape } from "../enemymodels";
import { VertexPbrMaterial, mergeByVertexPbr } from "../vcmerge";

type V = [number, number, number];
/** Altura de la tapa del tanque respecto a los pies: ahí acaban cables y barras. */
export const CABLE_TOP = 2.5;
const v3 = (p: V) => new THREE.Vector3(...p), mix = (a: V, b: V, t: number): V => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], add = (a: V, x: number, y: number, z: number): V => [a[0] + x, a[1] + y, a[2] + z];
const rnd = (n: number) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- Materiales ----------
const std = (color: number, roughness: number, metalness: number, emissive = 0, k = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive, emissiveIntensity: k });
const METAL = { steel: std(0x8b9298, 0.34, 0.85), dark: std(0x2b3035, 0.45, 0.7), rubber: std(0x121416, 0.7, 0), copper: std(0x8a5430, 0.4, 0.8), rust: std(0x5c3a28, 0.75, 0.4), red: std(0x2a0604, 0.4, 0, 0xff3018, 2.4), amber: std(0x2a1804, 0.4, 0, 0xffb030, 2.2), core: std(0x04261a, 0.4, 0, 0x7dffb8, 1.7) } as const;
type Metal = keyof typeof METAL;
const MEAT = 0x4a2f2c, MEAT2 = 0x5c403a, DEEP = 0x1e1615, SKIN = 0x6f6c66, PALE = 0x7d7d74, CLOTH = 0x17191c, GUM = 0x5b4a48, BRUISE = 0x5f5257;

let armorMat: VertexPbrMaterial | null = null, fleshMat: THREE.MeshStandardMaterial | null = null;
/** Carne mojada: manchas, venas, poros y relieve por píxel (ruido en la posición), sin texturas ni triángulos de más. */
function flesh(): THREE.MeshStandardMaterial {
  if (fleshMat) return fleshMat;
  fleshMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0, side: THREE.DoubleSide }); fleshMat.name = "cyborg_carne"; fleshMat.userData.shared = fleshMat.userData.dressed = true;
  fleshMat.onBeforeCompile = (h) => {
    h.vertexShader = h.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vFl;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvFl = position;");
    h.fragmentShader = h.fragmentShader.replace("#include <common>", `#include <common>
      varying vec3 vFl; float flH, flW;
      float fh(vec3 p) { p = fract(p * vec3(0.1031, 0.1130, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
      float fn(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(fh(i), fh(i + vec3(1,0,0)), f.x), mix(fh(i + vec3(0,1,0)), fh(i + vec3(1,1,0)), f.x), f.y), mix(mix(fh(i + vec3(0,0,1)), fh(i + vec3(1,0,1)), f.x), mix(fh(i + vec3(0,1,1)), fh(i + vec3(1,1,1)), f.x), f.y), f.z); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
      { vec3 q = vFl + 40.0; float a = fn(q * 17.0), b = fn(q * 58.0), c = fn(q * 190.0), w = fn(q * 9.0 + 7.0);
        float vein = smoothstep(0.075, 0.0, abs(fn(q * 26.0 + a * 1.6) - 0.5)) * smoothstep(0.42, 0.62, w); // (venas hinchadas a manchas)
        float raw = smoothstep(0.55, 0.75, fn(q * 12.0 + 3.0));
        diffuseColor.rgb *= 0.74 + 0.34 * a + 0.16 * b; diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.02, 0.66, 0.6), raw * 0.18); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.2, 0.17, 0.1), smoothstep(0.62, 0.8, fn(q * 31.0 + 11.0)) * 0.12); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.1, 0.075, 0.1), vein * 0.34);
        flH = a * 0.004 + b * 0.0016 + c * 0.0009 + vein * 0.0014; flW = b; }`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = clamp(0.24 + flW * 0.5, 0.2, 0.8);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1) * faceDirection; vec3 gr = sign(det) * (dFdx(flH) * r1 + dFdy(flH) * r2); normal = normalize(abs(det) * normal - gr * smoothstep(9.0, 3.0, vViewPosition.z)); }`);
  };
  return fleshMat;
}
const armor = () => { if (!armorMat) { armorMat = new VertexPbrMaterial(); armorMat.detail = true; armorMat.wearK.value = 0.62; armorMat.userData.shared = armorMat.userData.dressed = true; } return armorMat; };

// ---------- Geometría ----------
/** Suaviza la costura de una superficie cerrada (la primera columna de vértices y la última son la misma). */
function weld(g: THREE.BufferGeometry, seg: number, rows: number) { const N = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(); for (let i = 0; i < rows; i++) { const p = i * (seg + 1), q = p + seg; a.fromBufferAttribute(N, p).add(b.fromBufferAttribute(N, q)).normalize(); N.setXYZ(p, a.x, a.y, a.z); N.setXYZ(q, a.x, a.y, a.z); } }
/** Recorta una malla (en triángulos sueltos) y se queda con el lado de `n` hacia el que apunta la normal del plano. */
export function clipGeometry(g: THREE.BufferGeometry, planes: readonly THREE.Plane[]): THREE.BufferGeometry {
  const src = g.index ? g.toNonIndexed() : g, P = src.attributes.position, N = src.attributes.normal, pos: number[] = [], nor: number[] = [];
  type W = { p: THREE.Vector3; n: THREE.Vector3 };
  for (let t = 0; t < P.count; t += 3) {
    let poly: W[] = [0, 1, 2].map((k) => ({ p: new THREE.Vector3().fromBufferAttribute(P, t + k), n: new THREE.Vector3().fromBufferAttribute(N, t + k) }));
    for (const pl of planes) {
      const out: W[] = [];
      for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length], da = pl.distanceToPoint(a.p), db = pl.distanceToPoint(b.p); if (da >= 0) out.push(a); if (da >= 0 !== db >= 0) { const k = da / (da - db); out.push({ p: a.p.clone().lerp(b.p, k), n: a.n.clone().lerp(b.n, k).normalize() }); } }
      poly = out; if (poly.length < 3) break;
    }
    for (let i = 1; i + 1 < poly.length; i++) for (const w of [poly[0], poly[i], poly[i + 1]]) { pos.push(w.p.x, w.p.y, w.p.z); nor.push(w.n.x, w.n.y, w.n.z); }
  }
  const o = new THREE.BufferGeometry(); o.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); o.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); return o;
}
const cut = (nx: number, ny: number, nz: number, at: V) => new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(nx, ny, nz).normalize(), v3(at));

interface TubeOpts { seg?: number; steps?: number }
class Build {
  readonly meat: THREE.BufferGeometry[] = []; readonly metal = new Map<Metal, THREE.BufferGeometry[]>();
  /** Transformación de lo que se añade (cabeza ladeada). */ at = new THREE.Matrix4();
  private put(geo: THREE.BufferGeometry, c: number | Metal) {
    const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== "position" && k !== "normal") g.deleteAttribute(k); g.applyMatrix4(this.at);
    if (typeof c === "string") { (this.metal.get(c) ?? this.metal.set(c, []).get(c)!).push(g); return; }
    const n = g.attributes.position.count, k = new THREE.Color(c), col = new Float32Array(n * 3); for (let i = 0; i < n; i++) { col[i * 3] = k.r; col[i * 3 + 1] = k.g; col[i * 3 + 2] = k.b; }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3)); this.meat.push(g);
  }
  /** Tubo de grosor variable: músculos, tendones, dedos, tripas y cables. */
  tube(c: number | Metal, pts: V[], radii: number | number[], { seg, steps = (pts.length - 1) * 3 }: TubeOpts = {}) {
    const R = typeof radii === "number" ? [radii, radii] : radii, top = Math.max(...R); seg = seg ? Math.max(3, Math.round(seg * 0.8)) : top < 0.007 ? 3 : top < 0.016 ? 5 : top < 0.03 ? 6 : 9; steps = Math.max(pts.length - 1, Math.ceil(steps * 0.66));
    const curve = new THREE.CatmullRomCurve3(pts.map(v3)), g = new THREE.TubeGeometry(curve, steps, 1, seg, false), P = g.attributes.position, o = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps, x = t * (R.length - 1), k = Math.min(R.length - 2, Math.floor(x)), f = x - k, e = f * f * (3 - 2 * f), r = R[k] * (1 - e) + R[k + 1] * e; curve.getPointAt(t, o);
      for (let j = 0; j <= seg; j++) { const q = i * (seg + 1) + j; v.fromBufferAttribute(P, q).sub(o).multiplyScalar(r).add(o); P.setXYZ(q, v.x, v.y, v.z); }
    }
    g.computeVertexNormals(); weld(g, seg, steps + 1); this.put(g, c);
  }
  ball(c: number | Metal, [x, y, z]: V, rx: number, ry = rx, rz = rx, seg = 10) { const q = Math.max(rx, ry, rz); if (q < 0.013) seg = 5; else if (q < 0.024) seg = Math.min(seg, 8); this.put(new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.65))).scale(rx, ry, rz).translate(x, y, z), c); }
  /** Bola deformada: vísceras, bultos y sesos. */
  lump(c: number, [x, y, z]: V, rx: number, ry: number, rz: number, amp: number, f: number, seg = 14) { const g = new THREE.SphereGeometry(1, seg, Math.max(4, Math.round(seg * 0.65))), P = g.attributes.position; for (let i = 0; i < P.count; i++) { const a = P.getX(i), b = P.getY(i), d = P.getZ(i), k = 1 + amp * Math.sin(a * f + x * 90) * Math.sin(b * f * 1.2 + 1) * Math.cos(d * f * 0.9 + y * 50); P.setXYZ(i, a * k * rx + x, b * k * ry + y, d * k * rz + z); } g.computeVertexNormals(); this.put(g, c); }
  box(c: number | Metal, [x, y, z]: V, w: number, h: number, d: number, rx = 0, ry = 0, rz = 0) { this.put(new THREE.BoxGeometry(w, h, d).applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz))).translate(x, y, z), c); }
  /** Cilindro entre dos puntos (émbolos, tornillos, ejes). */
  rod(c: number | Metal, a: V, b: V, r: number, r2 = r, seg = r < 0.007 ? 4 : r < 0.02 ? 7 : 12) { const A = v3(a), d = v3(b).sub(A), l = d.length(); this.put(new THREE.CylinderGeometry(r2, r, l, seg, 1, r < 0.005).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), c); }
  ring(c: number | Metal, p: V, r: number, t: number, n: V = [0, 1, 0], seg = 16, k = 6) { this.put(new THREE.TorusGeometry(r, t, r < 0.015 ? 3 : Math.min(k, r < 0.05 ? 4 : 5), r < 0.015 ? 7 : r < 0.05 ? Math.min(seg, 10) : seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), v3(n).normalize())).translate(...p), c); }
  /** Superficie por filas de puntos (piel estirada, tórax, cráneo), con grumos. */
  sheet(c: number | Metal, rows: V[][], lumpy = 0, closed = false) {
    const m = rows[0].length, pos: number[] = [], idx: number[] = []; for (const r of rows) for (const [x, y, z] of r) { const k = lumpy * (Math.sin(x * 61 + y * 37) * Math.cos(z * 53 - y * 71)); pos.push(x + k, y + k * 0.4, z + k); }
    for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j, b = a + m; idx.push(a, a + 1, b, b, a + 1, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); if (closed) weld(g, m - 1, rows.length); this.put(g, c);
  }
  /** Anillos elípticos [y, rx, rz, z] entre dos ángulos (0 = delante, +90° = su izquierda). */
  loft(c: number, rows: readonly (readonly [number, number, number, number])[], seg = 20, a0 = 0, a1 = Math.PI * 2, k = 1, lumpy = 0.0025) { this.sheet(c, rows.map(([y, rx, rz, z]) => Array.from({ length: seg + 1 }, (_, j): V => { const a = a0 + (a1 - a0) * j / seg; return [Math.sin(a) * rx * k, y, Math.cos(a) * rz * k + z]; })), lumpy, a1 - a0 > 6.2); }
  /** Haz de fibras de un punto a otro, abierto como un abanico y abultado en medio. */
  strands(a0: V, a1: V, b0: V, b1: V, n: number, r: number, bulge: V = [0, 0, 0], colors: readonly number[] = [MEAT, MEAT2, MEAT]) {
    for (let i = 0; i < n; i++) { const t = n < 2 ? 0.5 : i / (n - 1), a = mix(a0, a1, t), b = mix(b0, b1, t), j = (rnd(i * 3.1 + a[1] * 9 + a[0] * 5) - 0.5) * r; const w = 0.85 + 0.35 * rnd(i + b[1] * 7);
      const m = add(mix(a, b, 0.5), bulge[0] + j, bulge[1], bulge[2] + j); this.tube(colors[i % colors.length], [a, m, b], [r * 0.45, r * w, r * w, r * 0.4], { seg: 5, steps: 4 }); }
  }
  /** Costura: puntadas o grapas cruzadas a lo largo de una línea. */
  stitch(path: V[], n: number, w: number, dir: V, c: number | Metal = "steel", out: V = [0, 0, 0.004]) { const cv = new THREE.CatmullRomCurve3(path.map(v3)); for (let i = 0; i < n; i++) { const p = cv.getPoint((i + 0.5) / n), k = 0.75 + 0.5 * rnd(i * 5.7 + p.y * 11), s = (rnd(i + 3) - 0.5) * 0.35, a: V = [p.x - dir[0] * w * k, p.y - dir[1] * w * k - s * w, p.z - dir[2] * w * k], b: V = [p.x + dir[0] * w * k, p.y + dir[1] * w * k + s * w, p.z + dir[2] * w * k]; this.tube(c, [a, add([p.x, p.y, p.z], out[0] * 1.6, out[1] * 1.6, out[2] * 1.6), b], 0.0024, { seg: 4, steps: 3 }); } }
  /** Tubo que entra en la carne: labio hinchado, anillo de sujeción y el tubo hasta su destino. */
  port(p: V, n: V, r: number, to: V[], c: Metal = "rubber") { this.ring(GUM, p, r * 1.7, r * 0.75, n, 10, 5); this.ring("steel", add(p, n[0] * r * 0.8, n[1] * r * 0.8, n[2] * r * 0.8), r * 1.2, r * 0.28, n, 8, 3); this.tube(c, [add(p, -n[0] * r, -n[1] * r, -n[2] * r), add(p, n[0] * r * 4, n[1] * r * 4, n[2] * r * 4), ...to], r, { seg: 7, steps: 3 + to.length * 4 }); }
}

// ---------- Anatomía ----------
const TORSO = [[0.9, 0.055, 0.05, 0], [0.935, 0.125, 0.09, -0.004], [1.0, 0.145, 0.098, -0.008], [1.07, 0.128, 0.088, 0], [1.14, 0.118, 0.082, 0.002], [1.22, 0.13, 0.09, 0.002], [1.31, 0.155, 0.104, 0], [1.39, 0.17, 0.106, -0.004], [1.45, 0.16, 0.088, -0.012], [1.495, 0.1, 0.066, -0.016], [1.54, 0.055, 0.05, -0.014], [1.6, 0.046, 0.048, -0.006]] as const;
/** Cara en reposo: piel lisa, ojos cerrados y boca apenas marcada. `sides` = mitades que se ven; `cap` = altura a la que empieza la tapa metálica del cráneo. */
function face(b: Build, sides: readonly number[], cap = 9, mouth = true) {
  const all = sides.length > 1, a0 = all ? 0 : sides[0] < 0 ? Math.PI : 0, a1 = all ? Math.PI * 2 : a0 + Math.PI, seg = all ? 26 : 14, rows = ([[1.606, 0.012, 0.014, 0.05], [1.612, 0.032, 0.034, 0.04], [1.628, 0.046, 0.054, 0.027], [1.65, 0.054, 0.066, 0.016], [1.68, 0.059, 0.072, 0.009], [1.705, 0.064, 0.075, 0.005], [1.728, 0.066, 0.075, 0.001], [1.75, 0.07, 0.085, -0.002], [1.785, 0.074, 0.093, -0.005], [1.82, 0.066, 0.084, -0.008], [1.845, 0.045, 0.058, -0.01], [1.858, 0.002, 0.002, -0.01]] as [number, number, number, number][]).filter((q) => q[0] <= cap);
  b.loft(PALE, rows, seg, a0, a1, 1, 0.0008);
  b.tube(PALE, [[0, 1.748, 0.08], [0, 1.72, 0.091], [0, 1.697, 0.097], [0, 1.688, 0.084]], [0.0075, 0.009, 0.0125, 0.008], { seg: 8, steps: 8 });
  for (const s of sides) {
    b.ball(PALE, [s * 0.0105, 1.694, 0.085], 0.0075, 0.007, 0.0095, 7); b.tube(PALE, [[s * 0.008, 1.755, 0.082], [s * 0.032, 1.76, 0.078], [s * 0.054, 1.748, 0.058]], [0.006, 0.0085, 0.005], { seg: 7, steps: 7 }); // aleta y ceja
    b.ball(BRUISE, [s * 0.0305, 1.731, 0.061], 0.0185, 0.0115, 0.0125, 12); b.ball(SKIN, [s * 0.0305, 1.7325, 0.0615], 0.017, 0.0105, 0.0135, 12); b.tube(DEEP, [[s * 0.015, 1.7285, 0.0725], [s * 0.03, 1.7255, 0.0755], [s * 0.046, 1.7285, 0.066]], 0.0014, { seg: 4, steps: 7 }); // párpado cerrado
    b.tube(PALE, [[s * 0.024, 1.708, 0.074], [s * 0.047, 1.706, 0.056], [s * 0.062, 1.712, 0.026]], [0.006, 0.0095, 0.005], { seg: 7, steps: 7 }); b.lump(PALE, [s * 0.069, 1.715, -0.008], 0.0085, 0.028, 0.016, 0.12, 5, 9); // pómulo y oreja
    if (mouth) { b.tube(DEEP, [[0, 1.6565, 0.0835], [s * 0.014, 1.6555, 0.081], [s * 0.026, 1.6535, 0.073]], 0.0016, { seg: 4, steps: 6 }); for (const [y, k] of [[1.6605, 0.0036], [1.651, 0.0044]] as const) b.tube(GUM, [[0, y, 0.0815], [s * 0.013, y - 0.001, 0.079], [s * 0.025, 1.654, 0.0715]], [k, k, k * 0.4], { seg: 5, steps: 6 }); }
  }
}
/** Tapa metálica atornillada donde iría el cráneo, con sus electrodos hasta la tapa del tanque. */
function skullCap(b: Build) {
  for (const [y, h, q] of [[1.79, 0.022, 0.0], [1.812, 0.022, 0.004], [1.833, 0.02, 0.016]] as const) b.rod(q === 0.004 ? "dark" : "steel", [0, y - h / 2, -0.006], [0, y + h / 2, -0.006], 0.083 - q, 0.081 - q * 1.6, 18); b.ring("dark", [0, 1.779, -0.006], 0.082, 0.0048, [0, 1, 0], 22, 5);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + 0.3, x = Math.sin(a) * 0.046, z = -0.006 + Math.cos(a) * 0.046; b.rod("dark", [x, 1.84, z], [x, 1.86, z], 0.008); b.tube(i % 2 ? "copper" : "rubber", [[x, 1.855, z], [x * 1.5, 1.98, z * 1.4 - 0.03], [x * 1.9, 2.2, -0.08], [x * 1.5, CABLE_TOP, -0.05]], 0.0042, { seg: 4, steps: 9 }); }
}
/** Mascarilla de respiración: cubre boca y nariz, con dos tubos a los hombros. */
function mask(b: Build) { b.tube("dark", [[0, 1.7, 0.085], [0, 1.665, 0.092], [0, 1.628, 0.078]], [0.02, 0.034, 0.024], { seg: 12, steps: 8 }); b.ring("steel", [0, 1.662, 0.118], 0.0185, 0.0045, [0, -0.1, 1], 14, 5); for (const s of [-1, 1]) { b.rod("steel", [s * 0.022, 1.655, 0.095], [s * 0.05, 1.648, 0.098], 0.0135); b.tube("rubber", [[s * 0.048, 1.648, 0.098], [s * 0.095, 1.62, 0.09], [s * 0.13, 1.7, 0.02], [s * 0.14, 2.05, -0.05], [s * 0.1, CABLE_TOP, -0.03]], 0.0105, { seg: 7, steps: 18 }); b.tube("rubber", [[s * 0.03, 1.678, 0.084], [s * 0.066, 1.69, 0.035], [s * 0.066, 1.7, -0.05]], 0.0045, { seg: 4, steps: 7 }); } }
/** Cuello de piel con sus tendones y un catéter a cada lado visto. */
function neck(b: Build, sides: readonly number[]) {
  b.tube(PALE, [[0, 1.45, -0.02], [0, 1.52, -0.014], [0, 1.58, -0.006], [0, 1.655, 0.004]], [0.066, 0.05, 0.047, 0.05], { seg: 16, steps: 8 }); b.ball(PALE, [0, 1.565, 0.038], 0.011, 0.014, 0.01, 8);
  for (const s of sides) { b.tube(PALE, [[s * 0.05, 1.665, -0.018], [s * 0.034, 1.57, 0.022], [s * 0.012, 1.475, 0.042]], [0.008, 0.011, 0.007], { seg: 7, steps: 8 }); b.port([s * 0.04, 1.545, 0.024], [s * 0.7, 0.1, 0.7], 0.0062, [[s * 0.1, 1.51, 0.11], [s * 0.2, 1.62, 0.12], [s * 0.24, 2, 0.02], [s * 0.18, CABLE_TOP, 0]]); }
}
/** Tórax de piel por los lados pedidos, con pectorales y vientre marcados; `open` deja el frente sin cerrar. */
function torso(b: Build, sides: readonly number[], open = 0) {
  const all = sides.length > 1; b.loft(PALE, TORSO.slice(0, 11), all ? 32 : 17, all ? open : sides[0] < 0 ? Math.PI * 0.98 : -Math.PI * 0.02, all ? Math.PI * 2 - open : sides[0] < 0 ? Math.PI * 2.02 : Math.PI * 1.02, 1, 0.0012);
  for (const s of sides) {
    b.tube(PALE, [[s * 0.03, 1.462, 0.056], [s * 0.1, 1.468, 0.036], [s * 0.19, 1.458, 0.0]], [0.007, 0.0085, 0.008], { seg: 6, steps: 6 }); // clavícula
    if (!open) { // placa del pecho atornillada a la piel, y rejilla de conectores en el vientre
      const P = (a: number, y: number, k: number): V => { const i = TORSO.findIndex((q) => q[0] > y), A = TORSO[i - 1], B = TORSO[i], t = (y - A[0]) / (B[0] - A[0]); return [s * Math.sin(a) * (A[1] + (B[1] - A[1]) * t + k), y, Math.cos(a) * (A[2] + (B[2] - A[2]) * t + k) + A[3]]; };
      const g = [1.435, 1.4, 1.34, 1.3].map((y, i) => Array.from({ length: 7 }, (_, j) => P(0.1 + (i === 3 ? 0.75 : 0.95) * j / 6, y, i % 3 ? 0.012 : 0.003))); b.sheet("dark", s < 0 ? g : g.map((q) => q.reverse())); for (const [a, y] of [[0.17, 1.415], [0.97, 1.415], [0.17, 1.318], [0.8, 1.318], [0.55, 1.37]] as const) b.rod("steel", P(a, y, 0.004), P(a, y, 0.018), a === 0.55 ? 0.014 : 0.0062); b.tube("copper", [P(0.55, 1.37, 0.017), P(0.75, 1.3, 0.022), P(0.95, 1.22, 0.01)], 0.0045, { steps: 7 });
      for (let k = 0; k < 4; k++) { const y = 1.235 - k * 0.045; b.rod("steel", P(0.28, y, -0.003), P(0.28, y, 0.008), 0.0095); b.rod("dark", P(0.28, y, 0.006), P(0.28, y, 0.012), 0.006); }
    }
    for (let k = 0; k < 4; k++) b.tube(PALE, [[s * 0.118, 1.29 - k * 0.032, -0.03], [s * (0.139 - k * 0.004), 1.28 - k * 0.032, 0.02], [s * 0.1, 1.262 - k * 0.032, 0.066]], [0.003, 0.0075, 0.003], { seg: 6, steps: 7 }); // costillas bajo la piel
  }
}
/** Columna, costillar de metal y núcleo que se ven por el pecho abierto. */
function cage(b: Build, sides: readonly number[]) {
  b.loft(DEEP, TORSO.slice(1, 10), 16, 0.6, Math.PI * 2 - 0.6, 0.9, 0.001);
  for (let i = 0; i < 10; i++) { const y = 0.95 + i * 0.056, z = -0.045 - Math.sin(i / 9 * 3.1) * 0.012; b.box(i % 2 ? "steel" : "dark", [0, y, z], 0.05, 0.04, 0.044); b.rod("copper", [-0.032, y, z + 0.01], [0.032, y, z + 0.01], 0.0055); }
  for (const s of sides) for (let k = 0; k < 6; k++) { const y = 1.44 - k * 0.05, rx = [0.105, 0.125, 0.132, 0.13, 0.12, 0.106][k], rz = [0.06, 0.08, 0.088, 0.088, 0.082, 0.072][k]; b.tube(k % 3 === 1 ? "dark" : "steel", [[s * 0.02, y, -0.05], [s * rx * 0.8, y - 0.006, -rz * 0.62], [s * rx, y - 0.018, 0], [s * rx * 0.8, y - 0.03, rz * 0.7], [s * 0.055, y - 0.034, rz * 0.98]], [0.006, 0.0085, 0.0085, 0.008, 0.007], { seg: 7, steps: 14 }); b.ball("dark", [s * 0.055, y - 0.034, rz * 0.98], 0.0105, 0.0105, 0.0105, 7); }
}
/** Núcleo, bombas y mangueras ordenadas donde irían los órganos. */
function organs(b: Build) {
  b.rod("core", [0, 1.3, 0.03], [0, 1.385, 0.03], 0.026, 0.026, 14); for (const y of [1.296, 1.342, 1.389]) b.ring("dark", [0, y, 0.03], 0.029, 0.0062, [0, 1, 0], 16, 5); for (const s of [-1, 1]) { b.rod("dark", [s * 0.034, 1.29, 0.03], [s * 0.034, 1.395, 0.03], 0.0045); b.rod("steel", [s * 0.06, 1.18, 0.015], [s * 0.06, 1.25, 0.015], 0.024, 0.024, 12); b.rod("dark", [s * 0.06, 1.17, 0.015], [s * 0.06, 1.186, 0.015], 0.028); b.tube("rubber", [[s * 0.06, 1.25, 0.015], [s * 0.058, 1.285, 0.035], [s * 0.03, 1.29, 0.045]], 0.0085, { seg: 7, steps: 7 }); }
  for (let i = 0; i < 6; i++) { const x = -0.055 + i * 0.022; b.tube(i % 3 === 1 ? "copper" : "rubber", [[x * 0.6, 1.285, 0.02], [x * 0.9, 1.22, 0.052 + (i % 2) * 0.01], [x * 1.1, 1.12, 0.048], [x, 1.02, 0.035], [x * 0.7, 0.95, 0.01]], i % 3 === 1 ? 0.0042 : 0.0072, { steps: 14 }); } b.box("dark", [0, 1.08, 0.058], 0.12, 0.016, 0.014); b.box("steel", [0, 1.215, 0.05], 0.07, 0.02, 0.014);
}
const WR = (s: number): V => [s * 0.27, 0.905, 0.055];
/** Miembro de piel entre dos puntos, con un músculo marcado y una vena. */
function limb(b: Build, p: V, q: V, r0: number, r1: number, r2: number) {
  b.tube(PALE, [p, mix(p, q, 0.33), mix(p, q, 0.66), q], [r0 * 0.8, r1, r1 * 0.9, r2], { seg: 14, steps: 10 }); const d = v3(q).sub(v3(p)).normalize(), u = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(), k = (t: number, r: number, x: number): V => { const m = mix(p, q, t); return [m[0] + u.x * r + x, m[1] + u.y * r, m[2] + u.z * r]; };
  b.tube(PALE, [k(0.08, r0 * 0.4, 0), k(0.36, r1 * 0.42, 0), k(0.75, r2 * 0.5, 0)], [r1 * 0.4, r1 * 0.68, r1 * 0.3], { seg: 10, steps: 8 });
}
/** Tramo sin piel: fibra oscura en haces alrededor de un eje de metal. */
function fibres(b: Build, p: V, q: V, r0: number, r1: number, r2: number, n = 9) {
  const d = v3(q).sub(v3(p)).normalize(), u = new THREE.Vector3(0, 0, 1).addScaledVector(d, -d.z).normalize(), w = d.clone().cross(u), at = (t: number, a: number, r: number): V => { const m = mix(p, q, t); return [m[0] + (u.x * Math.cos(a) + w.x * Math.sin(a)) * r, m[1] + (u.y * Math.cos(a) + w.y * Math.sin(a)) * r, m[2] + (u.z * Math.cos(a) + w.z * Math.sin(a)) * r]; };
  b.rod("steel", p, q, r2 * 0.42); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, tw = 0.3, th = (r1 * 3.1) / n; b.tube([MEAT, MEAT2, DEEP][i % 3], [at(0, a, r0 * 0.62), at(0.3, a + tw * 0.4, r1 * 0.8), at(0.62, a + tw * 0.8, r1 * 0.7), at(1, a + tw, r2 * 0.62)], [th * 0.5, th, th * 0.95, th * 0.45], { seg: 6, steps: 8 }); }
}
/** Mano relajada de piel. */
function palm(b: Build, s: number, [x, y, z]: V) {
  b.lump(PALE, [x, y - 0.045, z + 0.004], 0.018, 0.048, 0.04, 0.08, 4, 11);
  for (let f = 0; f < 4; f++) { const fz = z + 0.034 - f * 0.022, l = [0.075, 0.088, 0.082, 0.064][f], a: V = [x, y - 0.078, fz], c: V = [x + s * 0.01, y - 0.082 - l * 0.5, fz + 0.007], e: V = [x - s * 0.01, y - 0.082 - l, fz + 0.017]; b.tube(PALE, [a, c, e], [0.0105, 0.0092, 0.0092, 0.006], { seg: 7, steps: 6 }); b.ball(SKIN, e, 0.0068, 0.0085, 0.0068, 6); }
  b.tube(PALE, [[x, y - 0.025, z + 0.036], [x - s * 0.014, y - 0.065, z + 0.064], [x - s * 0.02, y - 0.105, z + 0.066]], [0.013, 0.0105, 0.0068], { seg: 7, steps: 6 });
}
/** Fijador: anillos y varillas roscadas que clavan un miembro que no es suyo. */
function fixator(b: Build, p: V, q: V, r: number) { const n = v3(q).sub(v3(p)).normalize().toArray() as V; for (const t of [0, 0.5, 1]) b.ring("steel", mix(p, q, t), r, 0.0052, n, 14, 4); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.6, o: V = [Math.cos(a) * r, 0, Math.sin(a) * r]; b.rod("dark", add(p, ...o), add(q, ...o), 0.0042); for (const t of [0, 1]) { const c = mix(p, q, t); b.rod("steel", add(c, o[0] * 1.35, o[1], o[2] * 1.35), add(c, o[0] * 0.2, o[1], o[2] * 0.2), 0.003, 0.003, 4); b.ball(GUM, add(c, o[0] * 0.62, 0, o[2] * 0.62), 0.007, 0.006, 0.007, 6); } } }
/** Encaje metálico donde irá el miembro que falta, con los conectores a la vista. */
function socket(b: Build, p: V, d: V, r: number, n: number) { const e = (k: number): V => add(p, d[0] * k, d[1] * k, d[2] * k); b.rod("dark", e(-0.03), e(0.012), r * 1.04, r, 16); b.ring("steel", e(0.012), r * 0.93, r * 0.12, d, 18, 5); b.rod("steel", e(0), e(0.05), r * 0.42, r * 0.36, 12); b.ball("dark", e(0.055), r * 0.4, r * 0.4, r * 0.4, 10); const u = new THREE.Vector3(0, 0, 1), w = v3(d).normalize().cross(u).normalize(); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * r * 0.68, z = Math.sin(a) * r * 0.68, o = (k: number, f = 1): V => add(e(k), w.x * x * f, w.y * x * f, (w.z * x + z) * f); b.rod("copper", o(0.005), o(0.026), 0.0072); if (i % 2) b.tube("rubber", [o(0.024), o(0.05, 1.12), add(o(0.075, 0.95), 0, -0.03, 0)], 0.0042, { steps: 6 }); } }
/** Arnés que lo sostiene por la espalda, con sus barras y tubos hasta la tapa. */
function rig(b: Build) {
  b.ring("dark", [0, 1.24, -0.03], 0.36, 0.0085, [0, 1, 0], 28, 5); for (const s of [-1, 1]) { b.rod("steel", [s * 0.35, 1.24, -0.05], [s * 0.135, 1.3, -0.085], 0.011); b.box("dark", [s * 0.13, 1.3, -0.1], 0.05, 0.1, 0.03, 0, s * 0.4); b.rod("steel", [s * 0.36, 1.24, -0.04], [s * 0.36, CABLE_TOP, -0.04], 0.011); b.box("dark", [s * 0.36, 1.24, -0.03], 0.034, 0.06, 0.05); }
  for (const [x, y] of [[-0.045, 1.42], [0.045, 1.36], [-0.03, 1.24], [0.03, 1.1]] as const) b.port([x, y, -0.115], [0, 0.1, -1], 0.0125, [[x * 2.4, y + 0.16, -0.29], [x * 4.6, 2.05, -0.26], [x * 3, CABLE_TOP, -0.1]]);
}
// ---------- Montajes ----------
interface Tint { suit: number; dark: number; vest: number; accent: number; visor: number }
interface Recipe { base: HumanoidShape; tint: Tint; /** Nodo del soldado → cortes que se le aplican (sin cortes, entero) y desplazamiento. */ keep: Record<string, { cuts?: THREE.Plane[]; move?: V; turn?: V; at?: V }>; body(b: Build): void }
const RECIPES: Recipe[] = [
  // 0 · Soldado de élite cerrado a medias: media cara y medio pecho sin tapar, y un brazo que no es suyo
  { base: "soldado_comandante", tint: { suit: 0x2c2e33, dark: 0x101114, vest: 0x4b4d52, accent: 0x74653a, visor: 0xffcc33 },
    keep: { pelvis: {}, mov_torso: { cuts: [cut(1, 0.22, 0.1, [0.004, 1.25, 0])] }, pieza_peto_ligero: { cuts: [cut(1, 0.22, 0.1, [0.018, 1.25, 0])] }, pieza_hombreras: { cuts: [cut(1, 0, 0, [0.02, 1.4, 0])] }, mov_cabeza: { cuts: [cut(1, 0.12, 0, [0.004, 1.7, 0])] }, pieza_casco_comando: { cuts: [cut(1, 0.12, 0, [0.008, 1.7, 0]), cut(0, -1, 0, [0, 1.868, 0])] }, mov_brazo_izq: {}, mov_antebrazo_izq: {}, mov_antebrazo_der: { cuts: [cut(0, -1, 0, [0, 1.1, 0])], move: [-0.012, -0.075, 0.03], turn: [-0.25, 0.5, -0.12], at: [-0.28, 1.1, 0] }, mov_muslo_izq: {}, mov_espinilla_izq: {}, mov_espinilla_der: { cuts: [cut(0, -1, 0, [0, 0.47, 0])] } },
    body(b) {
      torso(b, [-1]); neck(b, [-1]); face(b, [-1]);
      limb(b, [-0.204, 1.45, -0.004], [-0.268, 1.15, 0.006], 0.05, 0.053, 0.037); b.ball(PALE, [-0.197, 1.405, -0.003], 0.058, 0.07, 0.056, 16); fixator(b, [-0.27, 1.15, 0.006], [-0.288, 1.02, 0.028], 0.066); fibres(b, [-0.268, 1.16, 0.006], [-0.286, 1.04, 0.025], 0.036, 0.034, 0.03, 8);
      limb(b, [-0.088, 0.95, 0], [-0.113, 0.54, 0.026], 0.074, 0.08, 0.05); fixator(b, [-0.112, 0.55, 0.026], [-0.12, 0.42, 0.02], 0.08); fibres(b, [-0.112, 0.56, 0.026], [-0.118, 0.44, 0.022], 0.05, 0.047, 0.042, 9); b.rod("dark", [-0.165, 0.9, 0.05], [-0.175, 0.66, 0.06], 0.017); b.rod("steel", [-0.175, 0.68, 0.06], [-0.17, 0.44, 0.05], 0.009);
      b.stitch([[-0.012, 1.45, 0.08], [-0.05, 1.41, 0.108], [-0.11, 1.4, 0.094], [-0.155, 1.43, 0.05]], 11, 0.0085, [0.3, 1, 0], "dark", [0, 0, 0.005]); b.tube(BRUISE, [[-0.012, 1.45, 0.08], [-0.05, 1.41, 0.107], [-0.11, 1.4, 0.093], [-0.155, 1.43, 0.049]], 0.0032, { seg: 5, steps: 12 }); b.stitch([[-0.04, 1.835, 0.055], [-0.05, 1.8, 0.068], [-0.056, 1.765, 0.066]], 6, 0.0075, [1, 0.2, 0], "dark", [0, 0, 0.004]);
      b.port([-0.11, 1.12, 0.066], [-0.5, 0, 0.85], 0.011, [[-0.24, 1.05, 0.22], [-0.33, 1.3, 0.16], [-0.32, 2, 0.02], [-0.24, CABLE_TOP, 0]]); b.port([-0.105, 0.78, 0.085], [-0.2, 0, 1], 0.0085, [[-0.16, 0.7, 0.24], [-0.3, 0.95, 0.2], [-0.36, 1.24, 0.06]], "copper"); rig(b);
    } },
  // 1 · Pecho abierto: costillar de metal y núcleo a la vista, respirador, tapa en el cráneo y sin piernas
  { base: "soldado_francotirador", tint: { suit: 0x3c4753, dark: 0x171c22, vest: 0x57646f, accent: 0x5e8494, visor: 0x6ad8ff },
    keep: { mov_torso: { cuts: [cut(0, 0, -1, [0, 1.2, -0.03])] }, mov_brazo_izq: {}, mov_antebrazo_der: {} },
    body(b) {
      torso(b, [-1, 1], 0.72); cage(b, [-1, 1]); organs(b); neck(b, [-1, 1]); face(b, [-1, 1], 1.785, false); mask(b); skullCap(b); b.loft(CLOTH, [[0.86, 0.06, 0.07, 0], [0.9, 0.152, 0.092, 0], [0.96, 0.15, 0.1, -0.004], [1.005, 0.149, 0.102, -0.008]], 24, 0, Math.PI * 2, 1, 0.0006); for (const s of [-1, 1]) b.tube(CLOTH, [[s * 0.08, 0.95, 0], [s * 0.088, 0.83, 0.008]], 0.082, { seg: 18, steps: 4 }); b.ring("dark", [0, 1.0, -0.008], 0.128, 0.007, [0, 1, 0], 22, 5);
      for (const s of [-1, 1]) { const E: V[] = TORSO.slice(1, 9).map(([y, rx, rz, z]): V => [s * Math.sin(0.72) * rx, y, Math.cos(0.72) * rz + z]); b.tube("dark", E, 0.0075, { seg: 6, steps: 18 }); for (let k = 0; k < 6; k++) { const q = E[k + 1]; b.rod("steel", add(q, 0, 0, 0.002), add(q, s * 0.002, 0, 0.013), 0.0065); } } // marco atornillado en el borde
      limb(b, [-0.204, 1.45, -0.004], [-0.262, 1.185, -0.01], 0.05, 0.053, 0.04); b.ball(PALE, [-0.197, 1.405, -0.003], 0.058, 0.07, 0.056, 16); fixator(b, [-0.262, 1.2, -0.01], [-0.268, 1.09, 0.0], 0.063); fibres(b, [-0.262, 1.2, -0.01], [-0.268, 1.1, -0.002], 0.036, 0.034, 0.03, 8);
      limb(b, [0.268, 1.17, 0], WR(1), 0.037, 0.042, 0.026); palm(b, 1, WR(1)); b.ring("steel", [0.268, 1.165, 0], 0.041, 0.007, [0.1, 1, -0.1], 18, 5); b.stitch([[0.26, 1.12, 0.045], [0.268, 1.03, 0.066], [0.27, 0.95, 0.075]], 8, 0.0075, [1, 0, 0], "dark", [0, 0, 0.004]);
      for (const s of [-1, 1]) { limb(b, [s * 0.082, 0.95, 0], [s * 0.098, 0.71, 0.014], 0.072, 0.076, 0.066); socket(b, [s * 0.1, 0.7, 0.016], [0, -1, 0], 0.068, 8); }
      b.port([0.1, 1.05, 0.07], [0.5, -0.1, 0.8], 0.011, [[0.2, 0.92, 0.23], [0.31, 1.05, 0.2], [0.33, 1.6, 0.06], [0.24, CABLE_TOP, 0]]); rig(b);
    } },
  // 2 · Le están poniendo el casco: baja sobre la cara con los cables ya enchufados; falta un brazo
  { base: "soldado_pesado", tint: { suit: 0x3a3534, dark: 0x141212, vest: 0x5a3a34, accent: 0x84442e, visor: 0xff5a2a },
    keep: { pelvis: {}, mov_torso: { cuts: [cut(0, -1, 0.35, [0, 1.17, 0])] }, pieza_peto_pesado: { cuts: [cut(0.75, 1, 0.1, [0.02, 1.33, 0])] }, pieza_hombreras: { cuts: [cut(1, 0, 0, [0.03, 1.4, 0])] }, pieza_casco_pesado: { cuts: [cut(0, 0, 1, [0, 1.7, 0.0])], move: [0.015, 0.2, 0.1], turn: [-0.95, 0.12, 0.1], at: [0, 1.75, 0.06] }, mov_brazo_izq: { cuts: [cut(0, 1, 0, [0, 1.27, 0])] }, mov_muslo_der: {}, mov_espinilla_der: {}, mov_muslo_izq: { cuts: [cut(0, 1, 0, [0, 0.74, 0])] } },
    body(b) {
      torso(b, [-1, 1]); neck(b, [-1, 1]); face(b, [-1, 1], 9, false); b.ball(PALE, [0.2, 1.4, -0.004], 0.05, 0.056, 0.05, 12);
      fibres(b, [0.262, 1.29, -0.01], [0.272, 1.17, -0.004], 0.044, 0.044, 0.036, 9); limb(b, [0.272, 1.175, -0.004], WR(1), 0.038, 0.043, 0.026); palm(b, 1, WR(1)); b.ring("steel", [0.272, 1.175, -0.004], 0.041, 0.006, [0, 1, 0], 16, 5);
      socket(b, [-0.186, 1.415, 0], [-0.92, -0.38, 0], 0.052, 7); b.port([-0.13, 1.445, 0.05], [-0.5, 0.5, 0.6], 0.0095, [[-0.28, 1.6, 0.12], [-0.3, 2, 0.05], [-0.2, CABLE_TOP, 0]]);
      limb(b, [0.1, 0.78, 0.005], [0.115, 0.5, 0.03], 0.07, 0.072, 0.047); limb(b, [0.115, 0.5, 0.03], [0.118, 0.1, -0.02], 0.045, 0.05, 0.028); b.ball(PALE, [0.115, 0.505, 0.052], 0.034, 0.038, 0.024, 11); b.tube(PALE, [[0.118, 0.12, -0.03], [0.118, 0.05, 0.02], [0.122, 0.028, 0.12], [0.124, 0.022, 0.16]], [0.028, 0.034, 0.03, 0.013], { seg: 11, steps: 9 }); fixator(b, [0.108, 0.74, 0.01], [0.112, 0.6, 0.02], 0.086);
      // El casco baja sobre la cara guiado por dos barras, con los cables ya enchufados a las sienes, y el tubo del aire en la boca
      for (const s of [-1, 1]) { for (let k = 0; k < 4; k++) b.tube(k % 2 ? "copper" : "rubber", [[s * (0.03 + k * 0.011), 1.8 - k * 0.018, 0.08 - k * 0.013], [s * (0.055 + k * 0.014), 1.84 - k * 0.012, 0.13 - k * 0.01], [s * (0.035 + k * 0.011), 1.91, 0.11]], k % 2 ? 0.0034 : 0.0048, { steps: 7 }); b.rod("steel", [s * 0.076, 1.75, 0.0], [s * 0.1, 1.9, 0.07], 0.0062); b.rod("dark", [s * 0.066, 1.75, 0], [s * 0.084, 1.75, 0], 0.0125); }
      b.rod("steel", [0, 1.655, 0.074], [0, 1.652, 0.094], 0.0225, 0.019); b.tube("rubber", [[0, 1.653, 0.088], [0.01, 1.64, 0.16], [-0.12, 1.6, 0.25], [-0.29, 1.8, 0.15], [-0.26, CABLE_TOP, 0]], 0.0125, { seg: 8, steps: 20 });
      b.stitch([[-0.02, 1.32, 0.103], [-0.024, 1.24, 0.1], [-0.03, 1.14, 0.094]], 9, 0.0085, [1, 0, 0], "dark", [0, 0, 0.005]); b.port([-0.085, 1.14, 0.07], [-0.4, 0, 0.9], 0.0105, [[-0.14, 1.02, 0.22], [-0.3, 1.1, 0.18], [-0.36, 1.24, 0.04]]); rig(b);
    } },
];
const NODE = /^(mov_|pieza_|pelvis)/;
/** Posición y normales en coma flotante: los GLB comprimidos traen las normales en bytes y no se funden con las piezas hechas aquí (fallaba la carga entera del nivel). */
function enFloat(g: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const k of ["position", "normal"]) { const a = g.attributes[k]; if (!a || a.array instanceof Float32Array) continue; const o = new Float32Array(a.count * 3); for (let i = 0; i < a.count; i++) { o[i * 3] = a.getX(i); o[i * 3 + 1] = a.getY(i); o[i * 3 + 2] = a.getZ(i); } g.setAttribute(k, new THREE.BufferAttribute(o, 3)); }
  return g;
}
/** Piezas del soldado que conserva la receta, cortadas y pintadas, en el espacio de la figura. */
function soldierParts(r: Recipe, root: THREE.Object3D): THREE.Mesh[] {
  root.updateMatrixWorld(true); const out: THREE.Mesh[] = [], C: Record<string, number> = { mat_traje: r.tint.suit, mat_oscuro: r.tint.dark, mat_chaleco: r.tint.vest, mat_acento: r.tint.accent }, mats = new Map<string, THREE.MeshStandardMaterial>();
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh) return; let n: THREE.Object3D | null = m; while (n && !(NODE.test(n.name) && !(n as THREE.Mesh).isMesh || n.name in r.keep)) n = n.parent; const k = n && r.keep[n.name.replace(/_\d+$/, "")] || (n ? r.keep[n.name] : null); if (!k) return;
    const src = m.material as THREE.MeshStandardMaterial, name = src.name; let mat = mats.get(name); if (!mat) { mat = src.clone(); mat.name = name; if (C[name] !== undefined) mat.color.setHex(C[name]); if (name === "mat_visor") { mat.color.setHex(r.tint.visor).multiplyScalar(0.2); mat.emissive.setHex(r.tint.visor); mat.emissiveIntensity = 1.5; } mats.set(name, mat); }
    let g = enFloat(m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld); if (k.cuts) g = clipGeometry(g, k.cuts);
    if (k.at) { const T = new THREE.Matrix4().makeTranslation(...add(k.at, ...(k.move ?? [0, 0, 0]))).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...(k.turn ?? [0, 0, 0])))).multiply(new THREE.Matrix4().makeTranslation(-k.at[0], -k.at[1], -k.at[2])); g.applyMatrix4(T); }
    if (g.attributes.position.count) out.push(new THREE.Mesh(g, mat));
  });
  return out;
}
/** Solo para las pruebas: el montaje `i` hecho con ese modelo de soldado. */
export const montaje = (i: number, soldado: THREE.Object3D) => make(i, soldado);
interface Made { armor: THREE.BufferGeometry; at: THREE.Vector3; meat: THREE.BufferGeometry }
const made = new Map<number, Made>(), plain = new Map<number, Made>();
/** Las dos geometrías del montaje `i` (se hacen una vez y se comparten entre partidas). `soldier` null = aún sin su modelo. */
function make(i: number, soldier: THREE.Object3D | null): Made {
  const store = soldier ? made : plain, old = store.get(i); if (old) return old; const r = RECIPES[i], b = new Build(); r.body(b);
  const box = new THREE.Group(); for (const [k, l] of b.metal) box.add(new THREE.Mesh(mergeGeometries(l)!, METAL[k])); if (soldier) for (const m of soldierParts(r, soldier)) box.add(m);
  const f = mergeByVertexPbr([...box.children] as THREE.Mesh[], armor(), (m) => m.emissiveIntensity > 1 && m.emissive.getHex() !== 0, true)!, meat = mergeGeometries(b.meat)!; for (const g of b.meat) g.dispose(); for (const l of b.metal.values()) for (const g of l) g.dispose();
  f.geometry.userData.shared = meat.userData.shared = true; const out: Made = { armor: f.geometry, at: f.position.clone(), meat }; store.set(i, out); return out;
}
/** Figura del montaje `i` (0 a 2). Si el modelo del soldado aún se está cargando, sale el cuerpo y las placas llegan después. */
export function cyborg(i: number): THREE.Group {
  const n = ((i % RECIPES.length) + RECIPES.length) % RECIPES.length, g = new THREE.Group(), a = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), armor()), m = new THREE.Mesh<THREE.BufferGeometry, THREE.Material>(new THREE.BufferGeometry(), flesh()); g.name = "cyborg"; g.add(a, m);
  const set = (q: Made) => { a.geometry = q.armor; a.position.copy(q.at); m.geometry = q.meat; }, base = RECIPES[n].base, now = made.get(n) ? null : humanoidModelNow(base);
  set(make(n, made.get(n) ? new THREE.Group() : now?.root ?? null)); if (!made.get(n)) void loadHumanoidModel(base).then((q) => { if (q) set(make(n, q.root)); });
  for (const o of [a, m]) { o.userData.noMerge = o.userData.noHit = true; o.castShadow = false; o.receiveShadow = true; } return g;
}
