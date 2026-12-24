// Inventario de textos del menú de pausa (tarea pausa-textos, base reloj 49e9068d).
// Uso: node tools/pausa-inventario.mjs   (desde la raíz; sin dependencias)
// Pantalla real: StartScreen en modo "pause" (src/game/ui/start.ts:15-16,66-88), abierta por
// openStart (src/game/main.ts:1114-1117, estado "pause" si hay partida). Comparte pantalla con el
// título: aquí solo la rama pausa y el cromo común pintado en pausa; quedan fuera la rama título
// (ui.simReady/continue/newGame/load/quit/intro, start.ts:69-78) y los subpaneles compartidos
// (set.* ajustes, c.*/bind.*/pbind.* controles, save.* de partidas salvo el aviso), familias de otras tareas.
// Aviso de guardado: warnHTML (start.ts:86,167-169) construido en saveWarnInfo (main.ts:1262-1265);
// tipos SaveWarn (main.ts:1248) y StoreFail (storage.ts:8). Confirmación de salir: start.ts:204.
// Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima, como en runtime).
// Uso real: barrido completo de src/** + index.html (literal o dinámico citado).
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

// --- Dominios reales del aviso ---
const storageSrc = read("src/game/storage.ts");
const storeSeg = seg(storageSrc, "export type StoreFail", ";");
const storeKinds = [...storeSeg.matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const mainSrc = read("src/game/main.ts");
const warnSeg = seg(mainSrc, "type SaveWarn =", ";");
const warnExtras = [...warnSeg.matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const warnKinds = [...new Set([...storeKinds, ...warnExtras])]; // SaveWarn = StoreFail | extras (main.ts:1248)
const actSeg = seg(mainSrc, "function saveWarnInfo()", "async function saveWarnAct");
const actIds = [...new Set([...actSeg.matchAll(/"([a-z]+)"/g)].map((x) => x[1]))].filter((x) => ["take", "other", "ok", "export", "retry"].includes(x));

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const literalHits = (k) => corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`) || corpus.includes(`data-i18n="${k}"`);
const dynWarn = corpus.includes("`save.warn.${"); // main.ts:1259,1265,1287 y toast de guardado
const dynAct = corpus.includes("`save.act.${"); // main.ts:1265
const dynWarnD = corpus.includes("}.d") && dynWarn;

// --- Familias esperadas: clave -> cita del consumidor ---
const families = new Map();
const fam = (name, keys, cite) => families.set(name, { keys, cite });
fam("cabecera y pie", ["ui.pause", "ui.simBuild", "ui.navigate", "ui.select", "ui.back"], "start.ts:68-69,87");
fam("opciones de pausa", ["ui.resume", "ui.toHub", "ui.saves", "ach.title", "ui.settings", "ui.controls", "ui.language", "ui.toTitle"], "start.ts:71");
fam("panel principal", ["ui.pauseIntro", "ui.showcaseLoad"], "start.ts:78");
fam("confirmacion salir al titulo", ["ui.toTitleConfirm", "ui.toTitleUnsaved"], "start.ts:204");
fam("aviso de guardado (titulo+detalle)", warnKinds.flatMap((k) => [`save.warn.${k}`, `save.warn.${k}.d`]), "main.ts:1248,1259,1265; start.ts:167-169");
fam("aviso de guardado (acciones)", actIds.map((a) => `save.act.${a}`), "main.ts:1264-1265,1267-1272");
const expected = new Map();
for (const [name, f] of families) for (const k of f.keys) if (!expected.has(k)) expected.set(k, name);
const prefixes = ["ui.pause", "ui.resume", "ui.toHub", "ui.toTitle", "save.warn.", "save.act."];
const dictKeys = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => prefixes.some((p) => k.startsWith(p)) || k === "ui.simBuild" || k === "ui.navigate" || k === "ui.select" || k === "ui.back" || k === "ui.showcaseLoad"))].sort();
const sinPantalla = dictKeys.filter((k) => !expected.has(k));

function usageOf(k) {
  if (literalHits(k)) return "literal";
  let m = k.match(/^save\.warn\.([a-z]+)(\.d)?$/);
  if (m && warnKinds.includes(m[1])) return dynWarn ? `dinamico save.warn.\${} main.ts:1259,1265` : "sin uso";
  m = k.match(/^save\.act\.([a-z]+)$/);
  if (m && actIds.includes(m[1])) return dynAct ? "dinamico save.act.${} main.ts:1265" : "sin uso";
  return "sin uso";
}
function probsOf(k) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push("falta par");
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacia");
  if (en !== undefined && es !== undefined && placeholders(en).join(",") !== placeholders(es).join(",")) probs.push("huecos descuadrados");
  // Ninguna llamada de la rama pausa pasa args: si una etiqueta trajera {..}, nadie la rellena.
  if (placeholders(en).length || placeholders(es).length) probs.push(`huecos sin suministro: ${[...new Set([...placeholders(en), ...placeholders(es)])].join(",")}`);
  if (usageOf(k) === "sin uso") probs.push("sin uso");
  return probs;
}
console.log(`Pantalla StartScreen modo pause (start.ts:15-16,66-88); openStart main.ts:1114-1117.`);
console.log(`Aviso: StoreFail (storage.ts:8) = ${storeKinds.join(",")}; SaveWarn (main.ts:1248) = ${warnKinds.join(",")}; acciones (main.ts:1264-1265) = ${actIds.join(",")}.`);
console.log("Familias (consumidor citado en cada una):");
let falta = 0, vacias = 0, huecos = 0, sinUso = 0, completa = 0;
for (const [name, f] of families) {
  const ks = f.keys;
  const pf = (pred) => ks.filter(pred).length;
  falta += pf((k) => EN.get(k) === undefined || ES.get(k) === undefined);
  vacias += pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()));
  huecos += pf((k) => probsOf(k).some((p) => p.startsWith("huecos")));
  sinUso += pf((k) => probsOf(k).includes("sin uso"));
  completa += pf((k) => !probsOf(k).length);
  console.log(`- ${name} (${f.cite}): ${ks.length} claves, falta ${pf((k) => EN.get(k) === undefined || ES.get(k) === undefined)}, vacias ${pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()))}, huecos ${pf((k) => probsOf(k).some((p) => p.startsWith("huecos")))}, sin uso ${pf((k) => probsOf(k).includes("sin uso"))}`);
}
console.log(`Claves de pausa/aviso en diccionarios por prefijo: ${dictKeys.length}; esperadas (incl. etiquetas de opcion sin prefijo propio): ${expected.size}\n`);
console.log("| Clave | Familia | EN / ES | Uso | Estado |");
console.log("|---|---|---|---|---|");
for (const k of [...expected.keys()].sort()) {
  const p = probsOf(k);
  console.log(`| ${k} | ${expected.get(k)} | ${esc(EN.get(k))} / ${esc(ES.get(k))} | ${usageOf(k)} | ${p.length ? p.join("; ") : "completa/usada"} |`);
}
for (const k of sinPantalla) console.log(`| ${k} | sin pantalla | ${esc(EN.get(k))} / ${esc(ES.get(k))} | ${usageOf(k)} | clave sin pantalla${probsOf(k).length ? "; " + probsOf(k).join("; ") : ""} |`);
const forzadas = [...read("tests/i18n.test.ts").matchAll(/"(ui\.(?:pause|resume|pauseIntro|language))"/g)].map((x) => x[1]);
console.log(`\nResumen: completa/usada ${completa}/${expected.size}, falta par ${falta}, vacias ${vacias}, huecos ${huecos}, sin uso ${sinUso}, clave sin pantalla ${sinPantalla.length}${sinPantalla.length ? " (" + sinPantalla.join(", ") + ")" : ""}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; dinamicos save.warn=\${} ${dynWarn}, save.act=\${} ${dynAct}.`);
console.log(`Forzadas por test: tests/i18n.test.ts:29 exige ${[...new Set(forzadas)].join(", ")} en ambos idiomas.`);
console.log(`Fuera de alcance (declarado): rama titulo y subpaneles compartidos set.*/c.*/bind.*/pbind.*/save.* de partidas; valores rarity.* del escaparate (start.ts:78).`);
