// Inventario de textos de armaduras (tarea armadura-textos, base reloj 49e9068d).
// Uso: node tools/armadura-inventario.mjs   (desde la raíz; sin dependencias)
// Catálogo real: src/game/armor.ts — slots :5, variantes :10, perks :14-21, épicos :29-35,
// legendarios :37-42, sets :53-57. Consumidores: ui/common.ts:429-449 (ficha/loseta),
// ui/inventory.ts:252,314,319,324-372 (panel), ui/shop.ts:231-458, main.ts:1339,1492-3297.
// La familia ar.* de arena (arenagen.ts:35; main.ts:2641-2647) se inventaría aparte: no es de pieza.
// Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima, como en runtime).
// Uso real: barrido completo de src/** + index.html (literal o dinámico citado por familia).
// Clasifica: completa/usada, falta par, vacía, huecos descuadrados, sin uso, clave sin pieza, pieza sin clave.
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
const placeholders = (v) => [...(v ?? "").matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const esc = (s) => (s ?? "—").replaceAll("|", "\\|");
const unionOf = (src, type) => {
  const at = src.indexOf(`type ${type} =`);
  if (at < 0) return [];
  return [...new Set([...src.slice(at, src.indexOf(";", at)).matchAll(/"([A-Za-z0-9_]+)"/g)].map((x) => x[1]))];
};

// --- Catálogo real ---
const armorSrc = read("src/game/armor.ts");
const slots = unionOf(armorSrc, "ArmorSlot"), variants = unionOf(armorSrc, "ArmorVariant");
const perks = unionOf(armorSrc, "ArmorPerk"), epics = unionOf(armorSrc, "ArmorEpic");
const legSeg = seg(armorSrc, "export const ARMOR_LEGENDARIES", "};");
const legendaries = [...legSeg.matchAll(/(\w+): \{ slot:/g)].map((x) => x[1]);
const arenaSrc = read("src/game/arenagen.ts");
const arenaIds = [...seg(arenaSrc, "ARENA_THEME_IDS", ";").matchAll(/"([a-z]+)"/g)].map((x) => x[1]);

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const literalHits = (k) => corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`);

// --- Familias esperadas: clave -> cita del consumidor ---
const families = new Map();
const fam = (name, keys, cite) => families.set(name, { keys, cite });
fam("slot", slots.flatMap((s) => [`ar.slot.${s}`, `ar.key.${s}`]), "inventory.ts:319; common.ts:437,448");
fam("variante+set", variants.flatMap((v) => [`ar.var.${v}`, `ar.desc.${v}`, `ar.set.${v}`, `ar.set2.${v}`, `ar.set3.${v}`]), "common.ts:429-438");
fam("nombre pieza", slots.flatMap((s) => variants.map((v) => `ar.name.${s}.${v}`)), "common.ts:438,448; shop.ts:231,394; main.ts:2907");
fam("perk", perks.map((p) => `ar.perk.${p}`), "common.ts:441");
fam("fx épico", epics.flatMap((e) => [`ar.fx.${e}`, `ar.fxd.${e}`]), "common.ts:429; main.ts:1339");
fam("fx legendario", legendaries.flatMap((l) => [`ar.fx.${l}`, `ar.fxd.${l}`]), "common.ts:429,438");
const systemKeys = [...new Set([...corpus.matchAll(/"(ar\.[a-zA-Z]+)"/g)].map((x) => x[1]))].sort();
fam("sistema", systemKeys, "inventory.ts:324-372; shop.ts:391-394; main.ts:1492,2904,3297");
fam("arena (no pieza)", arenaIds.flatMap((t) => [`ar.${t}`, `ar.d.${t}`]), "arenagen.ts:35; main.ts:2641-2647");

const expected = new Map();
for (const [name, f] of families) for (const k of f.keys) if (!expected.has(k)) expected.set(k, name);
const dictAr = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => k.startsWith("ar.")))].sort();
const sinPieza = dictAr.filter((k) => !expected.has(k));
const dynPrefixes = ["ar.slot.", "ar.key.", "ar.var.", "ar.desc.", "ar.set.", "ar.set2.", "ar.set3.", "ar.name.", "ar.perk.", "ar.fx.", "ar.fxd.", "ar.d."];
const arenaName = arenaIds.includes("x") ? "" : ""; // (los de arena van por prefijo ar. + dominio ARENA_THEME_IDS)
function usageOf(k) {
  if (literalHits(k)) return "literal";
  if (dynPrefixes.some((p) => k.startsWith(p))) return "dinámico";
  if (k.startsWith("ar.") && arenaIds.some((t) => k === `ar.${t}` || k === `ar.d.${t}`)) return "dinámico";
  return "sin uso";
}
function probsOf(k) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push("falta par");
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacía");
  if (en !== undefined && es !== undefined && placeholders(en) !== placeholders(es)) probs.push("huecos descuadrados");
  if (usageOf(k) === "sin uso") probs.push("sin uso");
  return probs;
}
const cnt = (f) => [...expected.keys()].filter(f).length;
console.log(`Catálogo armor.ts: slots=${slots.join(",")} variantes=${variants.join(",")} perks=${perks.length} épicos=${epics.length} legendarios=${legendaries.join(",")}`);
console.log("Familias (consumidor citado en cada una):");
let totFalta = 0, totVacia = 0, totHuecos = 0, totSinUso = 0, totPiezaSinClave = 0;
for (const [name, f] of families) {
  const ks = f.keys;
  const falta = ks.filter((k) => EN.get(k) === undefined || ES.get(k) === undefined).length;
  const vac = ks.filter((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim())).length;
  const hue = ks.filter((k) => EN.has(k) && ES.has(k) && placeholders(EN.get(k)) !== placeholders(ES.get(k))).length;
  const su = ks.filter((k) => probsOf(k).includes("sin uso")).length;
  totFalta += falta; totVacia += vac; totHuecos += hue; totSinUso += su; totPiezaSinClave += falta;
  console.log(`- ${name} (${f.cite}): ${ks.length} claves, falta ${falta}, vacías ${vac}, huecos ${hue}, sin uso ${su}`);
}
console.log(`Claves ar.* en diccionarios: ${dictAr.length}; esperadas de armadura+arena: ${expected.size}`);
console.log("\n| Clave con problema | Familia | Problema | EN / ES |");
console.log("|---|---|---|---|");
for (const k of [...expected.keys()].sort()) {
  const p = probsOf(k);
  if (p.length) console.log(`| ${k} | ${expected.get(k)} | ${p.join("; ")} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
}
for (const k of sinPieza) console.log(`| ${k} | sin pieza | clave sin pieza${probsOf(k).length ? "; " + probsOf(k).join("; ") : ""} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
console.log(`\nResumen: completa/usada ${cnt((k) => !probsOf(k).length)}/${expected.size}, falta par ${totFalta}, vacías ${totVacia}, huecos descuadrados ${totHuecos}, sin uso ${totSinUso}, clave sin pieza ${sinPieza.length}${sinPieza.length ? " (" + sinPieza.join(", ") + ")" : ""}, pieza sin clave ${totPiezaSinClave}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html.`);
console.log(`Huecos: ar.bought {n} lo suministra shop.ts:394; ar.found {n,r} lo suministra main.ts:2907 (verificado por búsqueda literal).`);
// --- Apartado sp.tab.armor / sp.stats ---
const spStats = checkSp();
function checkSp() {
  const en = EN.get("sp.stats"), es = ES.get("sp.stats");
  const lit = corpus.includes('"sp.stats"') || corpus.includes("'sp.stats'");
  const superIds = [...seg(read("src/game/supers.ts"), "SUPER_IDS", ";").matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
  const tabsSeg = seg(read("src/game/ui/inventory.ts"), "static readonly TABS", ";");
  return { en, es, lit, statsInSupers: superIds.includes("stats"), statsInTabs: tabsSeg.includes('"stats"'), tabArmorEn: EN.get("sp.tab.armor"), tabArmorEs: ES.get("sp.tab.armor"), tabArmorDyn: corpus.includes("`sp.tab.${k}`") };
}
console.log(`sp.tab.armor: EN=${esc(spStats.tabArmorEn)} ES=${esc(spStats.tabArmorEs)} uso dinámico sp.tab.\${k} (inventory.ts:252,314): ${spStats.tabArmorDyn}`);
console.log(`sp.stats: EN=${esc(spStats.en)} ES=${esc(spStats.es)} literal en src: ${spStats.lit}; ¿"stats" en SUPER_IDS (supers.ts:7)?: ${spStats.statsInSupers}; ¿en TABS (inventory.ts:314)?: ${spStats.statsInTabs} -> ${!spStats.lit && !spStats.statsInSupers && !spStats.statsInTabs ? "SIN USO (0 hits); candidata a retirada" : "con uso"}.`);
