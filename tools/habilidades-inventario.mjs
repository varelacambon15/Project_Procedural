// Inventario de textos del panel de habilidades/súper (tarea habilidades-textos, base reloj 49e9068d).
// Uso: node tools/habilidades-inventario.mjs   (desde la raíz; sin dependencias)
// Catálogo real: SUPER_IDS/SuperId (src/game/supers.ts:6-7), cruzado con las claves de supers.json.
// Consumidores: ui/inventory.ts:193 (spArgs), :233,238,245 (nombre/descripcion dinamicos),
// :235-248 (sistema del panel), :252,314 (sp.tab.${k}); main.ts:1374-1405,3260-3261,3449 (avisos).
// sp.tab.armor queda fuera de alcance (entregada en armadura-textos): se lista aparte, no se toca.
// Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima, como en runtime).
// Uso real: barrido completo de src/** + index.html (literal, dinamico citado o data-i18n citado).
// Clasifica: completa/usada, falta par, vacia, huecos descuadrados, sin uso, super sin clave, clave sin super.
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

// --- Catalogo real ---
const supSrc = read("src/game/supers.ts");
const unionSeg = seg(supSrc, "export type SuperId", ";");
const unionIds = [...unionSeg.matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const idsSeg = seg(supSrc, "export const SUPER_IDS", ";");
const superIds = [...idsSeg.matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const jsonRaw = JSON.parse(read("src/game/supers.json"));
const jsonDocKeys = Object.keys(jsonRaw).filter((k) => k.startsWith("_")); // p. ej. _help: documentacion, no una super
const jsonIds = Object.keys(jsonRaw).filter((k) => !k.startsWith("_"));
const invSrc = read("src/game/ui/inventory.ts");
const tabsSeg = seg(invSrc, "static readonly TABS", ";");
const tabs = [...tabsSeg.matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const spArgsSeg = seg(invSrc, "private static spArgs", "}");
const spArgsKeys = [...spArgsSeg.matchAll(/(\w+):/g)].map((x) => x[1]).filter((k) => !["s"].includes(k) || true);

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const literalHits = (k) => corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`) || corpus.includes(`data-i18n="${k}"`);
const dynName = corpus.includes("`sp.${");
const dynDesc = corpus.includes("`sp.d.${");
const dynTab = corpus.includes("`sp.tab.${");

// --- Familias esperadas ---
const systemKeys = [...new Set([...corpus.matchAll(/"(sp\.[a-zA-Z.]+)"/g)].map((x) => x[1]))].sort();
const tabKeys = tabs.filter((t) => t !== "armor").map((t) => `sp.tab.${t}`); // armor: fuera de alcance
const superKeys = superIds.flatMap((id) => [`sp.${id}`, `sp.d.${id}`]);
const expected = new Map();
for (const k of superKeys) expected.set(k, "super");
for (const k of [...systemKeys, ...tabKeys]) if (!expected.has(k)) expected.set(k, "sistema");
const dictSp = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => k.startsWith("sp.")))].sort();
const sinSuper = dictSp.filter((k) => !expected.has(k) && k !== "sp.tab.armor");

function usageOf(k) {
  if (literalHits(k)) return "literal";
  const m = k.match(/^sp\.(d\.)?([a-z]+)$/);
  if (m && superIds.includes(m[2])) return m[1] ? (dynDesc ? "dinamico sp.d.${} inventory.ts:238" : "sin uso") : (dynName ? "dinamico sp.${} inventory.ts:233,245" : "sin uso");
  const tm = k.match(/^sp\.tab\.([a-z]+)$/);
  if (tm && tabs.includes(tm[1])) return dynTab ? "dinamico sp.tab.${} inventory.ts:252" : "sin uso";
  return "sin uso";
}
function probsOf(k) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push("falta par");
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacia");
  if (en !== undefined && es !== undefined && placeholders(en).join(",") !== placeholders(es).join(",")) probs.push("huecos descuadrados");
  // Los huecos de descripcion los suministra spArgs (inventory.ts:193: s,h,a,d,r,n,g,v,c).
  if (k.startsWith("sp.d.") && superIds.includes(k.slice(5))) {
    const ph = new Set([...placeholders(en), ...placeholders(es)]);
    const sinSuministro = [...ph].filter((p) => !"shad r n g v c s h".split(" ").includes(p) && !["s", "h", "a", "d", "r", "n", "g", "v", "c"].includes(p));
    if (sinSuministro.length) probs.push(`huecos sin suministro spArgs: ${sinSuministro.join(",")}`);
  }
  if (usageOf(k) === "sin uso") probs.push("sin uso");
  return probs;
}
const famOf = (k) => expected.get(k) ?? (k === "sp.tab.armor" ? "fuera de alcance (armor)" : "sin super");
const cnt = (pred) => [...expected.keys()].filter(pred).length;
let falta = 0, vacias = 0, huecos = 0, sinUso = 0, superSinClave = 0, completa = 0;
for (const k of expected.keys()) {
  const p = probsOf(k);
  if (!p.length) completa++;
  if (p.includes("falta par")) falta++;
  if (p.includes("vacia")) vacias++;
  if (p.some((x) => x.startsWith("huecos"))) huecos++;
  if (p.includes("sin uso")) sinUso++;
}
for (const id of superIds) if (EN.get(`sp.${id}`) === undefined || ES.get(`sp.${id}`) === undefined || EN.get(`sp.d.${id}`) === undefined || ES.get(`sp.d.${id}`) === undefined) superSinClave++;
console.log(`Catalogo SUPER_IDS (supers.ts:6-7): ${superIds.length} supers (${superIds.join(",")})`);
const ordenIgual = JSON.stringify(unionIds) === JSON.stringify(superIds) && JSON.stringify(superIds) === JSON.stringify(jsonIds);
const conjIgual = JSON.stringify([...unionIds].sort()) === JSON.stringify([...superIds].sort()) && JSON.stringify([...superIds].sort()) === JSON.stringify([...jsonIds].sort());
console.log(`Union SuperId = SUPER_IDS (mismo orden): ${JSON.stringify(unionIds) === JSON.stringify(superIds) ? "si" : "NO"}; conjunto = claves de supers.json sin claves _ (${jsonIds.length}): ${conjIgual ? "si" : "NO"}; mismo orden que json: ${ordenIgual ? "si" : "no"}; claves _ de json (no supers): ${jsonDocKeys.join(",") || "ninguna"}`);
if (!conjIgual) console.log(`  en SUPER_IDS y no en json: ${superIds.filter((x) => !jsonIds.includes(x)).join(",") || "—"}; en json y no en SUPER_IDS: ${jsonIds.filter((x) => !superIds.includes(x)).join(",") || "—"}`);
console.log(`Tabs (inventory.ts:314): ${tabs.join(",")}; sp.tab.armor fuera de alcance (conservada, entregada en armadura-textos).`);
console.log(`spArgs (inventory.ts:193) suministra: ${[...new Set(spArgsKeys)].join(",")}`);
console.log(`Claves sp.* en diccionarios: ${dictSp.length}; sistema literal en corpus: ${systemKeys.length}; tabs en alcance: ${tabKeys.length}\n`);
console.log("| Super | Nombre EN / ES | Huecos desc. | Estado |");
console.log("|---|---|---|---|");
for (const id of superIds) {
  const n = probsOf(`sp.${id}`), d = probsOf(`sp.d.${id}`);
  const probs = [...n, ...d];
  console.log(`| ${id} | ${esc(EN.get(`sp.${id}`))} / ${esc(ES.get(`sp.${id}`))} | ${placeholders(EN.get(`sp.d.${id}`)).join(",") || "—"} | ${probs.length ? probs.join("; ") : "completa/usada"} |`);
}
console.log("\n| Clave de sistema | EN / ES | Uso | Huecos | Estado |");
console.log("|---|---|---|---|---|");
for (const k of [...new Set([...systemKeys, ...tabKeys])].sort()) {
  const p = probsOf(k);
  console.log(`| ${k} | ${esc(EN.get(k))} / ${esc(ES.get(k))} | ${usageOf(k)} | ${placeholders(EN.get(k)).join(",") || "—"} | ${p.length ? p.join("; ") : "completa/usada"} |`);
}
console.log(`\nsp.tab.armor (fuera de alcance): EN=${esc(EN.get("sp.tab.armor"))} ES=${esc(ES.get("sp.tab.armor"))} uso=${usageOf("sp.tab.armor")}`);
console.log("\n## Claves sp.* sin super ni sistema");
for (const k of sinSuper) console.log(`| ${k} | ${famOf(k)} | ${probsOf(k).join("; ") || "clave sin super"} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
if (!sinSuper.length) console.log("(ninguna)");
console.log(`\nResumen: completa/usada ${completa}/${expected.size}, falta par ${falta}, vacias ${vacias}, huecos ${huecos}, sin uso ${sinUso}, super sin clave ${superSinClave}, clave sin super ${sinSuper.length}${sinSuper.length ? " (" + sinSuper.join(", ") + ")" : ""}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; dinamicos: nombre=${dynName} descripcion=${dynDesc} tabs=${dynTab}.`);
console.log(`Huecos de sistema suministrados: sp.owned {n,of} y sp.tokens {n,max} inventory.ts:241; sp.spiritCond.* inventory.ts:235; sp.tokenGot {n} main.ts:1386; sp.tokenDup {c} main.ts:1383; sp.tokenEarned {n} main.ts:1395; sp.tokensShort {n} main.ts:1405.`);
console.log(`sp.stats: EN=${esc(EN.get("sp.stats"))} ES=${esc(ES.get("sp.stats"))} literal=${literalHits("sp.stats")} en SUPER_IDS=${superIds.includes("stats")} en TABS=${tabs.includes("stats")} -> ${!literalHits("sp.stats") && !superIds.includes("stats") && !tabs.includes("stats") ? "SIN USO (0 hits)" : "con uso"}.`);
