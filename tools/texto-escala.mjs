// Tamaño del texto (Ajustes → Accesibilidad): multiplica cada letra en px de una hoja de estilos por `--tx`, la variable
// que pone el juego en <html>. Se aplica al servir y al construir (vite.config.ts) y en la auditoría de menús
// (tools/audit/menus.mjs --texto 1.3), así que en las hojas se sigue escribiendo el tamaño normal, en px.
// Los titulares y las cifras grandes (24 px o más) crecen la mitad (`--txg`): ya se leen y al 130 % no cabrían.
// Lo que está en em o % hereda; con `--tx` a 1 el resultado es el mismo píxel.
const PX = /(\d*\.?\d+)px/g;
const BIG = 24;
const big = (v) => Math.max(...[...v.matchAll(PX)].map((m) => +m[1])) >= BIG;
const scale = (v) => (/\dpx/.test(v) && !v.includes("--tx") ? `calc(${v} * ${big(v) ? "var(--txg, 1)" : "var(--tx, 1)"})` : v);
/** Primera medida de una abreviatura `font:` (un número o un clamp entero) y, detrás de la barra, su interlineado en px. */
const SHORT = /^((?:[a-z]+\s+|\d{3}\s+)*)(clamp\([^)]*\)|\d*\.?\d+px)(\/\d*\.?\d+px)?/;
export function scaleText(css) {
  return css.split(/(\/\*[\s\S]*?\*\/)/).map((part, i) => (i % 2 ? part : part
    .replace(/((?:^|[{;\s])(?:font-size|--fs)\s*:\s*)([^;}!]+)/g, (_, p, v) => p + scale(v.trim()))
    .replace(/((?:^|[{;\s])font\s*:\s*)([^;}]+)/g, (_, p, v) => p + v.replace(SHORT, (__, pre, size, lh) => pre + scale(size) + (lh ? `/${scale(lh.slice(1)).replace("--txg", big(size) ? "--txg" : "--tx")}` : ""))))).join("");
}
/** Cuánto crecen los titulares con ese tamaño de texto. */
export const bigScale = (tx) => 1 + (tx - 1) / 2;
/** Para Vite: transforma las hojas del juego antes de procesarlas. */
export const textScalePlugin = () => ({ name: "pp-texto-escala", enforce: "pre", transform: (code, id) => (/src\/game\/[^?]*\.css/.test(id) ? { code: scaleText(code), map: null } : null) });
