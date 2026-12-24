// Inventario de ajustes declarados en la UI y su consumidor real (tarea ajustes-vivos, base reloj 49e9068d).
// Uso: node tools/ajustes-inventario.mjs   (desde la raíz del repo; sin dependencias)
// Extrae claves/tipos de `interface Settings` y RANGES de settings.ts, lo declarado en start.ts
// (range/toggle/tog/flip y elecciones) y grep de consumidores `settings.<clave>` / `s.<clave>` en src/**,
// excluyendo settings.ts y start.ts. Casos dinámicos declarados a mano abajo (lookScale, pixel).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const settings = read("src/game/settings.ts"), start = read("src/game/ui/start.ts");
const lineOf = (src, idx) => src.slice(0, idx).split("\n").length;
const citeAll = (src, name, re) => [...src.matchAll(re)].map((m) => `${name}:${lineOf(src, m.index)}`);

// Claves de la interfaz (nombre, tipo crudo, línea). Se borran los comentarios conservando posiciones
// (hay claves tras `/** ... */` en la misma línea y dos en una línea: colorblind/textSize).
const ifaceStart = settings.indexOf("export interface Settings {");
const ifaceEnd = settings.indexOf("\n}", ifaceStart);
const ifaceClean = settings.slice(ifaceStart, ifaceEnd).replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, (c) => " ".repeat(c.length));
const keys = [];
for (const m of ifaceClean.matchAll(/(\w+)(\?)?:\s*([^;]+);/g)) {
  if (m[1] === "interface" || m[1] === "Settings") continue;
  keys.push({ k: m[1], type: m[3].trim(), line: lineOf(settings, ifaceStart + m.index) });
}
// RANGES declarados.
const ranges = {};
for (const m of settings.matchAll(/(\w+): \[([\d.]+), ([\d.]+)\]/g)) ranges[m[1]] = `[${m[2]}, ${m[3]}]`;
// Declarado en la UI de start.ts.
const uiDecl = {};
for (const m of start.matchAll(/(?:range|toggle|tog|flip)\("(\w+)"\)/g)) (uiDecl[m[1]] ??= []).push(lineOf(start, m.index));
const choiceCite = (tok) => (start.includes(tok) ? `ui/start.ts:${lineOf(start, start.indexOf(tok))}` : "—");
// Elecciones y campos que no se declaran con range()/toggle() literal.
for (const [k, tok] of [["quality", "data-quality="], ["colorblind", "data-cbmode="], ["textSize", "data-text="], ["playerName", "data-name"], ["binds", "data-bind="], ["padBinds", "data-pbind="]]) {
  if (start.includes(tok)) (uiDecl[k] ??= []).push(lineOf(start, start.indexOf(tok)));
}
// Consumidores en src/** fuera de settings.ts y start.ts.
const files = [];
const walk = (d) => { for (const e of readdirSync(join(root, d))) { const p = `${d}/${e}`; statSync(join(root, p)).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk("src");
const corpus = files.filter((f) => f !== "src/game/settings.ts" && f !== "src/game/ui/start.ts")
  .map((f) => ({ f, src: read(f) }));
const consumers = (k) => {
  const hits = [];
  const re = new RegExp(`\\b(?:settings|s)\\.${k}\\b`, "g");
  for (const { f, src } of corpus) for (const m of src.matchAll(re)) hits.push(`${relative(root, join(root, f)).replaceAll("\\", "/")}:${lineOf(src, m.index)}`);
  return hits;
};
// Casos dinámicos honestos: adsSens/zoomSens* se leen dentro de lookScale(settings.ts) vía s[zoomSensKey()];
// su consumidor real es la llamada lookScale(settings, ...) en main.ts.
const dynLook = (k) => ["adsSens", "zoomSens1", "zoomSens2", "zoomSens6"].includes(k) && corpus.some(({ f, src }) => f === "src/game/main.ts" && src.includes("lookScale(settings"));
const screenShakePartial = settings && true && corpus.some(({ src }) => src.includes("0.5 + 0.5 * settings.screenShake"));

console.log("| Ajuste | Declarado (UI + tipo/rango) | Consumidor (primero de N) | Estado |");
console.log("|---|---|---|---|");
let dead = 0, partial = 0;
for (const { k, type, line } of keys) {
  const ui = uiDecl[k];
  const decl = ui ? `start.ts:${ui.join(",")} · settings.ts:${line} ${type}${ranges[k] ? " rango " + ranges[k] : ""}` : `settings.ts:${line} ${type} (sin UI)`;
  let hits = consumers(k);
  if (dynLook(k)) hits = [`src/game/main.ts:${lineOf(corpus.find((c) => c.f === "src/game/main.ts").src, corpus.find((c) => c.f === "src/game/main.ts").src.indexOf("lookScale(settings"))} (vía lookScale)`];
  const estado = !ui ? "no declarado en UI" : hits.length === 0 ? "MUERTO" : k === "screenShake" && screenShakePartial ? "PARCIAL" : "vivo";
  if (estado === "MUERTO") dead++;
  if (estado === "PARCIAL") partial++;
  console.log(`| ${k} | ${decl} | ${hits[0] ?? "—"}${hits.length > 1 ? ` (+${hits.length - 1})` : ""} | ${estado} |`);
}
// Declarados en el panel pero fuera de Settings (pp.settings): nivel de píxel e idioma.
console.log(`| pixelLevel (fuera de Settings) | ${choiceCite("data-px=")} · textures.ts PIXEL_LEVELS | src/weapons/textures.ts:187 setPixelLevel | vivo |`);
console.log(`| language (fuera de Settings) | ${choiceCite("data-lang=")} · i18n LANGS | src/i18n.ts getLang/setLang | vivo |`);
console.log(`\nDeclarados en UI muertos: ${dead}. Parciales: ${partial}. (zoomSens/adsSens: lectura dinámica en lookScale.)`);
