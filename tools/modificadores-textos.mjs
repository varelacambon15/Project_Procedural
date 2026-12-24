// modificadores-textos (carril D): todo modificador de oleada declarado en wavemods.ts:6-13 tiene
// nombre (wm.<id>) y descripción (wm.d.<id>) ES+EN si se pintan (main.ts:957,1790,2176,2224,2572,2732),
// la descripción dice el efecto declarado, y ninguna clave wm.* queda sin modificador.
// Node sin deps; parseo citado. Uso: node tools/modificadores-textos.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const mods = read("src/game/wavemods.ts"), ml = mods.split(/\r?\n/);
const challenges = read("src/game/challenges.ts");
const waves = read("src/game/waves.ts");
const main = read("src/game/main.ts");
const campaign = read("src/game/campaign.ts");
const raidmissions = read("src/game/raidmissions.ts");
const i18n = read("src/i18n.ts");
const hard = { ids: [], pares: [], huecos: [], efectos: [], sinMaterial: [], sinUso: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const dictOf = (from, to) => {
  const a = i18n.indexOf(from), b = to ? i18n.indexOf(to, a) : i18n.length;
  return new Map([...i18n.slice(a, b).matchAll(/"(wm\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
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

// --- Catálogo declarado: tipo (wavemods.ts:6) = tabla (wavemods.ts:7-13), ids únicos ---
const typeIds = [...ml[5].match(/WaveModifier = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const seg = mods.slice(mods.indexOf("export const WAVE_MODIFIERS"), mods.indexOf("};", mods.indexOf("export const WAVE_MODIFIERS")));
const table = new Map([...seg.matchAll(/(\w+): \{ speed: ([\d.]+), hp: ([\d.]+), dmg: ([\d.]+), extraSmall: (\d+), reward: ([\d.]+) \}/g)]
  .map((x) => [x[1], { speed: +x[2], hp: +x[3], dmg: +x[4], extraSmall: +x[5], reward: +x[6] }]));
if (new Set(typeIds).size !== typeIds.length) hard.ids.push(`tipo con ids repetidos [${typeIds}] (wavemods.ts:6)`);
if (JSON.stringify([...table.keys()]) !== JSON.stringify(typeIds)) hard.ids.push(`tabla [${[...table.keys()]}] ≠ tipo [${typeIds}] (wavemods.ts:6-13)`);
// El reto diario reparte el mismo catálogo (challenges.ts:11)
const dailyMods = [...challenges.match(/DAILY_MODS[^=]*= \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
if (JSON.stringify([...dailyMods].sort()) !== JSON.stringify([...typeIds].sort())) hard.ids.push(`DAILY_MODS [${dailyMods}] ≠ catálogo [${typeIds}] (challenges.ts:11)`);

// --- Por modificador: efecto declarado válido y descripción que dice ese efecto ---
const multField = { fast: "speed", tough: "hp", lethal: "dmg" };
for (const id of typeIds) {
  const e = table.get(id);
  if (!e) continue; // ya contado en ids
  for (const [f, v] of Object.entries(e)) if (!(v >= 0) || (f !== "extraSmall" && !(v > 0))) hard.efectos.push(`${id}.${f}=${v}: no válido (wavemods.ts:8-12)`);
  if (!(e.reward > 1)) hard.efectos.push(`${id}.reward=${e.reward}: la descripción promete «más recompensa» (wavemods.ts:4)`);
  const [enName, esName] = pair(`wm.${id}`, "nombre pintado en main.ts:957,1790,2732");
  const [enDesc, esDesc] = pair(`wm.d.${id}`, "descripción pintada en wm.start (main.ts:1790,2224,2572)");
  for (const [k, s] of [[`wm.${id} EN`, enName], [`wm.${id} ES`, esName], [`wm.d.${id} EN`, enDesc], [`wm.d.${id} ES`, esDesc]])
    if (s && ph(s)) hard.huecos.push(`${k}: huecos {${ph(s)}} pero el consumidor llama sin params (main.ts)`);
  if (multField[id]) {
    const pct = Math.round((e[multField[id]] - 1) * 100);
    for (const [lang, d] of [["EN", enDesc], ["ES", esDesc]])
      if (d && !new RegExp(`${pct}\\s?%`).test(d)) hard.efectos.push(`${id}: wm.d.${lang} no dice ${pct}% declarado en wavemods.ts`);
  }
  if (id === "swarm") for (const [lang, d] of [["EN", enDesc], ["ES", esDesc]])
    if (d && !new RegExp(`\\b${e.extraSmall}\\b`).test(d)) hard.efectos.push(`swarm: wm.d.${lang} no dice extraSmall=${e.extraSmall} (wavemods.ts:10)`);
  if (id === "noregen") for (const [lang, d] of [["EN", enDesc], ["ES", esDesc]])
    if (d && !/regener/.test(d)) hard.efectos.push(`noregen: wm.d.${lang} no menciona la regeneración (waves.ts:952,957)`);
  for (const [lang, d] of [["EN", enDesc], ["ES", esDesc]])
    if (d && !/more reward|más recompensa/.test(d)) hard.efectos.push(`${id}: wm.d.${lang} no anuncia la recompensa extra declarada (wavemods.ts:4)`);
}
// wm.start: la plantilla con {m,d} que pintan surviving/campaign/hack
{
  const [en, es] = pair("wm.start", "plantilla main.ts:1790,2224,2572");
  if (ph(en) !== "d,m" || ph(es) !== "d,m") hard.huecos.push(`wm.start: huecos {${ph(en)}}/{${ph(es)}} ≠ {d,m}`);
}

// --- Clave sin modificador ---
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  if (k === "wm.start") continue; // plantilla {m,d}, no es un modificador
  const m = k.match(/^wm\.(?:d\.)?(\w+)$/);
  if (m && !typeIds.includes(m[1])) hard.sinMaterial.push(`${k}: modificador «${m[1]}» fuera del catálogo (wavemods.ts:6)`);
  if (!m) hard.sinMaterial.push(`${k}: clave wm.* inesperada`);
}

// --- Consumidores reales (solo lectura): el cálculo lee la tabla y la pantalla pinta nombre+desc ---
for (const needle of ["WAVE_MODIFIERS[this.mod]", "M.hp", "M.speed", "M.dmg"]) if (!waves.includes(needle)) hard.sinUso.push(`waves.ts sin lector de la tabla: ${needle} (wavemods.ts:7)`);
if (!campaign.includes("in WAVE_MODIFIERS")) hard.sinUso.push("campaign.ts sin validación «in WAVE_MODIFIERS» (mod en datos)");
if (!raidmissions.includes("WAVE_MODIFIERS[m].reward")) hard.sinUso.push("raidmissions.ts sin lector de reward WAVE_MODIFIERS[m].reward");
for (const needle of ['t("wm.start"', "t(`wm.${mod}`)", "t(`wm.d.${mod}`)", "t(`wm.${d.mod}`)", "t(`wm.${daily.mod}`)", "t(`wm.${waves.mod}`)", "t(`wm.${mobs.mod}`)", 'mod === "noregen"'])
  if (!main.includes(needle)) hard.sinUso.push(`main.ts sin consumidor: ${needle}`);

// --- Barrido: ningún literal wm.* usado en src/** fuera de i18n queda sin clave ---
const corpus = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && p !== "src/i18n.ts" && p !== "src/i18n-menus.ts") corpus.push(read(p)); } };
walk("src");
const allSrc = corpus.join("\n");
for (const m of allSrc.matchAll(/"(wm\.[\w.]+)"/g)) if (!EN.has(m[1]) && !ES.has(m[1])) hard.pares.push(`${m[1]}: usado en src/** sin clave en i18n.ts`);
if (!/wm\.\$\{/.test(allSrc)) avisos.push("sin patrón dinámico wm.${...} en src/**");

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`modificadores [${typeIds.join(",")}]; wm.* EN=${EN.size} ES=${ES.size}; DAILY_MODS=[${dailyMods.join(",")}]`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
