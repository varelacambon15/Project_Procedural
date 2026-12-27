// Sistema único de materiales (encargo 21): una paleta sobria de 3-4 colores por acabado, con la familia física de
// material elegida por era (pavonado/madera barnizada en clásica, cerakote/polímero en moderna, óxido en rústica,
// anodizado en sci-fi). Desgaste, grabados y vetas comparten texturas procedurales cacheadas: no hay materiales ni
// texturas nuevas por arma. Se descartan colores y marcas de los modelos de origen (salvo cristales y luces).
import * as THREE from "three";
import type { Paint, PartRole, RarityId } from "./types";
import type { Era } from "./eras";
import { TILE, textureUniform, type TexKind } from "./textures";
import { finishQuality, stylesFor, type FinishQuality, type WeaponStyles } from "./finish-data";
import { settings } from "../game/settings";
import datos from "../data/finishes.json";
const MADERAS = (datos as unknown as { madera: { prefijos: string[]; ids: string[] } }).madera;

type RGB = [number, number, number];
const hex = (h: number): RGB => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];
const WALNUT = hex(0x5a3e2a), DARK_WALNUT = hex(0x4a3426), BRASS = hex(0xa8844a);

/** Acabados: principal (cajón, guardamanos), mobiliario (culata, empuñadura), metal (cañón, piezas pequeñas) y acento.
 *  25/12: el mobiliario contrasta siempre con el cajón, el metal tira a acero frío y «Oxidado» es acero gastado con el
 *  óxido en los huecos (antes, marrón de arriba abajo). `front: "secondary"`: el guardamanos va del color del mobiliario. */
export const FINISHES: Paint[] = [
  { id: "black", color: hex(0x232528), secondary: hex(0x2c2e31), metal: hex(0x4a4f56), accent: hex(0x16181a) },
  { id: "olive", color: hex(0x4b5040), secondary: hex(0x26282a), metal: hex(0x3c4046), accent: hex(0x1a1b19) },
  { id: "sand", color: hex(0x857a66), secondary: hex(0x2b2c2d), metal: hex(0x3d4045), accent: hex(0x222220) },
  { id: "woodbrass", color: hex(0x2a2d33), secondary: hex(0x583824), metal: hex(0x4b5159), accent: hex(0x2a2a2a), wood: true },
  { id: "rust", color: hex(0x4a4a48), secondary: hex(0x38322c), metal: hex(0x55565a), accent: hex(0x221c18) },
  { id: "gunmetal", color: hex(0x4d535b), secondary: hex(0x222427), metal: hex(0x6a7079), accent: hex(0x18191a) },
  { id: "twotone", color: hex(0x212326), secondary: hex(0x73684f), metal: hex(0x4a4f56), accent: hex(0x151617), front: "secondary" },
  { id: "parkerized", color: hex(0x3d4140), secondary: hex(0x4b3020), metal: hex(0x565b5e), accent: hex(0x1b1c19), wood: true },
  // Sci-fi (sobrios: sin colores vivos salvo la veta de las legendarias)
  { id: "graphite", color: hex(0x2c2f33), secondary: hex(0x4b5057), metal: hex(0x6a7078), accent: hex(0x1a1c1f) },
  { id: "arctic", color: hex(0x9a9fa3), secondary: hex(0x33363a), metal: hex(0x565b61), accent: hex(0x24262a) },
  // (25/12)
  { id: "fde", color: hex(0x5d5140), secondary: hex(0x25272a), metal: hex(0x3f4348), accent: hex(0x1c1b19) },
  { id: "gray", color: hex(0x646a70), secondary: hex(0x26292c), metal: hex(0x3a3e43), accent: hex(0x1a1c1e) },
  { id: "olivefde", color: hex(0x3e4437), secondary: hex(0x6a5d46), metal: hex(0x3c4046), accent: hex(0x1a1b19), front: "secondary" },
  { id: "bronze", color: hex(0x5c4a3a), secondary: hex(0x222325), metal: hex(0x2f3236), accent: hex(0x191817) },
  { id: "satin", color: hex(0x8b8f94), secondary: hex(0x27292c), metal: hex(0x5c6167), accent: hex(0x1c1e20) },
];
export const FINISH_WEIGHTS = [2.4, 1.3, 1.2, 1.1, 0.8, 1.2, 1.2, 1, 1.4, 1, 1.2, 1.1, 1, 0.9, 0.9];
/** Color vigente de un acabado por su id: las armas guardadas estrenan la paleta sin tocar la partida. */
const VIGENTE = new Map(FINISHES.map((f) => [f.id, f]));

type Slot = ("primary" | "secondary" | "metal" | "accent" | "wood" | "highlight" | "engrave" | "polimero");
const ROLE_SLOT: Partial<Record<PartRole | "sight", Slot>> = {
  receiver: "primary", body: "primary", frame: "primary", slide: "primary", front: "primary", pump: "primary",
  stock: "secondary", grip: "secondary", device: "accent",
  barrel: "metal", muzzle: "metal", charging: "metal", trigger: "metal",
  magazine: "metal", scope: "accent", sight: "accent",
};
export { finishQuality };
/** Calidad configurada en este momento (Medio en PC, Bajo en táctil/Android). */
export const currentFinishQuality = () => finishQuality(settings.quality);

/**
 * Textura compartida por familia y desgaste, proyectada en caja (sin UV): el canal R da el grano, el G los
 * desconchones y arañazos, el B la rugosidad. El borde gastado se calcula con la UV de cada cara (0..1 por cara),
 * así funciona también en las piezas fusionadas por `mergeStatic`. En Bajo no se instala el shader: color plano.
 */
function addTexture(m: THREE.MeshStandardMaterial, style: WeaponStyles["primary"], quality: FinishQuality, kind: TexKind, tile: number, metal: RGB) {
  const low = quality === "low", u = low ? null : textureUniform(kind, style.wear), fam = style.family;
  // El metal expuesto del óxido o de la madera no debe parecer plata pulida: cada familia desgasta a su manera.
  const bareLight = fam === "rust" ? 0.45 : fam === "varnished" ? 0.32 : fam === "parkerized" ? 0.6 : fam === "cerakote" || fam === "anodized" || fam === "polymer" ? 0.75 : 1;
  // Cantos: cuánto aclara el filo. El metal pintado enseña el acero; el polímero y la madera solo se pulen un poco.
  const canto = fam === "polymer" ? 0.3 : fam === "varnished" ? 0.35 : fam === "anodized" ? 0.55 : fam === "cerakote" ? 0.7 : 1, bump = fam === "rust" || fam === "varnished" ? 0.45 : fam === "polymer" ? 1.4 : 1;
  const blando = fam === "polymer" || fam === "varnished";
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uMetalC = { value: new THREE.Color().setRGB(...metal, THREE.SRGBColorSpace) };
    if (!low) { sh.uniforms.uDetail = u!; sh.uniforms.uTile = { value: tile }; sh.uniforms.uWear = { value: style.wear }; sh.uniforms.uEdge = { value: style.edge }; sh.uniforms.uBare = { value: bareLight }; sh.uniforms.uCanto = { value: canto }; sh.uniforms.uOxido = { value: fam === "rust" ? 1 : 0 }; }
    if (!low) sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;\nvarying vec3 vObjN;\nvarying vec2 vEdgeUv;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj = position; vObjN = normal; vEdgeUv = uv;");
    // Metal o no (ver zonas.ts): el azul del color de vértice baja donde la pieza es metal; rojo y verde son la oclusión
    const zona = `#ifdef USE_COLOR
  float f21Zona = clamp((1.0 - vColor.b / max(vColor.r, 1e-3)) / 0.9, 0.0, 1.0); float f21Ao = vColor.r;
#else
  float f21Zona = 0.0; float f21Ao = 1.0;
#endif
  diffuseColor.rgb = mix(diffuseColor.rgb, uMetalC, smoothstep(0.35, 0.65, f21Zona));`;
    if (low) { sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uMetalC;").replace("#include <color_fragment>", `${zona}\n  diffuseColor.rgb *= f21Ao;`); return; }
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
varying vec3 vObj; varying vec3 vObjN; varying vec2 vEdgeUv;
uniform sampler2D uDetail; uniform float uTile; uniform float uWear; uniform float uEdge; uniform float uBare; uniform float uCanto; uniform float uOxido; uniform vec3 uMetalC;
float f21Bare; float f21Edge; float f21M;`)
      .replace("#include <color_fragment>", `${zona}
{
  f21M = smoothstep(0.35, 0.65, f21Zona);
  vec3 an = abs(vObjN);
  vec2 uvp = an.x > an.y && an.x > an.z ? vObj.zy : an.y > an.z ? vObj.xz : vObj.xy;
  vec4 det = texture2D(uDetail, uvp / uTile);
  diffuseColor.rgb *= mix(det.r * 1.275, 1.0, f21M * 0.6);
  // Huecos: la oclusión oscurece más que antes (la mugre se queda dentro)
  float hueco = 1.0 - f21Ao;
  diffuseColor.rgb *= f21Ao * (1.0 - 0.35 * smoothstep(0.15, 0.7, hueco));
  // Óxido: solo en los huecos y a manchas, sobre acero gastado
  float ox = uOxido * smoothstep(0.78, 1.15, (1.0 - det.r) * 1.5 + hueco * 1.1 + det.g * 0.3) * (1.0 - 0.6 * f21M);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.085, 0.040, 0.020) * (0.7 + det.r * 0.5), ox * 0.75);
  // Cantos: donde la superficie dobla hacia fuera (curvatura con las derivadas de la normal), se gasta y coge luz
  vec3 cn = normalize(vNormal), cp = -vViewPosition; vec3 px = dFdx(cp), py = dFdy(cp), nx = dFdx(cn), ny = dFdy(cn);
  float curva = (dot(nx, px) + dot(ny, py)) / max(dot(px, px) + dot(py, py), 1e-9);
  float eb = min(min(vEdgeUv.x, 1.0 - vEdgeUv.x), min(vEdgeUv.y, 1.0 - vEdgeUv.y));
  f21Edge = max((1.0 - smoothstep(0.0, 0.09, eb)) * uWear, smoothstep(70.0, 420.0, curva) * (0.45 + uWear) * (0.55 + 0.9 * det.b * det.r)) * uEdge;
  float k = mix(uCanto, 1.0, f21M);
  f21Bare = clamp((f21Edge * 0.75 + det.g * uWear * 0.28) * k, 0.0, 0.85);
  // Acero desnudo en bordes y arañazos: más claro, sin teñir con el color de effects del juego
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * 1.25 + vec3(0.10, 0.10, 0.11), f21Bare * mix(uBare, 1.0, f21M));
}`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
{
  vec3 ar = abs(vObjN);
  vec2 uvr = ar.x > ar.y && ar.x > ar.z ? vObj.zy : ar.y > ar.z ? vObj.xz : vObj.xy;
  vec4 dr = texture2D(uDetail, uvr / uTile);
  roughnessFactor = mix(roughnessFactor, 0.5, f21M);
  roughnessFactor = clamp(roughnessFactor * mix(1.18, 0.80, dr.b), ${WEAPON_MIN_ROUGH}, 1.0);
  roughnessFactor = mix(roughnessFactor, 0.34 + (1.0 - uBare) * 0.45, clamp(f21Edge * 0.55 + dr.g * uWear * 0.18, 0.0, 0.7));
}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>
metalnessFactor = clamp(mix(metalnessFactor, ${WEAPON_MAX_METAL}, f21M) + f21Bare * ${blando ? "0.0" : "0.25"}, 0.0, 1.0);`)
      // Relieve suave del acabado (encargo texturas): el grano del detalle inclina la normal un poco; sin textura de
      // normales aparte y sin UV (los derivados de pantalla dan el relieve a cualquier distancia de la mira).
      .replace("#include <normal_fragment_begin>", `#include <normal_fragment_begin>
{
  vec3 an2 = abs(vObjN);
  vec2 uvn = an2.x > an2.y && an2.x > an2.z ? vObj.zy : an2.y > an2.z ? vObj.xz : vObj.xy;
  float wb = texture2D(uDetail, uvn / uTile).r;
  normal = normalize(normal + vec3(-dFdx(wb), -dFdy(wb), 0.0) * ${bump.toFixed(2)});
}`);
  };
  m.customProgramCacheKey = () => `f21b|${quality}|${bump}|${blando}`;
}

const cache = new Map<string, THREE.MeshStandardMaterial>();
/** Luminancia mínima (sRGB) de cualquier color de acabado. */
export const MIN_LUM = 0.16;
/** Tope de brillo del arma: la rugosidad efectiva nunca baja de aquí y el entorno del arma nunca sube de aquí.
 *  Un metal casi espejo con envMapIntensity alto devuelve blanco quemado el entorno de estudio al apuntar
 *  (smg n=7 18,5 % de píxeles saturados; lmg n=1-4-10 caras blancas). OJO: el arma en primera persona se
 *  renderiza por vmCam (capa 1) y applyEnvIntensity(scene) no la alcanza, así que el tope se fija en
 *  envMapIntensity al crear el material, no vía userData.envBoost (que solo manda en el arma vista en el mundo). */
export const WEAPON_MIN_ROUGH = 0.48;
/** Metal casi espejo (0,85-0,92) = blanco quemado al apuntar: el metal pintado no pasa de aqui. */
export const WEAPON_MAX_METAL = 0.55;
export const WEAPON_MAX_ENV = 0.7;
function aclara(c: RGB): RGB { const l = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], k = l < MIN_LUM ? MIN_LUM / Math.max(0.01, l) : 1; return c.map((v) => Math.min(1, v * k)) as RGB; }
function slotColor(f: Paint, slot: Slot, styles: WeaponStyles): RGB {
  f = VIGENTE.get(f.id) ?? f;
  if (slot === "primary") return (f.color ?? [0.18, 0.19, 0.2]) as RGB;
  if (slot === "metal") {
    // El parkerizado moderno refleja menos y muestra más difuso: se oscurece para que no parezca acero sin pintar
    const m = (f.metal ?? [0.2, 0.2, 0.22]) as RGB, k = styles.metal.family === "parkerized" ? 0.62 : 1;
    return [m[0] * k, m[1] * k, m[2] * k];
  }
  if (slot === "accent") return (f.accent ?? [0.12, 0.12, 0.13]) as RGB;
  if (slot === "highlight") return BRASS;
  if (slot === "engrave") {
    const m = f.metal ?? [0.2, 0.2, 0.22], a = f.accent ?? [0.12, 0.12, 0.13];
    return [m[0] * 0.65 + a[0] * 0.35, m[1] * 0.65 + a[1] * 0.35, m[2] * 0.65 + a[2] * 0.35];
  }
  if (slot === "polimero") return (f.wood ? [0.15, 0.15, 0.155] : f.secondary ?? [0.2, 0.2, 0.2]) as RGB;
  if (slot === "wood") return styles.wood.family === "varnished" ? (f.wood && f.secondary ? f.secondary as RGB : styles.wear > 0.7 ? DARK_WALNUT : WALNUT) : (f.secondary ?? [0.2, 0.2, 0.2]) as RGB;
  return (f.secondary ?? [0.2, 0.2, 0.2]) as RGB;
}
/** Mobiliario que no puede ser de madera (culatas esqueleto, empuñaduras de goma): polímero, aunque la era lleve madera. */
const POLIMERO = stylesFor("modern").secondary;
const estilo = (s: WeaponStyles, slot: Slot) => (slot === "polimero" ? { ...POLIMERO, wear: s.wear } : s[slot]);
function material(f: Paint, slot: Slot, styles: WeaponStyles, bright = 1, tex?: TexKind): THREE.MeshStandardMaterial {
  const kind = tex ?? estilo(styles, slot).kind;
  const key = `${f.id}|${slot}|${styles.primary.family}|${styles.quality}|${styles.wear.toFixed(2)}|${kind}|${bright}`;
  let m = cache.get(key);
  if (!m) {
    const style = estilo(styles, slot);
    const rgb = aclara(slotColor(f, slot, styles));
    if (bright !== 1) for (let i = 0; i < 3; i++) rgb[i] = Math.min(1, rgb[i] * bright);
    m = new THREE.MeshStandardMaterial({
      name: slot === "wood" ? "Wood" : slot === "engrave" ? "Engrave" : slot,
      vertexColors: true, color: new THREE.Color().setRGB(...rgb, THREE.SRGBColorSpace), flatShading: false,
      roughness: Math.max(style.roughness, WEAPON_MIN_ROUGH), metalness: slot === "highlight" ? style.metalness : Math.min(style.metalness, WEAPON_MAX_METAL),
    });
    // Tope de entorno fijado en el material (el arma FP no pasa por applyEnvIntensity): el latón de las
    // legendarias (highlight) conserva su brillo y su boost; el resto acota el reflejo del entorno
    m.envMapIntensity = slot === "highlight" ? 1 : WEAPON_MAX_ENV;
    m.userData.envBoost = slot === "highlight" ? 1.5 : 1; // sin sobreprecio si applyEnvIntensity alcanza al material
    m.userData.metalC = new THREE.Color().setRGB(...aclara(slotColor(f, "metal", styles)), THREE.SRGBColorSpace); // (lo que va marcado como metal: zonas.ts; lo lee también ligera.ts)
    addTexture(m, style, styles.quality, kind, slot === "engrave" ? TILE * 0.45 : TILE, aclara(slotColor(f, "metal", styles)));
    cache.set(key, m);
  }
  return m;
}
/** Acero visto (tambores, cañones): el metal del acabado aclarado ×2,2, sin pasar del gris del inoxidable. Con los metales ya claros salía blanco, de plástico. */
export const ACERO_MAX = 0.6;
const brilloAcero = (c: RGB) => Math.max(1, Math.min(2.2, ACERO_MAX / (0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2])));
/** Vainas de las cintas de munición a la vista: latón mate y algo tiznado, igual en todas las armas y rarezas. */
function brassCases(f: Paint, styles: WeaponStyles) {
  const key = `cinta|${styles.quality}|${styles.wear.toFixed(2)}`; let m = cache.get(key);
  if (!m) { m = material(f, "metal", styles, 1, "brass").clone(); m.name = "cinta"; m.color.setRGB(0.56, 0.42, 0.21, THREE.SRGBColorSpace); m.metalness = 0.5; m.roughness = 0.52; cache.set(key, m); }
  return m;
}
const keep = (m: THREE.Material) => /Lens|Glass|legendvein/i.test(m.name) || (m as THREE.MeshBasicMaterial).isMeshBasicMaterial;
/** Modelos con la junta del guardamanos en zigzag: en dos tonos se vería el corte. */ const UN_TONO = new Set(["x-t-lince"]);
/** Modelos cuyo mobiliario es de madera de verdad (culata y empuñadura con esa forma). */
const MADERA = new Set(MADERAS.ids); export const deMadera = (from: string) => MADERA.has(from) || MADERAS.prefijos.some((p) => from.startsWith(p));
const isWoodSrc = (m: THREE.Material) => /Wood|Handle|Brown/i.test(m.name);
const lum = (m: THREE.Material) => { const c = (m as THREE.MeshStandardMaterial).color; return c ? 0.3 * c.r + 0.59 * c.g + 0.11 * c.b : 0.5; };

/**
 * Repinta una pieza con el estilo común del arma. Las piezas multicolor conservan su contraste interno: el material
 * más oscuro pasa a acento o metal, la madera de origen a mobiliario (o madera barnizada, solo en eras que la usan).
 * Con `accessory` (accesorio montado, encargo 85) la carcasa toma el color primary del arma en vez del acento casi
 * negro, y además se conservan los insertos y emisivos propios (inserto, Emiss): retículas, puntos y lentes intactos.
 */
export function applyFinish(
  obj: THREE.Object3D, role: PartRole | "sight", f: Paint, legendary = false, highlight = false,
  era?: Era, _rarity?: RarityId, accessory = false, from?: string,
) {
  const styles = stylesFor(era, finishQuality(settings.quality));
  // Madera solo donde la había: en los modelos clásicos y en los que traen la pieza de madera. Lo demás, polímero.
  const conMadera = styles.wood.family === "varnished" || !!f.wood, wooden = conMadera && (from === undefined || deMadera(from));
  const mueble: Slot = wooden ? "wood" : conMadera ? "polimero" : "secondary";
  const slot: Slot = legendary && highlight ? "highlight" : accessory ? "primary" : role === "front" && !UN_TONO.has(from ?? "") && (VIGENTE.get(f.id) ?? f).front === "secondary" ? "secondary" : ROLE_SLOT[role] ?? "primary";
  const meshes: THREE.Mesh[] = [];
  obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
  const kept = (m: THREE.Material) => keep(m) || (accessory && /inserto|Emiss/i.test(m.name));
  const all = meshes.flatMap((m) => ([] as THREE.Material[]).concat(m.material)).filter((m) => !kept(m));
  const lums = [...new Set(all.map(lum))].sort((a, b) => a - b);
  const darkest = lums.length > 1 ? lums[0] : -1;
  const pick = (m: THREE.Material): THREE.Material => {
    if (kept(m)) return m;
    let s: Slot = slot;
    if (/laton_cinta/.test(m.name)) return brassCases(f, styles);
    if (/procmetal/.test(m.name)) s = "metal";
    else if (/procpad/.test(m.name)) s = "accent";
    else if (/proctape/.test(m.name)) s = conMadera ? "polimero" : "secondary";
    else if (/procgrip/.test(m.name)) return material(f, conMadera ? "polimero" : "secondary", styles, 1, "stipple");
    else if (/procsteel/.test(m.name)) return material(f, "metal", styles, brilloAcero(aclara(slotColor(f, "metal", styles))));
    else if (/proccheck/.test(m.name)) return material(f, mueble, styles, 1, "checker");
    else if (/procwood/.test(m.name)) s = mueble;
    else if (/procengrave/.test(m.name)) return material(f, "engrave", styles);
    else if (/procrust/.test(m.name)) return material(f, "metal", styles, 1, "rust");
    else if (/procdisplay|simmark/.test(m.name)) s = "accent";
    // Colores del modelo de origen se apagan: una legendaria solo tiene latón + su veta, nunca arcoíris
    else if (/Red|Blue|Cerulean|Green|Orange|Emiss/i.test(m.name)) s = "accent";
    else if (isWoodSrc(m) && (s === "primary" || s === "secondary")) s = conMadera ? "wood" : "secondary";
    else if (s === "secondary") s = role === "front" ? "secondary" : mueble;
    else if (s === "primary" && lums.length > 1 && lum(m) === darkest) s = "metal";
    return material(f, s, styles);
  };
  for (const m of meshes) {
    m.material = Array.isArray(m.material) ? m.material.map(pick) : pick(m.material);
    const g = m.geometry;
    if (!g.attributes.color) g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
    // El shader de bordes necesita UV aunque la malla original no las tuviera; 0.5 = "sin borde"
    if (!g.attributes.uv) g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2).fill(0.5), 2));
  }
}
