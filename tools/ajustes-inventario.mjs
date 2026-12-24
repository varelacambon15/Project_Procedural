// Inventario de textos del panel de ajustes (tarea ajustes-textos, base reloj 49e9068d).
// Uso: node tools/ajustes-inventario.mjs   (desde la raíz; sin dependencias)
// Panel real: settingsHTML (src/game/ui/start.ts:91-114) del StartScreen, subpanel "settings" (:83).
// Deslizadores vía range() (:49, t(`set.${k}`) sin args); interruptores vía toggle() (:94).
// Daltonismo: COLOR_MODES (settings.ts:11) vía set.cb.${} (:102,:118); calidad: QUALITIES
// (settings.ts:8) vía QLABEL (:93,:106); acciones dev: lista (:112) vía set.dev.${}.
// Aquí solo claves set.* que pinta el panel de ajustes. Fuera, citado sin recontar: las set.*
// que pinta el panel de controles (controles-textos, otra rama: títulos, sliders adsSens/
// zoomSens*/padSens/padDead*, zoomNote, toggles de mando, sticks en directo, pressKey/
// pressButton/bindsReset), el cromo común ui.settings/ui.language/ui.on/ui.off y los valores
// rarity.* de la leyenda (:118). Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima).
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
const setSeg = seg(startSrc, "private settingsHTML()", "private legendHTML()");
const legendSeg = seg(startSrc, "private legendHTML()", "private input");
// Controles: segmento completo hasta warnHTML, incl. axes/showSticks (heredado citado, sin recontar).
const ctlSeg = seg(startSrc, "private controlsHTML()", "private warnHTML()");
const settingsSrc = read("src/game/settings.ts");
const strList = (src, marker) => [...seg(src, marker, ";").matchAll(/"([A-Za-z0-9]+)"/g)].map((x) => x[1]);
const qualities = strList(settingsSrc, "export const QUALITIES");
const colorModes = strList(settingsSrc, "export const COLOR_MODES");
const sliderKeys = [...new Set([...setSeg.matchAll(/range\("([A-Za-z0-9]+)"\)/g)].map((x) => x[1]))];
const toggleAll = [...new Set([...setSeg.matchAll(/toggle\("([A-Za-z0-9]+)"\)/g)].map((x) => x[1]))];
const toggleKeys = toggleAll.filter((k) => !["botVoice", "dev", "sessionLog"].includes(k));
const devActions = [...seg(setSeg, '["lvl1"', "]").matchAll(/"([a-z0-9]+)"/g)].map((x) => x[1]);
const legendKinds = [...seg(legendSeg, '["foe"', "]").matchAll(/"([a-z]+)"/g)].map((x) => x[1]);

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const literalHits = (k) => corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`) || corpus.includes(`data-i18n="${k}"`);
const dynSet = corpus.includes("`set.${");
const dynCb = corpus.includes("`set.cb.${");
const dynDev = corpus.includes("`set.dev.${");

// --- Heredado de controles (citado sin recontar): set.* que pinta controlsHTML ---
const ctlSet = new Set();
for (const x of ctlSeg.matchAll(/"(set\.[A-Za-z0-9]+)"/g)) ctlSet.add(x[1]);
for (const x of ctlSeg.matchAll(/range\("([A-Za-z0-9]+)"\)/g)) ctlSet.add(`set.${x[1]}`);
for (const x of ctlSeg.matchAll(/(?:tog|flip)\("([A-Za-z0-9]+)"\)/g)) ctlSet.add(`set.${x[1]}`);
for (const x of ctlSeg.matchAll(/"(set\.stick[A-Za-z]+)"/g)) ctlSet.add(x[1]);
ctlSet.add("set.stickL"); ctlSet.add("set.stickR"); // dinámico set.stick${} start.ts:160

// --- Familias del panel de ajustes: clave -> cita del consumidor ---
const families = new Map();
const fam = (name, keys, cite) => families.set(name, { keys, cite });
fam("deslizadores", sliderKeys.map((k) => `set.${k}`), "start.ts:96-97,104,107 (def. range :49)");
fam("valor lateral de FOV", ["set.fovSide"], "start.ts:46 (suministra {d})");
fam("nombre y voz", ["set.playerName", "set.playerNameHint", "set.botVoice"], "start.ts:98 (toggle def. :94)");
fam("acceso", ["set.access", "set.textSize", "set.colorblind"], "start.ts:100-102");
fam("daltonismo", [...colorModes.map((m) => `set.cb.${m}`), ...legendKinds.map((k) => `set.cb.${k}`)], "start.ts:102,118; COLOR_MODES settings.ts:11");
fam("pantalla", ["set.screen", "set.quality", "set.pixel", ...qualities.map((q) => `set.quality.${q}`)], "start.ts:93,105-108; QUALITIES settings.ts:8");
fam("interruptores", toggleKeys.map((k) => `set.${k}`), "start.ts:104,109-110 (def. toggle :94)");
fam("aviso de tips", ["set.tipsAgain", "set.tipsAgainBtn", "set.tipsReset"], "start.ts:110; main.ts:877");
fam("avisos de acciones dev", ["set.dev.needGame", "set.dev.modulesDone", "set.dev.armorDone", "set.dev.accDone", "set.dev.gearDone"], "main.ts:889,892,907,916,918 (hook dev de los botones start.ts:112)");
fam("aviso de la nota de sesion", ["set.sessionNote"], "main.ts:294 (caja de nota F9 de la opcion set.sessionLog, start.ts:111)");
fam("dev", ["set.devTitle", "set.dev", "set.sessionLog", "set.devNote", ...devActions.map((a) => `set.dev.${a}`)], "start.ts:111-112");
fam("nota de guardado", ["set.saved"], "start.ts:113");
const expected = new Map();
for (const [name, f] of families) for (const k of f.keys) if (!expected.has(k)) expected.set(k, name);
const dictCand = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => k.startsWith("set.")))].sort();
const sinPantalla = dictCand.filter((k) => !expected.has(k) && !ctlSet.has(k));
const heredado = [...ctlSet].filter((k) => !expected.has(k)).sort();
const solape = [...expected.keys()].filter((k) => ctlSet.has(k));

function usageOf(k) {
  if (literalHits(k)) return "literal";
  if (/^set\.cb\./.test(k) && (colorModes.includes(k.slice(6)) || legendKinds.includes(k.slice(6)))) return dynCb ? "dinamico set.cb.${} start.ts:102,118" : "sin uso";
  if (/^set\.dev\.[a-z0-9]+$/.test(k) && devActions.includes(k.slice(8))) return dynDev ? "dinamico set.dev.${} start.ts:112" : "sin uso";
  if (k.startsWith("set.") && expected.has(k)) return dynSet ? "dinamico set.${} start.ts:49,94" : "sin uso";
  return "sin uso";
}
const SUPPLIED = { "set.fovSide": "d", "set.dev.accDone": "n", "set.dev.gearDone": "e,g" }; // huecos suministrados (start.ts:46; main.ts:907,916)
function probsOf(k) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push("falta par");
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacia");
  if (en !== undefined && es !== undefined && placeholders(en).join(",") !== placeholders(es).join(",")) probs.push("huecos descuadrados");
  const ph = [...new Set([...placeholders(en), ...placeholders(es)])];
  if (ph.length && !(k in SUPPLIED)) probs.push(`huecos sin suministro: ${ph.join(",")}`);
  if (ph.length && k in SUPPLIED && ph.join(",") !== SUPPLIED[k]) probs.push(`huecos suministrados distintos de {${SUPPLIED[k]}}: ${ph.join(",")}`);
  if (usageOf(k) === "sin uso") probs.push("sin uso");
  return probs;
}
console.log(`Panel settingsHTML (start.ts:91-114). Deslizadores del panel: ${sliderKeys.join(",")}. Interruptores toggle(): ${toggleAll.join(",")}.`);
console.log(`QUALITIES (settings.ts:8): ${qualities.join(",")}; COLOR_MODES (settings.ts:11): ${colorModes.join(",")}; leyenda cb: ${legendKinds.join(",")}; acciones dev: ${devActions.join(",")}.`);
let falta = 0, vacias = 0, huecos = 0, sinUso = 0;
for (const [name, f] of families) {
  const ks = f.keys;
  const pf = (pred) => ks.filter(pred).length;
  falta += pf((k) => EN.get(k) === undefined || ES.get(k) === undefined);
  vacias += pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()));
  huecos += pf((k) => probsOf(k).some((p) => p.startsWith("huecos")));
  sinUso += pf((k) => probsOf(k).includes("sin uso"));
  console.log(`- ${name} (${f.cite}): ${ks.length} claves, falta ${pf((k) => EN.get(k) === undefined || ES.get(k) === undefined)}, vacias ${pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()))}, huecos ${pf((k) => probsOf(k).some((p) => p.startsWith("huecos")))}, sin uso ${pf((k) => probsOf(k).includes("sin uso"))}`);
}
const completa = [...expected.keys()].filter((k) => !probsOf(k).length).length;
console.log(`Esperadas unicas del panel de ajustes: ${expected.size}; candidatas set.* en diccionarios: ${dictCand.length}; heredadas de controles: ${heredado.length} (${heredado.join(",")}); solape ajustes/controles: ${solape.length ? solape.join(",") : "ninguno"}\n`);
console.log("| Clave con problema | Familia | Problema | EN / ES |");
console.log("|---|---|---|---|");
for (const k of [...expected.keys()].sort()) {
  const p = probsOf(k);
  if (p.length) console.log(`| ${k} | ${expected.get(k)} | ${p.join("; ")} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
}
for (const k of sinPantalla) console.log(`| ${k} | sin pantalla | clave sin pantalla${probsOf(k).length ? "; " + probsOf(k).join("; ") : ""} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
console.log(`\nResumen: completa/usada ${completa}/${expected.size}, falta par ${falta}, vacias ${vacias}, huecos ${huecos}, sin uso ${sinUso}, clave sin pantalla ${sinPantalla.length}${sinPantalla.length ? " (" + sinPantalla.join(", ") + ")" : ""}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; dinamicos set=${dynSet} cb=${dynCb} dev=${dynDev}.`);
console.log(`Forzadas por test: tests/ajustes.test.ts:79-80 (set.<RANGES>, set.cb.<COLOR_MODES+leyenda>, set.stickL/R) en ambos idiomas.`);
console.log(`Heredado citado sin recontar: set.* del panel de controles (controles-textos); cromo ui.settings/ui.language/ui.on/ui.off; valores rarity.* de la leyenda (start.ts:118).`);
