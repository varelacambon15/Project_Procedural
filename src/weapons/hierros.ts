// Miras de hierro propias (28/12). Petición: «quiero que hagas 10 miras distintas para cada clase de arma y que traigan una
// de esas. Las miras del modelo se extraen, pueden ser utilizadas para hacer las nuestras».
//
// Ochenta juegos (8 clases × 10). Cada juego es una pareja de alza y punto de mira levantada por código, con las formas
// de las que traían los modelos y de miras reales: hoja abatible, tambor, tangente, diana de tiro, escalera, cuerno,
// novak, bomar… Todas cumplen el mismo trato, y por eso no pueden quedar desalineadas:
//   · origen en el apoyo (centro, z = 0), +X hacia la boca;
//   · la línea de mira pasa a `h + taco` por encima del apoyo: el hueco del alza se centra ahí y la punta del punto
//     de mira llega ahí; el taco es la parte que crece, la cabeza no se deforma.
// Puntos de luz solo en los juegos futuristas (decisión cerrada); en los demás, acero, latón o una raya blanca.
import * as THREE from "three";
import { block, cutRect, prism, ringP, rod as rodDe, screw, turned, type Axis } from "./detail";
import type { Pt } from "./longgen";
import type { IronSet } from "./types";

export type ClaseHierro = "pistol" | "revolver" | "smg" | "rifle" | "bullpup" | "shotgun" | "sniper" | "lmg";
type Alza = "abatible" | "tambor" | "tangente" | "orejas" | "fantasma" | "diana" | "escalera" | "expres" | "novak" | "bomar" | "repisa" | "calada" | "barras" | "aro" | "canal" | "cuerno" | "doble" | "polimero";
type Punto = "poste" | "tunel" | "globo" | "rampa" | "grano" | "bola" | "tambor" | "torre" | "pala" | "plegable" | "luz" | "horquilla" | "socavada" | "alas" | "raya";
interface Juego { id: string; es: string; en: string; eras: string[]; alza: Alza; punto: Punto; /** Ancho del punto (mm), radio o media muesca del alza (mm) y tamaño general. */ p?: number; r?: number; k?: number; /** Color de la luz (solo futuristas). */ luz?: number }

const M = "modern", C = "classic", R = "rustic", F = "scifi";
/** Los diez de cada clase. Dentro de una clase no se repite ninguna pareja de alza y punto. */
export const JUEGOS: Record<ClaseHierro, Juego[]> = {
  pistol: [
    { id: "servicio", es: "Servicio", en: "Service", eras: [M], alza: "novak", punto: "raya" },
    { id: "rampa", es: "Rampa de duelo", en: "Duel ramp", eras: [C, M], alza: "novak", punto: "rampa", p: 2.6 },
    { id: "concurso", es: "Concurso", en: "Match", eras: [M, C], alza: "bomar", punto: "socavada", p: 2.8 },
    { id: "repisa", es: "Repisa de combate", en: "Combat ledge", eras: [M], alza: "repisa", punto: "pala", p: 3.2 },
    { id: "calada", es: "Calada", en: "Skeleton", eras: [M], alza: "calada", punto: "socavada", p: 2.4 },
    { id: "canal", es: "Canal fresado", en: "Milled channel", eras: [C, R], alza: "canal", punto: "grano" },
    { id: "laton", es: "Grano de latón", en: "Brass bead", eras: [C, R], alza: "expres", punto: "bola" },
    { id: "chapa", es: "Chapa doblada", en: "Bent plate", eras: [R], alza: "cuerno", punto: "pala", p: 2.4 },
    { id: "gemelas", es: "Barras gemelas", en: "Twin bars", eras: [F], alza: "barras", punto: "luz", luz: 0x39e6c8 },
    { id: "prisma", es: "Marco hexagonal", en: "Hex frame", eras: [F], alza: "aro", punto: "horquilla", luz: 0xff7a2a, r: 4.6 },
  ],
  revolver: [
    { id: "canal", es: "Canal de puente", en: "Topstrap channel", eras: [C, R], alza: "canal", punto: "rampa", p: 2.8 },
    { id: "ajustable", es: "Ajustable de cazador", en: "Hunter adjustable", eras: [M, C], alza: "bomar", punto: "rampa", p: 3 },
    { id: "media-luna", es: "Media luna", en: "Half moon", eras: [C, R], alza: "canal", punto: "pala", p: 2.2 },
    { id: "cuerno", es: "Cuerno de búfalo", en: "Buckhorn", eras: [C, R], alza: "cuerno", punto: "bola" },
    { id: "expres", es: "Exprés de safari", en: "Safari express", eras: [C], alza: "expres", punto: "bola", p: 2.8 },
    { id: "competicion", es: "Costilla de tiro", en: "Target rib", eras: [M], alza: "bomar", punto: "socavada", p: 3 },
    { id: "combate", es: "Combate rebajada", en: "Low combat", eras: [M], alza: "novak", punto: "raya", p: 3 },
    { id: "alambre", es: "Lima y remache", en: "File and rivet", eras: [R], alza: "cuerno", punto: "grano" },
    { id: "gemelas", es: "Barras gemelas", en: "Twin bars", eras: [F], alza: "barras", punto: "horquilla", luz: 0xffb03a },
    { id: "filamento", es: "Filamento", en: "Filament", eras: [F], alza: "calada", punto: "luz", luz: 0xff4a3a },
  ],
  smg: [
    { id: "tambor", es: "Tambor giratorio", en: "Rotary drum", eras: [M], alza: "tambor", punto: "tunel" },
    { id: "compacta", es: "Abatible compacta", en: "Compact flip-up", eras: [M], alza: "polimero", punto: "plegable" },
    { id: "patrulla", es: "Patrulla", en: "Patrol", eras: [M], alza: "orejas", punto: "poste", k: 0.9 },
    { id: "aro-rapido", es: "Aro rápido", en: "Quick ring", eras: [M], alza: "fantasma", punto: "pala" },
    { id: "trinchera", es: "Trinchera", en: "Trench", eras: [C, R], alza: "doble", punto: "tunel" },
    { id: "partisana", es: "Partisana", en: "Partisan", eras: [C, R], alza: "canal", punto: "tambor" },
    { id: "paracaidista", es: "Paracaidista", en: "Paratrooper", eras: [C], alza: "tangente", punto: "alas", k: 0.8 },
    { id: "taller", es: "De taller", en: "Workshop", eras: [R], alza: "expres", punto: "poste" },
    { id: "hexagono", es: "Hexágono", en: "Hexagon", eras: [F], alza: "aro", punto: "luz", luz: 0x4ad0ff },
    { id: "pulso", es: "Pulso", en: "Pulse", eras: [F], alza: "barras", punto: "horquilla", luz: 0xff6a2a },
  ],
  rifle: [
    { id: "abatible", es: "Abatible militar", en: "Military flip-up", eras: [M], alza: "abatible", punto: "poste" },
    { id: "polimero", es: "Abatible de polímero", en: "Polymer flip-up", eras: [M], alza: "polimero", punto: "plegable" },
    { id: "torre", es: "Torre triangular", en: "Triangle tower", eras: [M, C], alza: "orejas", punto: "torre" },
    { id: "tambor", es: "Tambor de alcances", en: "Range drum", eras: [M], alza: "tambor", punto: "tunel" },
    { id: "tangente", es: "Tangente", en: "Tangent leaf", eras: [C, R], alza: "tangente", punto: "tambor" },
    { id: "escalera", es: "Escalera", en: "Ladder", eras: [C], alza: "escalera", punto: "grano" },
    { id: "infanteria", es: "Infantería", en: "Infantry", eras: [C], alza: "doble", punto: "alas" },
    { id: "remache", es: "Remache", en: "Rivet", eras: [R], alza: "cuerno", punto: "poste" },
    { id: "holograma", es: "Marco luminoso", en: "Light frame", eras: [F], alza: "aro", punto: "horquilla", luz: 0x39e6c8 },
    { id: "vector", es: "Vector", en: "Vector", eras: [F], alza: "barras", punto: "luz", luz: 0x5ab4ff },
  ],
  bullpup: [
    { id: "asa", es: "De asa", en: "Carry handle", eras: [M], alza: "orejas", punto: "tunel", k: 0.9 },
    { id: "rasante", es: "Rasante", en: "Low rider", eras: [M], alza: "polimero", punto: "poste" },
    { id: "emergencia", es: "De emergencia", en: "Backup", eras: [M], alza: "fantasma", punto: "plegable" },
    { id: "tambor", es: "Tambor corto", en: "Short drum", eras: [M], alza: "tambor", punto: "alas" },
    { id: "urbana", es: "Urbana", en: "Urban", eras: [M, C], alza: "abatible", punto: "pala" },
    { id: "cuna", es: "Cuna doble", en: "Twin leaf", eras: [C], alza: "doble", punto: "poste" },
    { id: "pletina", es: "Pletina", en: "Flat bar", eras: [R, C], alza: "expres", punto: "grano" },
    { id: "chatarra", es: "Chatarra", en: "Scrap", eras: [R], alza: "cuerno", punto: "alas" },
    { id: "neon", es: "Neón", en: "Neon", eras: [F], alza: "aro", punto: "luz", luz: 0xb07aff },
    { id: "orbita", es: "Órbita", en: "Orbit", eras: [F], alza: "calada", punto: "horquilla", luz: 0x4ad0ff },
  ],
  shotgun: [
    { id: "fantasma", es: "Aro fantasma", en: "Ghost ring", eras: [M], alza: "fantasma", punto: "alas" },
    { id: "policial", es: "Policial", en: "Police", eras: [M], alza: "polimero", punto: "pala", p: 3 },
    { id: "babosa", es: "De bala", en: "Slug", eras: [M, C], alza: "bomar", punto: "rampa", p: 3 },
    { id: "caza", es: "Caza menor", en: "Field bead", eras: [C, R], alza: "canal", punto: "bola", p: 3 },
    { id: "monteria", es: "Montería", en: "Big game", eras: [C], alza: "expres", punto: "bola", p: 3.2 },
    { id: "trinchera", es: "Trinchera", en: "Trench", eras: [C, M], alza: "doble", punto: "tunel" },
    { id: "cuerno", es: "Cuerno", en: "Buckhorn", eras: [C, R], alza: "cuerno", punto: "grano" },
    { id: "clavo", es: "Clavo y tuerca", en: "Nail and nut", eras: [R], alza: "fantasma", punto: "bola", r: 3.6 },
    { id: "brecha", es: "Brecha", en: "Breach", eras: [F], alza: "barras", punto: "luz", luz: 0xff5a2a },
    { id: "marco", es: "Marco abierto", en: "Open frame", eras: [F], alza: "aro", punto: "horquilla", luz: 0xffd24a, r: 5 },
  ],
  sniper: [
    { id: "diana", es: "Diana de concurso", en: "Match diopter", eras: [M, C], alza: "diana", punto: "globo" },
    { id: "micrometro", es: "Micrómetro", en: "Micrometer", eras: [M], alza: "tambor", punto: "globo" },
    { id: "respaldo", es: "De respaldo", en: "Backup", eras: [M], alza: "abatible", punto: "plegable" },
    { id: "escalera", es: "Escalera larga", en: "Long ladder", eras: [C], alza: "escalera", punto: "tunel" },
    { id: "tangente", es: "Tangente de cerrojo", en: "Bolt-action tangent", eras: [C, R], alza: "tangente", punto: "tunel" },
    { id: "cazador", es: "Cazador", en: "Stalker", eras: [C], alza: "expres", punto: "bola" },
    { id: "montana", es: "Montaña", en: "Mountain", eras: [C, M], alza: "doble", punto: "grano" },
    { id: "furtiva", es: "Furtiva", en: "Poacher", eras: [R], alza: "cuerno", punto: "grano" },
    { id: "laser", es: "Aguja de luz", en: "Light needle", eras: [F], alza: "aro", punto: "luz", luz: 0xff4a4a, r: 3.6, p: 1.6 },
    { id: "reticula", es: "Horquilla fría", en: "Cold fork", eras: [F], alza: "calada", punto: "horquilla", luz: 0x9ad8ff },
  ],
  lmg: [
    { id: "alas", es: "Alas de asalto", en: "Assault wings", eras: [M], alza: "orejas", punto: "alas", k: 1.15 },
    { id: "fuego-sostenido", es: "Fuego sostenido", en: "Sustained fire", eras: [M, C], alza: "escalera", punto: "alas" },
    { id: "tambor", es: "Tambor pesado", en: "Heavy drum", eras: [M], alza: "tambor", punto: "torre", k: 1.15 },
    { id: "abatible", es: "Abatible reforzada", en: "Reinforced flip-up", eras: [M], alza: "abatible", punto: "poste", k: 1.1 },
    { id: "tangente", es: "Tangente ancha", en: "Wide tangent", eras: [C, R], alza: "tangente", punto: "tambor", k: 1.15 },
    { id: "posicion", es: "Posición", en: "Emplacement", eras: [C], alza: "escalera", punto: "grano" },
    { id: "antiaerea", es: "Aro antiaéreo", en: "Anti-air ring", eras: [C, R], alza: "fantasma", punto: "globo", r: 5 },
    { id: "blindaje", es: "Recorte de blindaje", en: "Armour offcut", eras: [R], alza: "cuerno", punto: "torre" },
    { id: "asedio", es: "Asedio", en: "Siege", eras: [F], alza: "barras", punto: "luz", luz: 0xff8a2a, p: 2.6 },
    { id: "matriz", es: "Matriz", en: "Matrix", eras: [F], alza: "aro", punto: "horquilla", luz: 0x6aff8a, r: 5 },
  ],
};

// ---------- Materiales ----------
const mats = new Map<string, THREE.MeshStandardMaterial>();
const mt = (name: string, color: number, metalness: number, roughness: number, em = 0) => { const k = `${name}${color}`; let m = mats.get(k); if (!m) mats.set(k, (m = new THREE.MeshStandardMaterial({ name, color, metalness, roughness, ...(em ? { emissive: color, emissiveIntensity: em } : {}) }))); return m; };
const ACERO = () => mt("Steel", 0x1c1d1f, 0.75, 0.42), CLARO = () => mt("SteelLight", 0x3c3e41, 0.8, 0.36), POLI = () => mt("Polymer", 0x18191a, 0.1, 0.72), LATON = () => mt("inserto_laton", 0xb08a3c, 0.85, 0.35), BLANCO = () => mt("inserto_blanco", 0xd8d6cc, 0, 0.6);
const luz = (c: number) => mt("inserto_luz", c, 0, 0.4, 1.7);

type G = THREE.Group;
const N = "a";
/** Varilla centrada en `at` (la de `detail.ts` arranca en un extremo). */
const rod = (r: number, l: number, at: [number, number, number], name: string, seg: number, eje: Axis = "x", c?: number) => rodDe(r, l, [at[0] - (eje === "x" ? l / 2 : 0), at[1] - (eje === "y" ? l / 2 : 0), at[2] - (eje === "z" ? l / 2 : 0)], name, seg, eje, c);
/** Las piezas de `detail.ts` piden el material por nombre: se cambia por el nuestro al colgarla. */
const pon = (g: G, m: THREE.Object3D, mat: THREE.Material) => { m.traverse((o) => { if ((o as THREE.Mesh).isMesh) (o as THREE.Mesh).material = mat; }); g.add(m); return m; };
/** Perfil visto desde atrás (z, y) extruido de x0 a x1. */
const frente = (P: Pt[], x0: number, x1: number, c = 0.0004, H: Pt[][] = []) => { const m = prism(P, -(x1 - x0) / 2, (x1 - x0) / 2, N, Math.min(c, (x1 - x0) * 0.3), H); m.rotation.y = Math.PI / 2; m.position.x = (x0 + x1) / 2; const g = new THREE.Group(); g.add(m); return g; };
/** Perfil visto de lado (x, y) de z0 a z1. */
const lado = (P: Pt[], z0: number, z1: number, c = 0.0004, H: Pt[][] = []) => prism(P, z0, z1, N, Math.min(c, Math.abs(z1 - z0) * 0.3), H);
const tubo = (x0: number, x1: number, y: number, re: number, ri: number, seg = 20) => turned([[x0, ri], [x0, re - 0.0004], [x0 + 0.0004, re], [x1 - 0.0004, re], [x1, re - 0.0004], [x1, ri], [x0, ri]], [0, y, 0], N, seg);
/** Contorno en arco (z, y). */
const arco = (cy: number, r: number, a0: number, a1: number, n = 10): Pt[] => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [Math.cos(a) * r, cy + Math.sin(a) * r]; });
/** Taco: lo que crece hasta la altura pedida. Bajo, un zócalo; alto, un soporte con talud y su ventana de aligerar. */
function taco(g: G, t: number, x0: number, x1: number, w: number, mat: THREE.Material) {
  if (t < 0.0004) return; const L = x1 - x0, s = Math.min(0.004, t * 0.35, L * 0.2), P: Pt[] = [[x0 - s, -0.0012], [x1 + s, -0.0012], [x1 + s, 0.0008], [x1, Math.min(t, s * 1.6 + 0.0008)], [x1, t + 0.0003], [x0, t + 0.0003], [x0, Math.min(t, s * 1.6 + 0.0008)], [x0 - s, 0.0008]];
  const H = t > 0.012 && L > 0.014 ? [cutRect(x0 + L * 0.27, t * 0.3, x1 - L * 0.27, t * 0.82, 0.002)] : [];
  pon(g, lado(P, -w / 2, w / 2, 0.0006, H), mat); if (t > 0.007) for (const z of [1, -1] as const) { const q = new THREE.Group(); screw(q, x0 + L * 0.14, t * 0.55, (z * w) / 2, z, 0.0015, N); pon(g, q, CLARO()); }
}
/** Mordaza sobre el raíl con su perno. */
function mordaza(g: G, y: number, L: number, w: number, mat: THREE.Material) {
  pon(g, frente([[-w / 2, y], [w / 2, y], [w / 2 + 0.0012, y + 0.0018], [w / 2, y + 0.0045], [-w / 2, y + 0.0045], [-w / 2 - 0.0012, y + 0.0018]], -L / 2, L / 2, 0.0006), mat);
  pon(g, rod(0.0016, w + 0.0062, [0, y + 0.0022, 0], N, 10, "z"), CLARO()); pon(g, rod(0.0026, 0.0022, [0, y + 0.0022, w / 2 + 0.002], N, 6, "z"), CLARO());
}
/** Mando moleteado (eje z o y). */
const mando = (g: G, r: number, l: number, at: [number, number, number], eje: "x" | "y" | "z", mat = CLARO()) => { pon(g, rod(r, l, at, N, 14, eje, r * 0.18), mat); pon(g, rod(r * 0.55, l + 0.0008, at, N, 8, eje, 0.0002), ACERO()); };
/** Hoja con muesca: ancho total w, media muesca n, fondo f y altura de la línea Y. `v`: 0 cuadrada, 1 en V, 2 en U. */
function hojaMuesca(y0: number, Y: number, w: number, n: number, f: number, v = 0, hombro = 0.0012): Pt[] {
  const h = w / 2, m: Pt[] = v === 1 ? [[n, Y], [0, Y - f], [-n, Y]] : v === 2 ? [[n, Y], ...arco(Y - f + n, n, 0, -Math.PI, 7), [-n, Y]] : [[n, Y], [n, Y - f], [-n, Y - f], [-n, Y]];
  return [[-h, y0], [h, y0], [h, Y - hombro], [h - hombro, Y], ...m, [-h + hombro, Y], [-h, Y - hombro]];
}

// ---------- Medidas por clase ----------
interface Medida { /** Altura de la cabeza del alza y del punto sin taco (m). */ h: number; /** Ancho de la base. */ w: number; /** Ancho del punto (mm) y radio del agujero o media muesca (mm). */ p: number; r: number; min: number; corta: boolean }
export const MEDIDAS: Record<ClaseHierro, Medida> = {
  pistol: { h: 0.0062, w: 0.0155, p: 2.8, r: 1.9, min: 0, corta: true }, revolver: { h: 0.0062, w: 0.012, p: 2.8, r: 1.8, min: 0, corta: true },
  smg: { h: 0.016, w: 0.019, p: 1.9, r: 2.3, min: 0.001, corta: false }, rifle: { h: 0.018, w: 0.021, p: 1.9, r: 2.2, min: 0.001, corta: false }, bullpup: { h: 0.016, w: 0.02, p: 1.9, r: 2.3, min: 0.001, corta: false },
  shotgun: { h: 0.014, w: 0.019, p: 2.6, r: 3.2, min: 0.001, corta: false }, sniper: { h: 0.019, w: 0.021, p: 1.7, r: 1.8, min: 0.001, corta: false }, lmg: { h: 0.02, w: 0.024, p: 2.3, r: 2.5, min: 0.001, corta: false },
};

// ---------- Alzas ----------
/** Mirillas (se mira por un agujero) y muescas (abiertas por arriba). */
const MIRILLA = new Set<Alza>(["abatible", "tambor", "orejas", "fantasma", "diana", "doble", "polimero", "aro"]);
/** X del agujero o de la muesca: donde se pone el ojo. */
const LENTE: Partial<Record<Alza, number>> = { tangente: -0.026, bomar: -0.0075, novak: -0.004, repisa: -0.005, diana: -0.009, canal: -0.008, tambor: -0.004 };

/** Los agujeros van más abiertos que los de verdad: en pantalla, a tamaño real, no dejaban ver al enemigo. */
const AGUJERO = 1.55;
function alza(g: G, j: Juego, D: Medida, t: number) {
  const k = j.k ?? 1, h = D.h, Y = h + t, w = D.w * k, r = ((j.r ?? D.r) * (j.r ? 1 : k) * (!D.corta && MIRILLA.has(j.alza) ? AGUJERO : 1)) / 1000, s = ACERO(), c = CLARO(), y = t, corta = D.corta, n = corta ? r : r * 0.62, L = LENTE[j.alza] ?? 0;
  /** Base común de las largas. */
  const base = (len: number, mat: THREE.Material = s) => { taco(g, t, -len / 2 + 0.001, len / 2 - 0.001, w * 0.86, mat); mordaza(g, y, len, w, mat); };
  /** Base baja en cola de milano de las cortas y de las muescas. */
  const cola = (x0: number, x1: number, alto: number) => { taco(g, t, x0, x1, w, s); pon(g, lado([[x0 - 0.0006, y - 0.0006], [x1 + 0.0006, y - 0.0006], [x1, y + alto], [x0, y + alto]], -w / 2, w / 2, 0.0004), s); };
  switch (j.alza) {
    case "abatible": {
      base(0.024); pon(g, rod(0.0022, w * 0.92, [0.002, y + 0.0058, 0], N, 10, "z"), c);
      const a = 0.0062 * k; pon(g, frente([[-a, y + 0.0045], [a, y + 0.0045], [a, Y - 0.0035], ...arco(Y, a, -0.45, Math.PI + 0.45, 12), [-a, Y - 0.0035]], -0.0014, 0.0014, 0.0004, [ringP(0, Y, r, 14)]), s);
      for (const z of [-1, 1]) pon(g, lado([[-0.006, y + 0.004], [0.007, y + 0.004], [0.0055, y + 0.0085], [-0.002, y + 0.0085]], z * (w * 0.34), z * (w * 0.46), 0.0004), s);
      mando(g, 0.0038, 0.0045, [0.002, y + 0.0062, w * 0.46 + 0.002], "z"); break;
    }
    case "tambor": {
      base(0.026); mando(g, 0.0078 * k, 0.0046, [0, y + 0.0066, 0], "y"); pon(g, rod(0.0046, Math.max(0.002, h - 0.012), [0, y + 0.0088 + Math.max(0.002, h - 0.012) / 2 - 0.001, 0], N, 14, "y"), s);
      pon(g, tubo(-0.0042, 0.0042, Y, 0.0062 * k, r), s); pon(g, turned([[-0.0046, r], [-0.0046, r + 0.0016], [-0.0042, r + 0.0018]], [0, Y, 0], N, 16), c);
      for (const z of [-1, 1]) pon(g, lado([[-0.011, y + 0.004], [0.011, y + 0.004], [0.0075, Y - 0.002], [0.003, Y + 0.0045], [-0.003, Y + 0.0045], [-0.0085, Y - 0.002]], z * (w * 0.42), z * (w * 0.5), 0.0005, [cutRect(-0.0045, y + 0.0062, 0.0045, Math.max(y + 0.0085, Y - 0.005), 0.0015)]), s); break;
    }
    case "orejas": {
      base(0.028);
      for (const z of [-1, 1]) { pon(g, lado([[-0.013, y + 0.004], [0.013, y + 0.004], [0.008, Y + 0.001], [0.004, Y + 0.0062], [-0.006, Y + 0.0062], [-0.0105, Y]], z * (w * 0.4), z * (w * 0.51), 0.0006), s); const q = new THREE.Group(); screw(q, 0.0055, y + 0.0075, z * w * 0.51, z as 1 | -1, 0.0018, N); pon(g, q, c); }
      const a = 0.0056 * k; pon(g, frente([[-a * 0.62, y + 0.004], [a * 0.62, y + 0.004], [a * 0.62, Y - a * 0.8], ...arco(Y, a, -0.9, Math.PI + 0.9, 12), [-a * 0.62, Y - a * 0.8]], -0.0011, 0.0011, 0.0003, [ringP(0, Y, r, 14)]), s);
      pon(g, rod(0.0012, w * 0.9, [0, y + 0.0062, 0], N, 8, "z"), c); mando(g, 0.0046, 0.0034, [-0.001, y + 0.0062, w * 0.51 + 0.002], "z"); mando(g, 0.0052, 0.0024, [0.0085, y + 0.0056, 0], "y"); break;
    }
    case "fantasma": {
      base(0.022); const e = r + 0.0021;
      pon(g, frente([[-w * 0.3, y + 0.004], [w * 0.3, y + 0.004], [0.0026, Y - e * 0.94], ...arco(Y, e, -1.1, Math.PI + 1.1, 16), [-0.0026, Y - e * 0.94]], -0.0017, 0.0017, 0.0005, [ringP(0, Y, r, 18)]), s);
      for (const z of [-1, 1]) pon(g, lado([[-0.0095, y + 0.004], [0.0095, y + 0.004], [0.006, y + h * 0.62], [-0.004, y + h * 0.62]], z * (w * 0.41), z * (w * 0.5), 0.0005), s);
      pon(g, rod(0.0015, w * 1.02, [0, y + 0.0062, 0], N, 8, "z"), c); break;
    }
    case "diana": {
      base(0.03); pon(g, lado([[-0.007, y + 0.004], [0.008, y + 0.004], [0.006, Y + 0.004], [-0.004, Y + 0.004]], w * 0.18, w * 0.42, 0.0006), s); // (columna a un lado, como las de concurso)
      pon(g, tubo(-0.0105, 0.0095, Y, 0.0068, 0.0052), s); pon(g, turned([[-0.0118, r], [-0.0118, 0.0082], [-0.0108, 0.0088], [-0.0088, 0.0088], [-0.0084, 0.0066], [-0.0098, r]], [0, Y, 0], N, 22), s);
      mando(g, 0.0046, 0.0042, [0.001, Y + 0.0056 + 0.002, w * 0.3], "y"); mando(g, 0.0046, 0.0042, [0.001, Y - 0.002, w * 0.42 + 0.0022], "z"); break;
    }
    case "doble": {
      base(0.026); const a = 0.0055 * k; pon(g, rod(0.0024, w * 0.8, [0, y + 0.0056, 0], N, 10, "z"), c);
      pon(g, frente([[-a, y + 0.005], [a, y + 0.005], [a, Y + a * 0.55], [a * 0.55, Y + a], [-a * 0.55, Y + a], [-a, Y + a * 0.55]], -0.0012, 0.0012, 0.0004, [ringP(0, Y, r, 14)]), s);
      pon(g, prismaTumbado(a, h, y + 0.0062, r), s); // (la segunda hoja, la de lejos, tumbada hacia delante)
      for (const z of [-1, 1]) pon(g, lado([[-0.0115, y + 0.004], [0.0125, y + 0.004], [0.0115, y + 0.0095], [-0.004, Y - 0.001], [-0.0085, Y - 0.001]], z * (w * 0.4), z * (w * 0.5), 0.0005), s); break;
    }
    case "polimero": {
      const p = POLI(); base(0.03, p); const e = r + 0.0034;
      pon(g, frente([[-w * 0.36, y + 0.004], [w * 0.36, y + 0.004], [w * 0.36, y + 0.007], [e, Y - e * 0.4], ...arco(Y, e, -0.2, Math.PI + 0.2, 14), [-e, Y - e * 0.4], [-w * 0.36, y + 0.007]], -0.004, 0.0035, 0.0009, [ringP(0, Y, r + 0.0011, 16)]), p);
      pon(g, tubo(-0.0012, 0.0012, Y, r + 0.0014, r, 16), s); pon(g, lado([[0.002, y + 0.004], [0.0145, y + 0.004], [0.0145, y + 0.0065], [0.004, y + h * 0.62]], -w * 0.3, w * 0.3, 0.0008), p);
      mando(g, 0.0032, 0.003, [0.007, y + 0.0068, w * 0.36], "z", p); break;
    }
    case "aro": {
      if (corta) cola(-0.006, 0.006, 0.0018); else base(0.024);
      // (marco hexagonal abierto: seis lados finos y tres marcas de luz hacia el ojo)
      const e = r + 0.0016, hex = (q: number): Pt[] => Array.from({ length: 6 }, (_, i) => { const a = Math.PI / 6 + (i * Math.PI) / 3; return [Math.cos(a) * q, Y + Math.sin(a) * q]; });
      pon(g, frente(hex(e), -0.0022, 0.0022, 0.0004, [hex(r).reverse()]), s);
      const cu = Y - e; if (cu > y + 0.001) pon(g, lado([[-0.006, y + 0.001], [0.0075, y + 0.001], [0.0022, cu + 0.0014], [-0.0022, cu + 0.0014]], -0.0022, 0.0022, 0.0005), s);
      for (const a of [Math.PI / 2, Math.PI * 1.17, -Math.PI * 0.17]) { const q = (r * 0.866 + e * 0.92) / 2, b = new THREE.Group(); b.add(block(0.0006, 0.0008, 0.0026, 0, 0, 0, N, 0.0001)); b.position.set(-0.0024, Y + Math.sin(a) * q, Math.cos(a) * q); b.rotation.x = Math.PI / 2 - a; pon(g, b, luz(j.luz!)); } break;
    }
    case "tangente": {
      const f = 0.0034, x0 = -0.03 * k, x1 = 0.028 * k; taco(g, t, x0 + 0.002, x1 - 0.004, w * 0.72, s);
      // Rampa con dos carriles curvos, hoja graduada encima y cursor con sus dos botones
      for (const z of [-1, 1]) pon(g, lado([[x0 + 0.006, y - 0.0004], [x1, y - 0.0004], [x1, y + h * 0.3], [x1 - 0.012, y + h * 0.42], [x0 + 0.02, y + h * 0.62], [x0 + 0.008, y + h * 0.5]], z * w * 0.27, z * w * 0.4, 0.0005), s);
      const pte = (x: number) => y + h * 0.42 + ((x1 - x) / (x1 - x0)) * h * 0.3; pon(g, lado([[x0 + 0.002, pte(x0) - 0.0008], [x1 - 0.002, pte(x1) - 0.0008], [x1 - 0.002, pte(x1) + 0.0012], [x0 + 0.002, pte(x0) + 0.0012]], -w * 0.25, w * 0.25, 0.0004), c);
      for (let i = 0; i < 6; i++) { const x = x0 + 0.012 + i * 0.0055 * k; pon(g, block(0.0004, 0.0003, w * (i % 2 ? 0.2 : 0.32), x, pte(x) + 0.0013, 0, N, 0.00005), BLANCO()); }
      const cx = 0.004; pon(g, block(0.0075, 0.0052, w * 0.62, cx, pte(cx) + 0.0004, 0, N, 0.0009), s); for (const z of [-1, 1]) pon(g, rod(0.0022, 0.0026, [cx, pte(cx), z * w * 0.35], N, 10, "z"), c);
      pon(g, frente(hojaMuesca(pte(L) - 0.001, Y, w * 0.56, n * 1.05, f, 2), L - 0.0012, L + 0.0012, 0.0003), s); pon(g, lado([[L - 0.0012, pte(L) - 0.001], [L + 0.006, pte(L) - 0.001], [L + 0.001, Y - f - 0.0008], [L - 0.0012, Y - f - 0.0008]], -w * 0.2, w * 0.2, 0.0004), s); break;
    }
    case "escalera": {
      const z = w * 0.34, alto = Y + h * 0.75; taco(g, t, -0.012, 0.016, w * 0.8, s); pon(g, lado([[-0.013, y - 0.0004], [0.018, y - 0.0004], [0.016, y + 0.0034], [-0.011, y + 0.0034]], -w * 0.44, w * 0.44, 0.0006), s);
      pon(g, rod(0.0022, w * 0.86, [0, y + 0.0044, 0], N, 10, "z"), c);
      // Marco de pie con su ventana y el travesaño del cursor, que es el que lleva la muesca
      pon(g, frente([[-z, y + 0.004], [z, y + 0.004], [z, alto - 0.001], [z - 0.001, alto], [-z + 0.001, alto], [-z, alto - 0.001]], -0.001, 0.001, 0.0003, [cutRect(-z + 0.0017, y + 0.0066, z - 0.0017, alto - 0.0018, 0.0005)]), s);
      pon(g, frente(hojaMuesca(Y - 0.0052, Y, z * 2 + 0.0024, n, 0.0024, 1, 0.0006), -0.0021, 0.0017, 0.0003), s); for (const q of [-1, 1]) pon(g, rod(0.0021, 0.0024, [0, Y - 0.0028, q * (z + 0.0018)], N, 10, "z"), c);
      for (let i = 0; i < 4; i++) for (const q of [-1, 1]) pon(g, block(0.0002, 0.0003, 0.0011, -0.00105, Y + 0.002 + i * h * 0.13, q * (z - 0.0008), N, 0.00004), BLANCO()); break;
    }
    case "expres": {
      const e = corta ? 0.006 : 0.011; cola(-e, e, corta ? 0.0014 : h * 0.26); const b = y + (corta ? 0.0012 : h * 0.24);
      pon(g, frente(hojaMuesca(b, Y, w * (corta ? 0.94 : 0.66), w * (corta ? 0.36 : 0.26), corta ? 0.0021 : 0.0036, 1, 0.0005), -0.0009, 0.0009, 0.0003), s); pon(g, block(0.0003, Math.max(0.001, Y - b - (corta ? 0.0026 : 0.0044)), 0.0007, -0.00095, (b + Y - (corta ? 0.0024 : 0.0042)) / 2, 0, N, 0.00005), BLANCO());
      pon(g, lado([[0.0008, b - 0.0002], [e * 0.9, b - 0.0002], [e * 0.9, b + 0.0011], [0.0008, b + 0.0011]], -w * 0.42, w * 0.42, 0.0003), c); pon(g, rod(0.0011, w * 0.96, [0.0006, b + 0.0003, 0], N, 8, "z"), c); break;
    }
    case "cuerno": {
      const e = corta ? 0.007 : 0.012, f = corta ? 0.0024 : 0.0048, q = w * 0.46; taco(g, t, -e, e, w * 0.7, s);
      pon(g, lado([[-e, y - 0.0004], [e, y - 0.0004], [e, y + 0.0012], [0.0015, y + h * 0.42], [-e, y + 0.0014]], -w * 0.33, w * 0.33, 0.0004), s);
      // Dos cuernos curvos que casi se cierran y, en el fondo, la muesca fina
      const cu: Pt[] = [[-w * 0.3, y + h * 0.18], [w * 0.3, y + h * 0.18], [q, Y - f * 0.3], [q * 0.92, Y + f * 0.7], [q * 0.62, Y + f * 1.02], [q * 0.7, Y + f * 0.2], [q * 0.45, Y - f * 0.32], [n * 0.75, Y - f * 0.42], [0, Y - f * 0.42 - n * 1.1], [-n * 0.75, Y - f * 0.42], [-q * 0.45, Y - f * 0.32], [-q * 0.7, Y + f * 0.2], [-q * 0.62, Y + f * 1.02], [-q * 0.92, Y + f * 0.7], [-q, Y - f * 0.3]];
      pon(g, frente(cu, -0.001, 0.001, 0.0003, corta ? [] : [cutRect(-w * 0.13, y + h * 0.26, w * 0.13, Y - f * 1.5, 0.0015)]), s); const x = new THREE.Group(); pon(x, rod(0.0016, 0.0009, [e * 0.62, y + 0.0032, 0], N, 10, "y"), c); g.add(x); break;
    }
    case "canal": {
      // Lomo bajo con un canal fresado a lo largo: la mira de los revólveres de puente entero
      const x0 = L, x1 = corta ? 0.012 : 0.02, W = w * 0.8, f = corta ? 0.0022 : 0.0036; taco(g, t, x0, x1, W, s);
      pon(g, frente([[-W / 2, y - 0.0004], [W / 2, y - 0.0004], [W / 2, Y - 0.0016], [W * 0.36, Y], [n, Y], [n, Y - f], [-n, Y - f], [-n, Y], [-W * 0.36, Y], [-W / 2, Y - 0.0016]], x0, corta ? 0.006 : 0.009, 0.0004), s);
      pon(g, lado([[corta ? 0.0055 : 0.0085, y - 0.0004], [x1, y - 0.0004], [x1, y + 0.0006], [corta ? 0.0055 : 0.0085, Y - f - 0.0002]], -W * 0.42, W * 0.42, 0.0003), s); break;
    }
    case "novak": {
      taco(g, t, -0.004, 0.008, w, s); const f = 0.0027, P: Pt[] = [[L, y - 0.0004], [0.0092, y - 0.0004], [0.0092, y + 0.0012], [L + 0.0042, Y], [L, Y]];
      // Cuña lisa que no engancha: dos mitades y el fondo de la muesca
      for (const z of [-1, 1]) pon(g, lado(P, z * n, z * w * 0.5, 0.0005), s); pon(g, lado([[L + 0.0004, y - 0.0004], [0.009, y - 0.0004], [0.009, y + 0.001], [L + 0.004, Y - f], [L + 0.0004, Y - f]], -n - 0.0002, n + 0.0002, 0.0001), s);
      for (let i = 0; i < 4; i++) pon(g, block(0.0003, 0.0003, w * 0.86, L - 0.0001, y + 0.0007 + i * 0.0008, 0, N, 0.00005), c);
      if (j.punto === "raya") for (const z of [-1, 1]) pon(g, rod(0.00085, 0.0004, [L - 0.0001, Y - 0.0016, z * (n + (w * 0.5 - n) * 0.5)], N, 12, "x", 0.0001), BLANCO()); break;
    }
    case "bomar": {
      const e = corta ? 1 : 1.35; taco(g, t, -0.007 * e, 0.012 * e, w * 0.86, s); const f = corta ? 0.0028 : 0.0036;
      pon(g, lado([[L, y - 0.0004], [0.014 * e, y - 0.0004], [0.014 * e, y + 0.0008], [0.002, y + h * 0.5], [L + 0.0008, y + h * 0.5]], -w * 0.4, w * 0.4, 0.0005), s);
      pon(g, frente(hojaMuesca(y + h * 0.12, Y, w * 1.02, n * 1.02, f, 0, 0.0006), L - 0.001, L + 0.0012, 0.0002), s);
      for (let i = 0; i < 3; i++) for (const z of [-1, 1]) pon(g, block(0.0002, 0.0002, w * 0.3, L - 0.00105, Y - 0.0012 - i * 0.0009, z * w * 0.31, N, 0.00004), c);
      pon(g, rod(0.0017, 0.0009, [0.003, y + h * 0.5 + 0.0002, 0], N, 10, "y"), c); pon(g, block(0.0026, 0.0002, 0.0004, 0.003, y + h * 0.5 + 0.0007, 0, N, 0.00005), s); pon(g, rod(0.0016, 0.0011, [L + 0.004, y + h * 0.3, w * 0.4], N, 10, "z"), c); break;
    }
    case "repisa": {
      taco(g, t, -0.005, 0.0065, w, s); const f = 0.0028;
      for (const z of [-1, 1]) pon(g, lado([[L, y - 0.0004], [0.0075, y - 0.0004], [0.0075, Y - 0.0006], [0.0068, Y], [L + 0.0014, Y], [L, Y - 0.0014]], z * n * 1.05, z * w * 0.5, 0.0004), s);
      pon(g, lado([[L + 0.0004, y - 0.0004], [0.0073, y - 0.0004], [0.0073, Y - f], [L + 0.0004, Y - f]], -n * 1.05 - 0.0002, n * 1.05 + 0.0002, 0.0001), s);
      for (let i = 0; i < 5; i++) for (const z of [-1, 1]) pon(g, block(0.0004, 0.0002, w * 0.26, L + 0.0024 + i * 0.001, Y + 0.00004, z * w * 0.32, N, 0.00004), c); break; // (canto vivo delante: sirve para montar contra el cinturón)
    }
    case "calada": {
      const e = corta ? 1 : 1.7, w = D.w * k * (corta ? 1 : 0.62); taco(g, t, -0.006 * e, 0.0075 * e, w * 0.86, s); const f = corta ? 0.0028 : 0.0044;
      for (const z of [-1, 1]) { const x0 = -0.006 * e, x1 = 0.0078 * e; pon(g, lado([[x0, y - 0.0004], [x1, y - 0.0004], [x1 - 0.004 * e, Y - 0.0008], [x1 - 0.005 * e, Y], [x0, Y]], z * n * 1.08, z * w * 0.46, 0.0004, [[[x0 + 0.0016, y + h * 0.26], [x1 - 0.0034 * e, y + h * 0.26], [x1 - 0.0058 * e, Y - 0.0013], [x0 + 0.0016, Y - 0.0013]]]), s); if (j.luz) pon(g, block(0.0004, Math.min(0.004, h * 0.4), 0.0009, x0 - 0.0001, Y - h * 0.3, z * (n * 1.08 + 0.0011), N, 0.0001), luz(j.luz)); }
      pon(g, lado([[-0.0056 * e, y - 0.0004], [0.0074 * e, y - 0.0004], [0.0044 * e, Math.max(y + 0.0008, Y - f)], [-0.0056 * e, Math.max(y + 0.0008, Y - f)]], -n * 1.1, n * 1.1, 0.0001), s); break;
    }
    case "barras": {
      const e = corta ? 1 : 1.6, q = corta ? n * 1.25 : 0.0042; taco(g, t, -0.0055 * e, 0.007 * e, w * 0.8, s); pon(g, lado([[-0.006 * e, y - 0.0004], [0.0085 * e, y - 0.0004], [0.006 * e, y + h * 0.24], [-0.006 * e, y + h * 0.24]], -w * 0.44, w * 0.44, 0.0006), s);
      // Dos barras inclinadas hacia dentro, con el filo de luz mirando al ojo: el punto va entre las dos
      for (const z of [-1, 1]) {
        pon(g, frente(([[z * w * 0.43, y + h * 0.2], [z * w * 0.25, y + h * 0.2], [z * q, Y - 0.0012], [z * q, Y + 0.0004], [z * (q + 0.0022), Y + 0.0004]] as Pt[])[z > 0 ? "slice" : "reverse"](), -0.003 * e, 0.0028 * e, 0.0004), s);
        pon(g, block(0.0004, Math.min(0.0048, h * 0.45), 0.0007, -0.003 * e - 0.0001, Y - h * 0.24, z * (q + 0.0009), N, 0.0001), luz(j.luz!));
      } break;
    }
  }
}
/** Hoja tumbada hacia delante (la segunda de una mira en L), con su agujero. */
function prismaTumbado(a: number, h: number, y: number, r: number) { const m = prism([[0.001, -a], [h * 0.82, -a], [h * 0.95, -a * 0.6], [h * 0.95, a * 0.6], [h * 0.82, a], [0.001, a]], -0.001, 0.001, N, 0.0003, [ringP(h * 0.6, 0, r * 0.6, 10)]); m.rotation.x = -Math.PI / 2; m.position.y = y; const g = new THREE.Group(); g.add(m); return g; }

// ---------- Puntos de mira ----------
function punto(g: G, j: Juego, D: Medida, t: number) {
  const k = j.k ?? 1, h = D.h, Y = h + t, y = t, s = ACERO(), c = CLARO(), corta = D.corta, p = (j.p ?? D.p) / 1000, w = D.w * k * (corta ? 0.62 : 0.86), z = p / 2;
  const base = (len: number, mat: THREE.Material = s) => { if (corta) { taco(g, t, -len * 0.3, len * 0.3, w * 0.7, mat); pon(g, lado([[-len * 0.42, y - 0.0005], [len * 0.42, y - 0.0005], [len * 0.36, y + 0.0011], [-len * 0.36, y + 0.0011]], -w * 0.4, w * 0.4, 0.0004), mat); } else { taco(g, t, -len / 2 + 0.001, len / 2 - 0.001, w * 0.86, mat); mordaza(g, y, len, w, mat); } };
  const b = y + (corta ? 0.0008 : 0.004);
  const orejas = (sep: number, x0: number, x1: number, sobre: number, mat: THREE.Material, H = false) => { for (const q of [-1, 1]) pon(g, lado([[x0 - 0.003, b], [x1 + 0.003, b], [x1, Y - 0.001], [x1 - 0.0025, Y + sobre], [x0 + 0.0025, Y + sobre], [x0, Y - 0.001]], q * sep, q * (sep + 0.0019 * k), 0.0005, H ? [cutRect(x0 + 0.002, b + 0.003, x1 - 0.002, Y - 0.003, 0.0012)] : []), mat); };
  /** Poste redondo roscado con su base moleteada. */
  const vastago = (y0: number) => { pon(g, turned([[y0, 0.0027], [y0 + 0.0014, 0.0027], [y0 + 0.0018, 0.0019], [y0 + (Y - y0) * 0.45, 0.0016], [y0 + (Y - y0) * 0.6, z], [Y - 0.0003, z * 0.96], [Y, z * 0.8], [Y, 0]], [0, 0, 0], N, 14, "y"), s); };
  switch (j.punto) {
    case "poste": base(0.02); vastago(b); orejas(0.0058 * k, -0.0052, 0.0052, 0.0034, s); break;
    case "tunel": base(0.02); vastago(b); pon(g, tubo(-0.0075, 0.0075, Y - 0.0008, 0.0085 * k, 0.0072 * k, 24), s); pon(g, lado([[-0.0085, b - 0.0006], [0.0085, b - 0.0006], [0.006, Math.max(b + 0.0006, Y - 0.0076 * k)], [-0.006, Math.max(b + 0.0006, Y - 0.0076 * k)]], -0.0036, 0.0036, 0.0005), s); break;
    case "globo": {
      base(0.024); pon(g, tubo(-0.0115, 0.0115, Y, 0.0082 * k, 0.0068 * k, 26), s); for (const x of [-0.0105, 0.0105]) pon(g, tubo(x - 0.0014, x + 0.0014, Y, 0.0092 * k, 0.0068 * k, 26), c);
      pon(g, lado([[-0.0085, b - 0.0006], [0.0085, b - 0.0006], [0.0065, Math.max(b + 0.0006, Y - 0.0074 * k)], [-0.0065, Math.max(b + 0.0006, Y - 0.0074 * k)]], -0.0042, 0.0042, 0.0005), s); pon(g, lado([[-0.0008, Y - 0.0072 * k], [0.0008, Y - 0.0072 * k], [0.0008, Y - 0.0002], [0.0003, Y], [-0.0008, Y]], -z, z, 0.0002), s); break;
    }
    case "tambor": {
      // Base cilíndrica y anilla abierta por arriba, con el poste dentro (la del fusil soviético)
      taco(g, t, -0.007, 0.007, w * 0.8, s); pon(g, rod(0.0058 * k, w * 1.02, [0, y + 0.0048, 0], N, 18, "z"), s); pon(g, lado([[-0.0075, y - 0.0005], [0.0075, y - 0.0005], [0.005, y + 0.006], [-0.005, y + 0.006]], -w * 0.36, w * 0.36, 0.0006), s);
      const e = 0.0078 * k, i = 0.0062 * k, yo = Y - 0.001; vastago(y + 0.0092); pon(g, frente([...arco(yo, e, -Math.PI - 0.95, 0.95 , 20), ...arco(yo, i, 0.95, -Math.PI - 0.95, 20)], -0.0038, 0.0038, 0.0004), s); break;
    }
    case "torre": {
      taco(g, t, -0.017, 0.013, 0.008, s); pon(g, lado([[-0.02, y - 0.0005], [0.015, y - 0.0005], [0.0055, Y - 0.005], [0.005, Y - 0.0042], [-0.0045, Y - 0.0042]], -0.0034, 0.0034, 0.0007, [[[-0.012, y + 0.0026], [0.0075, y + 0.0026], [0.0026, Y - 0.0078], [-0.0028, Y - 0.0078]]]), s);
      vastago(Y - 0.0054); for (const q of [-1, 1]) pon(g, frente([[q * 0.003, Y - 0.0054], [q * 0.0078, Y + 0.0026], [q * 0.0064, Y + 0.0034], [q * 0.0014, Y - 0.0048]][q > 0 ? "slice" : "reverse"]() as Pt[], -0.0042, 0.0046, 0.0004), s); break;
    }
    case "plegable": {
      const m = POLI(); base(0.022, m); vastago(b); pon(g, frente([...arco(Y - 0.0005, 0.0088 * k, Math.PI * 0.86, Math.PI * 1.28, 6), [-w * 0.36, b], [w * 0.36, b], ...arco(Y - 0.0005, 0.0088 * k, -Math.PI * 0.28, Math.PI * 0.14, 6), ...arco(Y - 0.0005, 0.0066 * k, Math.PI * 0.14, -Math.PI * 1.14, 14)], -0.0048, 0.0042, 0.0007), m);
      pon(g, lado([[0.0035, b - 0.0005], [0.0105, b - 0.0005], [0.0105, b + 0.0018], [0.0035, b + 0.0052]], -w * 0.32, w * 0.32, 0.0006), m); mando(g, 0.0028, 0.0026, [0.0068, b + 0.0018, w * 0.34], "z", m); break;
    }
    case "alas": base(0.024); pon(g, lado([[-0.0055, b - 0.0004], [0.0065, b - 0.0004], [0.0016, Y - 0.0004], [0.0008, Y], [-0.001, Y], [-0.0016, Y - 0.0004]], -z, z, 0.0003), s); orejas(0.0072 * k, -0.0075, 0.0075, 0.005, s, true); break;
    case "pala": base(corta ? 0.018 : 0.02); pon(g, lado([[-0.0036, b - 0.0004], [0.0075, b - 0.0004], [0.0022, Y - 0.0003], [0.0016, Y], [-0.0022, Y]], -z, z, 0.0003), s); if (!corta) for (const q of [-1, 1]) pon(g, block(0.013, 0.0022, 0.0022, 0.0005, b + 0.0008, q * 0.0042, N, 0.0005), s); break;
    case "raya": base(0.018); pon(g, lado([[-0.0034, b - 0.0004], [0.0072, b - 0.0004], [0.0022, Y - 0.0003], [0.0016, Y], [-0.0026, Y]], -z, z, 0.0003), s); pon(g, rod(Math.min(0.0009, z * 0.75), 0.0004, [-0.0029, Y - 0.0016, 0], N, 12, "x", 0.0001), BLANCO()); break;
    case "rampa": {
      const e = corta ? 1 : 1.5; taco(g, t, -0.01 * e, 0.007 * e, w * 0.55, s); const P: Pt[] = [[-0.013 * e, y - 0.0005], [0.0085 * e, y - 0.0005], [0.008 * e, Y - 0.0012], [0.007 * e, Y], [0.0046 * e, Y]]; pon(g, lado(P, -z, z, 0.0003), s); pon(g, lado([[-0.014 * e, y - 0.0005], [0.0095 * e, y - 0.0005], [0.0088 * e, y + 0.0013], [-0.0118 * e, y + 0.0013]], -z - 0.0014, z + 0.0014, 0.0004), s);
      // (estrías contra el reflejo, a lo largo de la rampa)
      for (let i = 1; i < 7; i++) { const u = i / 7.5, x = (-0.013 + 0.0176 * u) * e, yy = y + (Y - y) * u; pon(g, block(0.0003, 0.0003, p * 0.94, x, yy + 0.00005, 0, N, 0.00005), c); } break;
    }
    case "grano": { base(corta ? 0.014 : 0.018); const q = Math.max(z * 1.5, 0.0016); pon(g, frente([[-q * 1.25, b - 0.0004], [q * 1.25, b - 0.0004], [0.00022, Y], [-0.00022, Y]], -0.003, corta ? 0.0032 : 0.005, 0.0002), s); if (!corta) pon(g, lado([[-0.0055, b - 0.0004], [0.0075, b - 0.0004], [0.0062, b + 0.0022], [-0.0045, b + 0.0022]], -0.0036, 0.0036, 0.0005), s); break; }
    case "bola": { const e = corta ? 1 : 1.4, q = Math.max(0.0011, z * 0.95); taco(g, t, -0.007 * e, 0.007 * e, w * 0.5, s); pon(g, lado([[-0.009 * e, y - 0.0005], [0.0085 * e, y - 0.0005], [0.006 * e, Y - q * 1.6], [-0.0008, Y - q * 1.6]], -0.0013 * e, 0.0013 * e, 0.0004), s); pon(g, rod(0.0008, 0.0022, [0.0002, Y - q, 0], N, 8, "x"), s); const m = new THREE.Mesh(new THREE.SphereGeometry(q, 14, 10), LATON()); m.position.set(-0.0008, Y - q, 0); g.add(m); break; }
    case "socavada": { base(corta ? 0.017 : 0.02); pon(g, lado([[-0.0012, b - 0.0004], [0.0066, b - 0.0004], [0.004, Y - 0.0003], [0.0034, Y], [-0.0036, Y], [-0.0036, Y - 0.0012]], -z, z, 0.0003, Y - b > 0.0042 ? [ringP(0.0024, b + (Y - b) * 0.42, Math.min(0.0011, (Y - b) * 0.18), 10)] : []), s); break; }
    case "luz": {
      // Armazón calado con una varilla de luz tumbada: por detrás se ve su punta encendida
      const q = Math.max(0.0007, z * 0.8), l = corta ? 0.0062 : 0.009; base(corta ? 0.018 : 0.022); for (const x of [-l, l - 0.0014]) pon(g, lado([[x - 0.0006, b - 0.0004], [x + 0.002, b - 0.0004], [x + 0.0014, Y], [x, Y]], -z - 0.0004, z + 0.0004, 0.0003), s);
      pon(g, lado([[-l, b - 0.0004], [l, b - 0.0004], [l, b + 0.0009], [-l, b + 0.0009]], -z - 0.0004, z + 0.0004, 0.0002), s); pon(g, rod(q, l * 2 + 0.0008, [-0.0001, Y - q - 0.0002, 0], N, 12, "x", 0.0001), luz(j.luz!)); break;
    }
    case "horquilla": {
      const q = corta ? 0.0034 : 0.0056 * k; base(corta ? 0.016 : 0.022); // Dos púas y, en medio, la aguja encendida
      for (const u of [-1, 1]) pon(g, lado([[-0.0034, b - 0.0004], [0.0052, b - 0.0004], [0.0026, Y - 0.0002], [0.0014, Y + 0.0012], [-0.0008, Y + 0.0012], [-0.0014, Y - 0.0006]], u * q, u * (q + 0.0014), 0.0003), s);
      pon(g, lado([[-0.0026, b - 0.0004], [0.0036, b - 0.0004], [0.0014, b + (Y - b) * 0.45], [-0.001, b + (Y - b) * 0.45]], -z * 1.2, z * 1.2, 0.0003), s); pon(g, lado([[-0.0009, b + (Y - b) * 0.42], [0.0009, b + (Y - b) * 0.42], [0.0005, Y], [-0.0005, Y]], -z * 0.62, z * 0.62, 0.0002), luz(j.luz!)); break;
    }
  }
}

// ---------- Trato con el ensamblador ----------
const PRE = "proc:", busca = (id: string) => { const m = /^h-([a-z]+)-(.+)$/.exec(id), c = m?.[1] as ClaseHierro | undefined; return c && JUEGOS[c] ? { c, j: JUEGOS[c].find((x) => x.id === m![2]) } : null; };
/** Los 80 juegos con la misma ficha que los de GLB, para que el resto del código no distinga. */
export const HIERROS: IronSet[] = (Object.keys(JUEGOS) as ClaseHierro[]).flatMap((c) => JUEGOS[c].map((j): IronSet => {
  const D = MEDIDAS[c], id = `h-${c}-${j.id}`;
  return { id, name: j.es, types: [c], eras: j.eras, subtype: MIRILLA.has(j.alza) ? "mirilla" : "muesca", insert: null, rear: { file: `${PRE}${id}:alza`, h: D.h, lens: [LENTE[j.alza] ?? 0, D.h, 0] }, front: { file: `${PRE}${id}:punto`, h: D.h, tip: [0, D.h, 0] }, riser: { glb: 0, min: D.min, max: 0.03 } };
}));
export const esHierroPropio = (id: string | null | undefined) => !!id && /^(iron:)?h-/.test(id);
/** Nombre en el idioma del juego. */
export const nombreHierro = (id: string, es: boolean) => { const q = busca(id.replace(/^iron:/, ""))?.j; return q ? (es ? q.es : q.en) : null; };
/** Levanta una mitad (`proc:<juego>:alza|punto`) con su taco. Null si no es de las nuestras. */
export function levantaHierro(file: string, tacoM: number): THREE.Group | null {
  if (!file.startsWith(PRE)) return null; const [id, que] = file.slice(PRE.length).split(":"), q = busca(id); if (!q?.j) return null;
  const g = new THREE.Group(); (que === "alza" ? alza : punto)(g, q.j, MEDIDAS[q.c], Math.max(0, tacoM)); g.traverse((o) => { o.castShadow = true; }); g.name = `${que}_${id}`; return g;
}
/** Clase de miras de un arma: los bullpups de fusil y subfusil tienen las suyas; los demás, las de lo que disparan. */
export const claseHierro = (s: { type: string; clase?: string }): string => (s.type !== "bullpup" ? s.type : s.clase === "shotgun" || s.clase === "sniper" || s.clase === "lmg" ? s.clase : "bullpup");
/** Juego que le toca a un arma nueva: de su clase, de su época y según su semilla. */
export function hierroDe(clase: string, era: string | undefined, seed: number): IronSet {
  const c = (JUEGOS[clase as ClaseHierro] ? clase : "lmg") as ClaseHierro, L = HIERROS.filter((h) => h.types[0] === c), E = L.filter((h) => h.eras.includes(era ?? M)), l = E.length ? E : L;
  return l[((Math.imul(seed | 0, 0x9e3779b1) >>> 0) >>> 12) % l.length];
}
