// Accesorios propios: dispositivos de boca y miras generados por código, a medida de cada arma.
// Así encajan siempre (diámetro de la boca, largo del raíl) y comparten el mismo estilo realista.
import { montaCanon, type CanonDef, type Tramo } from "./canones";
import * as THREE from "three";
import type { Stats } from "./types";
import { turned } from "./detail";

/** Munición propia de un lanzador bajo el cañón (93): cargador y reserva máxima. */
export interface UbglDef { kind: "grenade" | "shotgun" | "plasma"; mag: number; reserve: number }
export interface AccessoryDef { id: string; kind: "muzzle" | "optic" | "device" | "light"; mods: Partial<Stats>; zoom?: number; quiet?: boolean; for?: string[]; /** Modelo 77a en assets/weapons/misc/acc (sin extensión de carpeta). Si falta, el ensamblador no monta la pieza y el taller no la ofrece. */ glb?: string; /** Diámetro de boca × este factor = alto objetivo de la pieza al escalarla. */ bore?: number; /** El GLB no trae el origen en la boca (piezas de las armas donantes): se recoloca con su cara trasera en la boca y centrado en el eje. */ center?: boolean; /** La pieza trae pivotes mov_* que se despliegan al montar (bípode: patas a −90° sobre Z local). */ deploy?: boolean; /** Pieza legendaria (93): solo sale como recompensa legendaria. */ legendary?: boolean; /** Lanzador bajo el cañón: munición propia y bloqueo de la ranura `device`. */ ubgl?: UbglDef; /** Cañón sustituto (encargo cañones): largo añadido, grosor relativo y recorte del cañón original. */ barrel?: CanonDef; /** Dispersión en cadera (%); se pierde al apuntar. Las escopetas no la tocan. */ cadera?: number; /** Retroceso (%). */ retro?: number }

// Unos accesorios son mejora pura; otros tienen un pequeño compromiso (las miras de aumento pesan algo más).
/** Tipos que admiten lanzador bajo el cañón (armas largas: nunca pistolas ni revólveres). */
export const UBGL_TYPES = ["rifle", "bullpup", "lmg", "smg", "shotgun", "sniper"];
export const ACCESSORIES: AccessoryDef[] = [
  { id: "acc:suppressor-s", kind: "muzzle", mods: { precision: 3, alcance: 3 }, quiet: true },
  { id: "acc:suppressor-l", kind: "muzzle", mods: { precision: 5, alcance: 8, manejo: -3 }, quiet: true },
  { id: "acc:compensator", kind: "muzzle", mods: { manejo: 6, precision: 2 } },
  { id: "acc:brake", kind: "muzzle", mods: { manejo: 8, precision: 1 } },
  { id: "acc:flashhider", kind: "muzzle", mods: { precision: 3, manejo: 2 } },
  // Cañones sustitutivos (encargo cañones): cambian el arma de verdad, no solo la boca.
  // Pesado: más daño y un cañón largo y grueso; largo: solo alarga (alcance y precisión); corto: recorta el cañón y gana manejo.
  // Cañones sustitutos (src/weapons/canones.ts). `cadera`: dispersión sin apuntar en %; `retro`: retroceso en %.
  { id: "acc:barrel-short", kind: "muzzle", mods: { manejo: 9, cadencia: 3, alcance: -14 }, cadera: -25, for: ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"], barrel: { forma: "corto", len: 0.03, thick: 1.06, trim: 0.09 } },
  { id: "acc:barrel-long", kind: "muzzle", mods: { alcance: 15, precision: 4, manejo: -6 }, cadera: 15, for: ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"], barrel: { forma: "largo", len: 0.13, thick: 0.96 } },
  { id: "acc:barrel-heavy", kind: "muzzle", mods: { dano: 6, alcance: 4, precision: 3, manejo: -7 }, retro: -12, for: ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"], barrel: { forma: "pesado", len: 0.035, thick: 1.38 } },
  { id: "acc:barrel-light", kind: "muzzle", mods: { manejo: 7, cadencia: 4, dano: -3, precision: -1 }, cadera: -10, retro: 8, for: ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"], barrel: { forma: "ligero", len: 0.012, thick: 0.86 } },
  // (propios de su clase: de tiro, ventilado por camisa, silenciado de fábrica y con lumbreras)
  { id: "acc:barrel-match", kind: "muzzle", mods: { precision: 8, alcance: 7, cadencia: -4, manejo: -4 }, for: ["sniper", "rifle"], barrel: { forma: "match", len: 0.075, thick: 1.18 } },
  { id: "acc:barrel-cooled", kind: "muzzle", mods: { cadencia: 7, precision: 2, manejo: -4 }, retro: -5, for: ["lmg", "rifle", "bullpup", "smg"], barrel: { forma: "frio", len: 0.05, thick: 1.75 } },
  { id: "acc:barrel-integral", kind: "muzzle", mods: { precision: 4, manejo: 2, alcance: -8, dano: -3 }, quiet: true, for: ["smg", "rifle", "bullpup"], barrel: { forma: "mudo", len: 0.07, thick: 1.95 } },
  { id: "acc:barrel-ported", kind: "muzzle", mods: { manejo: 6, alcance: -5 }, retro: -18, for: ["shotgun"], barrel: { forma: "lumbreras", len: 0.03, thick: 1.08 } },
  // (cortas: el punto de mira va en la punta, así que ninguno la recorta; asoman por delante)
  { id: "acc:barrel-hand-long", kind: "muzzle", mods: { alcance: 14, precision: 3, manejo: -4 }, cadera: 10, for: ["pistol", "revolver"], barrel: { forma: "p-largo", len: 0.036, thick: 1 } },
  { id: "acc:barrel-hand-heavy", kind: "muzzle", mods: { dano: 5, precision: 3, manejo: -5 }, retro: -15, for: ["pistol", "revolver"], barrel: { forma: "p-pesado", len: 0.026, thick: 1.55 } },
  { id: "acc:barrel-hand-light", kind: "muzzle", mods: { manejo: 6, cadencia: 4, alcance: -6 }, cadera: -20, for: ["pistol", "revolver"], barrel: { forma: "p-ligero", len: 0.028, thick: 1.12 } },
  // Piezas 77a (encargo 77b): modelos GLB propios, a una clase por pieza y dentro de la banda ±5 %.
  // (el freno «+ruido» y el apagallamas «−destello» son de presentación: sin stat equivalente; el bípode
  // «menos oscilación y retroceso apuntando parado/agachado» es condicional: lo aplica el 68d en gun.ts)
  { id: "acc:comp-vent", kind: "muzzle", mods: { manejo: 5, precision: 2 }, for: ["revolver"], glb: "rev_compensador_ventilado.glb", bore: 2.2 },
  { id: "acc:brake-short", kind: "muzzle", mods: { manejo: 6, precision: 1 }, for: ["revolver"], glb: "rev_freno_corto.glb", bore: 2.2 },
  { id: "acc:flashhider-c", kind: "muzzle", mods: { precision: 2, manejo: 2 }, for: ["revolver"], glb: "rev_apagallamas_compacto.glb", bore: 1.8 },
  { id: "acc:weight", kind: "muzzle", mods: { precision: 4, alcance: 2, manejo: -4 }, for: ["revolver"], glb: "rev_contrapeso.glb", bore: 2.6 },
  { id: "acc:comp-slide", kind: "muzzle", mods: { manejo: 4, precision: 2 }, for: ["pistol"], glb: "pis_compensador_corredera.glb", bore: 2 },
  { id: "acc:brake-mini", kind: "muzzle", mods: { manejo: 5, precision: 1 }, for: ["pistol"], glb: "pis_freno_mini.glb", bore: 2 },
  // Chokes: cambian la dispersión de cadera y el patrón vía estadísticas; la dispersión de escopeta AL APUNTAR no se toca (regla del usuario)
  { id: "acc:choke-full", kind: "muzzle", mods: { precision: 6, alcance: -3 }, for: ["shotgun"], glb: "esc_choke_cerrado.glb", bore: 1.3 },
  { id: "acc:choke-mod", kind: "muzzle", mods: { precision: 3, alcance: -1 }, for: ["shotgun"], glb: "esc_choke_mejorado.glb", bore: 1.3 },
  { id: "acc:choke-cyl", kind: "muzzle", mods: { precision: -4, alcance: 3 }, for: ["shotgun"], glb: "esc_choke_cilindro.glb", bore: 1.3 },
  { id: "acc:breach", kind: "muzzle", mods: { manejo: 6, precision: 1 }, for: ["shotgun"], glb: "esc_canon_brecha.glb", bore: 1.3 },
  // Silenciadores de las armas donantes (04/12; las armas no se integran por duplicadas): MK23 en pistolas y el del
  // SMGSUPP en subfusiles
  { id: "acc:sup-mk23", kind: "muzzle", mods: { precision: 4, alcance: 5, manejo: -2 }, quiet: true, for: ["pistol"], glb: "sup_mk23.glb", bore: 1.75, center: true },
  { id: "acc:sup-compact", kind: "muzzle", mods: { precision: 4, alcance: 6, manejo: -2 }, quiet: true, for: ["smg"], glb: "sup_smgsupp.glb", bore: 2.4, center: true },
  // Accesorios separados de las armas importadas el 23/12 (URO, HALCÓN, LIRÓN, CIGARRA y TORO)
  { id: "acc:brake-uro", kind: "muzzle", mods: { manejo: 6, precision: 1 }, for: ["revolver"], glb: "rev_freno_uro.glb", bore: 1, center: true },
  { id: "acc:flashhider-flor", kind: "muzzle", mods: { precision: 3, manejo: 2 }, for: ["rifle", "bullpup", "smg", "lmg"], glb: "fus_apagallamas_halcon.glb", bore: 1.45, center: true },
  { id: "acc:flashhider-garra", kind: "muzzle", mods: { precision: 2, manejo: 3 }, for: ["rifle", "bullpup", "smg", "lmg"], glb: "fus_apagallamas_liron.glb", bore: 1.4, center: true },
  { id: "acc:sup-hex", kind: "muzzle", mods: { precision: 5, alcance: 7, manejo: -3 }, quiet: true, for: ["rifle", "bullpup", "smg"], glb: "fus_silenciador_cigarra.glb", bore: 1.75, center: true },
  { id: "acc:sup-pesado", kind: "muzzle", mods: { precision: 5, alcance: 8, manejo: -4 }, quiet: true, for: ["lmg", "sniper"], glb: "lmg_silenciador_toro.glb", bore: 3, center: true },
  { id: "acc:bipod-fold", kind: "device", mods: { precision: 6, alcance: 2, manejo: -5 }, for: ["lmg", "sniper", "rifle"], glb: "bipode_plegable.glb", deploy: true },
  // Lanzadores bajo el cañón (93): módulos legendarios con munición propia. Van en la ranura Módulo (zona `light`)
  // y, al montarlos, ocupan también la de bajo el cañón (`device`, que queda bloqueada hasta quitarlos).
  { id: "acc:ubgl_granada", kind: "light", mods: {}, for: UBGL_TYPES, glb: "ubgl_granada.glb", legendary: true, ubgl: { kind: "grenade", mag: 1, reserve: 6 } },
  // La escopeta auxiliar solo carga 2 cartuchos (nota: «solo 2 de capacidad»); reserva proporcional (8).
  { id: "acc:ubgl_escopeta", kind: "light", mods: {}, for: UBGL_TYPES, glb: "ubgl_escopeta.glb", legendary: true, ubgl: { kind: "shotgun", mag: 2, reserve: 8 } },
  { id: "acc:ubgl_plasma", kind: "light", mods: {}, for: UBGL_TYPES, glb: "ubgl_plasma.glb", legendary: true, ubgl: { kind: "plasma", mag: 3, reserve: 9 } },
  { id: "acc:reddot", kind: "optic", mods: { precision: 4 }, zoom: 1.25 },
  // Mira réflex: ventana abierta y encare rápido; algo menos de aumento y precisión que el punto rojo, más manejo
  { id: "acc:reflex", kind: "optic", mods: { precision: 3, manejo: 2 }, zoom: 1.15 },
  { id: "acc:holo", kind: "optic", mods: { precision: 5, alcance: 3 }, zoom: 1.35, for: ["rifle", "bullpup", "lmg", "smg", "shotgun", "sniper"] },
  { id: "acc:acog", kind: "optic", mods: { precision: 8, alcance: 12, manejo: -3 }, zoom: 3, for: ["rifle", "bullpup", "lmg", "smg", "sniper"] },
  // Mira de aumentos intermedia (×4): entre la ACOG (×3) y el visor (×5), con chevron BDC
  { id: "acc:magnified", kind: "optic", mods: { precision: 10, alcance: 15, manejo: -4 }, zoom: 4, for: ["rifle", "bullpup", "lmg", "smg"] },
  // Ópticas compactas para revólver (un cañón corto no admite la ACOG ni el visor de 5 aumentos de un fusil): menos zoom y algo de peso
  { id: "acc:acog-c", kind: "optic", mods: { precision: 5, alcance: 8, manejo: -4 }, zoom: 2.5, for: ["revolver"] },
  { id: "acc:scope2", kind: "optic", mods: { precision: 6, alcance: 12, manejo: -5 }, zoom: 2, for: ["revolver"] },
  { id: "acc:scope6", kind: "optic", mods: { precision: 12, alcance: 20, manejo: -6 }, zoom: 5, for: ["rifle", "bullpup", "sniper"] },
  // Miras de hierro desmontables (iron:<juego>): estadísticas comunes; zoom pequeño. `for: []` = no sale entre las
  // miras por código (se ofrecen aparte, por juego y por arma)
  { id: "acc:iron", kind: "optic", mods: { precision: 2 }, zoom: 1.1, for: [] },
];
/** Piezas del kit modular que hacen de accesorio: usan las estadísticas (y el sonido, el retículo) del equivalente. */
export const KIT_ALIAS: Record<string, string> = {
  "k-muzzledevice-556-01": "acc:suppressor-l", "k-muzzledevice-556-02": "acc:suppressor-s", "k-muzzledevice-556-03": "acc:brake",
  "k-muzzledevice-9-01": "acc:suppressor-l", "k-muzzledevice-9-02": "acc:suppressor-s", "k-muzzledevice-9-03": "acc:compensator",
  "k-muzzledevice-12ga-01": "acc:suppressor-l", "k-muzzledevice-12ga-02": "acc:brake", "k-muzzledevice-12ga-03": "acc:compensator",
  "k-optic-rear-rail-01": "acc:holo", "k-optic-rear-rail-02": "acc:reddot",
  "k-att-reddot-east": "acc:reddot", "k-att-reddot-west": "acc:reddot", "k-att-reflex-east": "acc:reflex", "k-att-reflex-west": "acc:reflex",
  "k-att-holographic-east": "acc:holo", "k-att-holographic-west": "acc:holo", "k-att-magnified-east": "acc:magnified", "k-att-magnified-west": "acc:magnified",
  "k-att-scope-east": "acc:scope6", "k-att-scope-west": "acc:scope6", "k-att-suppressor-east": "acc:suppressor-l", "k-att-suppressor-west": "acc:suppressor-s",
};
/** Miras de la biblioteca del usuario (k-att-<tipo>-l…): estadísticas del equivalente por tipo. */
const libAlias = (id: string) => (/^k-att-[a-z]+-l/.test(id) ? ({ reddot: "acc:reddot", reflex: "acc:reflex", holographic: "acc:holo", magnified: "acc:magnified", scope: "acc:scope6", suppressor: "acc:suppressor-l", brake: "acc:brake", compensator: "acc:compensator", flashhider: "acc:flashhider" } as Record<string, string>)[id.split("-")[2]] : undefined);
export const accessory = (id: string | null) => (id ? ACCESSORIES.find((a) => a.id === (id.startsWith("iron:") ? "acc:iron" : KIT_ALIAS[id] ?? libAlias(id) ?? id)) ?? null : null);
/** ¿Lleva apagallamas? El suyo de fábrica (armas generadas) o el montado; no calla el tiro, solo se come la llamarada. */
export const apagaLlama = (s: { muzzle: string | null; tweaks?: { long?: { barrel: { muzzle: string } } | null } | null }) => (s.muzzle ? !!accessory(s.muzzle)?.id.startsWith("acc:flashhider") : s.tweaks?.long?.barrel.muzzle === "flash");
/**
 * Variedad real de ópticas (bloque 4b): las miras de la biblioteca (35, de ×1 a ×12) compartían los 5 perfiles de su
 * familia y un visor ×12 rendía igual que uno ×4. Cada una parte del perfil de su familia y se ajusta por su aumento
 * (más aumento: más precisión y alcance, menos manejo) y por su largo (más grande pesa más). Las propias (acc:) y las
 * que no están en la biblioteca siguen con el perfil tal cual.
 */
const OPTIC_SHAPE = new Map<string, { zoom?: number; len: number }>();
/** Largo típico (m) de cada familia: lo que pesa «lo normal». */
const OPTIC_LEN: Record<string, number> = { "acc:reddot": 0.06, "acc:reflex": 0.06, "acc:holo": 0.08, "acc:acog": 0.12, "acc:magnified": 0.12, "acc:scope6": 0.3 };
/** Se llama al crear el generador con las piezas del kit (miras con su aumento y su caja). */
export function registerOptics(kit: { id: string; zoom?: number; bounds: { min: number[]; max: number[] } }[]) {
  for (const k of kit) {
    const fam = KIT_ALIAS[k.id] ?? libAlias(k.id);
    if (!fam || !OPTIC_LEN[fam]) continue;
    OPTIC_SHAPE.set(k.id, { zoom: k.zoom, len: k.bounds.max[0] - k.bounds.min[0] });
  }
}
/** Modificadores de un accesorio: los de su perfil y, en las miras de la biblioteca, ajustados por aumento y tamaño. */
export function accMods(id: string): Partial<Stats> | null {
  const def = accessory(id); if (!def) return null;
  const sh = def.kind === "optic" ? OPTIC_SHAPE.get(id) : undefined;
  if (!sh) return def.mods;
  const m = { ...def.mods }, len0 = OPTIC_LEN[def.id] ?? sh.len;
  if (sh.zoom && def.zoom && (def.id === "acc:acog" || def.id === "acc:magnified" || def.id === "acc:scope6")) { // (punto rojo, réflex y holográfica: sin aumento real)
    const dz = Math.log2(Math.max(1, sh.zoom) / Math.max(1, def.zoom));
    m.precision = (m.precision ?? 0) + Math.round(2.5 * dz);
    m.alcance = (m.alcance ?? 0) + Math.round(5 * dz);
    m.manejo = (m.manejo ?? 0) - Math.round(2 * dz);
  }
  m.manejo = (m.manejo ?? 0) - Math.max(-2, Math.min(3, Math.round((sh.len - len0) / 0.03)));
  for (const k of Object.keys(m) as (keyof Stats)[]) if (m[k] === 0) delete m[k];
  return m;
}
/** Lanzador bajo el cañón (93): su def de munición si el id es uno, null si no. */
export const ubglDef = (id: string | null | undefined) => (id ? accessory(id)?.ubgl ?? null : null);
export const isUbgl = (id: string | null | undefined): boolean => !!ubglDef(id);
export const isIron = (id: string | null | undefined): id is string => !!id && id.startsWith("iron:");

const black = () => new THREE.MeshStandardMaterial({ name: "Steel", color: 0x1c1d1f, metalness: 0.75, roughness: 0.42 });
const polymer = () => new THREE.MeshStandardMaterial({ name: "Polymer", color: 0x232426, metalness: 0.15, roughness: 0.65 });

/** Cilindro tumbado a lo largo de +X, empezando en x=0. */
function tube(r: number, len: number, mat: THREE.Material, x0 = 0, seg = 16, open = false) {
  if (!open) { // (macizo: cantos achaflanados y más facetas; los tubos abiertos de las ópticas siguen igual)
    const c = Math.min(r * 0.14, len * 0.3, 0.0016), t = turned([[0, 0], [0, r - c], [c, r], [len - c, r], [len, r - c], [len, 0]], [x0, 0, 0], mat.name, Math.max(seg, 24));
    t.material = mat; return t;
  }
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, seg, 1, open), mat);
  m.rotation.z = -Math.PI / 2; m.position.x = x0 + len / 2; return m;
}

/**
 * Dispositivo de boca. Origen en la parte trasera, eje +X hacia delante.
 * `d` = diámetro de la boca del cañón; `L` = longitud del arma (para proporciones).
 */
export function buildMuzzle(id: string, d: number, L: number, tramo: Tramo = { e: 0, R: d / 2 }): { group: THREE.Group; length: number } {
  const g = new THREE.Group();
  const r = Math.max(0.006, d / 2);
  const canon = accessory(id)?.barrel; if (canon) return montaCanon(canon, r, L, tramo);
  const steel = black();
  let len = 0;
  switch (id) {
    case "acc:suppressor-s":
    case "acc:suppressor-l": {
      const R = Math.max(r * 1.9, 0.014);
      len = Math.max(0.09, L * (id === "acc:suppressor-s" ? 0.14 : 0.24));
      g.add(tube(r * 1.15, len * 0.08, steel, 0));
      g.add(tube(R * 0.92, len * 0.06, steel, len * 0.06));
      g.add(tube(R, len * 0.82, steel, len * 0.1, 20));
      g.add(tube(R * 0.85, len * 0.08, steel, len * 0.92, 20));
      for (let i = 1; i < 4; i++) g.add(tube(R * 1.03, len * 0.012, steel, len * (0.1 + i * 0.2), 20));
      break;
    }
    case "acc:weight": { // contrapeso liso (revólveres clásicos)
      len = Math.max(0.03, L * 0.1);
      g.add(tube(r * 1.45, len, steel, 0)); g.add(tube(r * 1.55, len * 0.12, steel, len * 0.88));
      break;
    }
    case "acc:compensator": {
      len = Math.max(0.035, L * 0.06);
      g.add(tube(r * 1.5, len, steel, 0));
      for (let i = 0; i < 3; i++) { const slot = new THREE.Mesh(new THREE.BoxGeometry(len * 0.12, r * 0.8, r * 3.2), polymer()); slot.position.set(len * (0.3 + i * 0.22), r * 1.2, 0); g.add(slot); }
      break;
    }
    case "acc:brake": {
      len = Math.max(0.045, L * 0.07);
      // Freno de dos cámaras: cuerpo redondo con lumbreras laterales oscuras y ranura arriba (la caja lisa de antes se
      // leía como un cubo pegado al cañón, notas 04/12)
      const R = r * 1.45, dark = new THREE.MeshStandardMaterial({ name: "Port", color: 0x060607, metalness: 0, roughness: 1 });
      g.add(tube(r * 1.2, len * 0.2, steel, 0));
      g.add(tube(R, len * 0.8, steel, len * 0.2, 20));
      g.add(tube(R * 1.06, len * 0.05, steel, len * 0.95, 20));
      for (let i = 0; i < 2; i++) for (const z of [-1, 1]) {
        const port = new THREE.Mesh(new THREE.BoxGeometry(len * 0.2, R * 1.1, R * 0.5), dark); port.position.set(len * (0.42 + i * 0.3), 0, z * R * 0.77); g.add(port);
      }
      for (let i = 0; i < 2; i++) { const slot = new THREE.Mesh(new THREE.BoxGeometry(len * 0.16, R * 0.4, R * 0.45), dark); slot.position.set(len * (0.42 + i * 0.3), R * 0.8, 0); g.add(slot); }
      break;
    }
    default: { // flash hider
      len = Math.max(0.035, L * 0.055);
      g.add(tube(r * 1.25, len * 0.35, steel, 0));
      // Jaula (tipo "birdcage"): cuerpo cerrado con ranuras largas y aro en la boca (las púas sueltas se leían como un tenedor)
      g.add(tube(r * 1.15, len * 0.62, steel, len * 0.35));
      g.add(tube(r * 1.22, len * 0.06, steel, len * 0.94));
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + Math.PI / 2; const sl = new THREE.Mesh(new THREE.BoxGeometry(len * 0.4, r * 0.32, r * 0.32), polymer()); sl.position.set(len * 0.64, Math.sin(a) * r * 1.1, Math.cos(a) * r * 1.1); g.add(sl); }
    }
  }
  // Ánima a la vista: sin ella la punta era un tapón liso
  g.add(tube(r * 0.55, 0.0007, new THREE.MeshStandardMaterial({ name: "Port", color: 0x060607, metalness: 0, roughness: 1 }), len - 0.0003, 18));
  return { group: g, length: len };
}

export { buildOptic } from "./optmesh";
