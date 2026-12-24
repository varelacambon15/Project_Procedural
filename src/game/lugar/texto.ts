// Los pocos textos de un nivel a mano (objetivo, puerta cerrada, qué se usa) en el idioma del juego.
import type { Txt } from "../../data/niveles/tipos";
import { getLang } from "../../i18n";

export const tx = (s: Txt) => (getLang() === "en" ? s.en : s.es);
