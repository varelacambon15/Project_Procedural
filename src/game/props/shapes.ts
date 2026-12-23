// Formas del atrezo: de las piezas del catálogo a geometría. Cada caja lleva chaflán (los cantos cogen luz), los cantos van
// aclarados como metal gastado y lo que está cerca del suelo, sucio (color por vértice). Todo sale ya fundido por material:
// un objeto son tantas mallas como materiales usa, no como piezas tiene.
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { projectUV } from "../surfmaps";
import type { PropPart, PropRole } from "./catalog";

/** Calidad Baja (móvil): cajas sin chaflán y cilindros y tubos con menos lados. Lo pone mesh.ts según los ajustes. */
export const propShape = { low: false };
const WORN = 1.45, FLAT = 1;
/** Geometría sin índice a partir de triángulos sueltos: posición, normal plana y tono por vértice. */
function fromTris(tris: number[][], tone: number[]): THREE.BufferGeometry {
  const pos = new Float32Array(tris.length * 9), nor = new Float32Array(tris.length * 9), col = new Float32Array(tris.length * 9);
  tris.forEach((t, i) => {
    const ax = t[3] - t[0], ay = t[4] - t[1], az = t[5] - t[2], bx = t[6] - t[0], by = t[7] - t[1], bz = t[8] - t[2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx, l = Math.hypot(nx, ny, nz) || 1;
    for (let k = 0; k < 3; k++) { nor.set([nx / l, ny / l, nz / l], i * 9 + k * 3); col.fill(tone[i], i * 9 + k * 3, i * 9 + k * 3 + 3); }
    pos.set(t, i * 9);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return g;
}

/** Caja con chaflán `c` (44 triángulos; 12 si `c` = 0). `taper` < 1 estrecha la cara de arriba. */
export function chamferBox(w: number, h: number, d: number, c: number, taper = 1): THREE.BufferGeometry {
  const H = [w / 2, h / 2, d / 2], tris: number[][] = [], tone: number[] = [];
  const k = (y: number) => (y > 0 ? taper : 1);
  // Vértice de la esquina (sx, sy, sz) que pertenece a la cara del eje `a`: en ese eje llega al borde y en los otros se mete `c`
  const V = (s: number[], a: number) => { const p = [0, 1, 2].map((i) => s[i] * (H[i] - (i === a ? 0 : c))); return [p[0] * k(p[1]), p[1], p[2] * k(p[1])]; };
  const quad = (p: number[], q: number[], r: number[], t: number[], out: number[], v: number) => {
    const n = [(q[1] - p[1]) * (r[2] - p[2]) - (q[2] - p[2]) * (r[1] - p[1]), (q[2] - p[2]) * (r[0] - p[0]) - (q[0] - p[0]) * (r[2] - p[2]), (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0])];
    const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0;
    const L = flip ? [p, t, r, q] : [p, q, r, t]; tris.push([...L[0], ...L[1], ...L[2]], [...L[0], ...L[2], ...L[3]]); tone.push(v, v);
  };
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const b = (a + 1) % 3, e = (a + 2) % 3, S = (x: number, y: number) => { const o = [0, 0, 0]; o[a] = s; o[b] = x; o[e] = y; return o; }, out = [0, 0, 0]; out[a] = s;
    quad(V(S(-1, -1), a), V(S(1, -1), a), V(S(1, 1), a), V(S(-1, 1), a), out, FLAT);
  }
  if (c > 0) {
    for (let a = 0; a < 3; a++) for (const sb of [-1, 1]) for (const se of [-1, 1]) { // arista paralela al eje `a`
      const b = (a + 1) % 3, e = (a + 2) % 3, S = (x: number) => { const o = [0, 0, 0]; o[a] = x; o[b] = sb; o[e] = se; return o; }, out = [0, 0, 0]; out[b] = sb; out[e] = se;
      quad(V(S(-1), b), V(S(1), b), V(S(1), e), V(S(-1), e), out, WORN);
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const s = [x, y, z], p = V(s, 0), q = V(s, 1), r = V(s, 2); tris.push(x * y * z > 0 ? [...p, ...q, ...r] : [...p, ...r, ...q]); tone.push(WORN);
    }
  }
  return fromTris(tris, tone);
}
/** Cascote: icosaedro deformado (20 triángulos). */
function chunk(w: number, h: number, d: number, seed: number): THREE.BufferGeometry {
  const g = new THREE.IcosahedronGeometry(0.5, 0), p = g.attributes.position as THREE.BufferAttribute, tris: number[][] = [], tone: number[] = [];
  const j = (x: number, y: number, z: number) => 0.8 + 0.42 * Math.abs((Math.sin(x * 91.7 + y * 37.3 + z * 53.9 + seed * 7.1) * 43758.5) % 1);
  for (let i = 0; i < p.count; i += 3) { const t: number[] = []; for (let k = 0; k < 3; k++) { const x = p.getX(i + k), y = p.getY(i + k), z = p.getZ(i + k), s = j(+x.toFixed(3), +y.toFixed(3), +z.toFixed(3)); t.push(x * s * w * 1.1, y * s * h * 1.1, z * s * d * 1.1); } tris.push(t); tone.push(0.85 + ((i / 3) % 4) * 0.1); }
  return fromTris(tris, tone);
}
/** Hoja: lámina curvada en tres tramos que nace en el origen y cae hacia +Z (doble cara en el material). */
function leaf(w: number, len: number, drop: number): THREE.BufferGeometry {
  const pts = [0, 0.35, 0.7, 1].map((t) => [t * len * (1 - drop * 0.25), len * (0.55 * t - drop * t * t), w * [0.25, 1, 0.75, 0.05][Math.round(t * 3)] / 2]), tris: number[][] = [], tone: number[] = [];
  for (let i = 0; i < 3; i++) { const [z0, y0, a] = pts[i], [z1, y1, b] = pts[i + 1]; tris.push([-a, y0, z0, a, y0, z0, b, y1, z1], [-a, y0, z0, b, y1, z1, -b, y1, z1]); tone.push(0.75 + i * 0.2, 0.85 + i * 0.2); }
  return fromTris(tris, tone);
}
const toned = (g: THREE.BufferGeometry, v = FLAT) => { g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(v), 3)); return g; };

function shapeOf(p: PropPart, tile: number): THREE.BufferGeometry {
  if (p.shape === "box") { const w = p.w ?? 1, h = p.h ?? 1, d = p.d ?? 1, mn = Math.min(w, h, d); return projectUV(chamferBox(w, h, d, propShape.low && mn < 0.4 ? 0 : p.c ?? (mn >= 0.045 ? Math.min(0.022, mn * 0.16) : 0), p.k), tile); }
  if (p.shape === "chunk") return projectUV(chunk(p.w ?? 1, p.h ?? 1, p.d ?? 1, p.x * 31 + p.z * 17), tile);
  if (p.shape === "leaf") return projectUV(leaf(p.w ?? 0.1, p.h ?? 0.4, p.k ?? 0.5), tile);
  if (p.shape === "tube") {
    const pts = p.pts!.map((q) => new THREE.Vector3(...q)), c = new THREE.CatmullRomCurve3(pts, false, "catmullrom", 0.35);
    return toned(projectUV(new THREE.TubeGeometry(c, propShape.low ? pts.length * 2 : p.seg ?? Math.max(4, pts.length * 3), p.r ?? 0.02, propShape.low ? 3 : (p.r ?? 0.02) > 0.03 ? 7 : 5), tile));
  }
  if (p.shape === "torus") return toned(projectUV(new THREE.TorusGeometry(p.r ?? 0.5, p.r2 ?? 0.05, propShape.low ? 3 : 5, propShape.low ? 9 : (p.r ?? 0.5) > 0.15 ? 16 : 10), tile), 1.1);
  const r = p.r ?? 0.2, full = p.seg ?? (r > 0.12 ? 16 : r > 0.045 ? 10 : 6), seg = propShape.low ? Math.max(4, Math.round(full * 0.6)) : full;
  return toned(projectUV(new THREE.CylinderGeometry(r * (p.k ?? 1), r, p.h ?? 1, seg, 1, !!p.open), tile));
}

/** Suciedad: lo que queda a menos de 35 cm del suelo y las caras que miran abajo, más oscuro. */
function grime(g: THREE.BufferGeometry) {
  const p = g.attributes.position, n = g.attributes.normal, c = g.attributes.color as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) { const k = (0.62 + 0.38 * Math.min(1, Math.max(0, p.getY(i)) / 0.35)) * (n.getY(i) < -0.6 ? 0.7 : 1); c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k); }
}

const q = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1);
/** Funde una lista de piezas en una geometría por material. `tileOf` = metros por repetición de textura de cada uno. */
export function partsByRole(parts: readonly PropPart[], tileOf: (r: PropRole) => number, dirt = true): Map<PropRole, THREE.BufferGeometry> {
  const lists = new Map<PropRole, THREE.BufferGeometry[]>();
  for (const p of parts) {
    let g = shapeOf(p, tileOf(p.role)); if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromEuler(eu.set(...(p.rot ?? [0, 0, 0]))), one));
    if (p.grp) g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...p.grp.at), q.setFromEuler(eu.set(...p.grp.rot)), one));
    (lists.get(p.role) ?? lists.set(p.role, []).get(p.role)!).push(g);
  }
  const out = new Map<PropRole, THREE.BufferGeometry>();
  for (const [role, l] of lists) { const m = mergeGeometries(l, false)!; if (dirt) grime(m); out.set(role, m); for (const g of l) g.dispose(); }
  return out;
}
