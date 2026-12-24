// Aplica al juego los colores del modo de daltonismo elegido.
// No es un filtro de pantalla: solo cambian estos colores (palettes.ts), y lo demás del juego se ve igual. Lo que no es
// color (texto, forma) lo ponen la CSS con `:root[data-cb]` y quien dibuja.
import type * as THREE from "three";
import { ARMOR_RARITY } from "./armor";
import { GADGET_RARITY } from "./gadgets";
import { GRENADE_RARITY } from "./grenades";
import { RARITIES } from "../weapons/generator";
import type { RarityId } from "../weapons/types";
import { COLOR_MODES, onSettings, settings, type ColorMode } from "./settings";
import { PALETTES, type Palette } from "./palettes";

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
/** Pinta un material con un significado y lo apunta, para que cambie al momento si se cambia de modo (`recolor`). */
export function toned<M extends THREE.Material>(m: M, k: keyof Palette, normal: number, prop: "color" | "emissive" = "color"): M {
  m.userData.tone = { k, normal, prop };
  (m as unknown as Record<string, THREE.Color>)[prop].setHex(toneOr(k, normal));
  return m;
}
/** Colores de rareza del modo anterior → del nuevo (el gris de «común» no: lo usan materiales que no son de rareza). */
let swaps = new Map<number, number>();
/** Repasa lo que ya está en escena: materiales con significado, haces y marcas del botín. */
export function recolor(root: THREE.Object3D) {
  const seen = new Set<THREE.Material>();
  root.traverse((o) => {
    const mm = (o as THREE.Mesh).material; if (!mm) return;
    for (const m of Array.isArray(mm) ? mm : [mm]) {
      if (seen.has(m)) continue; seen.add(m);
      const tn = m.userData.tone as { k: keyof Palette; normal: number; prop: "color" | "emissive" } | undefined;
      if (tn) { toned(m, tn.k, tn.normal, tn.prop); continue; }
      for (const p of ["color", "emissive"] as const) { const c = (m as unknown as Record<string, THREE.Color | undefined>)[p], to = c?.isColor ? swaps.get(c.getHex()) : undefined; if (to !== undefined) c!.setHex(to); }
    }
  });
}

// Las fichas, los haces del botín y el HUD leen el color de su rareza de estas tablas: cambiándolo aquí llega a todo.
const ORIGINAL = { armor: colorsOf(ARMOR_RARITY), gadget: colorsOf(GADGET_RARITY), grenade: colorsOf(GRENADE_RARITY), weapon: Object.fromEntries(RARITIES.map((r) => [r.id, r.color])) as Record<RarityId, string> };
function colorsOf(tb: Record<RarityId, { color: string }>) { return Object.fromEntries(Object.entries(tb).map(([k, v]) => [k, v.color])) as Record<RarityId, string>; }

/** Aplica el modo al momento: tablas de rareza, variables de la CSS y `data-cb` (marcas de forma y texto). */
export function applyColorMode(next: ColorMode): boolean {
  if (next === mode) return false;
  const before = Object.fromEntries(RARITIES.map((r) => [r.id, r.color])) as Record<RarityId, string>, wasOff = mode === "off";
  mode = COLOR_MODES.includes(next) ? next : "off";
  const P = PALETTES[mode], on = mode !== "off";
  for (const r of RARITIES) r.color = on ? P[r.id] : ORIGINAL.weapon[r.id];
  for (const [tb, o] of [[ARMOR_RARITY, ORIGINAL.armor], [GADGET_RARITY, ORIGINAL.gadget], [GRENADE_RARITY, ORIGINAL.grenade]] as [Record<RarityId, { color: string }>, Record<RarityId, string>][]) for (const id of Object.keys(o) as RarityId[]) tb[id].color = on ? P[id] : o[id];
  swaps = new Map();
  const n = (h: string) => parseInt(h.slice(1), 16);
  for (const r of RARITIES) if (r.id !== "comun") for (const old of wasOff ? [before[r.id], ORIGINAL.armor[r.id], ORIGINAL.gadget[r.id], ORIGINAL.grenade[r.id]] : [before[r.id]]) swaps.set(n(old), n(r.color));
  const root = typeof document !== "undefined" ? document.documentElement : null;
  if (root) {
    for (const [k, v] of Object.entries(VARS) as [keyof Palette, string][]) if (on) root.style.setProperty(v, P[k]); else root.style.removeProperty(v);
    if (on) root.dataset.cb = mode; else delete root.dataset.cb;
  }
  for (const f of listeners) f();
  return true;
}
/** Marca de forma de una rareza: de uno a cinco puntos, para no depender del color. */
export const rarityPips = (r: RarityId) => `<i class="pips r-${r}" aria-hidden="true"></i>`;

const listeners = new Set<() => void>();
/** Avisa tras cambiar de modo (para rehacer lo que ya estaba pintado con los colores de antes). */
export const onColorMode = (f: () => void) => { listeners.add(f); };
export function watchColorMode() { applyColorMode(settings.colorblind); onSettings((s) => applyColorMode(s.colorblind)); }
