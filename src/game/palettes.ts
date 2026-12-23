// Colores con significado (enemigo, aliado, vida, rarezas, avisos) y su variante para cada tipo de daltonismo. Sin
// dependencias: lo leen el juego (colorblind.ts), sus pruebas y tools/audit/daltonismo.mjs, que comprueba con una
// simulación numérica que cada pareja que hay que distinguir queda a ΔE2000 ≥ 17 y con contraste ≥ 5:1 en los menús.
import type { RarityId } from "../weapons/types";
import type { ColorMode } from "./settings";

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

/** Parejas que se ven juntas y significan cosas distintas (`hud` y `hit`: el cian de la vida y el blanco del impacto). */
export const CRITICAL: [keyof Palette | "hud" | "hit", keyof Palette][] = [
  ["foe", "boss"], ["foe", "ally"], ["foe", "goal"], ["foe", "terminal"], ["foe", "door"], ["boss", "ally"], ["boss", "terminal"], ["ally", "goal"], ["ally", "terminal"], ["ally", "door"], ["terminal", "goal"], ["terminal", "door"],
  ["health", "armor"], ["health", "shield"], ["armor", "shield"], ["health", "ally"], ["hud", "hudMid"], ["hudMid", "hudWarn"], ["hud", "hudWarn"], ["ok", "bad"], ["hit", "crit"], ["hit", "kill"], ["crit", "kill"], ["danger", "safe"],
  ["comun", "poco"], ["comun", "rara"], ["comun", "epica"], ["comun", "legendaria"], ["poco", "rara"], ["poco", "epica"], ["poco", "legendaria"], ["rara", "epica"], ["rara", "legendaria"], ["epica", "legendaria"],
];
