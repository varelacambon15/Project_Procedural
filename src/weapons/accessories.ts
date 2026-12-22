// Accesorios propios: dispositivos de boca y miras generados por código, a medida de cada arma.
// Así encajan siempre (diámetro de la boca, largo del raíl) y comparten el mismo estilo realista.
import * as THREE from "three";
import type { Stats } from "./types";
import { turned } from "./detail";

/** Munición propia de un lanzador bajo el cañón (93): cargador y reserva máxima. */
export interface UbglDef { kind: "grenade" | "shotgun" | "plasma"; mag: number; reserve: number }
export interface AccessoryDef { id: string; kind: "muzzle" | "optic" | "device" | "light"; mods: Partial<Stats>; zoom?: number; quiet?: boolean; for?: string[]; /** Modelo 77a en assets/weapons/misc/acc (sin extensión de carpeta). Si falta, el ensamblador no monta la pieza y el taller no la ofrece. */ glb?: string; /** Diámetro de boca × este factor = alto objetivo de la pieza al escalarla. */ bore?: number; /** El GLB no trae el origen en la boca (piezas de las armas donantes): se recoloca con su cara trasera en la boca y centrado en el eje. */ center?: boolean; /** La pieza trae pivotes mov_* que se despliegan al montar (bípode: patas a −90° sobre Z local). */ deploy?: boolean; /** Pieza legendaria (93): solo sale como recompensa legendaria. */ legendary?: boolean; /** Lanzador bajo el cañón: munición propia y bloqueo de la ranura `device`. */ ubgl?: UbglDef; /** Cañón sustituto (encargo cañones): largo añadido, grosor relativo y recorte del cañón original. */ barrel?: { len: number; thick: number; trim?: number } }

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
  { id: "acc:barrel-heavy", kind: "muzzle", mods: { dano: 10, alcance: 4, precision: 3, manejo: -6 }, for: ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"], barrel: { len: 0.14, thick: 1.8 } },
  { id: "acc:barrel-long", kind: "muzzle", mods: { alcance: 12, precision: 4, manejo: -4 }, for: ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"], barrel: { len: 0.18, thick: 1.1 } },
  { id: "acc:barrel-short", kind: "muzzle", mods: { manejo: 9, cadencia: 3, alcance: -12, precision: -3 }, for: ["smg", "rifle", "bullpup", "sniper", "lmg", "shotgun"], barrel: { len: 0.03, thick: 1.3, trim: 0.09 } },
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
export const isAccessory = (id: string | null) => !!id && id.startsWith("acc:");

const black = () => new THREE.MeshStandardMaterial({ name: "Steel", color: 0x1c1d1f, metalness: 0.75, roughness: 0.42 });
const polymer = () => new THREE.MeshStandardMaterial({ name: "Polymer", color: 0x232426, metalness: 0.15, roughness: 0.65 });
// Óptica: único uso de MeshPhysicalMaterial (clearcoat sobre el mapa de entorno: el visor devuelve un reflejo nítido
// de vidrio real). El resto del mundo y del arma sigue en estándar para no encarecer los shaders.
// (E19: antes metalness 0.9 y opacity 0.55 con depthWrite: el disco tapaba la vista al apuntar; vidrio claro que no ocluye)
const glass = () => new THREE.MeshPhysicalMaterial({ name: "Glass", color: 0xbfe4ff, metalness: 0.05, roughness: 0.04, clearcoat: 1, clearcoatRoughness: 0.04, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide });
const redDot = () => new THREE.MeshBasicMaterial({ color: 0xff3020 });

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
export function buildMuzzle(id: string, d: number, L: number): { group: THREE.Group; length: number } {
  const g = new THREE.Group();
  const r = Math.max(0.006, d / 2);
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
    case "acc:barrel-heavy": { // cañón pesado: tubo grueso con acanaladuras y collarín
      const def = accessory(id)!.barrel!;
      len = Math.max(def.len, L * 0.16);
      const R = Math.max(r * def.thick, 0.011);
      g.add(tube(r * 1.2, len * 0.05, steel, 0));
      g.add(tube(R, len * 0.86, steel, len * 0.05, 20));
      for (const t of [0.12, 0.3, 0.48]) { const ring = tube(R * 1.04, len * 0.035, steel, len * t, 20); g.add(ring); }
      g.add(tube(R * 1.08, len * 0.06, steel, len * 0.9, 20));
      g.add(tube(r * 0.95, len * 0.04, steel, len * 0.96));
      break;
    }
    case "acc:barrel-long": { // cañón largo y fino: solo alarga, con abrazaderas
      const def = accessory(id)!.barrel!;
      len = Math.max(def.len, L * 0.24);
      const R = Math.max(r * def.thick, 0.0075);
      g.add(tube(r * 1.12, len * 0.04, steel, 0));
      g.add(tube(R, len * 0.92, steel, len * 0.04, 18));
      for (const t of [0.28, 0.62]) g.add(tube(R * 1.22, len * 0.035, steel, len * t, 18));
      g.add(tube(R * 1.3, len * 0.045, steel, len * 0.925, 18));
      break;
    }
    case "acc:barrel-short": { // cañón corto: muñón grueso y roscado (el recorte lo hace el ensamblador)
      const def = accessory(id)!.barrel!;
      len = Math.max(def.len, L * 0.035);
      const R = Math.max(r * def.thick, 0.009);
      g.add(tube(R, len * 0.8, steel, 0, 18));
      g.add(tube(R * 1.12, len * 0.2, steel, len * 0.8, 18));
      for (let i = 0; i < 3; i++) g.add(tube(R * 1.16, len * 0.05, steel, len * (0.85 + i * 0.05), 18));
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

/** Punto de mira delantero de fusil (abrazadera al cañón, poste y orejas de protección). Origen en el eje del cañón. */
export function buildFrontSight(): THREE.Group {
  const g = new THREE.Group(); const steel = black();
  const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.02, 0.02), steel); clamp.position.y = 0.002; g.add(clamp);
  const tower = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.022, 0.012), steel); tower.position.y = 0.023; g.add(tower);
  for (const z of [-1, 1]) { const ear = new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.016, 0.003), steel); ear.position.set(0, 0.041, z * 0.006); g.add(ear); }
  const post = new THREE.Mesh(new THREE.BoxGeometry(0.003, 0.012, 0.003), steel); post.position.y = 0.039; g.add(post);
  return g;
}

/** Mira. Origen en la base (centro inferior), eje +X hacia delante. `rail` = largo disponible del raíl. */
export function buildOptic(id: string, rail: number, L: number): { group: THREE.Group; sightHeight: number } {
  const g = new THREE.Group();
  const steel = black(), poly = polymer();
  const base = (w: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, 0.008, 0.022), steel); b.position.y = 0.004; g.add(b); };
  let h = 0.03;
  if (id === "acc:reddot") {
    base(0.05);
    // Cuerpo bajo y capuchón hueco: se mira a través de él
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.016, 0.026), poly); body.position.set(0, 0.016, 0); g.add(body);
    const hoodGeo = new THREE.CylinderGeometry(0.016, 0.016, 0.03, 20, 1, true);
    const hoodMat = steel.clone(); hoodMat.side = THREE.DoubleSide;
    const hood = new THREE.Mesh(hoodGeo, hoodMat); hood.rotation.z = -Math.PI / 2; hood.position.set(0, 0.04, 0); g.add(hood);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.013, 20), glass()); lens.rotation.y = Math.PI / 2; lens.position.set(0.016, 0.04, 0); g.add(lens);
    const dot = new THREE.Mesh(new THREE.SphereGeometry(0.0012, 6, 4), redDot()); dot.position.set(0.01, 0.04, 0); g.add(dot);
    h = 0.04;
  } else if (id === "acc:reflex") {
    // Mira réflex: ventana abierta y baja, sin tubo; cristal en un marco fino
    base(0.045);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.012, 0.028), poly); body.position.set(0.004, 0.014, 0); g.add(body);
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0025, 8, 20), steel); frame.rotation.y = Math.PI / 2; frame.position.set(-0.008, 0.044, 0); g.add(frame);
    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.017, 20), glass()); lens.rotation.y = Math.PI / 2; lens.position.set(-0.008, 0.044, 0); g.add(lens);
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.004, 0.005, 16), redDot()); ring.rotation.y = Math.PI / 2; ring.position.set(-0.006, 0.044, 0); g.add(ring);
    h = 0.044;
  } else if (id === "acc:holo") {
    // Holográfica tipo caja: cuerpo macizo delante (batería), capucha con paredes gruesas detrás y cristal tintado
    base(0.08);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.026, 0.032), poly); body.position.set(0.016, 0.021, 0); g.add(body);
    const btn = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.004, 0.012), steel); btn.position.set(0.02, 0.036, 0); g.add(btn);
    for (const z of [-1, 1]) { const wall = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.03, 0.006), poly); wall.position.set(-0.018, 0.047, z * 0.016); g.add(wall); }
    const roof = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.007, 0.038), poly); roof.position.set(-0.018, 0.064, 0); g.add(roof);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.006, 0.032), poly); floor.position.set(-0.018, 0.031, 0); g.add(floor);
    for (const x of [-0.034, -0.002]) { const win = new THREE.Mesh(new THREE.PlaneGeometry(0.026, 0.026), glass()); win.rotation.y = Math.PI / 2; win.position.set(x, 0.047, 0); g.add(win); }
    const dot = new THREE.Mesh(new THREE.RingGeometry(0.0025, 0.0035, 16), redDot()); dot.rotation.y = Math.PI / 2; dot.position.set(-0.003, 0.047, 0); g.add(dot);
    h = 0.047;
  } else {
    const long = id === "acc:scope6", compact = id === "acc:acog-c" || id === "acc:scope2";
    const len = compact ? Math.min(Math.max(0.09, L * 0.13), rail * 1.6 + 0.05) : Math.min(Math.max(0.14, L * (long ? 0.36 : 0.18)), rail * 1.6 + 0.08);
    const R = long ? 0.017 : compact ? 0.013 : 0.016;
    for (const x of [-len * 0.25, len * 0.22]) { const ring = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.03, 0.026), steel); ring.position.set(x, 0.015, 0); g.add(ring); }
    // (02/12: tubos abiertos y por dentro visibles: cerrados, al apuntar se veía la tapa trasera como un disco negro)
    const inner = steel.clone(); inner.side = THREE.DoubleSide;
    const main = tube(R, len * 0.62, inner, -len * 0.31, 20, true); main.position.y = 0.03 + R; g.add(main);
    const obj = tube(R * (long ? 1.55 : 1.3), len * 0.24, inner, len * 0.26, 24, true); obj.position.y = 0.03 + R; g.add(obj);
    const eye = tube(R * 1.25, len * 0.16, inner, -len * 0.48, 24, true); eye.position.y = 0.03 + R; g.add(eye);
    for (const [x, r1] of [[-len * 0.32, R * 1.25], [len * 0.26, R * (long ? 1.55 : 1.3)]] as const) { const st = new THREE.Mesh(new THREE.RingGeometry(R * 0.98, r1, 24), inner); st.rotation.y = Math.PI / 2; st.position.set(x, 0.03 + R, 0); g.add(st); } // (escalones entre tubos)
    const turret = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.55, R * 0.55, R * 1.1, 12), steel); turret.position.set(0, 0.03 + R * 2.5, 0); g.add(turret); // (02/12: apoyada encima del tubo; centrada en su borde asomaba dentro y tapaba la parte alta al apuntar)
    const lens = new THREE.Mesh(new THREE.CircleGeometry(R * (long ? 1.45 : 1.2), 24), glass()); lens.rotation.y = Math.PI / 2; lens.position.set(len * 0.5 + 0.001, 0.03 + R, 0); g.add(lens);
    h = 0.03 + R;
  }
  return { group: g, sightHeight: h };
}
