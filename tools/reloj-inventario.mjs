// Inventario de textos del reloj de muñeca (tarea reloj-textos, base reloj 49e9068d).
// Uso: node tools/reloj-inventario.mjs   (desde la raíz; sin dependencias)
// Modos reales: catálogo WATCH (src/game/watch.ts:8-16) cruzado con la unión WatchSoft (:5);
// `off` es el pseudo-modo sin software que produce ui/inventory.ts:347,351-352 (`wt.${id||"off"}`).
// Claves de sistema: literales wt.* en inventory.ts (wt.key :346, wt.slot :347, wt.soft :352).
// Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima, como en runtime).
// Uso real: barrido completo de src/** + index.html (literal, dinámico citado o data-i18n citado).
// Clasifica: completa/usada, falta par, vacía, huecos descuadrados, clave sin modo, modo sin clave, sin uso.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const lineOf = (src, tok) => { const i = src.indexOf(tok); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const menus = read("src/i18n-menus.ts"), i18n = read("src/i18n.ts");
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
function dict(text) {
  const m = new Map();
  for (const x of text.matchAll(/"([a-zA-Z0-9_.\-]+)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
  return m;
}
const EN = new Map([...dict(seg(i18n, "const en", "const es")), ...dict(seg(menus, "MENUS_EN", "MENUS_ES"))]);
const ES = new Map([...dict(seg(i18n, "const es", "Object.assign(en")), ...dict(seg(menus, "MENUS_ES"))]);
const placeholders = (v) => [...(v ?? "").matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const esc = (s) => (s ?? "—").replaceAll("|", "\\|");

// --- Modos reales ---
const watchSrc = read("src/game/watch.ts");
const unionSeg = seg(watchSrc, "export type WatchSoft", ";");
const unionModes = [...unionSeg.matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const watchSeg = seg(watchSrc, "export const WATCH", "];");
const catalogModes = [...watchSeg.matchAll(/\{ id: "([a-z]+)"/g)].map((x) => x[1]);
const invSrc = read("src/game/ui/inventory.ts");
const modeIds = [...catalogModes, "off"]; // off: pseudo-modo de inventory.ts:347,351-352
const modeKeys = new Set(modeIds.flatMap((id) => [`wt.${id}`, `wt.d.${id}`]));
const systemKeys = [...new Set([...invSrc.matchAll(/"(wt\.(?:key|slot|soft))"/g)].map((x) => x[1]))].sort();
const dictWt = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => k.startsWith("wt.")))].sort();

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const dynName = corpus.includes("`wt.${") || corpus.includes('`wt.${id || "off"}`'); // inventory.ts:347,351
const dynDesc = corpus.includes("`wt.d.${"); // inventory.ts:352
const dataI18nWt = [...corpus.matchAll(/data-i18n="((?:wt\.)[^"]+)"/g)].map((x) => x[1]);
function usageOf(k) {
  if (corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`) || dataI18nWt.includes(k)) return "literal/data-i18n";
  const m = k.match(/^wt\.(d\.)?([a-z]+)$/);
  if (m && modeIds.includes(m[2])) return m[1] ? (dynDesc ? "dinámico wt.d.${} inventory.ts:352" : "sin uso") : (dynName ? "dinámico wt.${} inventory.ts:347,351" : "sin uso");
  return "sin uso";
}
const testSrc = read("tests/reloj.test.ts");
const forcedByTest = testSrc.includes('["off", ...WATCH.map((w) => w.id)]'); // tests/reloj.test.ts:9

function checkKey(k) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push(`falta ${en === undefined ? "EN" : ""}${en === undefined && es === undefined ? "+" : ""}${es === undefined ? "ES" : ""}`);
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacía");
  if (en !== undefined && es !== undefined && placeholders(en) !== placeholders(es)) probs.push(`huecos EN{${placeholders(en)}} ES{${placeholders(es)}}`);
  const use = usageOf(k);
  if (use === "sin uso") probs.push("sin uso");
  return { k, en, es, probs, use };
}

console.log(`## Modos del catálogo WATCH (watch.ts:5,8-16): ${catalogModes.join(", ")}`);
console.log(`Unión WatchSoft (watch.ts:5): ${unionModes.join(", ")}`);
console.log(`Catálogo = unión: ${JSON.stringify(catalogModes) === JSON.stringify(unionModes) ? "sí" : "NO"}`);
console.log(`Pseudo-modo off: inventory.ts:347,351-352 (wt.\${id||"off"}); forzado por tests/reloj.test.ts:9: ${forcedByTest ? "sí" : "no"}`);
console.log(`Claves de sistema literales en inventory.ts: ${systemKeys.join(", ")}`);
console.log(`Claves wt.* en diccionarios: ${dictWt.length}\n`);
console.log("| Modo | Nombre EN / ES | Descripción EN / ES | Estado |");
console.log("|---|---|---|---|");
let modoSinClave = 0, completaUsada = 0;
for (const id of modeIds) {
  const n = checkKey(`wt.${id}`), d = checkKey(`wt.d.${id}`);
  const probs = [...n.probs, ...d.probs];
  const sinClave = n.en === undefined || n.es === undefined || d.en === undefined || d.es === undefined;
  if (sinClave) modoSinClave++;
  if (!probs.length) completaUsada++;
  console.log(`| ${id} | ${esc(n.en)} / ${esc(n.es)} | ${esc(d.en)} / ${esc(d.es)} | ${probs.length ? probs.join("; ") : "completa/usada"} |`);
}
console.log("\n| Clave de sistema | EN / ES | Uso | Estado |");
console.log("|---|---|---|---|");
let sistemaCompleta = 0;
for (const k of systemKeys) {
  const r = checkKey(k);
  if (!r.probs.length) sistemaCompleta++;
  console.log(`| ${k} | ${esc(r.en)} / ${esc(r.es)} | ${r.use} | ${r.probs.length ? r.probs.join("; ") : "completa/usada"} |`);
}
const sinModo = dictWt.filter((k) => !modeKeys.has(k) && !systemKeys.includes(k));
console.log("\n## Claves wt.* sin modo ni sistema");
console.log(sinModo.length ? sinModo.join(", ") : "(ninguna)");
let faltaPar = 0, vacias = 0, huecos = 0, sinUso = 0;
for (const k of [...modeKeys, ...systemKeys]) {
  const r = checkKey(k);
  if (r.probs.some((p) => p.startsWith("falta"))) faltaPar++;
  if (r.probs.includes("vacía")) vacias++;
  if (r.probs.some((p) => p.startsWith("huecos"))) huecos++;
  if (r.probs.includes("sin uso")) sinUso++;
}
console.log(`\nUniverso wt.*: ${dictWt.length} en diccionarios (${modeKeys.size} de modos incl. off + ${systemKeys.length} de sistema); modos del catálogo: ${catalogModes.length} + off.`);
console.log(`Resumen: modos completos/usados ${completaUsada}/${modeIds.length}, sistema completo ${sistemaCompleta}/${systemKeys.length}, falta par ${faltaPar}, vacías ${vacias}, huecos descuadrados ${huecos}, sin uso ${sinUso}, clave sin modo ${sinModo.length}, modo sin clave ${modoSinClave}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; dinámicos wt.\${} presentes: nombre=${dynName} descripción=${dynDesc}; data-i18n wt.*: ${dataI18nWt.length}.`);
console.log(`Forzadas por test: tests/reloj.test.ts:9 exige wt.<id> y wt.d.<id> para off + todo WATCH en ES y EN.`);
