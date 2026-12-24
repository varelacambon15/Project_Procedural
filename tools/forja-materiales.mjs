// forja-materiales (carril D): todo material/clase que la forja consume está declarado una vez
// en FORGE (forge.ts:21-32), tiene fg.cls.*/rarity.* ES+EN si se pinta, y el coste calculado es
// el declarado (craftCost/reforgeCost/upgradeCost/levelUpCost leen FORGE). Heredado sin recontar:
// forja-sin-bucle (sin bucle de conversión, costes no decrecientes por uso repetido).
// Node sin deps; parseo citado. Uso: node tools/forja-materiales.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const forge = read("src/game/forge.ts"), fl = forge.split(/\r?\n/);
const gen = read("src/weapons/generator.ts");
const accbank = read("src/weapons/accbank.ts");
const i18n = read("src/i18n.ts");
const main = read("src/game/main.ts");
const hard = { ids: [], pares: [], huecos: [], costes: [], sinMaterial: [], sinUso: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const dictOf = (from, to) => {
  const a = i18n.indexOf(from), b = to ? i18n.indexOf(to, a) : i18n.length;
  return new Map([...i18n.slice(a, b).matchAll(/"(fg\.[\w.]+|rarity\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
};
const EN = dictOf("const en: Dict", "const es: Dict");
const ES = dictOf("const es: Dict", "Object.assign(en, MENUS_EN)");
function pair(k, where) {
  const en = EN.get(k), es = ES.get(k);
  if (en === undefined) hard.pares.push(`${k}: falta EN (${where})`);
  if (es === undefined) hard.pares.push(`${k}: falta ES (${where})`);
  if (en !== undefined && !en.trim()) hard.pares.push(`${k}: EN vacío`);
  if (es !== undefined && !es.trim()) hard.pares.push(`${k}: ES vacío`);
  if (en !== undefined && es !== undefined && ph(en) !== ph(es)) hard.huecos.push(`${k}: huecos EN {${ph(en)}} ≠ ES {${ph(es)}}`);
  return [en ?? "", es ?? ""];
}
const costOf = (seg, key) => { const m = seg.match(new RegExp(`${key}: \\{ cr: ([\\d.]+), dt: ([\\d.]+) \\}`)); return m ? { cr: +m[1], dt: +m[2] } : null; };
function positiveCost(c, where) {
  if (!c) { hard.costes.push(`${where}: coste ilegible`); return; }
  if (!(c.cr > 0) || !(c.dt > 0)) hard.costes.push(`${where}: coste {cr:${c.cr},dt:${c.dt}} no positivo (forge.ts:19-32)`);
}

// --- Catálogo declarado ---
const craftSeg = fl[28]; // forge.ts:29
const craft = {};
for (const m of craftSeg.matchAll(/(\w+): \{ cr: ([\d.]+), dt: ([\d.]+) \}/g)) craft[m[1]] = { cr: +m[2], dt: +m[3] };
const upgradeSeg = fl[24]; // :25
const upgrade = {};
for (const m of upgradeSeg.matchAll(/(\w+): \{ cr: ([\d.]+), dt: ([\d.]+) \}/g)) upgrade[m[1]] = { cr: +m[2], dt: +m[3] };
const accKinds = [...accbank.match(/ACC_KINDS: AccKind\[\] = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const rarities = [...gen.slice(gen.indexOf("export const RARITIES"), gen.indexOf("];", gen.indexOf("export const RARITIES"))).matchAll(/id: "(\w+)"/g)].map((x) => x[1]);

for (const cls of [...accKinds, "module"]) {
  if (!craft[cls]) { hard.ids.push(`clase ${cls}: sin entrada en FORGE.craft (forge.ts:29)`); continue; }
  positiveCost(craft[cls], `craft.${cls}`);
  const [en] = pair(`fg.cls.${cls}`, "clase pintada en main.ts:1068");
  if (ph(en)) hard.huecos.push(`fg.cls.${cls}: huecos {${ph(en)}} sin params en el consumidor`);
}
for (const cls of Object.keys(craft)) if (![...accKinds, "module"].includes(cls)) hard.sinMaterial.push(`FORGE.craft.${cls}: entrada sin clase AccKind/module (accbank.ts:15-16, forge.ts:29,115)`);

// Subida de rareza: destinos declarados tras la común, en orden, crecientes y con texto rarity.*
const upChain = rarities.slice(1, 1 + Object.keys(upgrade).length);
for (let i = 0; i < upChain.length; i++) {
  const id = upChain[i];
  if (!upgrade[id]) { hard.costes.push(`upgrade.${id}: rareza alcanzable sin coste declarado (forge.ts:25,85)`); continue; }
  positiveCost(upgrade[id], `upgrade.${id}`);
  pair(`rarity.${id}`, "destino pintado en fg.upgrade main.ts:1059");
  if (i > 0) { const p = upgrade[upChain[i - 1]]; if (!(upgrade[id].cr > p.cr && upgrade[id].dt > p.dt)) hard.costes.push(`upgrade.${id}: coste no creciente tras ${upChain[i - 1]} (forge.ts:25)`); }
}
for (const id of Object.keys(upgrade)) if (!rarities.includes(id) || id === rarities[0]) hard.sinMaterial.push(`FORGE.upgrade.${id}: no es rareza de destino (generator.ts:119-125)`);

// Escalares: reforja crece con cada intento (forge.ts:4-5,23), nivel crece con el destino (:26,44-47)
const ref = fl[22].match(/reforgeCr: ([\d.]+), reforgeDt: ([\d.]+), reforgeGrowth: ([\d.]+)/);
const lvl = fl[26].match(/levelUpCr: ([\d.]+), levelUpCrPer: ([\d.]+), levelUpDt: ([\d.]+), levelUpDtPer: ([\d.]+)/);
if (!ref || !(+ref[1] > 0 && +ref[2] > 0)) hard.costes.push("reforgeCr/Dt no positivo (forge.ts:23)");
if (!ref || !(+ref[3] > 1)) hard.costes.push("reforgeGrowth ≤ 1: el coste no crece por reforja como declara forge.ts:22-23");
if (!lvl || !(+lvl[1] > 0 && +lvl[2] > 0 && +lvl[3] > 0 && +lvl[4] > 0)) hard.costes.push("levelUp: algún coeficiente no positivo (forge.ts:27)");

// El cálculo lee la tabla declarada (no copias en otro sitio)
for (const needle of ["FORGE.craft[c.cls]", "FORGE.reforgeCr * k", "FORGE.reforgeDt * k", "FORGE.upgrade[t]", "FORGE.levelUpCr + FORGE.levelUpCrPer * t", "FORGE.levelUpDt + FORGE.levelUpDtPer * t"])
  if (!forge.includes(needle)) hard.costes.push(`el cálculo no lee ${needle} (forge.ts)`);
for (const needle of ["craftCost(c)", "upgradeCost(w)", "reforgeCost(w)", "levelUpCost(w)", "fg.cls.module", "fg.cls.${c.kind}", "rarity.${to}"])
  if (!main.includes(needle)) hard.sinUso.push(`sin consumidor en main.ts: ${needle} (solo lectura)`);

// Claves fg.cls.* sin clase; par ES/EN del resto de fg.* pintado por la forja
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  const m = k.match(/^fg\.cls\.(\w+)$/);
  if (m && !craft[m[1]]) hard.sinMaterial.push(`${k}: clase sin entrada en FORGE.craft (forge.ts:29)`);
  else if (!m) pair(k, "resto de fg.* de la forja");
}
// CRAFTABLE: toda clase que genera está en la tabla (accesorios por kind, módulos como module)
if (!/cls: a\.kind/.test(forge) || !/cls: "module"/.test(forge)) hard.ids.push("CRAFTABLE sin cls por kind/module legible (forge.ts:113-116)");

// Barrido: ningún fg.* literal usado en src/** fuera de i18n queda sin clave (los dinámicos arriba)
const corpus = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && p !== "src/i18n.ts" && p !== "src/i18n-menus.ts") corpus.push(read(p)); } };
walk("src");
const allSrc = corpus.join("\n");
for (const m of allSrc.matchAll(/"(fg\.[\w.]+)"/g)) {
  const k = m[1];
  if (!EN.has(k) && !ES.has(k)) hard.pares.push(`${k}: usado en src/** sin clave en i18n.ts`);
}

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`craft [${Object.keys(craft).join(",")}] (${Object.values(craft).length}); upgrade [${Object.keys(upgrade).join(",")}]; AccKind [${accKinds.join(",")}]; fg.* EN=${[...EN.keys()].filter((k) => k.startsWith("fg.")).length} ES=${[...ES.keys()].filter((k) => k.startsWith("fg.")).length}`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
