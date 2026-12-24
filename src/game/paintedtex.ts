// Texturas pintadas por código para los kits de tema y el mundo (E24): el mismo dibujo de siempre, en coordenadas de
// una rejilla base pequeña (64 × 64), pero sobre un lienzo ×4 (×2 en Baja), con filtro lineal y mipmaps, grano fino y
// manchas suaves. Del propio dibujo salen además el relieve (normales) y la rugosidad, así las juntas, remaches y
// tablas pintadas tienen volumen donde se ven, y no el de un mapa genérico que no coincide con ellas.
import * as THREE from "three";
import { settings } from "./settings";

export type PaintFn = (g: CanvasRenderingContext2D, w: number, h: number) => void;
export interface PaintOpts {
  /** Mapa emisivo: sin grano ni relieve (solo el dibujo, nítido y filtrado). */ emissive?: boolean;
  /** Espacio sRGB del mapa (por defecto, sí en color y no en emisivo). */ srgb?: boolean;
  repeat?: readonly [number, number];
}

/** Escala del lienzo respecto a la rejilla base: 256 px (0,35 MB con mipmaps) o 128 px en Baja (0,09 MB). */
export const paintScale = () => (settings.quality === "low" ? 2 : 4);
/** Luminancia lineal media máxima de una superficie grande: por encima, el sol la quema en blanco y se pierde el dibujo. */
export const ALBEDO_CAP = { floor: 0.22, wall: 0.32 } as const;
export const RELIEF_SCALE = 0.8;

interface PaintInfo { canvas: HTMLCanvasElement; S: number; lum: number; relief?: { normal: THREE.CanvasTexture; rough: THREE.CanvasTexture } }
// Por `source`: los clones de una textura (una repetición distinta por pared) comparten imagen, media y relieve.
const infos = new WeakMap<object, PaintInfo>();
const infoOf = (t: THREE.Texture | null | undefined) => (t ? infos.get(t.source) : undefined);
/** Luminancia lineal media de una textura pintada (null si no lo es). */
export const paintedLum = (t: THREE.Texture | null | undefined): number | null => infoOf(t)?.lum ?? null;

function rng(seed: number) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const toLin = (() => { const l = new Float32Array(256); for (let i = 0; i < 256; i++) { const x = i / 255; l[i] = x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; } return l; })();

/** Ruido suave que repite sin costura (rejilla de `n` celdas con interpolación), -1..1. */
export function tileNoise(n: number, seed: number) {
  const r = rng(seed), v = Float32Array.from({ length: n * n }, () => r() * 2 - 1), sm = (t: number) => t * t * (3 - 2 * t);
  return (u: number, w: number) => {
    const x = u * n, y = w * n, x0 = Math.floor(x), y0 = Math.floor(y), tx = sm(x - x0), ty = sm(y - y0);
    const at = (i: number, j: number) => v[(((j % n) + n) % n) * n + (((i % n) + n) % n)];
    return (at(x0, y0) * (1 - tx) + at(x0 + 1, y0) * tx) * (1 - ty) + (at(x0, y0 + 1) * (1 - tx) + at(x0 + 1, y0 + 1) * tx) * ty;
  };
}

/** Grano, manchas y media de un lienzo ya dibujado. Sin lectura de píxeles (lienzo de pruebas) devuelve la media 0,2. */
function weather(g: CanvasRenderingContext2D, W: number, H: number, seed: number): number {
  const img = g.getImageData(0, 0, W, H), d = img.data;
  if (d.length < W * H * 4) return 0.2;
  const r = rng(seed), big = tileNoise(4, seed + 1), mid = tileNoise(13, seed + 2);
  let sum = 0;
  for (let y = 0, j = 0; y < H; y++) for (let x = 0; x < W; x++, j += 4) {
    // multiplicativo: el negro de una junta sigue siendo junta y el color no cambia de tono
    const k = 1 + big(x / W, y / H) * 0.055 + mid(x / W, y / H) * 0.045 + (r() - 0.5) * 0.09;
    d[j] = Math.min(255, d[j] * k); d[j + 1] = Math.min(255, d[j + 1] * k); d[j + 2] = Math.min(255, d[j + 2] * k);
    sum += 0.2126 * toLin[d[j]] + 0.7152 * toLin[d[j + 1]] + 0.0722 * toLin[d[j + 2]];
  }
  g.putImageData(img, 0, 0);
  return sum / (W * H);
}

function finish(c: HTMLCanvasElement, srgb: boolean, rep?: readonly [number, number]) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  if (rep) t.repeat.set(rep[0], rep[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** UV de cajas y planos en metros: `[a, b]` son los metros que cubre el UV 0..1 del material (tamaño × repetición). */
export function metricUV<G extends THREE.BufferGeometry>(geo: G, [a, b]: readonly [number, number]): G {
  const uv = geo.attributes.uv as THREE.BufferAttribute, p = (geo as unknown as { parameters: { width: number; height: number; depth?: number } }).parameters;
  const { width: w, height: h, depth: d } = p;
  // caras de BoxGeometry (4 vértices cada una): ±x (d × h), ±y (w × d), ±z (w × h)
  const sizes = d === undefined ? [[w, h]] : [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let i = 0; i < uv.count; i++) { const s = sizes[Math.min(sizes.length - 1, i >> 2)]; uv.setXY(i, uv.getX(i) * s[0] / a, uv.getY(i) * s[1] / b); }
  return geo;
}

/** Dibuja una textura en la rejilla base `w × h` y la devuelve lista para una superficie. */
export function paintedTex(draw: PaintFn, w = 64, h = 64, opts: PaintOpts = {}): THREE.CanvasTexture {
  const S = paintScale(), c = document.createElement("canvas"); c.width = w * S; c.height = h * S;
  const g = c.getContext("2d")!;
  g.scale(S, S);
  if (!opts.emissive) {
    // Las motas de 1 × 1 de los dibujos eran «ruido de píxel»: a ×4 serían cuadros visibles. Se encogen a 1,5 px reales.
    const rect = g.fillRect.bind(g), k = 1.5 / S, r = rng(w * 131 + h);
    g.fillRect = (x: number, y: number, rw: number, rh: number) => (rw === 1 && rh === 1 ? rect(x + r() * (1 - k), y + r() * (1 - k), k, k) : rect(x, y, rw, rh));
  }
  draw(g, w, h);
  const t = finish(c, opts.srgb ?? !opts.emissive, opts.repeat);
  if (!opts.emissive) infos.set(t.source, { canvas: c, S, lum: weather(g, c.width, c.height, w * 7 + h * 13) });
  return t;
}

/** Registra una textura dibujada por otro módulo (sin envejecerla): también tendrá relieve propio y tope de claridad. */
export function adoptPainted(t: THREE.Texture, canvas: HTMLCanvasElement, S: number) {
  const d = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data, n = canvas.width * canvas.height;
  let sum = 0;
  if (d.length >= n * 4) for (let j = 0; j < n * 4; j += 4) sum += 0.2126 * toLin[d[j]] + 0.7152 * toLin[d[j + 1]] + 0.0722 * toLin[d[j + 2]];
  infos.set(t.source, { canvas, S, lum: d.length >= n * 4 ? sum / n : 0.2 });
}

/** Relieve y rugosidad a partir del dibujo: lo oscuro (juntas, rendijas) se hunde y es más rugoso; lo claro sobresale. */
function bake(p: PaintInfo) {
  const W = p.canvas.width, H = p.canvas.height, src = p.canvas.getContext("2d")!.getImageData(0, 0, W, H).data;
  const mk = () => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c; };
  const nc = mk(), rc = mk(), gn = nc.getContext("2d")!, gr = rc.getContext("2d")!;
  if (src.length >= W * H * 4) {
    const lum = new Float32Array(W * H), a = new Float32Array(W * H), b = new Float32Array(W * H), R = Math.max(1, p.S >> 1), n = R * 2 + 1;
    for (let i = 0, j = 0; i < lum.length; i++, j += 4) lum[i] = (0.2126 * src[j] + 0.7152 * src[j + 1] + 0.0722 * src[j + 2]) / 255;
    // desenfoque de caja envolvente en dos pasadas: el canto de cada pieza queda en bisel, no en escalón
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let k = -R; k <= R; k++) s += lum[y * W + ((x + k + W) % W)]; a[y * W + x] = s / n; }
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let s = 0; for (let k = -R; k <= R; k++) s += a[((y + k + H) % H) * W + x]; b[y * W + x] = s / n; }
    const ni = gn.createImageData(W, H), ri = gr.createImageData(W, H), nd = ni.data, rd = ri.data, wet = tileNoise(6, 77), fine = rng(991);
    let mean = 0; for (const v of b) mean += v; mean /= b.length;
    for (let y = 0, i = 0, j = 0; y < H; y++) for (let x = 0; x < W; x++, i++, j += 4) {
      const dx = (b[y * W + ((x + 1) % W)] - b[y * W + ((x - 1 + W) % W)]) * p.S * 0.9 + (fine() - 0.5) * 0.05;
      const dy = (b[((y + 1) % H) * W + x] - b[((y - 1 + H) % H) * W + x]) * p.S * 0.9 + (fine() - 0.5) * 0.05;
      const cx = Math.max(-0.9, Math.min(0.9, dx)), cy = Math.max(-0.9, Math.min(0.9, dy)), l = Math.hypot(cx, cy, 1);
      nd[j] = (-cx / l * 0.5 + 0.5) * 255; nd[j + 1] = (cy / l * 0.5 + 0.5) * 255; nd[j + 2] = (0.5 / l + 0.5) * 255; nd[j + 3] = 255;
      const q = 214 + (mean - b[i]) * 90 + wet(x / W, y / H) * 34 + (fine() - 0.5) * 12;
      rd[j] = rd[j + 1] = rd[j + 2] = Math.max(110, Math.min(255, q)); rd[j + 3] = 255;
    }
    gn.putImageData(ni, 0, 0); gr.putImageData(ri, 0, 0);
  }
  return { normal: finish(nc, false), rough: finish(rc, false) };
}

/**
 * Viste un material cuyo `map` es una textura pintada: relieve y rugosidad propios con su misma repetición y, si el
 * dibujo es demasiado claro para una superficie grande, el color se baja hasta el tope (gris puro: `surfaceOf` no cambia
 * de sonido). Devuelve false si el mapa no es de `paintedTex` (entonces toca el vestido genérico).
 */
export function dressPainted(mat: THREE.MeshStandardMaterial, cap: number): boolean {
  const p = infoOf(mat.map);
  if (!p || !mat.map) return false;
  const rel = (p.relief ??= bake(p));
  const fit = (t: THREE.CanvasTexture) => { const c = t.clone(); c.repeat.copy(mat.map!.repeat); c.offset.copy(mat.map!.offset); c.needsUpdate = true; return c; };
  if (!mat.normalMap) { mat.normalMap = fit(rel.normal); mat.normalScale.set(RELIEF_SCALE, RELIEF_SCALE); }
  if (!mat.roughnessMap) mat.roughnessMap = fit(rel.rough);
  if (p.lum > cap) mat.color.multiplyScalar(cap / p.lum);
  mat.needsUpdate = true;
  return true;
}
