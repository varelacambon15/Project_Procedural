// Inventario de textos de la pantalla de título (tarea titulo-textos, base reloj 49e9068d).
// Uso: node tools/titulo-inventario.mjs   (desde la raíz; sin dependencias)
// Pantalla real: StartScreen en modo "title" (src/game/ui/start.ts:15-16,66-88), abierta por
// openStart sin partida (src/game/main.ts:1114-1117). Aquí la rama título (start.ts:69,72,78,188)
// y el cromo común solo en lo que pinta el título (start.ts:68,78,87; index.html:50).
// Fuera de alcance: rama pausa y save.warn.* (pausa-textos, otra rama; el aviso warnHTML no se reconta),
// subpaneles de ajustes ya medidos (ajustes-vivos) salvo clave que pinte el título mismo.
// Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima, como en runtime).
// Uso real: barrido completo de src/** + index.html (literal, data-i18n citado o dinámico citado).
// Clasifica: completa/usada, falta par, vacía, huecos descuadrados, sin uso, clave sin pantalla.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const menus = read("src/i18n-menus.ts"), i18n = read("src/i18n.ts");
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
function dict(text) {
  const m = new Map();
  for (const x of text.matchAll(/"([a-zA-Z0-9_.\-]+)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
  return m;
}
const EN = new Map([...dict(seg(i18n, "const en", "const es")), ...dict(seg(menus, "MENUS_EN", "MENUS_ES"))]);
const ES = new Map([...dict(seg(i18n, "const es", "Object.assign(en")), ...dict(seg(menus, "MENUS_ES"))]);
const placeholders = (v) => [...(v ?? "").matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort();
const esc = (s) => (s ?? "—").replaceAll("|", "\\|");

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const literalHits = (k) => corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`) || corpus.includes(`data-i18n="${k}"`);

// --- Familias esperadas: clave -> cita del consumidor ---
const families = new Map();
const fam = (name, keys, cite, nota = "") => families.set(name, { keys, cite, nota });
fam("exclusiva de titulo", ["ui.simReady", "ui.continue", "ui.newGame", "ui.load", "ui.quit", "ui.intro"], "start.ts:69,72,78,188");
fam("opciones compartidas pintadas en titulo", ["ui.settings", "ui.controls", "ui.language"], "start.ts:72", "tambien opciones de pausa (pausa-textos); aqui solo su pintado en titulo");
fam("cromo comun en titulo", ["ui.title", "ui.simBuild", "ui.showcaseLoad", "ui.navigate", "ui.select", "ui.back"], "index.html:50; start.ts:68,78,87", "mismo cromo que en pausa; se verifica su pintado en titulo");
const expected = new Map();
for (const [name, f] of families) for (const k of f.keys) if (!expected.has(k)) expected.set(k, name);
const prefixes = ["ui.simReady", "ui.continue", "ui.newGame", "ui.load", "ui.quit", "ui.intro", "ui.title", "ui.simBuild"];
const dictKeys = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => prefixes.some((p) => k === p || k.startsWith(p + "."))))].sort(); //borde: ui.load no captura ui.loadout*
const sinPantalla = dictKeys.filter((k) => !expected.has(k));

function usageOf(k) {
  if (corpus.includes(`data-i18n="${k}"`)) return "data-i18n";
  if (literalHits(k)) return "literal";
  return "sin uso";
}
function probsOf(k) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push("falta par");
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacia");
  if (en !== undefined && es !== undefined && placeholders(en).join(",") !== placeholders(es).join(",")) probs.push("huecos descuadrados");
  if (placeholders(en).length || placeholders(es).length) probs.push(`huecos sin suministro: ${[...new Set([...placeholders(en), ...placeholders(es)])].join(",")}`);
  if (usageOf(k) === "sin uso") probs.push("sin uso");
  return probs;
}
console.log(`Pantalla StartScreen modo title (start.ts:15-16,66-88); openStart main.ts:1114-1117 sin partida.`);
let falta = 0, vacias = 0, huecos = 0, sinUso = 0, completa = 0;
for (const [name, f] of families) {
  const ks = f.keys;
  const pf = (pred) => ks.filter(pred).length;
  falta += pf((k) => EN.get(k) === undefined || ES.get(k) === undefined);
  vacias += pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()));
  huecos += pf((k) => probsOf(k).some((p) => p.startsWith("huecos")));
  sinUso += pf((k) => probsOf(k).includes("sin uso"));
  completa += pf((k) => !probsOf(k).length);
  console.log(`- ${name} (${f.cite}): ${ks.length} claves, falta ${pf((k) => EN.get(k) === undefined || ES.get(k) === undefined)}, vacias ${pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()))}, huecos ${pf((k) => probsOf(k).some((p) => p.startsWith("huecos")))}, sin uso ${pf((k) => probsOf(k).includes("sin uso"))}${f.nota ? ` — ${f.nota}` : ""}`);
}
console.log(`Claves de titulo en diccionarios por prefijo: ${dictKeys.length}; esperadas: ${expected.size}\n`);
console.log("| Clave | Familia | EN / ES | Uso | Estado |");
console.log("|---|---|---|---|---|");
for (const k of [...expected.keys()].sort()) {
  const p = probsOf(k);
  console.log(`| ${k} | ${expected.get(k)} | ${esc(EN.get(k))} / ${esc(ES.get(k))} | ${usageOf(k)} | ${p.length ? p.join("; ") : "completa/usada"} |`);
}
for (const k of sinPantalla) console.log(`| ${k} | sin pantalla | ${esc(EN.get(k))} / ${esc(ES.get(k))} | ${usageOf(k)} | clave sin pantalla${probsOf(k).length ? "; " + probsOf(k).join("; ") : ""} |`);
const forzadas = [...read("tests/i18n.test.ts").matchAll(/"((?:ui\.(?:title|language))[^"]*)"/g)].map((x) => x[1]);
console.log(`\nResumen: completa/usada ${completa}/${expected.size}, falta par ${falta}, vacias ${vacias}, huecos ${huecos}, sin uso ${sinUso}, clave sin pantalla ${sinPantalla.length}${sinPantalla.length ? " (" + sinPantalla.join(", ") + ")" : ""}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html.`);
console.log(`Forzadas por test: tests/i18n.test.ts:29 exige ${[...new Set(forzadas)].join(", ")} en ambos idiomas.`);
console.log(`Heredado citado sin recontar: rama pausa y save.warn.* (pausa-textos, otra rama); subpaneles de ajustes (ajustes-vivos) salvo lo que el titulo pinta arriba.`);
