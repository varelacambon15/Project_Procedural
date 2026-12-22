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
import { settings } from "./settings";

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

/**
 * (E30) Media lineal RGB del albedo de cada KTX2 (nivel de mip 1×1, decodificado sRGB): medida en el navegador con
 * `puente/herramientas/e30albedo.mjs`. Sirve para que el escaneo aporte DETALLE (variación de luminancia relativa a
 * su media) sin imponer su tono: el hormigón M01 tiene media 0,03 y, puesto tal cual como `map`, oscurecía el suelo
 * claro del hall y del campo (paso 2). Si se regeneran los KTX2, volver a medir.
 */
export const PBR_ALBEDO_MEAN: Record<PbrCode, readonly [number, number, number]> = {
  M01: [0.0305, 0.0305, 0.022], M02: [0.2708, 0.2388, 0.1527], M03: [0.0435, 0.0329, 0.0103], M04: [0.1527, 0.1527, 0.13],
  M05: [0.2708, 0.2708, 0.3053], M06: [0.4072, 0.4072, 0.4072], M07: [0.1246, 0.0421, 0.0151], M08: [0.2349, 0.0887, 0.0329],
  M09: [0.0159, 0.0159, 0.0159], M10: [0.0844, 0.053, 0.0407], M11: [0.2964, 0.2964, 0.3327], M12: [0.006, 0.0103, 0.024],
};
/** (E30) Fuerza del detalle de luminancia del albedo por código: 0 = color liso, 1 = contraste completo del escaneo. */
export const PBR_DETAIL_K: Record<PbrCode, number> = {
  M01: 0.55, M02: 0.6, M03: 0.5, M04: 0.5, M05: 0.6, M06: 0.6, M07: 0.75, M08: 0.7, M09: 0.4, M10: 0.75, M11: 0.45, M12: 0.35,
};
/** (E30) Escala del mapa de normales PBR (los procedurales iban a 0,45: el relieve escaneado aguanta más). */
export const PBR_NORMAL_SCALE = 0.9;
const LUM = [0.2126, 0.7152, 0.0722] as const;
export const pbrLum = (c: readonly [number, number, number]) => c[0] * LUM[0] + c[1] * LUM[1] + c[2] * LUM[2];
/** (E30) Calidad Baja: versión ligera de los KTX2 (se descarta el nivel de 1024/512 px: ¼ de VRAM). */
export const pbrLight = () => settings.quality === "low";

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
  // (E30) Los KTX2 traen la cadena completa: generarla otra vez en GPU fallaba en formatos comprimidos
  // («glGenerateMipmap: Texture format does not support mipmap generation», un aviso por textura).
  tex.generateMipmaps = !(tex as THREE.CompressedTexture).isCompressedTexture;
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
      if (pbrLight()) for (const t of [albedo, normal, orm]) dropTopMip(t);
      return { albedo: configure(albedo, "albedo"), normal: configure(normal, "normal"), orm: configure(orm, "orm") };
    });
    // Un fallo no se cachea: se podrá reintentar, pero solo una vez. En un build sin los
    // KTX2 cada mapa de incursión volvía a pedir las 36 texturas (y a llenar la consola).
    p.catch(() => { rawCache.delete(code); misses.set(code, (misses.get(code) ?? 0) + 1); });
    rawCache.set(code, p);
  }
  return p;
}

/** Quita el nivel de mip superior de una textura comprimida (mitad de lado, ¼ de memoria) antes de subirla. */
export function dropTopMip(t: THREE.Texture): THREE.Texture {
  const mips = t.mipmaps as { width: number; height: number }[] | undefined;
  if (!mips || mips.length < 2) return t;
  t.mipmaps = mips.slice(1);
  t.image = { ...(t.image as object), width: mips[1].width, height: mips[1].height };
  return t;
}

const misses = new Map<PbrCode, number>(), MAX_MISSES = 2, missing = (c: PbrCode) => (misses.get(c) ?? 0) >= MAX_MISSES;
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
 * Pone los mapas PBR en un material existente. Se conserva su `color`, su `emissive`/`emissiveMap` y sus escalares
 * `roughness`/`metalness`: no cambia el tono, no añade luces y no cambia el sonido de impactos/pasos (`surfaceOf`,
 * surfaces.ts, clasifica por esos escalares y por el color). El ORM modula sobre el escalar.
 *
 * (E30) Identidad de color: el albedo escaneado ya NO sustituye al mapa de color. Entra como detalle de luminancia
 * relativo a su media (`PBR_ALBEDO_MEAN`, fuerza `PBR_DETAIL_K`), muestreado con la UV del mapa de normales PBR:
 * - mapa de diseño propio (suelo rico, paneles, mapas de GLB): se conserva y el escaneo solo le añade grano/manchas;
 * - mapa procedural de surfmaps (gris casi neutro): se retira y su media pasa a un tinte, así el tono medio no cambia;
 * - sin mapa: el color del material manda.
 * En el paso 2 el albedo iba tal cual y el hall/campo pasaron de gris claro a hormigón casi negro (media M01 = 0,03).
 */
interface PbrDetail { pbrAlbedo: { value: THREE.Texture }; pbrInvMean: { value: number }; pbrK: { value: number }; pbrTint: { value: THREE.Vector3 } }
/**
 * Las normales van en KTX2 con `toktx --normal_mode`: X en RGB e Y en alfa (dos planos ETC1S, más precisos que uno RGB).
 * El trozo de three lee XYZ de RGB: ahí salía (x,x,x), casi cero en lo plano, y al normalizar daba ruido y NaN (bloques
 * negros tras el bloom). Se leen X e Y de donde están y se reconstruye Z.
 */
export const PBR_NORMAL_CHUNK = THREE.ShaderChunk.normal_fragment_maps.replace(
  "vec3 mapN = texture2D( normalMap, vNormalMapUv ).xyz * 2.0 - 1.0;",
  "vec3 mapN; mapN.xy = texture2D( normalMap, vNormalMapUv ).ra * 2.0 - 1.0; mapN.z = sqrt( max( 0.0, 1.0 - dot( mapN.xy, mapN.xy ) ) );",
);
const detail = new WeakMap<THREE.Material, PbrDetail>();
/** Albedo PBR (detalle) de un material ya aplicado: para anisotropía y VRAM. */
export const pbrAlbedoOf = (m: THREE.Material): THREE.Texture | null => detail.get(m)?.pbrAlbedo.value ?? null;
/** Uniformes del detalle PBR de un material (tests y ajustes). */
export const pbrDetailOf = (m: THREE.Material) => detail.get(m) ?? null;

export function applyPbrToMaterial(mat: THREE.MeshStandardMaterial, tex: PbrTextures, code?: PbrCode): THREE.MeshStandardMaterial {
  // Idempotente: un material compartido por muchas mallas llega varias veces; el shader se inyecta una sola vez
  // (inyectarlo dos veces redefinía los uniformes y el programa no compilaba).
  const had = detail.get(mat);
  if (had) { had.pbrAlbedo.value = tex.albedo; return mat; }
  const old = mat.map;
  let tint: readonly [number, number, number] = [1, 1, 1];
  if (old?.userData?.surfmap) { tint = (old.userData.meanLin as [number, number, number] | undefined) ?? [0.6, 0.6, 0.6]; mat.map = null; }
  mat.normalMap = tex.normal;
  mat.normalScale.set(PBR_NORMAL_SCALE, PBR_NORMAL_SCALE);
  mat.roughnessMap = tex.orm; // G
  mat.metalnessMap = tex.orm; // B
  mat.aoMap = tex.orm; // R (channel 0 = uv)
  mat.aoMapIntensity = 1;
  const mean = code ? PBR_ALBEDO_MEAN[code] : null;
  const u: PbrDetail = {
    pbrAlbedo: { value: tex.albedo },
    pbrInvMean: { value: mean ? 1 / Math.max(1e-3, pbrLum(mean)) : 0 },
    pbrK: { value: mean && code ? PBR_DETAIL_K[code] : 0 },
    pbrTint: { value: new THREE.Vector3(...tint) },
  };
  detail.set(mat, u); // (fuera de userData: Material.copy lo serializa a JSON y una textura no sobrevive)
  const prev = mat.onBeforeCompile;
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, u);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <normal_fragment_maps>", PBR_NORMAL_CHUNK)
      .replace("#include <common>", "#include <common>\nuniform sampler2D pbrAlbedo; uniform float pbrInvMean; uniform float pbrK; uniform vec3 pbrTint;")
      .replace("#include <map_fragment>", `#include <map_fragment>
#ifdef USE_NORMALMAP
{
  float pbrL = dot(texture2D(pbrAlbedo, vNormalMapUv).rgb, vec3(0.2126, 0.7152, 0.0722)) * pbrInvMean;
  diffuseColor.rgb = min(diffuseColor.rgb * pbrTint * mix(1.0, clamp(pbrL, 0.3, 2.0), pbrK), vec3(1.0));
}
#endif`);
  };
  const prevKey = mat.customProgramCacheKey.bind(mat);
  mat.customProgramCacheKey = () => `${prevKey()}|pbr31`;
  mat.userData.pbrApplied = true;
  mat.needsUpdate = true;
  return mat;
}

/** Material PBR nuevo (para superficies sin material previo al que aplicar). */
export async function createPbrMaterial(surface: PbrSurface, repeat: readonly [number, number] = [1, 1]): Promise<THREE.MeshStandardMaterial> {
  const tex = await loadPbrTextures(PBR_SURFACE_CODE[surface], repeat);
  return applyPbrToMaterial(new THREE.MeshStandardMaterial(), tex, PBR_SURFACE_CODE[surface]);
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
    if (missing(code)) return;
    const key = `${code}|${tag.repeat[0]}|${tag.repeat[1]}`;
    const g = pending.get(key) ?? pending.set(key, { code, repeat: tag.repeat, mats: [] }).get(key)!;
    if (!g.mats.includes(mat)) g.mats.push(mat);
  });
  let applied = 0; const failed: string[] = [];
  for (const g of pending.values()) {
    if (missing(g.code)) continue;
    try {
      const tex = await loadPbrTextures(g.code, g.repeat);
      for (const mat of g.mats) { applyPbrToMaterial(mat, tex, g.code); applied++; }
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
    add(pbrAlbedoOf(mat), "albedo"); add(mat.normalMap, "normal"); add(mat.roughnessMap, "orm");
  });
  return { mb: +(bytes / 1e6).toFixed(3), textures: seen.size };
}
