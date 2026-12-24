// loadout-textos (carril D): slots de inventario (inventory.ts:1,7,14-17) y presets de taller
// (LOADOUT_MAX weapons/loadouts.ts:12, zonas ACC_KINDS accbank.ts:16) declarados una vez, con
// textos ui.loadout*/loadout.*/zone.* ES+EN y consumidores reales. Node sin deps; parseo citado.
// Uso: node tools/loadout-textos.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const inv = read("src/game/inventory.ts"), il = inv.split(/\r?\n/);
const lo = read("src/weapons/loadouts.ts"), ll = lo.split(/\r?\n/);
const accbank = read("src/weapons/accbank.ts");
const starter = read("src/game/loadout.ts");
const workshop = read("src/game/ui/workshop.ts");
const save = read("src/game/save.ts");
const main = read("src/game/main.ts");
const menus = read("src/i18n-menus.ts");
const i18n = read("src/i18n.ts");
const hard = { ids: [], pares: [], huecos: [], counts: [], sinSlot: [], sinUso: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
function dict(text, keysRe, from, to) {
  const a = from ? text.indexOf(from) : 0, b = to ? text.indexOf(to, a) : text.length;
  return new Map([...text.slice(a, b).matchAll(new RegExp(`"(${keysRe})": "([^"]*)"`, "g"))].map((x) => [x[1], x[2]]));
}
const KEYS = "[\\w.]+";
const merge = (...ms) => { const out = new Map(); for (const m of ms) for (const [k, v] of m) out.set(k, v); return out; };
const EN = merge(dict(i18n, KEYS, "const en: Dict", "const es: Dict"), dict(menus, KEYS, "export const MENUS_EN", "export const MENUS_ES"));
const ES = merge(dict(i18n, KEYS, "const es: Dict", "Object.assign(en, MENUS_EN)"), dict(menus, KEYS, "export const MENUS_ES", null));
function pair(k, where) {
  const en = EN.get(k), es = ES.get(k);
  if (en === undefined) hard.pares.push(`${k}: falta EN (${where})`);
  if (es === undefined) hard.pares.push(`${k}: falta ES (${where})`);
  if (en !== undefined && !en.trim()) hard.pares.push(`${k}: EN vacío`);
  if (es !== undefined && !es.trim()) hard.pares.push(`${k}: ES vacío`);
  if (en !== undefined && es !== undefined && ph(en) !== ph(es)) hard.huecos.push(`${k}: huecos EN {${ph(en)}} ≠ ES {${ph(es)}}`);
  return [en ?? "", es ?? ""];
}

// --- Slots de inventario: áreas únicas y tamaños declarados = consumidos ---
const areas = [...il[6].match(/Area = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const equipLen = il[13].match(/equip: \(Item \| null\)\[\] = \[([^\]]*)\]/)[1].split(",").filter((s) => s.trim()).length;
const packN = +il[14].match(/pack: \(Item \| null\)\[\] = Array\((\d+)\)/)[1];
const storageN = +il[16].match(/storage: \(Item \| null\)\[\] = Array\((\d+)\)/)[1];
if (new Set(areas).size !== areas.length) hard.ids.push(`áreas repetidas [${areas}] (inventory.ts:7)`);
if (il[0].match(/(\d+) ranuras equipadas/)?.[1] !== String(equipLen)) hard.counts.push(`equip: comentario «${il[0].match(/(\d+) ranuras/)?.[0] ?? "?"}» ≠ longitud ${equipLen} (inventory.ts:1,14)`);
if (il[19].match(/máximo (\d+)/)?.[1] !== "12") hard.counts.push(`loadouts: comentario de máximo ≠ LOADOUT_MAX (inventory.ts:20)`);
for (const needle of ["inv.equip[0]", "inv.equip[1]", "1 - inv.active"]) if (!main.includes(needle)) hard.counts.push(`consumidor de equip sin cita: ${needle} (main.ts)`);
if (!(packN > 0 && storageN > 0)) hard.counts.push(`pack/storage no positivos (${packN}/${storageN})`);

// --- Presets: tope y nombre únicos en su declaración, zonas = ACC_KINDS ---
const LOADOUT_MAX = +ll[11].match(/LOADOUT_MAX = (\d+)/)[1];
const NAME_MAX = +ll[13].match(/LOADOUT_NAME_MAX = (\d+)/)[1];
if (!(LOADOUT_MAX > 0 && NAME_MAX > 0)) hard.counts.push(`LOADOUT_MAX/NAMA_MAX no positivos (${LOADOUT_MAX}/${NAME_MAX}, loadouts.ts:12-14)`);
for (const [file, txt, needle] of [["workshop.ts", workshop, "${list.length}/${LOADOUT_MAX}"], ["workshop.ts", workshop, "list.length >= LOADOUT_MAX"], ["save.ts", save, "slice(0, LOADOUT_MAX)"], ["loadouts.ts", lo, "list.length >= LOADOUT_MAX"]])
  if (!txt.includes(needle)) hard.counts.push(`${file}: sin consumidor del tope ${needle} (loadouts.ts:12)`);
const ACC_KINDS = [...accbank.match(/ACC_KINDS: AccKind\[\] = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const TYPES = [...ll[15].match(/TYPES: WeaponType\[\] = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
if (new Set(TYPES).size !== TYPES.length) hard.ids.push(`TYPES repetidos [${TYPES}] (loadouts.ts:16)`);
const starterTypes = [...starter.split(/\r?\n/)[18].matchAll(/\["(\w+)", \d+, "(?:comun|poco)"\]/g)].map((x) => x[1]); // loadout.ts:19
for (const t of starterTypes) if (!TYPES.includes(t)) hard.ids.push(`starter ${t}: fuera de TYPES (loadout.ts:19, loadouts.ts:16)`);
if (new Set(starterTypes).size !== starterTypes.length) hard.ids.push(`starter con tipo repetido [${starterTypes}]`);

// --- Textos: literales usados por el taller (ancla), zonas por ACC_KINDS, motivos del plan ---
const usedLiterals = new Set([...workshop.matchAll(/"(ui\.loadout[\w.]*|loadout\.[\w.]+)"/g)].map((x) => x[1]));
for (const k of usedLiterals) pair(k, "consumidor workshop.ts");
for (const kind of ACC_KINDS) pair(`zone.${kind}`, "zona pintada workshop.ts:532 (zone.${z.kind})");
const reasons = new Set([...lo.matchAll(/"(loadout\.[\w.]+|acc\.bandLow)"/g)].map((x) => x[1]));
for (const k of reasons) pair(k, "motivo del plan loadouts.ts, pintado workshop.ts:527,541");
// Huecos esperados según el llamador (workshop.ts:548,556,563,569,577,580)
for (const [k, want] of Object.entries({ "ui.loadoutName": "n", "ui.loadoutSaved": "n", "ui.loadoutOver": "n", "ui.loadoutDel": "n", "ui.loadoutLabel": "n", "ui.loadoutApplied": "n" })) {
  const [en, es] = pair(k, "huecos del llamador");
  if (ph(en) !== want || ph(es) !== want) hard.huecos.push(`${k}: huecos {${ph(en)}}/{${ph(es)}} ≠ {${want}}`);
}
// Clave sin slot: zone.<x> de menus cuyo x no es zona de accesorio; ui.loadout*/loadout.* sin uso
const corpus = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && p !== "src/i18n.ts" && p !== "src/i18n-menus.ts") corpus.push(read(p)); } };
walk("src");
const allSrc = corpus.join("\n");
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  const zm = k.match(/^zone\.(\w+)$/);
  if (zm && !ACC_KINDS.includes(zm[1]) && /^(device|light|muzzle|optic)$/.test(zm[1]) === false && ACC_KINDS.includes(zm[1]) === false) {
    // zone.* de hubs (armory/ops/training en i18n.ts) no son del loadout: solo se auditan los de menus
  }
}
const MENUS_ZONES = [...dict(menus, KEYS, "export const MENUS_EN", "export const MENUS_ES").keys()].filter((k) => k.startsWith("zone."));
for (const k of MENUS_ZONES) if (!ACC_KINDS.includes(k.slice(5))) hard.sinSlot.push(`${k}: en menus sin zona en ACC_KINDS (accbank.ts:16)`);
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  if (/^ui\.loadout/.test(k) || /^loadout\./.test(k)) {
    pair(k, "familia loadout");
    if (!allSrc.includes(`"${k}"`) && ![...reasons].includes(k)) hard.sinUso.push(`${k}: declarada sin uso literal en src/** (fuera de i18n)`);
  }
}
if (!allSrc.includes("zone.${z.kind}") && !allSrc.includes("zone.${k}")) hard.sinUso.push("sin patrón dinámico zone.${kind} en src/** (workshop.ts:203,532)");
// starterWeapons: sin consumidor en juego (solo tests/search.test.ts), declarado aparte
if (![main, workshop, save].join("\n").includes("starterWeapons")) avisos.push("starterWeapons (loadout.ts:18) sin consumidor en juego (main/workshop/save): solo tests/search.test.ts:14 lo usa hoy");

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`slots equip=${equipLen} pack=${packN} storage=${storageN} areas=[${areas.join(",")}]; LOADOUT_MAX=${LOADOUT_MAX} NAME_MAX=${NAME_MAX}; ACC_KINDS=[${ACC_KINDS.join(",")}]; starter=[${starterTypes.join(",")}]`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
