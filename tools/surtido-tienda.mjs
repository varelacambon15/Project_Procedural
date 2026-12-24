// surtido-tienda (★ carril D): mide el surtido de la tienda contra lo que el juego sabe montar.
// Fuente del surtido: src/data/shop.json (sin ids de objetos: tiers, escaparate, cajas y precios
// por rareza). Las armas las genera WeaponGenerator desde assets/weapons/manifest.json y las
// piezas salen de ACCESSORIES (src/weapons/accessories.ts). Raridades: unión RarityId (types.ts:68)
// y tabla RARITIES (generator.ts:119-125). Parseo citado de fuentes TS (no importable sin compilar).
// Uso: node tools/surtido-tienda.mjs  → exit 1 si hay FAIL.
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const quoted = (s) => [...s.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
let fails = 0;
const fail = (m) => { fails++; console.log(`FAIL ${m}`); };
const ok = (m) => console.log(`ok   ${m}`);

// --- Declaraciones reales (parseo citado) ---
const typesSrc = read("src/weapons/types.ts");
const rarityIds = quoted(typesSrc.match(/type RarityId = ([^;]+);/)?.[1] ?? "");
const weaponTypes = quoted(typesSrc.match(/type WeaponType = ([^;]+);/)?.[1] ?? "");
const genSrc = read("src/weapons/generator.ts");
const rarityTableIds = [...genSrc.slice(genSrc.indexOf("export const RARITIES"), genSrc.indexOf("];", genSrc.indexOf("export const RARITIES"))).matchAll(/id: "([^"]+)"/g)].map((m) => m[1]);
const shopTs = read("src/game/shop.ts");
const crateIds = quoted(shopTs.match(/CRATE_IDS: CrateId\[\] = \[([^\]]*)\]/)?.[1] ?? "");
const accSrc = read("src/weapons/accessories.ts");
const accKinds = quoted(accSrc.match(/kind: ([^;]+); mods/)?.[1] ?? "");
const accTable = accSrc.slice(accSrc.indexOf("export const ACCESSORIES"), accSrc.indexOf("\n];", accSrc.indexOf("export const ACCESSORIES")));
const accIds = [...accTable.matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1]);
const accGlbs = [...accTable.matchAll(/glb: "([^"]+)"/g)].map((m) => m[1]);
// kind de la pieza = primer `kind:` de cada entrada `{ id: ...` (el anidado de ubgl: grenade/shotgun/plasma no cuenta)
const accKindVals = accTable.split(/\{ id: "/).slice(1).map((chunk) => chunk.match(/kind: "([^"]+)"/)?.[1] ?? "");

console.log(`declarado: ${rarityIds.length} rarezas (${rarityIds.join(", ")}), ${weaponTypes.length} tipos de arma, cajas [${crateIds.join(", ")}], kinds de accesorio [${accKinds.join(", ")}]`);
if (JSON.stringify([...rarityTableIds].sort()) !== JSON.stringify([...rarityIds].sort())) fail(`RARITIES (generator.ts) ≠ unión RarityId (types.ts): [${rarityTableIds}] vs [${rarityIds}]`);
else ok(`RARITIES de generator.ts = unión RarityId de types.ts (${rarityTableIds.length})`);

// --- shop.json ---
const s = JSON.parse(read("src/data/shop.json"));
const isPos = (v) => typeof v === "number" && Number.isFinite(v) && v > 0;
const isInt = (v) => Number.isInteger(v);

// tiers (máquina antigua conservada; shop.ts:11,21-28): ids únicos, precio>0, suelo válido, unlock creciente
{
  const t = s.tiers ?? [];
  const ids = t.map((x) => x.id);
  if (!t.length || new Set(ids).size !== ids.length) fail(`tiers: ids vacíos o duplicados [${ids}]`);
  let prevU = -1, prevP = 0;
  for (const x of t) {
    if (!isPos(x.price)) fail(`tier ${x.id}: price=${x.price} no es > 0`);
    if (!rarityIds.includes(x.floor)) fail(`tier ${x.id}: floor «${x.floor}» no es rareza declarada`);
    if (!isInt(x.unlock) || x.unlock < 0) fail(`tier ${x.id}: unlock=${x.unlock} no entero ≥ 0`);
    else if (x.unlock <= prevU) fail(`tier ${x.id}: unlock ${x.unlock} no crece tras ${prevU} (machineLevel supone orden)`);
    else prevU = x.unlock;
    if (isPos(x.price) && x.price <= prevP) fail(`tier ${x.id}: price ${x.price} no crece tras ${prevP}`);
    else if (isPos(x.price)) prevP = x.price;
  }
  ok(`tiers: ${t.length} niveles (${ids.join(", ")})`);
}

// escaparate (shop.ts:66,81-92): ranuras con rarezas válidas, nunca legendaria, precio cubierto; _doc coherente
{
  const sc = s.showcase ?? {};
  if (!isPos(sc.refreshMinutes)) fail(`showcase.refreshMinutes=${sc.refreshMinutes} no es > 0`);
  const slots = sc.slots ?? [];
  if (!slots.length) fail("showcase.slots vacío");
  let n = 0;
  for (const [i, pair] of slots.entries()) {
    if (!Array.isArray(pair) || !pair.length) { fail(`showcase.slots[${i}] vacío`); continue; }
    for (const r of pair) {
      n++;
      if (!rarityIds.includes(r)) fail(`showcase.slots[${i}]: rareza «${r}» no declarada`);
      if (r === "legendaria") fail(`showcase.slots[${i}]: legendaria en escaparate (prometido «nunca», shop.ts:81)`);
      if (!isPos(sc.price?.[r])) fail(`showcase.slots[${i}]: «${r}» sin precio en showcase.price (se vendería al suelo de 5, shop.ts:90-91)`);
    }
  }
  for (const [r, p] of Object.entries(sc.price ?? {})) if (!isPos(p)) fail(`showcase.price.${r}=${p} no es > 0`);
  const docNum = s._doc?.match(/(\d+) ranuras/)?.[1];
  if (!docNum || Number(docNum) !== slots.length) fail(`_doc promete «${docNum ?? "?"} ranuras» y slots tiene ${slots.length}`);
  else ok(`showcase: ${slots.length} ranuras coherentes con _doc, ${n} rarezas todas con precio > 0`);
}

// cajas (shop.ts:61-67,104-129): claves = CRATE_IDS, precio>0, odds válidas que suman 1 (armas/equipo), pity/count sanos
{
  const crates = s.crates ?? {};
  const keys = Object.keys(crates).filter((k) => !k.startsWith("_")).sort();
  if (JSON.stringify(keys) !== JSON.stringify([...crateIds].sort())) fail(`crates en JSON [${keys}] ≠ CRATE_IDS en shop.ts [${crateIds}]`);
  const sum1 = (o) => Math.abs(Object.values(o).reduce((a, b) => a + b, 0) - 1) < 1e-6;
  for (const id of crateIds) {
    const c = crates[id];
    if (!c) { fail(`caja ${id}: falta en shop.json (CRATES.${id} sería undefined)`); continue; }
    if (!isInt(c.price) || c.price <= 0) fail(`caja ${id}: price=${c.price} no entero > 0`);
    for (const [r, v] of Object.entries(c.odds ?? {})) {
      if (!rarityIds.includes(r)) fail(`caja ${id}: odds con rareza «${r}» no declarada`);
      if (!(typeof v === "number" && v >= 0)) fail(`caja ${id}: odds.${r}=${v} no es ≥ 0`);
    }
    if (id === "parts") {
      if (Object.keys(c.odds ?? {}).length) fail(`caja parts: odds debería ser {} declarado (sin rareza)`);
      if (!isInt(c.count) || c.count <= 0) fail(`caja parts: count=${c.count} no entero > 0`);
    } else if (!sum1(c.odds ?? {})) fail(`caja ${id}: odds suman ${Object.values(c.odds ?? {}).reduce((a, b) => a + b, 0)} ≠ 1`);
    if (c.pity !== undefined && (!isInt(c.pity) || c.pity <= 0)) fail(`caja ${id}: pity=${c.pity} no entero > 0`);
  }
  const word = { 1: "una", 2: "dos", 3: "tres", 4: "cuatro", 5: "cinco", 6: "seis" }[crateIds.length];
  if (word && !s._doc?.includes(`${word} cajas`)) fail(`_doc no dice «${word} cajas» habiendo ${crateIds.length} cápsulas declaradas`);
  else ok(`cajas: ${crateIds.length} (${crateIds.join(", ")}), odds de armas suman 1, _doc coherente`);
}

// venta/desguace (shop.ts:54 sellPrice con ?? 0 si falta; _sell: «unas 2,5 veces el desguace»)
for (const [name, tbl] of [["sell", s.sell], ["scrap", s.scrap]]) {
  const keys = Object.keys(tbl ?? {}).sort();
  if (JSON.stringify(keys) !== JSON.stringify([...rarityIds].sort())) fail(`${name}: claves [${keys}] ≠ las 5 rarezas`);
  for (const r of rarityIds) if (!isPos(tbl?.[r])) fail(`${name}.${r}=${tbl?.[r]} no es > 0 (sellPrice daría 0)`);
}
for (const r of rarityIds) {
  const ratio = s.sell?.[r] / s.scrap?.[r];
  if (!(ratio >= 2 && ratio <= 3)) fail(`${r}: sell/scrap = ${ratio?.toFixed(2)} fuera de «unas 2,5» (2–3)`);
}
ok(`sell/scrap: las 5 rarezas con precio > 0 (ratio 2,4–2,5)`);

// ingresos, simulación y escalares
{
  for (const k of ["small", "normal", "big", "boss", "waveEnd"]) if (!isPos(s.income?.[k])) fail(`income.${k}=${s.income?.[k]} no es > 0`);
  const mix = s.simulation?.mix ?? {}, mixSum = Object.values(mix).reduce((a, b) => a + b, 0);
  if (Math.abs(mixSum - 1) > 1e-6) fail(`simulation.mix suma ${mixSum} ≠ 1`);
  for (const k of Object.keys(mix)) if (!(k in (s.income ?? {}))) fail(`simulation.mix.${k} no existe en income`);
  for (const k of ["minutes", "killsPerMinute", "waveSeconds", "runs"]) if (!isPos(s.simulation?.[k])) fail(`simulation.${k}=${s.simulation?.[k]} no es > 0`);
  if (!isInt(s.historySize) || s.historySize <= 0) fail(`historySize=${s.historySize} no entero > 0`);
  if (!isPos(s.revealSeconds)) fail(`revealSeconds=${s.revealSeconds} no es > 0`);
  if (!isInt(s.startCredits) || s.startCredits < 0) fail(`startCredits=${s.startCredits} no entero ≥ 0`);
  if (!isInt(s.newGameCredits) || s.newGameCredits < 0) fail(`newGameCredits=${s.newGameCredits} no entero ≥ 0`);
  if (!isPos(s.practice?.perDamage) || !isPos(s.practice?.capPerMinute)) fail(`practice perDamage/capPerMinute no > 0`);
  ok(`income/simulation/escalares sanos (mix suma 1, ${Object.keys(s.income ?? {}).length} ingresos > 0)`);
}

// --- Manifiesto+accesorios: lo que la tienda puede montar de verdad ---
const man = JSON.parse(read("assets/weapons/manifest.json"));
const uniq = (arr, name) => { const ids = arr.map((x) => x.id); if (new Set(ids).size !== ids.length) fail(`${name}: ids duplicados (${ids.length} entradas)`); return ids; };
const wIds = uniq(man.weapons ?? [], "manifest.weapons");
uniq(man.kit ?? [], "manifest.kit"); uniq(man.iron ?? [], "manifest.iron");
for (const w of man.weapons ?? []) if (!weaponTypes.includes(w.type)) fail(`arma ${w.id}: type «${w.type}» fuera de WeaponType`);
const genTypes = new Set((man.weapons ?? []).map((w) => w.type));
const notGen = [...genTypes].filter((t) => t === "accessory" || t === "flamethrower" || t === "launcher");
console.log(`manifiesto: ${wIds.length} armas (tipos en disco: ${[...genTypes].sort().join(", ")}; no generables por diseño generator.ts:455: ${notGen.join(", ") || "ninguno"})`);
for (const k of man.kit ?? []) if (!k.file || !existsSync(join(root, "assets/weapons", k.file))) fail(`kit ${k.id}: file «${k.file}» no existe en assets/weapons`);
for (const ir of man.iron ?? []) for (const f of [ir.rear?.file, ir.front?.file]) if (f && !existsSync(join(root, "assets/weapons", f))) fail(`iron ${ir.id}: «${f}» no existe`);
const glbBase = new Set();
(function walk(d) { for (const e of readdirSync(d, { withFileTypes: true })) { const p = join(d, e.name); if (e.isDirectory()) walk(p); else if (e.name.toLowerCase().endsWith(".glb")) glbBase.add(basename(e.name, ".glb")); } })(join(root, "assets/weapons"));
let partN = 0; const badSrc = new Set();
for (const w of man.weapons ?? []) for (const p of w.parts ?? []) { partN++; if (p.source && !glbBase.has(p.source)) badSrc.add(p.source); }
if (badSrc.size) fail(`${badSrc.size} sources de piezas sin .glb en disco: ${[...badSrc].slice(0, 5).join(", ")}`);
else ok(`manifiesto resuelve: ${wIds.length} armas + ${man.kit.length} kit + ${man.iron.length} iron únicos; ${partN} piezas con source en disco`);

// accesorios del banco (pool de la cápsula de piezas vía opciones del generador)
if (new Set(accIds).size !== accIds.length) fail(`ACCESSORIES: ids duplicados (${accIds.length} entradas)`);
for (const k of accKindVals) if (!accKinds.includes(k)) fail(`accesorio con kind «${k}» fuera de AccessoryDef`);
let glbMiss = 0;
for (const g of accGlbs) if (!existsSync(join(root, "assets/weapons/misc/acc", g))) { glbMiss++; fail(`accesorio glb «${g}» no existe en assets/weapons/misc/acc`); }
if (!glbMiss) ok(`ACCESSORIES: ${accIds.length} ids únicos, kinds válidos, ${accGlbs.length} glb presentes`);

console.log(fails ? `\nRESULTADO: ${fails} FAIL` : "\nRESULTADO: sin FAIL");
process.exit(fails ? 1 : 0);
