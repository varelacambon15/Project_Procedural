// Materiales PBR en KTX2 (ETC1S) para las superficies del nivel: carga local (sin CDN), caché por código y
// repetición, y aplicación sobre materiales `MeshStandardMaterial` ya creados sin cambiar su color, su emisivo ni
// la luz (solo se sustituyen mapa/normal/rugosidad/metalicidad/AO). El ORM es una sola textura: Three lee la
// rugosidad de G y la metalicidad de B; la AO lee R. En three 0.160 el `channel` por defecto de una textura es 0
// y `getChannel(0)` es `uv`, así que el aoMap usa el atributo `uv` del nivel y NO requiere `uv2` (no hay ninguno:
// `projectUV` de surfmaps.ts y el kit del hall solo generan `uv`; verificado en el código). Por eso aquí no se
// inventa geometría: el ORM se pone como aoMap con `channel = 0` explícito.
// Alternativa: `?mats=old` en la URL deja los materiales procedurales anteriores (antes/después en capturas).
import * as THREE from "three";
import { KTX2Loader } from "three/examples/jsm/loaders/KTX2Loader.js";

/** Códigos del lote (`tools/materials/manifest.json`, texturas en `public/materials/<code>/`). */
export type PbrCode = "M01" | "M02" | "M03" | "M04" | "M05" | "M06" | "M07" | "M08" | "M09" | "M10" | "M11" | "M12";
export type PbrMap = "albedo" | "normal" | "orm";

/** Superficie del nivel → código PBR (según el `use` de cada material en el manifiesto). */
export const PBR_SURFACE_CODE = {
  suelo: "M01", // suelo principal de naves, pasillos y rampas
  pared: "M02", // paredes estructurales, pilares, muros
  techo: "M03", // techo de paneles metálicos
  metalPintado: "M04", // paneles, puertas, tuberías pintadas
  chapa: "M05", // cerramientos, contenedores, conductos
  hormigonLiso: "M06", // salas técnicas, zócalos, bancadas
  oxido: "M07", // bordes de chapa, tuberías viejas (acento)
  rejilla: "M08", // rejillas de suelo, pasarelas
  goma: "M09", // cables, juntas, suelos de goma
  madera: "M10", // cajas, palés, tableros
  metalCepillado: "M11", // carcasas, barandillas
  plastico: "M12", // carcasas, cajas de herramientas
} as const satisfies Record<string, PbrCode>;
export type PbrSurface = keyof typeof PBR_SURFACE_CODE;

/** Metros por repetición de cada material en el manifiesto (`tile_m`): referencia, no se impone (ver NOTAS). */
export const PBR_TILE_M: Record<PbrCode, readonly [number, number]> = {
  M01: [2, 2], M02: [2, 2], M03: [1, 1], M04: [2, 2], M05: [1, 1], M06: [2, 1],
  M07: [2, 2], M08: [1, 1], M09: [0.75, 0.75], M10: [2, 2], M11: [1, 1], M12: [1, 1],
};

/** `?mats=old` → materiales anteriores (procedurales de surfmaps/world). Sin parámetro: PBR KTX2. */
export function matsOld(search = typeof location !== "undefined" ? location.search : ""): boolean {
  return new URLSearchParams(search).get("mats") === "old";
}

const baseUrl = () => import.meta.env.BASE_URL || "./";
export const pbrUrl = (code: PbrCode, map: PbrMap) => `${baseUrl()}materials/${code}/${code}_${map}.ktx2`;
/** Transcoder Basis local (copia del paquete `three` en `public/basis/`; lo sirve Vite desde `public/`). */
export const transcoderUrl = () => `${baseUrl()}basis/`;

export interface PbrTag {
  surface: PbrSurface;
  /** Repetición (veces que se repite la textura sobre la UV existente): la que ya tenía el material anterior. */
  repeat: readonly [number, number];
}
export function tagPbr(mat: THREE.Material, surface: PbrSurface, repeat: readonly [number, number]): void {
  mat.userData.pbr = { surface, repeat } satisfies PbrTag;
}

export interface PbrTextures { albedo: THREE.Texture; normal: THREE.Texture; orm: THREE.Texture }

let loader: KTX2Loader | null = null;
let aniso = 1;
/** Inicializa el KTX2Loader una sola vez: transcoder local + formatos destino según la GPU (`detectSupport`). */
export function initPbr(renderer: THREE.WebGLRenderer): KTX2Loader {
  if (!loader) {
    loader = new KTX2Loader();
    loader.setTranscoderPath(transcoderUrl());
    loader.detectSupport(renderer);
    aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()); // tope 8 aunque la GPU dé más (presupuesto VRAM)
  }
  return loader;
}
export const pbrAnisotropy = () => aniso;

function configure(tex: THREE.Texture, kind: PbrMap): THREE.Texture {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  // colorSpace correcto: albedo sRGB; normal y ORM lineales (NoColorSpace). Mipmaps: los KTX2 ya traen la
  // cadena (--genmipmap al codificar) y se generan si faltara alguno; filtrado lineal con mipmaps.
  tex.colorSpace = kind === "albedo" ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = aniso; // min(8, máximo de la GPU), fijado en initPbr
  tex.userData.pbrMap = kind;
  tex.needsUpdate = true;
  return tex;
}

const rawCache = new Map<PbrCode, Promise<PbrTextures>>();
function loadRaw(code: PbrCode): Promise<PbrTextures> {
  let p = rawCache.get(code);
  if (!p) {
    const l = loader!;
    p = Promise.all([
      l.loadAsync(pbrUrl(code, "albedo")),
      l.loadAsync(pbrUrl(code, "normal")),
      l.loadAsync(pbrUrl(code, "orm")),
    ]).then(([albedo, normal, orm]) => {
      orm.channel = 0; // aoMap desde `uv` (sin uv2 en el nivel), ver cabecera
      return { albedo: configure(albedo, "albedo"), normal: configure(normal, "normal"), orm: configure(orm, "orm") };
    });
    p.catch(() => rawCache.delete(code)); // un fallo no se cachea: se podrá reintentar
    rawCache.set(code, p);
  }
  return p;
}

const repCache = new Map<string, Promise<PbrTextures>>();
/** Texturas listas para un material: las crudas del código clonadas con la repetición pedida (caché por código+repetición). */
export function loadPbrTextures(code: PbrCode, repeat: readonly [number, number]): Promise<PbrTextures> {
  const key = `${code}|${repeat[0]}|${repeat[1]}`;
  let p = repCache.get(key);
  if (!p) {
    p = loadRaw(code).then((raw) => {
      // El clon re-aplica el configure: colorSpace/anisotropía/filtros no se dan por heredados del crudo.
      const clone = (t: THREE.Texture, kind: PbrMap) => { const c = configure(t.clone(), kind); c.repeat.set(repeat[0], repeat[1]); c.needsUpdate = true; return c; };
      return { albedo: clone(raw.albedo, "albedo"), normal: clone(raw.normal, "normal"), orm: clone(raw.orm, "orm") };
    });
    repCache.set(key, p);
  }
  return p;
}

/**
 * Pone los mapas PBR en un material existente. Se conserva su `color` (tiñe como el mapa procedural anterior,
 * casi gris), su `emissive`/`emissiveMap`, su `normalScale` y sus escalares `roughness`/`metalness`: no cambia
 * el tono global, no añade luces y —importante— no cambia el sonido de impactos/pasos, porque `surfaceOf`
 * (surfaces.ts, vía main/gun) clasifica la superficie por esos escalares. El ORM modula sobre el escalar igual
 * que hacían los mapas procedurales (que tampoco eran 1).
 * shortcut: el escalar se conserva en vez de valer 1 (ORM absoluto del manifiesto); mejorarlo si surfaceOf
 * llegara a leer el ORM o si se acepta recalibrar la clasificación de sonido a la vez.
 */
export function applyPbrToMaterial(mat: THREE.MeshStandardMaterial, tex: PbrTextures): THREE.MeshStandardMaterial {
  mat.map = tex.albedo;
  mat.normalMap = tex.normal;
  mat.roughnessMap = tex.orm; // G
  mat.metalnessMap = tex.orm; // B
  mat.aoMap = tex.orm; // R (channel 0 = uv)
  mat.aoMapIntensity = 1;
  mat.userData.pbrApplied = true;
  mat.needsUpdate = true;
  return mat;
}

/** Material PBR nuevo (para superficies sin material previo al que aplicar). */
export async function createPbrMaterial(surface: PbrSurface, repeat: readonly [number, number] = [1, 1]): Promise<THREE.MeshStandardMaterial> {
  const tex = await loadPbrTextures(PBR_SURFACE_CODE[surface], repeat);
  return applyPbrToMaterial(new THREE.MeshStandardMaterial(), tex);
}

export interface PbrApplyResult { applied: number; failed: string[]; old: boolean }

/**
 * Aplica el PBR a todo material etiquetado con `tagPbr` bajo `root` (idempotente: los ya aplicados se saltan,
 * así se puede llamar al montar el mundo y otra vez cuando llega el kit GLB). Si un código falla, ese material
 * conserva el anterior. Con `?mats=old` no toca nada.
 */
export async function applyPbrSurfaces(root: THREE.Object3D, renderer: THREE.WebGLRenderer): Promise<PbrApplyResult> {
  if (matsOld()) return { applied: 0, failed: [], old: true };
  initPbr(renderer);
  const pending = new Map<string, { code: PbrCode; repeat: readonly [number, number]; mats: THREE.MeshStandardMaterial[] }>();
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    const tag = mat.userData.pbr as PbrTag | undefined;
    if (!mat.isMeshStandardMaterial || !tag || mat.userData.pbrApplied) return;
    const code = PBR_SURFACE_CODE[tag.surface];
    const key = `${code}|${tag.repeat[0]}|${tag.repeat[1]}`;
    const g = pending.get(key) ?? pending.set(key, { code, repeat: tag.repeat, mats: [] }).get(key)!;
    g.mats.push(mat);
  });
  let applied = 0; const failed: string[] = [];
  for (const g of pending.values()) {
    try {
      const tex = await loadPbrTextures(g.code, g.repeat);
      for (const mat of g.mats) { applyPbrToMaterial(mat, tex); applied++; }
    } catch (e) {
      failed.push(g.code);
      console.warn(`materiales PBR: ${g.code} no disponible, se mantiene el anterior`, e);
    }
  }
  return { applied, failed, old: false };
}

const bytesPerPixel = (kind: "albedo" | "normal" | "orm") => (kind === "normal" ? 1 : 0.5); // BC5 normal, BC1 albedo/ORM (transcodificado)
function textureBytes(tex: THREE.Texture, kind: "albedo" | "normal" | "orm"): number {
  const img = tex.image as { width?: number; height?: number; mipmaps?: { width: number; height: number }[] } | undefined;
  const bpp = bytesPerPixel(kind);
  if (img?.mipmaps?.length) return img.mipmaps.reduce((s, m) => s + m.width * m.height * bpp, 0);
  if (img?.width && img?.height) return img.width * img.height * bpp * (4 / 3); // base + mipmaps
  return 0;
}

/** VRAM estimada (MB) de las texturas PBR ya aplicadas bajo `root`, contando cada textura una sola vez. */
export function estimatePbrVramMb(root: THREE.Object3D): { mb: number; textures: number } {
  const seen = new Set<string>(); let bytes = 0;
  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh || Array.isArray(m.material)) return;
    const mat = m.material as THREE.MeshStandardMaterial;
    if (!mat.isMeshStandardMaterial || !mat.userData.pbrApplied) return;
    const add = (t: THREE.Texture | null, kind: "albedo" | "normal" | "orm") => {
      if (!t || seen.has(t.uuid)) return;
      seen.add(t.uuid); bytes += textureBytes(t, kind);
    };
    add(mat.map, "albedo"); add(mat.normalMap, "normal"); add(mat.roughnessMap, "orm");
  });
  return { mb: +(bytes / 1e6).toFixed(3), textures: seen.size };
}
