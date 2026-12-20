// Texturas PBR procedurales para las superficies del mundo (encargo «texturas»): color casi neutro (se multiplica por
// el color del material), rugosidad que varía dentro de la superficie y un mapa de normales suave con juntas, remaches
// y chapa. Todo en lienzos pequeños, con filtro nearest, deterministas y cacheados: se comparte una textura por tipo y
// repetición, nunca una por malla. Sin luces nuevas.
import * as THREE from "three";
import { tagPbr, type PbrSurface } from "./pbrmaterials";

/** Tipos de superficie con textura propia. */
export type SurfKind = "concrete" | "painted" | "steel" | "tile" | "ceiling" | "crate" | "rubber" | "wood";

/**
 * Superficie PBR (KTX2, pbrmaterials.ts) equivalente a cada tipo procedural, con la misma semántica que
 * `kitPbrSurface` (hallkit.ts): suelo de baldosa → M01, hormigón → pared M02, techo → M03, pintado → M04,
 * chapa cepillada → M11, madera → M10, goma → M09. La aplica `surfaceMat` (incursiones), con repetición [1, 1]
 * como el kit del hall: el `tile` de cada pieza se refleja en las UV (`projectUV`), igual que antes. En cambio
 * `dress` NO etiqueta: lo usan también el kit del hall (que decide por pieza en `kitPbrSurface`, con acentos
 * intocados) y las armas en primera persona (fuera de este encargo).
 */
const PBR_OF_KIND: Record<SurfKind, PbrSurface> = {
  concrete: "pared", painted: "metalPintado", steel: "metalCepillado", tile: "suelo",
  ceiling: "techo", crate: "madera", rubber: "goma", wood: "madera",
};

const N = 64;
/** Un juego de mapas: color (multiplica al color del material), rugosidad y normales. */
export interface SurfMaps { map: THREE.CanvasTexture; roughness: THREE.CanvasTexture; normal: THREE.CanvasTexture }

/** Generador pseudoaleatorio con semilla (misma textura siempre). */
function rng(seed: number) {
  let a = seed | 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const clamp = (v: number, lo = 36, hi = 236) => Math.max(lo, Math.min(hi, Math.round(v)));
const gray = (v: number) => { const k = clamp(v); return `rgb(${k},${k},${k})`; };

/** Alturas (0..1) del mapa de normales por tipo: juntas, remaches y grano. */
function heights(kind: SurfKind): Float32Array {
  const h = new Float32Array(N * N), r = rng(kind.length * 977 + 31);
  // ruido fino común (grano de la superficie)
  const grain = new Float32Array(N * N);
  for (let i = 0; i < h.length; i++) grain[i] = r() - 0.5;
  const at = (x: number, y: number) => grain[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0.5;
    if (kind === "concrete") {
      // encofrado: tablas horizontales con junta hundida y tapones
      v += 0.035 * at(x, y) + 0.02 * at(x >> 1, y >> 1);
      const b = y % 16; if (b < 1) v -= 0.18; else if (b === 1) v -= 0.05;
      if (x % 24 === 6 && y % 16 === 6) v += 0.12;
    } else if (kind === "painted") {
      // chapa pintada: junta de panel, fila de remaches y leve abolladura
      v += 0.02 * at(x, y);
      if (y % 32 < 1) v -= 0.14; else if (y % 32 === 1) v -= 0.04;
      if (x % 32 < 1) v -= 0.08;
      if ((x % 32 === 5 || x % 32 === 27) && (y % 32 === 5 || y % 32 === 27)) v += 0.1;
    } else if (kind === "steel") {
      // acero: estrías horizontales de cepillado + remaches
      v += 0.02 * at(x >> 2, y) + 0.012 * at(x, y);
      if (y % 32 < 1) v -= 0.1;
      if (x % 32 === 6 && y % 32 === 6) v += 0.09;
    } else if (kind === "tile") {
      // losa: junta hundida en cuadrícula de 32 px
      v += 0.018 * at(x, y);
      const gx = x % 32, gy = y % 32;
      if (gx < 2 || gy < 2) v -= 0.16; else if (gx === 2 || gy === 2) v += 0.05;
    } else if (kind === "ceiling") {
      // placas de techo con perfil y rejilla de ventilación
      v += 0.015 * at(x, y);
      if (x % 32 < 1 || y % 32 < 1) v -= 0.12;
      if (y % 32 > 20 && y % 32 < 26 && x % 4 === 0) v -= 0.06;
    } else if (kind === "crate") {
      // madera de caja: tablas y veta
      v += 0.02 * at(x, y);
      if (y % 12 < 1) v -= 0.12;
      v += 0.03 * Math.sin((x + 6 * Math.sin(y * 0.2)) * 0.4);
    } else if (kind === "wood") {
      v += 0.04 * Math.sin((y + 5 * Math.sin(x * 0.15)) * 0.5) + 0.02 * at(x, y);
      if (x % 24 < 1) v -= 0.1;
    } else {
      // goma: relieve de rombos suave
      const dx = (x + y) % 8, dy = (x - y + N * 8) % 8;
      v += 0.03 * Math.sin(dx * 0.8) * Math.sin(dy * 0.8) + 0.02 * at(x, y);
    }
    h[y * N + x] = v;
  }
  return h;
}

/** Convierte alturas en un mapa de normales RGB (Sobel envolvente: la textura repite sin costura). */
function normalCanvas(h: Float32Array): HTMLCanvasElement {
  const c = document.createElement("canvas"); c.width = c.height = N;
  const g = c.getContext("2d")!, img = g.createImageData(N, N);
  const H = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (H(x + 1, y) - H(x - 1, y)) * 1.6, dy = (H(x, y + 1) - H(x, y - 1)) * 1.6;
    const len = Math.hypot(dx, dy, 1);
    const i = (y * N + x) * 4;
    img.data[i] = clamp((-dx / len * 0.5 + 0.5) * 255, 0, 255);
    img.data[i + 1] = clamp((-dy / len * 0.5 + 0.5) * 255, 0, 255);
    img.data[i + 2] = clamp((1 / len * 0.5 + 0.5) * 255, 0, 255);
    img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  return c;
}

/** Color y rugosidad por tipo, con manchas, arañazos y suciedad que nunca llegan a negro ni blanco puros. */
function paint(kind: SurfKind): { color: HTMLCanvasElement; rough: HTMLCanvasElement } {
  const cc = document.createElement("canvas"); cc.width = cc.height = N;
  const rc = document.createElement("canvas"); rc.width = rc.height = N;
  const g = cc.getContext("2d")!, rg = rc.getContext("2d")!, r = rng(kind.length * 613 + 7);
  const base: Record<SurfKind, [number, number]> = {
    concrete: [196, 226], painted: [204, 226], steel: [188, 210], tile: [200, 222],
    ceiling: [186, 210], crate: [198, 220], rubber: [150, 176], wood: [190, 214],
  };
  const [lo, hi] = base[kind];
  g.fillStyle = gray((lo + hi) / 2); g.fillRect(0, 0, N, N);
  for (let i = 0; i < 900; i++) { const v = (lo + hi) / 2 + (r() - 0.5) * (hi - lo); g.fillStyle = gray(v); g.fillRect(Math.floor(r() * N), Math.floor(r() * N), 1, 1); }
  // manchas amplias de suciedad (cuadros suaves: el lienzo de pruebas no soporta degradados)
  for (let i = 0; i < 9; i++) {
    const x = Math.floor(r() * N), y = Math.floor(r() * N), rad = Math.round(3 + r() * 9);
    g.fillStyle = "rgba(60,58,54,0.10)"; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    g.fillStyle = "rgba(60,58,54,0.10)"; g.fillRect(x - rad + 2, y - rad + 2, rad * 2 - 4, rad * 2 - 4);
  }
  // juntas y detalles oscuros/claros según el tipo (coinciden con el mapa de normales)
  g.fillStyle = "rgba(40,40,42,0.32)";
  if (kind === "concrete") { for (let y = 0; y < N; y += 16) g.fillRect(0, y, N, 1); }
  else if (kind === "painted" || kind === "steel") { for (let y = 0; y < N; y += 32) g.fillRect(0, y, N, 1); g.fillRect(0, 0, N, 1); }
  else if (kind === "tile") { for (let k = 0; k < N; k += 32) { g.fillRect(0, k, N, 2); g.fillRect(k, 0, 2, N); } }
  else if (kind === "ceiling") { for (let k = 0; k < N; k += 32) { g.fillRect(0, k, N, 1); g.fillRect(k, 0, 1, N); } }
  else if (kind === "crate" || kind === "wood") { for (let y = 0; y < N; y += 12) g.fillRect(0, y, N, 1); }
  else { for (let k = 0; k < N; k += 8) { g.fillStyle = "rgba(40,40,42,0.12)"; g.fillRect(0, k, N, 1); } }
  // remaches (punto oscuro con brillo arriba)
  if (kind === "painted" || kind === "steel" || kind === "concrete") {
    for (const [x, y] of kind === "concrete" ? [[6, 6], [30, 6], [54, 6], [6, 38], [54, 38]] : [[5, 5], [27, 5], [5, 27], [27, 27]]) {
      g.fillStyle = "rgba(36,36,38,0.5)"; g.fillRect(x, y, 2, 2);
      g.fillStyle = "rgba(235,235,235,0.16)"; g.fillRect(x, y, 1, 1);
    }
  }
  // arañazos finos (rayas de 2-7 px)
  for (let i = 0; i < 7; i++) {
    const x = r() * N, y = r() * N, len = 2 + r() * 6, a = (r() - 0.5) * 0.6;
    g.fillStyle = `rgba(${r() > 0.5 ? 230 : 70},${r() > 0.5 ? 230 : 70},${r() > 0.5 ? 230 : 70},0.16)`;
    for (let k = 0; k < len; k++) g.fillRect(Math.floor(x + k), Math.floor(y + k * a), 1, 1);
  }
  // ---- rugosidad (claro = rugoso), distinta por tipo: el rasgo que quita el plástico ----
  const roughBase: Record<SurfKind, [number, number]> = {
    concrete: [216, 246], painted: [150, 205], steel: [78, 132], tile: [150, 214],
    ceiling: [200, 240], crate: [200, 238], rubber: [190, 225], wood: [150, 220],
  };
  const [rlo, rhi] = roughBase[kind];
  rg.fillStyle = gray((rlo + rhi) / 2); rg.fillRect(0, 0, N, N);
  for (let i = 0; i < 1200; i++) { const v = rlo + r() * (rhi - rlo); rg.fillStyle = gray(v); rg.fillRect(Math.floor(r() * N), Math.floor(r() * N), 1, 1); }
  if (kind === "steel") { for (let y = 0; y < N; y += 2) { rg.fillStyle = gray(rlo + r() * (rhi - rlo)); rg.fillRect(0, y, N, 1); } }
  if (kind === "painted") { for (let i = 0; i < 6; i++) { const x = Math.floor(r() * N), y = Math.floor(r() * N), rad = Math.round(2 + r() * 6); rg.fillStyle = "rgba(90,90,90,0.25)"; rg.fillRect(x - rad, y - rad, rad * 2, rad * 2); rg.fillStyle = "rgba(90,90,90,0.25)"; rg.fillRect(x - rad + 1, y - rad + 1, rad * 2 - 2, rad * 2 - 2); } }
  // juntas rugosas
  rg.fillStyle = gray(250);
  if (kind === "concrete") { for (let y = 0; y < N; y += 16) rg.fillRect(0, y, N, 1); }
  else if (kind === "tile") { for (let k = 0; k < N; k += 32) { rg.fillRect(0, k, N, 2); rg.fillRect(k, 0, 2, N); } }
  else if (kind === "ceiling") { for (let k = 0; k < N; k += 32) { rg.fillRect(0, k, N, 1); rg.fillRect(k, 0, 1, N); } }
  else if (kind === "painted" || kind === "steel") { for (let y = 0; y < N; y += 32) rg.fillRect(0, y, N, 1); }
  return { color: cc, rough: rc };
}

function canvasTex(c: HTMLCanvasElement, srgb: boolean) {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestMipmapNearestFilter;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const base = new Map<SurfKind, SurfMaps>();
/** Mapas base (sin repetición) de un tipo: cacheados y compartidos. */
export function surfaceBase(kind: SurfKind): SurfMaps {
  let m = base.get(kind);
  if (!m) {
    const p = paint(kind);
    m = { map: canvasTex(p.color, true), roughness: canvasTex(p.rough, false), normal: canvasTex(normalCanvas(heights(kind)), false) };
    base.set(kind, m);
  }
  return m;
}

const reps = new Map<string, SurfMaps>();
/**
 * Mapas de un tipo con la repetición dada (cacheada). Los clones comparten la imagen: añadir el mismo tipo a muchas
 * mallas no duplica memoria, solo un objeto textura con su `repeat`.
 */
export function surfaceMaps(kind: SurfKind, rx = 1, ry = 1): SurfMaps {
  const key = `${kind}|${rx.toFixed(2)}|${ry.toFixed(2)}`;
  let m = reps.get(key);
  if (!m) {
    const b = surfaceBase(kind);
    const clone = (t: THREE.Texture) => { const c = t.clone() as THREE.CanvasTexture; c.repeat.set(rx, ry); c.needsUpdate = true; return c; };
    m = { map: clone(b.map), roughness: clone(b.roughness), normal: clone(b.normal) };
    reps.set(key, m);
  }
  return m;
}

/** Según el nombre del material de un GLB propio (hall) → tipo de superficie y metros por repetición. */
export function kindOfName(name: string): { kind: SurfKind; tile: number } {
  const n = name.toLowerCase();
  if (n.startsWith("hormigon") || n.includes("concret")) return { kind: "concrete", tile: 1.6 };
  if (n.startsWith("acero_ox") || n === "acero") return { kind: "steel", tile: 1.0 };
  if (n.startsWith("acero_pint")) return { kind: "painted", tile: 1.2 };
  if (n.startsWith("goma") || n === "negro") return { kind: "rubber", tile: 0.8 };
  if (n.startsWith("amarillo")) return { kind: "painted", tile: 1.0 };
  if (n.includes("madera") || n.includes("wood")) return { kind: "wood", tile: 1.2 };
  if (n.includes("suelo") || n.includes("baldos")) return { kind: "tile", tile: 2.0 };
  return { kind: "painted", tile: 1.2 };
}

/**
 * Añade color/rugosidad/normales a un material estándar sin tocar su color: el mapa es casi gris y se multiplica por
 * el color que ya tenía. `tile` son los metros que cubre una repetición cuando las UV van en metros (hall); con UV
 * normalizadas se pasan `rx`/`ry` explícitas.
 */
export function dress(mat: THREE.MeshStandardMaterial, kind: SurfKind, rx: number, ry: number) {
  if (mat.userData.dressed) return mat;
  const m = surfaceMaps(kind, rx, ry);
  if (!mat.map) mat.map = m.map;
  if (!mat.roughnessMap) mat.roughnessMap = m.roughness;
  if (!mat.normalMap) { mat.normalMap = m.normal; mat.normalScale.set(0.45, 0.45); }
  if (mat.roughness === 1 && kind === "steel") mat.roughness = 0.42;
  mat.userData.dressed = true;
  mat.needsUpdate = true;
  return mat;
}

/**
 * UV en metros (proyección por caja según la normal dominante) para una geometría cuyas caras van en el espacio local.
 * Con el material vestido a `tile` metros por repetición, todas las piezas de la escena tienen el mismo píxel por metro.
 * Aviso: solo tiene sentido si la geometría no se reutiliza con otro material con otro `tile`.
 */
export function projectUV(geo: THREE.BufferGeometry, tile: number) {
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  const nor = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (!pos || !nor) return geo;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i)), ny = Math.abs(nor.getY(i)), nz = Math.abs(nor.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const u = nx >= ny && nx >= nz ? z : x, v = ny >= nx && ny >= nz ? z : y;
    uv[i * 2] = u / tile; uv[i * 2 + 1] = v / tile;
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/**
 * Viste un material de geometría genérica (cajas y planos construidos por código) con su tipo y tamaño de repetición.
 * Marca `userData.surf` para que `box`/`plane` del mapa le generen UV en metros al crear la geometría.
 */
export function surfaceMat(mat: THREE.MeshStandardMaterial, kind: SurfKind, tile: number) {
  mat.userData.surf = { kind, tile };
  const out = dress(mat, kind, 1, 1);
  tagPbr(out, PBR_OF_KIND[kind], [1, 1]); // materiales KTX2 del lote (pbrmaterials.ts); conserva color/emisivo
  return out;
}

/** Tono (0..360) y saturación (0..1) de un color, para clasificar el material por su aspecto. */
function hueSat(c: THREE.Color): [number, number] {
  const r = c.r, g = c.g, b = c.b, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0;
  if (d > 0) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, mx > 0 ? d / mx : 0];
}

/** Tipo de superficie de un material de atrezo según metal, rugosidad y color. */
function classify(mat: THREE.MeshStandardMaterial): SurfKind {
  if ((mat.metalness ?? 0) >= 0.45) return "steel";
  const [hue, sat] = hueSat(mat.color);
  if (hue >= 15 && hue <= 46 && sat >= 0.28) return "wood";
  if ((mat.roughness ?? 1) >= 0.85) return "concrete";
  return "painted";
}

/**
 * Viste el atrezo de un grupo: a cada malla opaca sin textura propia le pone color/rugosidad/normales y le genera UV en
 * metros según su tipo (metal, madera, pintura, hormigón). Los emisivos, cristales y pantallas se dejan como están.
 */
export function dressObject(root: THREE.Object3D, tile = 1) {
  root.updateMatrixWorld(true);
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat.isMeshStandardMaterial || mat.transparent || mat.emissive.getHex() !== 0) return;
    if (mat.userData.dressed || mat.map) return;
    if (!m.geometry.userData.surfUV) { projectUV(m.geometry, tile); m.geometry.userData.surfUV = true; }
    dress(mat, classify(mat), 1, 1);
  });
}