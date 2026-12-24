// Inventario de textos del panel de controles (tarea controles-textos, base reloj 49e9068d).
// Uso: node tools/controles-inventario.mjs   (desde la raíz; sin dependencias)
// Panel real: controlsHTML (src/game/ui/start.ts:131-146) del StartScreen, enlazado con ui.controls
// desde título y pausa (start.ts:71-72). Entradas: tablas c.* (:132-133), interruptores tog/flip
// (:135-136,:139,:141), sliders range() (:140-141, def. :49), sticks en directo (:142,:151-162),
// asignación bind.* (:138, dominio BIND_ORDER input.ts:33-37) y pbind.* (:144, PAD_ORDER input.ts:39-40).
// Aquí solo claves del panel y su consumidor; mando/táctil de ayuda (ayuda-controles/mando-completo,
// otras ramas) citado sin recontar. Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima).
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

// --- Panel y dominios reales ---
const startSrc = read("src/game/ui/start.ts");
const ctl = seg(startSrc, "private controlsHTML()", "private axes");
const inputSrc = read("src/game/input.ts");
const bindsSeg = seg(inputSrc, "export const DEFAULT_BINDS", "};");
const bindOrder = [...bindsSeg.matchAll(/(\w+):/g)].map((x) => x[1]).filter((k) => k !== "DEFAULT_BINDS");
const padOrder = [...seg(inputSrc, "export const DEFAULT_PAD", ";").matchAll(/(\w+):/g)].map((x) => x[1]).filter((k) => k !== "DEFAULT_PAD");
const kbKeys = [...ctl.matchAll(/"(c\.[a-z.]+)"/g)].map((x) => x[1]);
const togKeys = [...new Set([...ctl.matchAll(/(?:tog|flip)\("([A-Za-z]+)"\)/g)].map((x) => x[1]))];
const rangeKeys = [...new Set([...ctl.matchAll(/range\("([A-Za-z0-9]+)"\)/g)].map((x) => x[1]))];
const stickSides = [...ctl.matchAll(/\["L", "R"\]/g)].length ? ["L", "R"] : [];

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const literalHits = (k) => corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`) || corpus.includes(`data-i18n="${k}"`);
const dynBind = corpus.includes("`bind.${");
const dynPbind = corpus.includes("`pbind.${");
const dynSet = corpus.includes("`set.${");
const dynStick = corpus.includes("`set.stick${");

// --- Familias esperadas: clave -> cita del consumidor ---
const families = new Map();
const fam = (name, keys, cite) => families.set(name, { keys, cite });
fam("titulos de grupo", ["ui.controls", "set.aimSens", "set.pad", "set.binds", "set.padBinds", "ui.kbm", "ui.pad"], "start.ts:139-145");
fam("tabla teclado+raton", [...new Set(kbKeys)].filter((k) => !["c.sticks", "c.menus.d"].includes(k)), "start.ts:132");
fam("tabla mando", ["c.sticks", "c.menus.d"], "start.ts:133 (c.inv/c.pause repiten la tabla de teclado)");
fam("sliders y nota", [...rangeKeys.map((k) => `set.${k}`), "set.zoomNote"], "start.ts:140-141 (range def. :49); nota :140");
fam("interruptores", [...togKeys.map((k) => `set.${k}`), "set.toggleMode", "set.holdMode", "ui.on", "ui.off"], "start.ts:135-136,139,141");
fam("sticks en directo", [...stickSides.map((k) => `set.stick${k}`), "set.stickOn", "set.stickOff", "set.stickNone"], "start.ts:142,160-162");
fam("asignacion de teclas", [...bindOrder.map((a) => `bind.${a}`), "set.pressKey", "set.bindsReset", "c.space"], "start.ts:137-138,143");
fam("asignacion de botones", [...padOrder.map((a) => `pbind.${a}`), "set.pressButton"], "start.ts:144 (set.bindsReset ya contado)");
const expected = new Map();
for (const [name, f] of families) for (const k of f.keys) if (!expected.has(k)) expected.set(k, name);
const dictCand = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => /^(bind|pbind)\./.test(k) || /^set\.stick[A-Za-z]*$/.test(k)))].sort();
const sinPantalla = dictCand.filter((k) => !expected.has(k));

function usageOf(k) {
  if (literalHits(k)) return "literal";
  if (k.startsWith("bind.") && bindOrder.includes(k.slice(5))) return dynBind ? "dinamico bind.${} start.ts:138" : "sin uso";
  if (k.startsWith("pbind.") && padOrder.includes(k.slice(6))) return dynPbind ? "dinamico pbind.${} start.ts:144" : "sin uso";
  if (k.startsWith("set.stick") && /^set\.stick[LROnfs]+$/.test(k) && (k === "set.stickL" || k === "set.stickR")) return dynStick ? "dinamico set.stick${} start.ts:160" : "sin uso";
  if (k.startsWith("set.") && expected.has(k)) return dynSet ? "dinamico set.${} start.ts:49,135-136" : "sin uso";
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
console.log(`Panel controlsHTML (start.ts:131-146). BIND_ORDER (input.ts:33-37): ${bindOrder.length} (${bindOrder.join(",")}).`);
console.log(`PAD_ORDER (input.ts:39-40): ${padOrder.length} (${padOrder.join(",")}). Interruptores tog/flip: ${togKeys.join(",")}; sliders range(): ${rangeKeys.join(",")}.`);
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
console.log(`Esperadas unicas del panel: ${expected.size}; candidatas bind.*/pbind.*/set.stick* en diccionarios: ${dictCand.length}\n`);
console.log("| Clave con problema | Familia | Problema | EN / ES |");
console.log("|---|---|---|---|");
for (const k of [...expected.keys()].sort()) {
  const p = probsOf(k);
  if (p.length) console.log(`| ${k} | ${expected.get(k)} | ${p.join("; ")} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
}
for (const k of sinPantalla) console.log(`| ${k} | sin pantalla | clave sin pantalla${probsOf(k).length ? "; " + probsOf(k).join("; ") : ""} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
completa = [...expected.keys()].filter((k) => !probsOf(k).length).length;
console.log(`\nResumen: completa/usada ${completa}/${expected.size}, falta par ${falta}, vacias ${vacias}, huecos ${huecos}, sin uso ${sinUso}, clave sin pantalla ${sinPantalla.length}${sinPantalla.length ? " (" + sinPantalla.join(", ") + ")" : ""}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; dinamicos bind=${dynBind} pbind=${dynPbind} set=${dynSet} stick=${dynStick}.`);
const forzadas = [...read("tests/ajustes.test.ts").matchAll(/"(set\.stick[LR])"/g)].map((x) => x[1]);
console.log(`Forzadas por test: tests/ajustes.test.ts:79 (bind.*/pbind.*/set.stickL/R) y tests/i18n.test.ts:29 (c.* del panel, ui.kbm, ui.pad).`);
console.log(`Heredado citado sin recontar: mando/tactil de ayuda (ayuda-controles/mando-completo, otras ramas); aqui solo las claves que pinta el panel.`);
