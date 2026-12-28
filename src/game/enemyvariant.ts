// Aspecto de los enemigos por sitio y por rango. Tres reglas, iguales en todo el juego, para leerlos de un vistazo:
//   · la tela del uniforme dice DÓNDE están (camuflaje, polvo y desgaste de cada tema);
//   · chaleco, acento y visor dicen QUÉ hacen (los colores de su tipo, que no cambian);
//   · el casco y las hombreras dicen CUÁNTO mandan: tela = tropa, acero = especialista, latón = élite, hueso = mando.
// Encima, calcomanías de verdad: galones, emblema de la unidad, número y símbolo de su papel en la espalda.
// No añade triángulos al cuerpo (se pinta por vértice al fundir) salvo las calcomanías (8) y no toca vida ni daño.
import * as THREE from "three";
import { GRADOS, type Grado } from "./grados";

export type FoeTheme = "base" | "datacore" | "foundry" | "labyrinth" | "arena" | "biolab" | "archive" | "reactor" | "skyline" | "nexus" | "citadel";
export type Mochila = "caja" | "tubo" | "rollo" | "concha" | "rejilla";
export interface ThemeDress { /** Tela y segundo tono del camuflaje. */ cloth: number; camo: number; /** Correas, botas y armazón. */ dark: number; /** Polvo que se pega de rodilla para abajo. */ dust: number; /** Desgaste de cantos (0 nuevo … 1 molido). */ wear: number; /** Tamaño de las manchas (m) y si son bandas. */ patch: number; bands?: boolean; mochila: Mochila; /** Chapa de los robots. */ plate: number }
export const THEME_DRESS: Record<FoeTheme, ThemeDress> = {
  base: { cloth: 0x59614f, camo: 0x3b4236, dark: 0x25292c, dust: 0x4c4a42, wear: 0.4, patch: 0.7, mochila: "caja", plate: 0xa8b0b6 },
  datacore: { cloth: 0x465666, camo: 0x26313d, dark: 0x191e25, dust: 0x4a5056, wear: 0.25, patch: 0.5, bands: true, mochila: "rejilla", plate: 0x8fa6b8 },
  foundry: { cloth: 0x644a38, camo: 0x33271f, dark: 0x1e1916, dust: 0x17120f, wear: 1, patch: 0.9, mochila: "tubo", plate: 0x9a7a5c },
  labyrinth: { cloth: 0x6e6b68, camo: 0x474644, dark: 0x3a3a3a, dust: 0xb0aa9c, wear: 0.45, patch: 0.45, mochila: "caja", plate: 0xc4c2b8 },
  arena: { cloth: 0x35605e, camo: 0x1b393c, dark: 0x1c2024, dust: 0xb08a54, wear: 0.55, patch: 0.8, bands: true, mochila: "concha", plate: 0xd0b060 },
  biolab: { cloth: 0xa2ad9c, camo: 0x6d8070, dark: 0x2c3430, dust: 0x4c6e34, wear: 0.3, patch: 0.6, mochila: "tubo", plate: 0xb8c8b4 },
  archive: { cloth: 0x7a6448, camo: 0x4c3c2a, dark: 0x2a221a, dust: 0x94825f, wear: 0.6, patch: 0.6, mochila: "caja", plate: 0xb09a74 },
  reactor: { cloth: 0x76734a, camo: 0x3f402c, dark: 0x23221c, dust: 0x38372f, wear: 0.75, patch: 0.7, bands: true, mochila: "tubo", plate: 0xb8a23c },
  skyline: { cloth: 0x7a8791, camo: 0x4b5761, dark: 0x272c32, dust: 0x90908c, wear: 0.5, patch: 0.5, mochila: "rollo", plate: 0xa6b4c0 },
  nexus: { cloth: 0x2c4250, camo: 0x15222d, dark: 0x0f151a, dust: 0x1c3038, wear: 0.1, patch: 0.35, bands: true, mochila: "rejilla", plate: 0x5e8c96 },
  citadel: { cloth: 0x5e343a, camo: 0x341e24, dark: 0x1e191c, dust: 0x5a5254, wear: 0.65, patch: 0.8, mochila: "concha", plate: 0x9a6a6c },
};

/** Rango por tipo: 1 tropa, 2 especialista, 3 élite, 4 mando. Los jefes (y los que se quedan como están) no llevan. */
export type Rank = 1 | 2 | 3 | 4;
export const FOE_RANK: Record<string, Rank> = { gunner: 2, cybergrenadier: 2, small: 1, basic: 1, cyberpistol: 1, cyberrecruit: 1, cyberlight: 1, glitch: 1, cyberrifle: 2, cybershotgun: 2, sniper: 2, caster: 2, medic: 2, elite: 3, sturdy: 3, large: 3, guardian: 3, cyberelite: 3, commander: 4, cybercaptain: 4, cyberblade: 1, cybershock: 2, cyberbreacher: 3, cyberaxe: 3, cybertwin: 2, cybermarker: 2, cybersuppress: 3, cybersapper: 2, cyberhammer: 3, cybertech: 2, cyberplate: 2, cyberscout: 2 };
/** Pintura de casco y hombreras por rango (la tropa lo lleva de la tela). */
export const RANK_PAINT: Record<Rank, number | null> = { 1: null, 2: 0x87919a, 3: 0x7c6234, 4: 0xb9b3a2 };
/** Símbolo del papel, en la espalda. */
export type Role = "asalto" | "corta" | "tirador" | "energia" | "medico" | "escudo" | "pesado" | "mando" | "fallo";
export const FOE_ROLE: Record<string, Role> = { gunner: "asalto", cybergrenadier: "pesado", small: "asalto", basic: "asalto", cyberpistol: "asalto", cyberrecruit: "asalto", cyberlight: "tirador", cyberrifle: "asalto", cybershotgun: "corta", sniper: "tirador", caster: "energia", medic: "medico", elite: "pesado", cyberelite: "pesado", sturdy: "pesado", large: "pesado", guardian: "escudo", commander: "mando", cybercaptain: "mando", glitch: "fallo", cyberblade: "asalto", cybershock: "corta", cyberbreacher: "pesado", cyberaxe: "pesado", cybertwin: "asalto", cybermarker: "tirador", cybersuppress: "pesado", cybersapper: "asalto", cyberhammer: "pesado", cybertech: "asalto", cyberplate: "pesado", cyberscout: "tirador" };

let theme: FoeTheme | null = null;
/** Sitio donde se juega: lo ponen la incursión y sus variantes; `null` = campo de tiro y oleadas (uniforme de la casa). */
export function setFoeTheme(t: string | null) { theme = t && t in THEME_DRESS ? (t as FoeTheme) : null; }
export const foeTheme = () => theme;

/** Variante de un enemigo concreto: se fija al nacer y no cambia. */
export interface Variant { theme: FoeTheme; dress: ThemeDress; rank: Rank; role: Role; /** Número de la calcomanía, desgaste propio y desfase de las manchas. */ num: number; wear: number; off: number; /** Grado del soldado (grados.ts). */ grado?: Grado }
export function makeVariant(kindKey: string, rnd: () => number = Math.random, grado?: Grado): Variant | null {
  const rank = FOE_RANK[kindKey]; if (!rank) return null; const th = theme ?? "base", dress = kindKey === "medic" ? { ...THEME_DRESS[th], mochila: "caja" as const } : THEME_DRESS[th]; // (el botiquín es siempre el mismo: hay que reconocerlo)
  return { theme: th, dress, rank, role: FOE_ROLE[kindKey], num: Math.floor(rnd() * NUMS.length), wear: Math.min(1, dress.wear * (0.7 + rnd() * 0.6)), off: rnd(), grado };
}

const C = new THREE.Color(), D = new THREE.Color();
/** Color de una pieza según su ranura y su zona. `role` = colores del tipo (chaleco y acento). */
export function variantColor(v: Variant, slot: string, part: "cabeza" | "torso" | "hombro" | "resto", role: { vest: number; accent: number; suit: number }, out = new THREE.Color()): THREE.Color | null {
  const gr = v.grado ? GRADOS[v.grado].pintura : null, paint = gr ?? RANK_PAINT[v.rank], medic = v.role === "medico"; let c: number;
  if (part === "cabeza" && slot !== "mat_visor") {
    // (la armadura del casco va del color del rango; lo oscuro y el acento siguen diciendo de quién es)
    if (slot === "mat_oscuro") c = v.dress.dark; else if (slot === "mat_acento") c = role.accent; else c = paint ?? v.dress.cloth;
    return out.set(c);
  }
  if (part === "hombro" && (gr !== null || v.rank >= 3) && (slot === "mat_chaleco" || slot === "mat_acento")) return out.set(paint!);
  if (slot === "mat_traje") { out.set(v.dress.cloth); return medic ? out.lerp(C.set(role.suit), 0.7) : out; } // (el sanitario sigue siendo el de blanco)
  if (slot === "mat_oscuro") return out.set(v.dress.dark);
  // (en el torso manda el papel; en brazos y piernas las placas se van a la tela del sitio)
  const limb = part === "torso" ? 0 : medic ? 0 : 0.6;
  if (slot === "mat_chaleco") { out.set(role.vest).lerp(C.set(role.accent), 0.3); return medic && part !== "torso" ? out.lerp(C.set(role.suit), 0.8) : out.lerp(C.set(v.dress.cloth).multiplyScalar(0.8), limb); }
  if (slot === "mat_acento") return out.set(role.accent).lerp(C.set(v.dress.cloth), limb * 0.6);
  return null;
}
/** Polvo del tema de rodilla para abajo: `y` = altura del vértice sobre el suelo (m) y `n` = ruido de esa cara (0..1). */
export function dustAt(v: Variant, y: number, n: number): number { return THREE.MathUtils.clamp((0.52 - y) / 0.5, 0, 1) * (0.35 + 0.55 * v.wear) * (0.55 + 0.6 * n); }
export function dustColor(v: Variant, base: THREE.Color, k: number, out: THREE.Color) { return out.copy(base).lerp(D.set(v.dress.dust), k); }

// ---------- Calcomanías ----------
const CELL = 96, COLS = 8, ROLES: Role[] = ["asalto", "corta", "tirador", "energia", "medico", "escudo", "pesado", "mando", "fallo"], THEMES = Object.keys(THEME_DRESS) as FoeTheme[];
export const NUMS = ["07", "12", "19", "24", "31", "38", "46", "53", "60", "77", "82", "95"] as const;
/** Casilla del atlas: rangos, papeles, emblemas y números, en ese orden. */
export function decalCell(k: "rango" | "papel" | "tema" | "num", v: Variant): number { return k === "rango" ? v.rank - 1 : k === "papel" ? 4 + ROLES.indexOf(v.role) : k === "tema" ? 4 + ROLES.length + THEMES.indexOf(v.theme) : 4 + ROLES.length + THEMES.length + v.num; }
const TOTAL = 4 + ROLES.length + THEMES.length + NUMS.length, ROWS = Math.ceil(TOTAL / COLS);
export function cellUv(i: number): [number, number, number, number] { const x = i % COLS, y = Math.floor(i / COLS); return [x / COLS, 1 - (y + 1) / ROWS, (x + 1) / COLS, 1 - y / ROWS]; }

const at = (x: number, y: number) => [CELL / 2 + x * CELL * 0.4, CELL / 2 + y * CELL * 0.4] as const;
function draw(g: CanvasRenderingContext2D, i: number) {
  const poly = (p: number[][], fill = true) => { g.beginPath(); p.forEach(([x, y], k) => (k ? g.lineTo(...at(x, y)) : g.moveTo(...at(x, y)))); if (fill) { g.closePath(); g.fill(); } else g.stroke(); }, ring = (x: number, y: number, r: number, fill = false, a = 0, b = 7) => { g.beginPath(); g.arc(...at(x, y), r * CELL * 0.4, a, b); if (fill) g.fill(); else g.stroke(); };
  g.fillStyle = g.strokeStyle = "#f2efe4"; g.lineWidth = CELL * 0.075; g.lineJoin = "miter"; g.lineCap = "butt";
  const star = (x: number, y: number, r: number) => poly(Array.from({ length: 10 }, (_, k) => { const a = -Math.PI / 2 + (k * Math.PI) / 5, q = k % 2 ? r * 0.42 : r; return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }));
  const chev = (y: number) => poly([[-0.8, y + 0.42], [0, y], [0.8, y + 0.42], [0.8, y + 0.7], [0, y + 0.28], [-0.8, y + 0.7]]);
  if (i < 4) { if (i === 0) chev(-0.35); else if (i === 1) { chev(-0.6); chev(-0.1); } else if (i === 2) { g.fillStyle = "#e8b83c"; chev(-0.95); chev(-0.45); chev(0.05); } else { g.fillStyle = "#e8b83c"; star(0, -0.35, 0.62); g.fillRect(...at(-0.8, 0.42), CELL * 0.64, CELL * 0.09); g.fillRect(...at(-0.8, 0.74), CELL * 0.64, CELL * 0.09); } return; }
  const r = ROLES[i - 4]; if (r) {
    if (r === "asalto") { poly([[-0.18, 0.9], [-0.18, -0.4], [0, -0.95], [0.18, -0.4], [0.18, 0.9]]); poly([[-0.62, 0.9], [-0.62, 0], [-0.46, -0.5], [-0.32, 0], [-0.32, 0.9]]); poly([[0.32, 0.9], [0.32, 0], [0.46, -0.5], [0.62, 0], [0.62, 0.9]]); }
    else if (r === "corta") { for (const x of [-0.45, 0.45]) { g.fillRect(...at(x - 0.3, -0.85), CELL * 0.24, CELL * 0.5); g.fillRect(...at(x - 0.36, 0.5), CELL * 0.29, CELL * 0.14); } }
    else if (r === "tirador") { ring(0, 0, 0.62); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) poly([[a * 0.3, b * 0.3], [a, b]], false); ring(0, 0, 0.1, true); }
    else if (r === "energia") { poly([[0.25, -1], [-0.6, 0.12], [-0.08, 0.12], [-0.25, 1], [0.6, -0.2], [0.08, -0.2]]); }
    else if (r === "medico") { g.fillStyle = "#d8342a"; poly([[-0.28, -0.85], [0.28, -0.85], [0.28, -0.28], [0.85, -0.28], [0.85, 0.28], [0.28, 0.28], [0.28, 0.85], [-0.28, 0.85], [-0.28, 0.28], [-0.85, 0.28], [-0.85, -0.28], [-0.28, -0.28]]); }
    else if (r === "escudo") { poly([[-0.75, -0.8], [0, -0.98], [0.75, -0.8], [0.7, 0.2], [0, 1], [-0.7, 0.2]]); }
    else if (r === "pesado") { poly([[0, -1], [0.9, 0.62], [-0.9, 0.62]]); g.globalCompositeOperation = "destination-out"; ring(0, 0.1, 0.27, true); g.globalCompositeOperation = "source-over"; }
    else if (r === "mando") { star(0, 0, 1); }
    else { g.fillRect(...at(-0.8, -0.7), CELL * 0.44, CELL * 0.14); g.fillRect(...at(-0.3, -0.2), CELL * 0.44, CELL * 0.14); g.fillRect(...at(-0.8, 0.3), CELL * 0.3, CELL * 0.14); g.fillRect(...at(0.35, 0.3), CELL * 0.18, CELL * 0.14); }
    return;
  }
  const th = THEMES[i - 4 - ROLES.length]; if (th) {
    if (th === "base") { ring(0, 0, 0.8); poly([[-0.4, 0.4], [0, -0.5], [0.4, 0.4]], false); }
    else if (th === "datacore") for (const y of [-0.75, -0.15, 0.45]) { g.strokeRect(...at(-0.8, y), CELL * 0.64, CELL * 0.14); }
    else if (th === "foundry") poly([[0, -1], [0.55, -0.1], [0.62, 0.45], [0.3, 0.95], [-0.3, 0.95], [-0.62, 0.45], [-0.4, -0.05], [-0.2, 0.25]]);
    else if (th === "labyrinth") poly([[-0.85, 0.85], [-0.85, -0.85], [0.85, -0.85], [0.85, 0.85], [-0.4, 0.85], [-0.4, -0.4], [0.4, -0.4], [0.4, 0.4], [0, 0.4]], false);
    else if (th === "arena") { ring(0, 0, 0.85); ring(0, 0, 0.42); poly([[-0.85, 0], [0.85, 0]], false); }
    else if (th === "biolab") { for (let k = 0; k < 3; k++) { const a = -Math.PI / 2 + (k * Math.PI * 2) / 3; ring(Math.cos(a) * 0.5, Math.sin(a) * 0.5, 0.42, false, a + 0.6, a - 0.6 + Math.PI * 2); } ring(0, 0, 0.16, true); }
    else if (th === "archive") { poly([[0, -0.6], [0.9, -0.8], [0.9, 0.6], [0, 0.85], [-0.9, 0.6], [-0.9, -0.8]], false); poly([[0, -0.6], [0, 0.85]], false); poly([[-0.9, -0.8], [0, -0.6]], false); }
    else if (th === "reactor") { for (let k = 0; k < 3; k++) { const a = -Math.PI / 6 + (k * Math.PI * 2) / 3, [x, y] = at(0, 0); g.beginPath(); g.arc(x, y, CELL * 0.38, a - 0.5, a + 0.5); g.arc(x, y, CELL * 0.13, a + 0.5, a - 0.5, true); g.closePath(); g.fill(); } ring(0, 0, 0.17, true); }
    else if (th === "skyline") { g.fillRect(...at(-0.85, -0.1), CELL * 0.18, CELL * 0.4); g.fillRect(...at(-0.3, -0.9), CELL * 0.22, CELL * 0.72); g.fillRect(...at(0.35, -0.45), CELL * 0.2, CELL * 0.54); }
    else if (th === "nexus") { for (const [x, y] of [[0, -0.7], [0.7, 0.5], [-0.7, 0.5]]) { ring(x, y, 0.24, true); } poly([[0, -0.7], [0.7, 0.5], [-0.7, 0.5], [0, -0.7]], false); }
    else poly([[-0.8, 0.9], [-0.8, -0.7], [-0.45, -0.7], [-0.45, -0.3], [-0.18, -0.3], [-0.18, -0.7], [0.18, -0.7], [0.18, -0.3], [0.45, -0.3], [0.45, -0.7], [0.8, -0.7], [0.8, 0.9], [0.24, 0.9], [0.24, 0.35], [-0.24, 0.35], [-0.24, 0.9]]);
    return;
  }
  const n = NUMS[i - 4 - ROLES.length - THEMES.length]; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `900 ${CELL * 0.72}px 'Arial Narrow', 'Liberation Sans Narrow', Arial, sans-serif`; g.fillText(n, CELL / 2, CELL / 2 + 3);
}
let atlas: THREE.MeshStandardMaterial | null = null;
/** Material de las calcomanías (una textura para todos): pintura con plantilla, saltada por el uso. */
export function decalMaterial(): THREE.MeshStandardMaterial {
  if (atlas) return atlas; const c = document.createElement("canvas"); c.width = COLS * CELL; c.height = ROWS * CELL; const g = c.getContext("2d")!;
  for (let i = 0; i < TOTAL; i++) { g.save(); g.translate((i % COLS) * CELL, Math.floor(i / COLS) * CELL); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip(); draw(g, i); g.restore(); }
  g.globalCompositeOperation = "destination-out"; for (let i = 0; i < 900; i++) { const q = (k: number) => Math.abs(Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1; g.globalAlpha = 0.5 + q(1) * 0.5; g.fillRect(q(2) * c.width, q(3) * c.height, 1 + q(4) * 5, 1 + q(5) * 1.6); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  atlas = new THREE.MeshStandardMaterial({ name: "mat_calcomania", map: t, alphaTest: 0.4, roughness: 0.8, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); return atlas;
}

interface Spot { p: THREE.Vector3; n: THREE.Vector3; s: number; y: number; z: number; front: boolean }
const SPOTS = new Map<string, (Spot | null)[]>(), RES = 0.011;
/** Mapa de profundidad del torso visto de frente y por detrás (en su marco: +X = frente): una pasada por triángulo. */
function depthMaps(torso: THREE.Object3D) {
  const T: number[] = [], v = new THREE.Vector3(), M = new THREE.Matrix4(); let y0 = 9, y1 = -9, z0 = 9, z1 = -9;
  const walk = (o: THREE.Object3D, m: THREE.Matrix4) => { for (const c of o.children) { if (/^mov_(?!torso)/.test(c.name) || c.userData.noHit) continue; c.updateMatrix(); const w = new THREE.Matrix4().multiplyMatrices(m, c.matrix), g = (c as THREE.Mesh).isMesh ? (c as THREE.Mesh).geometry : null;
    if (g) { const P = g.attributes.position, I = g.index, n = I ? I.count : P.count; for (let i = 0; i < n; i++) { v.fromBufferAttribute(P, I ? I.getX(i) : i).applyMatrix4(w); T.push(v.x, v.y, v.z); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); z0 = Math.min(z0, v.z); z1 = Math.max(z1, v.z); } } walk(c, w); } };
  walk(torso, M); const W = Math.ceil((z1 - z0) / RES) + 1, H = Math.ceil((y1 - y0) / RES) + 1, front = new Float32Array(W * H).fill(-9), back = new Float32Array(W * H).fill(9);
  for (let i = 0; i < T.length; i += 9) {
    const ay = (T[i + 1] - y0) / RES, az = (T[i + 2] - z0) / RES, by = (T[i + 4] - y0) / RES, bz = (T[i + 5] - z0) / RES, cy = (T[i + 7] - y0) / RES, cz = (T[i + 8] - z0) / RES, D = (by - ay) * (cz - az) - (bz - az) * (cy - ay); if (Math.abs(D) < 1e-6) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(ay, by, cy))); y <= Math.min(H - 1, Math.max(ay, by, cy)); y++) for (let z = Math.max(0, Math.ceil(Math.min(az, bz, cz))); z <= Math.min(W - 1, Math.max(az, bz, cz)); z++) {
      const u = ((y - ay) * (cz - az) - (z - az) * (cy - ay)) / D, w = ((by - ay) * (z - az) - (bz - az) * (y - ay)) / D; if (u < -1e-4 || w < -1e-4 || u + w > 1.0001) continue;
      const x = T[i] + u * (T[i + 3] - T[i]) + w * (T[i + 6] - T[i]), k = y * W + z; if (x > front[k]) front[k] = x; if (x < back[k]) back[k] = x;
    } }
  return { front, back, W, H, y0, z0 };
}
/** Dónde asienta cada calcomanía en el torso de un tipo: la zona lisa más cercana a su sitio. Se calcula una vez por tipo. */
function spotsFor(key: string, torso: THREE.Object3D): (Spot | null)[] {
  let L = SPOTS.get(key); if (L) return L; const { front, back, W, H, y0, z0 } = depthMaps(torso), used: Spot[] = [];
  const find = (isF: boolean, ty: number, tz: number, sizes: number[], strict = false): Spot | null => {
    const map = isF ? front : back;
    // (primero, liso de verdad; si no lo hay, con algún resalte, y entonces la calcomanía se levanta lo justo)
    for (const [tol, slope] of strict ? [[0.006, 1.1]] : [[0.007, 1.1], [0.014, 1.6], [0.022, 2]]) for (const s of sizes) { const r = Math.round(s / 2 / RES); let best: Spot | null = null, bk = 9;
      for (let y = r; y < H - r; y += 2) for (let z = r; z < W - r; z += 2) {
        const Y = y0 + y * RES, Z = z0 + z * RES; if (used.some((u) => u.front === isF && Math.abs(u.y - Y) < (u.s + s) / 2 && Math.abs(u.z - Z) < (u.s + s) / 2)) continue;
        const d = Math.hypot(y / H - ty, (z / W - tz) * 0.9); if (d >= bk) continue; const at = (a: number, b: number) => map[(y + a) * W + z + b], c = at(0, 0); if (Math.abs(c) > 8) continue;
        const gy = (at(r, 0) - at(-r, 0)) / (2 * r), gz = (at(0, r) - at(0, -r)) / (2 * r); if (Math.abs(gy) > RES * slope || Math.abs(gz) > RES * slope) continue;
        let ok = true, lift = 0; for (let a = -r; ok && a <= r; a += 2) for (let b = -r; b <= r; b += 2) { const e = at(a, b) - c - a * gy - b * gz; lift = Math.max(lift, isF ? e : -e); if (Math.abs(e) > tol) { ok = false; break; } }
        if (ok) { bk = d; best = { p: new THREE.Vector3(c + (isF ? lift : -lift), Y, Z), n: new THREE.Vector3(1, -gy / RES, -gz / RES).normalize().multiplyScalar(isF ? 1 : -1), s, y: Y, z: Z, front: isF }; }
      }
      if (best) { used.push(best); return best; } }
    return null;
  };
  const rango = find(true, 0.72, 0.68, [0.13, 0.1, 0.08, 0.06]) ?? find(false, 0.8, 0.5, [0.13, 0.1, 0.08, 0.06]), papel = find(false, 0.6, 0.5, [0.2, 0.16, 0.12, 0.09, 0.07]), tema = find(true, 0.72, 0.32, [0.11, 0.09, 0.07], true), num = find(false, 0.3, 0.5, [0.12, 0.09, 0.07], true);
  L = [papel, rango, tema, num]; SPOTS.set(key, L); return L;
}
/** Calcomanías de un enemigo, en una sola malla colgada del torso (8 triángulos). */
export function decalMesh(v: Variant, key: string, torso: THREE.Object3D): THREE.Mesh | null {
  const L = spotsFor(key, torso), P: number[] = [], U: number[] = [], N: number[] = [], cells = [decalCell("papel", v), decalCell("rango", v), decalCell("tema", v), decalCell("num", v)], up = new THREE.Vector3(0, 1, 0), X = new THREE.Vector3(), Y = new THREE.Vector3();
  L.forEach((s, i) => { if (!s) return; X.crossVectors(up, s.n).normalize(); Y.crossVectors(s.n, X); const q = s.s / 2, [u0, v0, u1, v1] = cellUv(cells[i]), c = (a: number, b: number, u: number, w: number) => { P.push(s.p.x + X.x * a * q + Y.x * b * q + s.n.x * 0.004, s.p.y + X.y * a * q + Y.y * b * q + s.n.y * 0.004, s.p.z + X.z * a * q + Y.z * b * q + s.n.z * 0.004); U.push(u, w); N.push(s.n.x, s.n.y, s.n.z); };
    c(-1, -1, u0, v0); c(1, -1, u1, v0); c(1, 1, u1, v1); c(-1, -1, u0, v0); c(1, 1, u1, v1); c(-1, 1, u0, v1); });
  if (!P.length) return null; const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(U, 2)); g.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3));
  const m = new THREE.Mesh(g, decalMaterial()); m.name = "calcomanias"; m.userData.noHit = true; return m;
}
