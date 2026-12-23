// Colores con significado (enemigo, aliado, vida, rarezas, avisos) y su variante para cada tipo de daltonismo.
// No es un filtro de pantalla: solo cambian estos colores, y lo demás del juego se ve igual. Elegidos con una
// simulación numérica (tools/audit/daltonismo.mjs): cada pareja que hay que distinguir queda a ΔE2000 ≥ 17 y con
// contraste ≥ 5:1 sobre el fondo de los menús. Lo que no es color (texto, forma) lo ponen la CSS y quien dibuja.
import { ARMOR_RARITY } from "./armor";
import { GADGET_RARITY } from "./gadgets";
import { GRENADE_RARITY } from "./grenades";
import { RARITIES } from "../weapons/generator";
import type { RarityId } from "../weapons/types";
import { COLOR_MODES, onSettings, settings, type ColorMode } from "./settings";

/** Significados. `foe` radar y marcas del enemigo; `ally` dron o núcleo aliado y salida; `danger`/`safe` zonas del suelo. */
export type Tone = "foe" | "boss" | "ally" | "goal" | "terminal" | "door" | "health" | "armor" | "shield" | "hudMid" | "hudWarn" | "hudCrit" | "ok" | "bad" | "crit" | "kill" | "alert" | "danger" | "safe" | "heal";
export type Palette = Record<Tone, string> & Record<RarityId, string>;

const OFF: Palette = {
  foe: "#ff4a5a", boss: "#f2a541", ally: "#7affc8", goal: "#ffcf6a", terminal: "#59b8ff", door: "#7fe6ec",
  health: "#e5483a", armor: "#f0c24a", shield: "#59b8ff", hudMid: "#4fe0c0", hudWarn: "#f2a541", hudCrit: "#ff9a52",
  ok: "#7fd36b", bad: "#ff7a6a", crit: "#ffd84a", kill: "#ff5a4e", alert: "#ff5a4e", danger: "#ff3a1e", safe: "#5cff8a", heal: "#4aff9a",
  comun: "#c9c6bd", poco: "#5fc25a", rara: "#4a9bf0", epica: "#a866f0", legendaria: "#f08a24",
};
export const PALETTES: Record<ColorMode, Palette> = {
  off: OFF,
  // Rojo y verde se confunden: lo hostil va a naranja, lo propio a azul, y lo que comparte tono se separa por claridad
  protan: { ...OFF,
    foe: "#f46c3a", boss: "#ffdc2e", ally: "#2f8aff", goal: "#ffdc2e", terminal: "#dac7fd", door: "#4bffeb",
    health: "#e65e30", armor: "#ffe17b", shield: "#63bbfd", hudMid: "#ded06a", hudWarn: "#fe6c14", hudCrit: "#fe7a24",
    ok: "#61b7f8", bad: "#fd8949", crit: "#ffd312", kill: "#fb5314", alert: "#fb5f20", danger: "#fb7726", safe: "#41b3fe", heal: "#41b3fe",
    comun: "#c1c0b8", poco: "#74de70", rara: "#7db8e7", epica: "#b958f6", legendaria: "#de7e0f" },
  deutan: { ...OFF,
    foe: "#df6122", boss: "#ffdf57", ally: "#4b95ff", goal: "#ffdf57", terminal: "#d7d4ff", door: "#56a198",
    health: "#df5d0d", armor: "#ffffbf", shield: "#61bdfa", hudMid: "#f5df81", hudWarn: "#ec6e14", hudCrit: "#ec6e14",
    ok: "#5eb7fe", bad: "#ff8d4a", crit: "#fff307", kill: "#d06743", alert: "#f06a2a", danger: "#fc7c2e", safe: "#5fb4fa", heal: "#5fb4fa",
    comun: "#cac8bd", poco: "#21a75f", rara: "#a4caff", epica: "#9f64fd", legendaria: "#fc9416" },
  // Azul y verde se confunden, y también amarillo y rosa: el rojo se queda y se separan los demás
  tritan: { ...OFF,
    foe: "#ff3f4f", boss: "#ffb63a", ally: "#7affc8", goal: "#ffb63a", terminal: "#5a86ff", door: "#a9b4b6",
    health: "#f73f2f", armor: "#ffd062", shield: "#59b4f3", hudMid: "#b5b9b6", hudWarn: "#f76260", hudCrit: "#ff7a72",
    crit: "#f8a8d8", kill: "#fe3528", alert: "#ff4a40",
    comun: "#d0cdc4", poco: "#7ddd70", rara: "#3f87de", epica: "#a56aea", legendaria: "#fe890a" },
};

/** Variables de la CSS que siguen a la paleta (el valor normal también está en game.css y menus.css). */
const VARS: Partial<Record<keyof Palette, string>> = {
  foe: "--foe", boss: "--boss", ally: "--ally", health: "--health", armor: "--armor", shield: "--shield", hudMid: "--hud-mid", hudWarn: "--hud-warn", hudCrit: "--hud-crit",
  ok: "--ok", bad: "--bad", crit: "--hit-crit", kill: "--hit-kill", alert: "--alert",
  comun: "--r-comun", poco: "--r-poco", rara: "--r-rara", epica: "--r-epica", legendaria: "--r-legendaria",
};
let mode: ColorMode = "off";
export const colorMode = () => mode;
/** Color actual de un significado: texto para la CSS y el lienzo, número para las mallas. */
export const tone = (k: keyof Palette) => PALETTES[mode][k];
export const toneHex = (k: keyof Palette) => parseInt(tone(k).slice(1), 16);
/** Un color propio del sitio (valor de siempre) o, con un modo activo, el de su significado. */
export const toneOr = (k: keyof Palette, normal: number) => (mode === "off" ? normal : toneHex(k));

// Las fichas, los haces del botín y el HUD leen el color de su rareza de estas tablas: cambiándolo aquí llega a todo.
const ORIGINAL = { armor: colorsOf(ARMOR_RARITY), gadget: colorsOf(GADGET_RARITY), grenade: colorsOf(GRENADE_RARITY), weapon: Object.fromEntries(RARITIES.map((r) => [r.id, r.color])) as Record<RarityId, string> };
function colorsOf(tb: Record<RarityId, { color: string }>) { return Object.fromEntries(Object.entries(tb).map(([k, v]) => [k, v.color])) as Record<RarityId, string>; }

/** Aplica el modo al momento: tablas de rareza, variables de la CSS y `data-cb` (marcas de forma y texto). */
export function applyColorMode(next: ColorMode): boolean {
  if (next === mode) return false;
  mode = COLOR_MODES.includes(next) ? next : "off";
  const P = PALETTES[mode], on = mode !== "off";
  for (const r of RARITIES) r.color = on ? P[r.id] : ORIGINAL.weapon[r.id];
  for (const [tb, o] of [[ARMOR_RARITY, ORIGINAL.armor], [GADGET_RARITY, ORIGINAL.gadget], [GRENADE_RARITY, ORIGINAL.grenade]] as [Record<RarityId, { color: string }>, Record<RarityId, string>][]) for (const id of Object.keys(o) as RarityId[]) tb[id].color = on ? P[id] : o[id];
  const root = typeof document !== "undefined" ? document.documentElement : null;
  if (root) {
    for (const [k, v] of Object.entries(VARS) as [keyof Palette, string][]) if (on) root.style.setProperty(v, P[k]); else root.style.removeProperty(v);
    if (on) root.dataset.cb = mode; else delete root.dataset.cb;
  }
  for (const f of listeners) f();
  return true;
}
/** Marca de forma de una rareza: de uno a cinco puntos, para no depender del color. */
export const RARITY_ORDER: RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];
export const rarityPips = (r: RarityId) => `<i class="pips" aria-hidden="true">${"<b></b>".repeat(RARITY_ORDER.indexOf(r) + 1)}</i>`;

const listeners = new Set<() => void>();
/** Avisa tras cambiar de modo (para rehacer lo que ya estaba pintado con los colores de antes). */
export const onColorMode = (f: () => void) => { listeners.add(f); };
export function watchColorMode() { applyColorMode(settings.colorblind); onSettings((s) => applyColorMode(s.colorblind)); }
