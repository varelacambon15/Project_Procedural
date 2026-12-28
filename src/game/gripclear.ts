// Holgura de los dedos (91e): volumen sólido de lo que hay alrededor de una mano (el arma y, en su caso, la otra mano)
// con distancia firmada, para saber si un dedo lo atraviesa y buscarle un cierre que lo rodee. Solo geometría.
// (92b) El barrido recorre solo una banda de ±3 cm alrededor de las paredes (más lejos la distancia ya vale `CAP`) y
// todos los pasos del generador son cortos (≤ ~3 ms) para que el presupuesto por fotograma de `gun.ts` se respete.
import * as THREE from "three";

export type Tri = readonly [THREE.Vector3, THREE.Vector3, THREE.Vector3];

/** Lado del vóxel y alcance de la distancia (m). */
const VOXEL = 0.0025;
/** Recíproco del lado del vóxel (mismo valor al bit que `1 / VOXEL`). */
const INV = 1 / VOXEL;
const CAP = 0.03;
/** Radio (celdas) de la banda que se barre. A 12 celdas en Chebyshev la distancia ya es ≥ `CAP` (clavada), así que lo
 *  que quede más lejos de una pared no cambia y no hace falta recorrerlo. */
const BAND = Math.ceil(CAP / VOXEL) - 1;
/** Valor del borde de la rejilla ampliada: no aporta nada a un vecino (equivale a «fuera de la rejilla»). */
const BIG = 1e9;
/** Grano de los `yield`: triángulos, muestras del voxelizado, líneas de la máscara de banda, celdas e inundación. */
const Y_TRIS = 400, Y_ROWS = 4096, Y_SAMPLES = 8192, Y_LINES = 256, Y_SLABS = 4, Y_CELLS = 2048, Y_POPS = 4096;

/** Rejilla de distancia firmada (negativa = dentro) en un cubo alrededor de `center`. Las mallas no tienen que ser
 *  cerradas del todo: lo que el aire de fuera no alcanza sin cruzar una pared cuenta como interior. */
export class GripSolid {
  private readonly n: number;
  /** Lado de la rejilla con un borde de relleno: el barrido no comprueba límites. */
  private readonly p: number;
  private readonly d: Float32Array;
  private readonly o: THREE.Vector3;
  /** Celdas de la banda (índices de la rejilla ampliada) en orden creciente. */
  private band = new Int32Array(0);
  /** Los 13 vecinos del chaflán, ya desplazados en los dos sentidos y ordenados por peso (para cortar en cuanto no
   *  pueden mejorar). */
  private readonly offF = new Int32Array(13);
  private readonly offB = new Int32Array(13);
  private readonly wts = new Float32Array(13);
  constructor(center: THREE.Vector3, half: number, tris: readonly Tri[], lazy = false) {
    const n = this.n = Math.ceil((half * 2) / VOXEL) + 1, p = this.p = n + 2;
    this.o = center.clone().addScalar(-half);
    this.d = new Float32Array(p * p * p).fill(CAP);
    // (borde: `BIG` en lugar de `CAP` para que un vecino que se sale no reduzca nada; antes era una comprobación por vecino)
    for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) {
      this.d[a * p + b] = BIG; this.d[((p - 1) * p + a) * p + b] = BIG; // x = 0 y x = p−1
      this.d[(a * p) * p + b] = BIG; this.d[(a * p + p - 1) * p + b] = BIG; // y = 0 e y = p−1
      this.d[(a * p + b) * p] = BIG; this.d[(a * p + b) * p + p - 1] = BIG; // z = 0 y z = p−1
    }
    // (los 13 vecinos del chaflán de siempre, con índices y pesos precalculados y sin arrays en el bucle)
    const nb: [number, number][] = [];
    for (let x = -1; x <= 0; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) {
      if (x < 0 || y < 0 || (y === 0 && z < 0)) if (x < 0 || y <= 0) {
        const o = (x * p + y) * p + z;
        nb.push([o, Math.hypot(x, y, z) * VOXEL]);
      }
    }
    nb.sort((a, b) => a[1] - b[1]); // (del más barato al más caro: permite cortar el bucle)
    for (let k = 0; k < 13; k++) { this.offF[k] = nb[k][0]; this.offB[k] = -nb[k][0]; this.wts[k] = nb[k][1]; }
    this.work = this.build(tris, half);
    if (!lazy) while (!this.work.next().done);
  }
  /** Pasos que faltan para tener la rejilla (con `lazy`). */
  work: Generator<void, void>;
  private *build(tris: readonly Tri[], half: number): Generator<void, void> {
    const n = this.n, p = this.p, d = this.d, ox = this.o.x, oy = this.o.y, oz = this.o.z, hi = half * 2;
    const wall = new Uint8Array(p * p * p);
    let done = 0, samples = 0, rows = 0;
    for (const [a, b, c] of tris) {
      if (++done % Y_TRIS === 0) yield;
      if (Math.max(a.x, b.x, c.x) < ox || Math.max(a.y, b.y, c.y) < oy || Math.max(a.z, b.z, c.z) < oz) continue;
      if (Math.min(a.x, b.x, c.x) > ox + hi || Math.min(a.y, b.y, c.y) > oy + hi || Math.min(a.z, b.z, c.z) > oz + hi) continue;
      const m = Math.min(400, Math.max(1, Math.ceil(Math.max(a.distanceTo(b), a.distanceTo(c), b.distanceTo(c)) / (VOXEL * 0.7))));
      const bv = c.x - a.x, cv = c.y - a.y, dv = c.z - a.z, invM = 1 / m;
      // (en metros, el mismo rango que deja pasar el `if` de dentro: celdas 1..n)
      const lo = -0.5 / INV, up = (n - 0.5) / INV;
      for (let i = 0; i <= m; i++) {
        if (++rows >= Y_ROWS) { rows = 0; yield; } // (filas que caen fuera del cubo: el recorte las salta sin muestrear)
        const u = i * invM, au = a.x + (b.x - a.x) * u - ox, bu = a.y + (b.y - a.y) * u - oy, cu = a.z + (b.z - a.z) * u - oz;
        // (rango de `j` que puede caer dentro del cubo: los triángulos largos pasan la mayor parte de sus muestras fuera;
        //  margen de dos muestras para no equivocarse con el redondeo, y el `if` de dentro sigue siendo el que manda)
        let j0 = 0, j1 = m - i;
        if (bv === 0) { if (au < lo || au >= up) continue; } else {
          let t0 = (lo - au) / bv * m, t1 = (up - au) / bv * m; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
          if (t0 > j0) j0 = t0; if (t1 < j1) j1 = t1;
        }
        if (cv === 0) { if (bu < lo || bu >= up) continue; } else {
          let t0 = (lo - bu) / cv * m, t1 = (up - bu) / cv * m; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
          if (t0 > j0) j0 = t0; if (t1 < j1) j1 = t1;
        }
        if (dv === 0) { if (cu < lo || cu >= up) continue; } else {
          let t0 = (lo - cu) / dv * m, t1 = (up - cu) / dv * m; if (t0 > t1) { const t = t0; t0 = t1; t1 = t; }
          if (t0 > j0) j0 = t0; if (t1 < j1) j1 = t1;
        }
        const e = Math.max(0, Math.floor(j0) - 2), stop = Math.min(m - i, Math.ceil(j1) + 2);
        for (let j = e; j <= stop; j++) {
          // (multiplicar por el recíproco en vez de dividir por `VOXEL`: mismas celdas salvo el último bit, ~3× más rápido)
          const v = j * invM;
          const x = Math.round((au + bv * v) * INV) + 1, y = Math.round((bu + cv * v) * INV) + 1, z = Math.round((cu + dv * v) * INV) + 1;
          if (x >= 1 && y >= 1 && z >= 1 && x <= n && y <= n && z <= n) wall[(x * p + y) * p + z] = 1;
          if (++samples >= Y_SAMPLES) { samples = 0; yield; } // (un triángulo grande son decenas de miles de muestras)
        }
      }
    }
    // Banda alrededor de las paredes (dilatación por ejes con ventana de radio `BAND`): el barrido solo recorre esto;
    // fuera de la banda la distancia seguiría valiendo `CAP` (no se toca), así que el resultado no cambia.
    const near = new Uint8Array(p * p * p), tmp = new Uint8Array(p * p * p), pre = new Int32Array(p + 1);
    const p2 = p * p;
    let lines = 0;
    const dilate = function* (src: Uint8Array, dst: Uint8Array, axis: 0 | 1 | 2) {
      const st = axis === 0 ? p2 : axis === 1 ? p : 1;
      // (una línea por cada par de las otras dos dimensiones; primero la del eje contiguo, que es la barata)
      for (let b = 0; b < p; b++) for (let c = 0; c < p; c++) {
        const base = axis === 0 ? b * p + c : axis === 1 ? b * p2 + c : b * p2 + c * p;
        let run = 0; pre[0] = 0;
        for (let t = 0; t < p; t++) { run += src[base + t * st]; pre[t + 1] = run; }
        for (let t = 0; t < p; t++) {
          const lo = t - BAND < 0 ? 0 : t - BAND, up = t + BAND + 1 > p ? p : t + BAND + 1;
          if (pre[up] - pre[lo] > 0) dst[base + t * st] = 1;
        }
        if (++lines % Y_LINES === 0) yield;
      }
    };
    yield* dilate(wall, tmp, 2);
    yield* dilate(tmp, near, 1);
    yield* dilate(near, tmp, 0);
    // Lista de celdas de la banda en orden de índice creciente (con las paredes a 0) y relleno de `d`
    const list = new Int32Array(n * n * n);
    let count = 0, slab = 0;
    for (let x = 1; x <= n; x++) {
      for (let y = 1; y <= n; y++) {
        let i = (x * p + y) * p + 1;
        for (let z = 1; z <= n; z++, i++) {
          if (!tmp[i]) continue;
          list[count++] = i;
          if (wall[i]) d[i] = 0;
        }
      }
      if (++slab % Y_SLABS === 0) yield;
    }
    this.band = list.slice(0, count);
    // Aire de fuera: inundación desde las esquinas del cubo (en las caras puede haber un corte del arma) sin cruzar
    // paredes. El borde de la rejilla ampliada va marcado como visitado para que la inundación no salga del cubo.
    const out = new Uint8Array(p * p * p);
    for (let a = 0; a < p; a++) for (let b = 0; b < p; b++) {
      out[a * p + b] = 1; out[((p - 1) * p + a) * p + b] = 1;
      out[(a * p) * p + b] = 1; out[(a * p + p - 1) * p + b] = 1;
      out[(a * p + b) * p] = 1; out[(a * p + b) * p + p - 1] = 1;
    }
    const stack: number[] = [];
    for (const x of [1, n]) for (const y of [1, n]) for (const z of [1, n]) {
      const i = (x * p + y) * p + z; if (!out[i] && !wall[i]) { out[i] = 1; stack.push(i); }
    }
    let pops = Y_POPS;
    while (stack.length) {
      const i = stack.pop()!;
      // (los seis vecinos en línea: llamar a una función por cada uno costaba la mitad de la inundación)
      let j = i - p2; if (!out[j] && !wall[j]) { out[j] = 1; stack.push(j); }
      j = i + p2; if (!out[j] && !wall[j]) { out[j] = 1; stack.push(j); }
      j = i - p; if (!out[j] && !wall[j]) { out[j] = 1; stack.push(j); }
      j = i + p; if (!out[j] && !wall[j]) { out[j] = 1; stack.push(j); }
      j = i - 1; if (!out[j] && !wall[j]) { out[j] = 1; stack.push(j); }
      j = i + 1; if (!out[j] && !wall[j]) { out[j] = 1; stack.push(j); }
      if (--pops <= 0) { pops = Y_POPS; yield; }
    }
    // Distancia por barrido (chaflán 3D) desde las paredes, solo por la banda: las celdas de fuera ya valen `CAP`.
    const band = this.band, offF = this.offF, offB = this.offB, wts = this.wts;
    for (let pass = 0; pass < 2; pass++) {
      const off = pass === 0 ? offF : offB;
      let cells = 0;
      for (let k = 0; k < count; k++) {
        const i = pass === 0 ? band[k] : band[count - 1 - k];
        const v0 = d[i];
        if (v0 !== 0) {
          let best = v0;
          for (let q = 0; q < 13; q++) {
            if (best <= wts[q]) break; // (los pesos van en orden: si ya es más corto, ningún vecino lo mejora)
            const v = d[i + off[q]] + wts[q]; if (v < best) best = v;
          }
          d[i] = best;
        }
        if (++cells >= Y_CELLS) { cells = 0; yield; }
      }
    }
    // Signo: dentro (el aire de fuera no llega) negativo. También fuera de la banda, para que una cavidad honda (rara)
    // no cuente como aire.
    let row = 0;
    for (let x = 1; x <= n; x++) {
      for (let y = 1; y <= n; y++) {
        let i = (x * p + y) * p + 1;
        for (let z = 1; z <= n; z++, i++) if (!out[i] && !wall[i]) d[i] = -d[i];
      }
      if (++row % Y_SLABS === 0) yield;
    }
  }
  /** Distancia firmada (m); fuera del cubo, lejos. */
  dist(x: number, y: number, z: number): number {
    const p = this.p, X = Math.round((x - this.o.x) / VOXEL) + 1, Y = Math.round((y - this.o.y) / VOXEL) + 1, Z = Math.round((z - this.o.z) / VOXEL) + 1;
    return X < 1 || Y < 1 || Z < 1 || X > p - 2 || Y > p - 2 || Z > p - 2 ? CAP : this.d[(X * p + Y) * p + Z];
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

/** Ajuste local tras resolver la muñeca. Solo acepta cierres vecinos que no
 * aumenten ni el hueco distal ni la penetración máxima del dedo. */
export function ajustarDedos(s: GripSolid, jobs: ChainJob[], pick: ChainPose[], m: readonly number[]) {
  for (let i = 1; i < jobs.length; i++) {
    const j = jobs[i], inicio = pick[i];
    if (!j.contact || !inicio) continue;
    const medir = (p: ChainPose) => {
      let hueco = Infinity, dentro = 0, sesgo = 0;
      for (let k = 0; k < p.pts.length; k += 3) {
        const a = p.pts[k], b = p.pts[k + 1], c = p.pts[k + 2];
        const x = m[0]*a + m[4]*b + m[8]*c + m[12];
        const y = m[1]*a + m[5]*b + m[9]*c + m[13];
        const z = m[2]*a + m[6]*b + m[10]*c + m[14];
        const d = (s.dist(x, y, z) - j.radius) * 1000;
        if (k >= Math.floor(p.pts.length / 6) * 3) hueco = Math.min(hueco, Math.max(0, d));
        dentro = Math.max(dentro, -d);
        if (k + 3 === p.pts.length && j.bias) sesgo = j.bias(x, y, z);
      }
      return { hueco, dentro, sesgo };
    };
    let mejor = medir(inicio);
    if (mejor.hueco + mejor.dentro < .25) continue;
    for (const p of j.poses) {
      if (p === inicio || p.ang.some((a, k) => Math.abs(a - inicio.ang[k]) > .151)) continue;
      const r = medir(p);
      if (r.hueco <= mejor.hueco && r.dentro <= mejor.dentro && r.sesgo <= mejor.sesgo &&
          r.hueco + r.dentro + .1 < mejor.hueco + mejor.dentro) {
        mejor = r;
        pick[i] = p;
      }
    }
  }
}
