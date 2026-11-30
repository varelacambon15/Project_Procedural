// Holgura de los dedos (91e): volumen sólido de lo que hay alrededor de una mano (el arma y, en su caso, la otra mano)
// con distancia firmada, para saber si un dedo lo atraviesa y buscarle un cierre que lo rodee. Solo geometría.
import * as THREE from "three";

export type Tri = readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];

/** Lado del vóxel y alcance de la distancia (m). */
const VOXEL = 0.0025;
const CAP = 0.03;

/** Rejilla de distancia firmada (negativa = dentro) en un cubo alrededor de `center`. Las mallas no tienen que ser
 *  cerradas del todo: lo que el aire de fuera no alcanza sin cruzar una pared cuenta como interior. */
export class GripSolid {
  private readonly n: number;
  private readonly d: Float32Array;
  private readonly o: THREE.Vector3;
  constructor(center: THREE.Vector3, half: number, tris: readonly Tri[], lazy = false) {
    const n = this.n = Math.ceil((half * 2) / VOXEL) + 1;
    this.o = center.clone().addScalar(-half);
    const wall = new Uint8Array(n * n * n);
    this.d = new Float32Array(n * n * n).fill(CAP);
    this.work = this.build(tris, half, wall);
    if (!lazy) while (!this.work.next().done);
  }
  /** Pasos que faltan para tener la rejilla (con `lazy`). */
  work: Generator<void, void>;
  private *build(tris: readonly Tri[], half: number, wall: Uint8Array): Generator<void, void> {
    const n = this.n, d = this.d, ox = this.o.x, oy = this.o.y, oz = this.o.z, hi = half * 2;
    let done = 0;
    for (const [a, b, c] of tris) {
      if (++done % 1500 === 0) yield;
      if (Math.max(a.x, b.x, c.x) < ox || Math.max(a.y, b.y, c.y) < oy || Math.max(a.z, b.z, c.z) < oz) continue;
      if (Math.min(a.x, b.x, c.x) > ox + hi || Math.min(a.y, b.y, c.y) > oy + hi || Math.min(a.z, b.z, c.z) > oz + hi) continue;
      const m = Math.min(400, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / (VOXEL * 0.7))));
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) {
        const u = i / m, v = j / m, w = 1 - u - v;
        const x = Math.round((a.x * w + b.x * u + c.x * v - ox) / VOXEL), y = Math.round((a.y * w + b.y * u + c.y * v - oy) / VOXEL), z = Math.round((a.z * w + b.z * u + c.z * v - oz) / VOXEL);
        if (x >= 0 && y >= 0 && z >= 0 && x < n && y < n && z < n) wall[(x * n + y) * n + z] = 1;
      }
    }
    // Aire de fuera: inundación desde las esquinas del cubo (en las caras puede haber un corte del arma) sin cruzar paredes
    const out = new Uint8Array(n * n * n), stack: number[] = [];
    const push = (i: number) => { if (!out[i] && !wall[i]) { out[i] = 1; stack.push(i); } };
    for (const x of [0, n - 1]) for (const y of [0, n - 1]) for (const z of [0, n - 1]) push((x * n + y) * n + z);
    while (stack.length) {
      const i = stack.pop()!, z = i % n, y = ((i - z) / n) % n, x = Math.floor(i / (n * n));
      if (x > 0) push(i - n * n); if (x < n - 1) push(i + n * n);
      if (y > 0) push(i - n); if (y < n - 1) push(i + n);
      if (z > 0) push(i - 1); if (z < n - 1) push(i + 1);
    }
    yield;
    // Distancia por barrido (chaflán 3D) desde las paredes
    for (let i = 0; i < d.length; i++) if (wall[i]) d[i] = 0;
    const nb: [number, number, number, number][] = [];
    for (let x = -1; x <= 0; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (x < 0 || y < 0 || (y === 0 && z < 0)) if (x < 0 || y <= 0) nb.push([x, y, z, Math.hypot(x, y, z) * VOXEL]);
    }
    for (const s of [1, -1]) {
      for (let k = 0; k < n; k++) { if (k % 16 === 0) yield; for (let l = 0; l < n; l++) for (let q = 0; q < n; q++) {
        const x = s > 0 ? k : n - 1 - k, y = s > 0 ? l : n - 1 - l, z = s > 0 ? q : n - 1 - q, i = (x * n + y) * n + z;
        let best = d[i];
        if (best === 0) continue;
        for (const [dx, dy, dz, w] of nb) {
          const X = x + dx * s, Y = y + dy * s, Z = z + dz * s;
          if (X < 0 || Y < 0 || Z < 0 || X >= n || Y >= n || Z >= n) continue;
          const v = d[(X * n + Y) * n + Z] + w;
          if (v < best) best = v;
        }
        d[i] = best;
      } }
    }
    for (let i = 0; i < d.length; i++) if (!out[i] && !wall[i]) d[i] = -d[i];
  }
  /** Distancia firmada (m); fuera del cubo, lejos. */
  dist(x: number, y: number, z: number): number {
    const n = this.n, X = Math.round((x - this.o.x) / VOXEL), Y = Math.round((y - this.o.y) / VOXEL), Z = Math.round((z - this.o.z) / VOXEL);
    return X < 0 || Y < 0 || Z < 0 || X >= n || Y >= n || Z >= n ? CAP : this.d[(X * n + Y) * n + Z];
  }
}

/** Triángulos de un objeto (con piel si la tiene) pasados por `to`. */
export function objectTris(root: THREE.Object3D, to: THREE.Matrix4, keep?: (p: THREE.Vector3) => boolean): Tri[] {
  const out: Tri[] = [];
  root.traverse((o) => {
    const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return;
    const pos = m.geometry.attributes.position, idx = m.geometry.index; if (!pos) return;
    const mat = to.clone().multiply(m.matrixWorld);
    const v = Array.from({ length: pos.count }, (_, i) => m.getVertexPosition(i, new THREE.Vector3()).applyMatrix4(mat));
    for (let t = 0, n = idx ? idx.count : pos.count; t + 2 < n; t += 3) {
      const tri = [0, 1, 2].map((k) => v[idx ? idx.getX(t + k) : t + k]) as unknown as Tri;
      if (!keep || keep(tri[0])) out.push(tri);
    }
  });
  return out;
}

/** Postura candidata de un dedo: sus ángulos y las muestras de su eje (x, y, z seguidos). */
export interface ChainPose { ang: number[]; pts: number[] }
/** Dedo por resolver: candidatas, ángulos deseados, radio, peso del apoyo de las yemas y del cambio de ángulos;
 *  `bias`: coste extra de la punta (el pulgar, del lado que toca). */
export interface ChainJob { poses: ChainPose[]; want: readonly number[]; radius: number; contact: number; /** Separación (mm) a partir de la cual deja de contar. */ reach?: number; stray: number; /** Parecido con el dedo anterior (los dedos se mueven en familia). */ follow?: number; bias?: (x: number, y: number, z: number) => number }

/** Coste de una postura movida por `m` (elementos de una Matrix4 rígida): hundirse pesa mucho más que separarse o
 *  cambiar de ángulo (mm). */
export function poseCost(s: GripSolid, j: ChainJob, p: ChainPose, m: readonly number[], limit = Infinity, prev?: ChainPose): number {
  let c = 0;
  for (let k = 0; k < p.ang.length; k++) { const e = p.ang[k] - j.want[k]; c += e * e * j.stray; }
  if (prev && j.follow) for (let k = 0; k < 3; k++) { const e = p.ang[k] - prev.ang[k]; c += e * e * j.follow; }
  const n = p.pts.length / 3;
  // (de la punta a la base: lo que más se hunde suele ser la punta y descarta antes)
  for (let i = n - 1; i >= 0 && c < limit; i--) {
    const X = p.pts[i * 3], Y = p.pts[i * 3 + 1], Z = p.pts[i * 3 + 2];
    const x = m[0] * X + m[4] * Y + m[8] * Z + m[12], y = m[1] * X + m[5] * Y + m[9] * Z + m[13], z = m[2] * X + m[6] * Y + m[10] * Z + m[14];
    const g = (s.dist(x, y, z) - j.radius) * 1000;
    if (g < 0) c += g * g * 0.6 + (g < -j.radius * 1000 ? 40 : 0);
    else if (i * 2 >= n) c += Math.min(g, j.reach ?? 14) * j.contact;
    if (i === n - 1 && j.bias) c += j.bias(x, y, z);
  }
  return c;
}

/** La mejor postura de cada dedo para un mismo movimiento de la mano. */
export function bestPoses(s: GripSolid, jobs: readonly ChainJob[], m: readonly number[], limit = Infinity, skip = 1): { cost: number; pick: ChainPose[] } {
  let cost = 0; const pick: ChainPose[] = [];
  for (const j of jobs) {
    let best = limit - cost, at: ChainPose | null = null;
    const prev = pick[pick.length - 1], st = j.poses.length > 1 ? skip : 1;
    for (let q = 0; q < j.poses.length; q += st) { const p = j.poses[q], c = poseCost(s, j, p, m, best, prev); if (c < best) { best = c; at = p; } }
    if (!at) return { cost: Infinity, pick };
    cost += best; pick.push(at);
  }
  return { cost, pick };
}
