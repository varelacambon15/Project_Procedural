// Detalle de superficie de los enemigos: los modelos ya están en su tope de triángulos, así que el detalle va en el
// material. Dos texturas pequeñas hechas por código (tono y relieve) en METROS reales, no en la UV del GLB, y el desgaste
// de los cantos, que sale de la distancia de cada píxel a la arista viva más cercana (horneada por vértice).
// Sin llamadas de dibujo nuevas: todo lo lee el material fundido de `vcmerge.ts`.
import * as THREE from "three";

/** Relieve (una lectura de textura más por píxel). `main.ts` lo apaga en calidad Baja. */
export const enemyRelief = { on: true };
/** Lado del mosaico, en metros. */
export const TONE_M = 0.6, RELIEF_M = 0.24;
/** Alcance del dato de canto (m): `ed` vale 1 en la arista y 0 a esta distancia; sin atributo (0) no hay desgaste. */
export const EDGE_M = 0.05;

function hash(x: number, y: number, s: number): number {
  let n = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  n = Math.imul(n ^ (n >>> 13), 1274126177);
  return ((n ^ (n >>> 16)) >>> 0) / 4294967295;
}
/** Ruido suave en [0, 1) que enlaza en los bordes: `per` celdas por lado, `u` y `v` en [0, 1). */
function noise(u: number, v: number, per: number, s: number): number {
  const x = u * per, y = v * per, i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j, w = (k: number) => ((k % per) + per) % per;
  const sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const a = hash(w(i), w(j), s), b = hash(w(i + 1), w(j), s), c = hash(w(i), w(j + 1), s), d = hash(w(i + 1), w(j + 1), s);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}
const N = 256;
/** Rozaduras: trazos rectos y finos, repartidos al azar pero siempre iguales, que enlazan en los bordes. */
function scratches(count: number, seed: number): Float32Array {
  const m = new Float32Array(N * N);
  for (let k = 0; k < count; k++) {
    let x = hash(k, 1, seed) * N, y = hash(k, 2, seed) * N; const a = (hash(k, 3, seed) - 0.5) * 1.4 + (k % 3 ? 0 : 1.2), len = 10 + hash(k, 4, seed) * 46, f = 0.35 + hash(k, 5, seed) * 0.65;
    for (let t = 0; t < len; t++) { const i = ((Math.round(y) % N) + N) % N * N + ((Math.round(x) % N) + N) % N; m[i] = Math.max(m[i], f * Math.sin((Math.PI * t) / len)); x += Math.cos(a); y += Math.sin(a); }
  }
  return m;
}
const tex = (data: Uint8Array) => {
  const t = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
};
let toneT: THREE.DataTexture | null = null, reliefT: THREE.DataTexture | null = null;
/** Tono: R tela (camuflaje de tres tonos y polvo), G chapa pintada (mugre y rozaduras), B ruido para desgaste y brillo. */
export function toneTexture(): THREE.DataTexture {
  if (toneT) return toneT;
  const d = new Uint8Array(N * N * 4), sc = scratches(70, 91);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = (y * N + x) * 4;
    const c = noise(u, v, 5, 3) * 0.6 + noise(u, v, 11, 7) * 0.4, camo = c < 0.43 ? 0.5 : c < 0.56 ? 0.74 : 0.95; // (manchas de borde neto)
    const dust = noise(u, v, 9, 21) * 0.6 + noise(u, v, 34, 5) * 0.4;
    const grime = noise(u, v, 4, 33) * 0.5 + noise(u, v, 17, 13) * 0.5, wear = noise(u, v, 13, 41) * 0.55 + noise(u, v, 52, 43) * 0.45;
    d[i] = 255 * Math.min(1, camo * (0.88 + 0.16 * dust));
    d[i + 1] = 255 * Math.min(1, 0.74 - 0.22 * Math.max(0, grime - 0.45) * 2 + 0.05 * wear + 0.24 * sc[y * N + x]);
    d[i + 2] = 255 * wear; d[i + 3] = 255;
  }
  return (toneT = tex(d));
}
/** Relieve: normales de la tela en RG (tejido y costuras) y de la chapa en BA (junta de panel y rozaduras hundidas). */
export function reliefTexture(): THREE.DataTexture {
  if (reliefT) return reliefT;
  const cloth = new Float32Array(N * N), metal = new Float32Array(N * N), sc = scratches(26, 17);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N, i = y * N + x, w = 64; // (cuadrícula antidesgarro: un hilo grueso cada 4 mm)
    const rib = Math.max(Math.exp(-(((x % (N / w)) - 2) ** 2)), Math.exp(-(((y % (N / w)) - 2) ** 2)));
    cloth[i] = rib * 0.3 + noise(u, v, 128, 2) * 0.2 + noise(u, v, 6, 9) * 3.2; // (y arrugas anchas)
    const seam = Math.max(Math.exp(-(((x - 60) / 1.4) ** 2)), Math.exp(-(((y - 150) / 1.4) ** 2)));
    metal[i] = -seam * 2.4 - sc[i] * 1.1 + noise(u, v, 44, 6) * 0.22 + noise(u, v, 5, 8) * 0.9;
  }
  const d = new Uint8Array(N * N * 4), at = (h: Float32Array, x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4;
    [cloth, metal].forEach((h, k) => {
      const dx = at(h, x - 1, y) - at(h, x + 1, y), dy = at(h, x, y - 1) - at(h, x, y + 1), l = Math.hypot(dx, dy, 1.6);
      d[i + k * 2] = 127.5 + 127.5 * (dx / l); d[i + k * 2 + 1] = 127.5 + 127.5 * (dy / l);
    });
  }
  return (reliefT = tex(d));
}

const CACHE = new WeakMap<THREE.BufferGeometry, { duv: Float32Array; ed: Float32Array }>();
/**
 * Por triángulo de una geometría SIN índices: UV en metros (proyectada por el eje dominante de la cara) y cercanía a sus
 * aristas vivas (más de 32° entre caras, o borde abierto). Se calcula una vez por geometría de origen (`key`).
 */
export function faceDetail(g: THREE.BufferGeometry, key: THREE.BufferGeometry = g): { duv: Float32Array; ed: Float32Array } {
  const old = CACHE.get(key); if (old) return old;
  const P = g.attributes.position as THREE.BufferAttribute, n = P.count, tri = n / 3, duv = new Float32Array(n * 2), ed = new Float32Array(n * 3), nor = new Float32Array(n);
  const p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = P.getX(i); p[i * 3 + 1] = P.getY(i); p[i * 3 + 2] = P.getZ(i); }
  const ids = new Map<number, number>(), id = new Int32Array(n), q3 = (v: number) => Math.round(v * 5000) + 65536; // (0,2 mm; ±13 m)
  for (let i = 0; i < n; i++) { const k = (q3(p[i * 3]) * 131072 + q3(p[i * 3 + 1])) * 131072 + q3(p[i * 3 + 2]); let q = ids.get(k); if (q === undefined) ids.set(k, (q = ids.size)); id[i] = q; }
  const edges = new Map<number, number[]>(), M = ids.size + 1, area = new Float32Array(tri);
  for (let t = 0; t < tri; t++) {
    const a = t * 9, ux = p[a + 3] - p[a], uy = p[a + 4] - p[a + 1], uz = p[a + 5] - p[a + 2], vx = p[a + 6] - p[a], vy = p[a + 7] - p[a + 1], vz = p[a + 8] - p[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1e-9; area[t] = l;
    nor[t * 3] = x / l; nor[t * 3 + 1] = y / l; nor[t * 3 + 2] = z / l;
    const ax = Math.abs(x), ay = Math.abs(y), az = Math.abs(z), c = ax >= ay && ax >= az ? [2, 1] : ay >= az ? [0, 2] : [0, 1];
    for (let k = 0; k < 3; k++) { duv[(t * 3 + k) * 2] = p[a + k * 3 + c[0]]; duv[(t * 3 + k) * 2 + 1] = p[a + k * 3 + c[1]]; }
    for (let k = 0; k < 3; k++) { const i = id[t * 3 + ((k + 1) % 3)], j = id[t * 3 + ((k + 2) % 3)], e = Math.min(i, j) * M + Math.max(i, j); (edges.get(e) ?? edges.set(e, []).get(e)!).push(t); }
  }
  for (let t = 0; t < tri; t++) for (let k = 0; k < 3; k++) {
    const i = id[t * 3 + ((k + 1) % 3)], j = id[t * 3 + ((k + 2) % 3)], L = edges.get(Math.min(i, j) * M + Math.max(i, j))!;
    const sharp = L.length < 2 || L.some((q) => q !== t && nor[q * 3] * nor[t * 3] + nor[q * 3 + 1] * nor[t * 3 + 1] + nor[q * 3 + 2] * nor[t * 3 + 2] < 0.85);
    const b = (t * 3 + ((k + 1) % 3)) * 3, c = (t * 3 + ((k + 2) % 3)) * 3, base = Math.hypot(p[b] - p[c], p[b + 1] - p[c + 1], p[b + 2] - p[c + 2]) || 1e-9, h = area[t] / base; // (altura = distancia del vértice opuesto)
    for (let v = 0; v < 3; v++) ed[(t * 3 + v) * 3 + k] = sharp ? 1 - (v === k ? h : 0) / EDGE_M : -20;
  }
  const out = { duv, ed }; CACHE.set(key, out); return out;
}
