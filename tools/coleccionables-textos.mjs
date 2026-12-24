// coleccionables-textos (carril D): los 12 coleccionables de hallcollect.ts:18-31 tienen nombre e
// historia (hc.<id>.name/story) ES+EN en i18n-menus, pintados en la vitrina (hallprops.ts:318-362),
// y hc.hint dice el total del catálogo. Heredado sin recontar: coleccionables (catálogo/vitrina) y
// coleccionables-spawn (collectspawn.ts/raid.ts, solo se cita que resuelven ids del catálogo).
// BASE: origin/claude/reloj (49e9068d) no contiene hallcollect.ts (verificado: el catálogo vive en
// kimi/d-coleccionables y está integrado en kimi/union-3); esta rama parte de union-3 por fast-forward.
// Node sin deps; parseo citado. Uso: node tools/coleccionables-textos.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const cat = read("src/game/hallcollect.ts"), catl = cat.split(/\r?\n/);
const hallprops = read("src/game/hallprops.ts");
const collectspawn = read("src/game/collectspawn.ts");
const raid = read("src/game/raid.ts");
const menus = read("src/i18n-menus.ts");
const hard = { ids: [], pares: [], huecos: [], datos: [], sinTipo: [], sinUso: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const dictOf = (from, to) => {
  const a = menus.indexOf(from), b = to ? menus.indexOf(to, a) : menus.length;
  return new Map([...menus.slice(a, b).matchAll(/"(hc\.[\w.-]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
};
const EN = dictOf("export const MENUS_EN", "export const MENUS_ES");
const ES = dictOf("export const MENUS_ES", null);
function pair(k, where) {
  const en = EN.get(k), es = ES.get(k);
  if (en === undefined) hard.pares.push(`${k}: falta EN (${where})`);
  if (es === undefined) hard.pares.push(`${k}: falta ES (${where})`);
  if (en !== undefined && !en.trim()) hard.pares.push(`${k}: EN vacío`);
  if (es !== undefined && !es.trim()) hard.pares.push(`${k}: ES vacío`);
  if (en !== undefined && es !== undefined && ph(en) !== ph(es)) hard.huecos.push(`${k}: huecos EN {${ph(en)}} ≠ ES {${ph(es)}}`);
  return [en ?? "", es ?? ""];
}

// --- Catálogo: 12 ids únicos, kinds del tipo, color y pistas no vacíos (hallcollect.ts:6-31) ---
const kindTypes = [...catl[5].match(/CollectKind = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const seg = catl.slice(17, 31).join("\n");
const entries = [...seg.matchAll(/\{ id: "([\w-]+)", piece: "([^"]+)", kind: "(\w+)", color: (0x[0-9a-f]+), theme: "(\w+)", room: "(\w+)" \}/g)]
  .map((x) => ({ id: x[1], piece: x[2], kind: x[3], color: x[4], theme: x[5], room: x[6] }));
if (entries.length !== 12) hard.ids.push(`catálogo con ${entries.length} entradas, no 12 (hallcollect.ts:18-31)`);
const ids = entries.map((e) => e.id);
if (new Set(ids).size !== ids.length) hard.ids.push(`ids repetidos [${ids}] (hallcollect.ts:19-30)`);
for (const e of entries) {
  if (!kindTypes.includes(e.kind)) hard.datos.push(`${e.id}: kind=${e.kind} fuera de CollectKind [${kindTypes}] (hallcollect.ts:6)`);
  if (!/^0x[0-9a-f]{6}$/.test(e.color)) hard.datos.push(`${e.id}: color=${e.color} no es hex de 6 dígitos (hallcollect.ts:19-30)`);
  if (!e.piece.trim() || !e.theme.trim() || !e.room.trim()) hard.datos.push(`${e.id}: piece/theme/room vacío (hallcollect.ts:19-30)`);
}
if (!cat.includes("COLLECTIBLES.map((c) => c.id)")) hard.sinUso.push("COLLECTIBLE_IDS no deriva del catálogo (hallcollect.ts:32)");

// --- Textos: nombre e historia por tipo, título y pista; sin huecos (se llaman sin params) ---
for (const id of ids) for (const suf of ["name", "story"]) {
  const [en, es] = pair(`hc.${id}.${suf}`, "vitrina hallprops.ts:326,360,362");
  if (ph(en) || ph(es)) hard.huecos.push(`hc.${id}.${suf}: huecos {${ph(en)}}/{${ph(es)}} pero se llama sin params`);
}
for (const k of ["hc.title", "hc.hint"]) {
  const [en, es] = pair(k, "vitrina hallprops.ts:318,360,362");
  if (ph(en) || ph(es)) hard.huecos.push(`${k}: huecos {${ph(en)}}/{${ph(es)}} pero se llama sin params`);
}
{ // El contador de la pista es el tamaño del catálogo, en ambos idiomas (hallprops.ts:362)
  const [en, es] = pair("hc.hint", "contador de la pista");
  for (const [lang, s] of [["EN", en], ["ES", es]]) if (s && !new RegExp(`\\b${ids.length}\\b`).test(s)) hard.datos.push(`hc.hint ${lang}: no dice el total ${ids.length} del catálogo (hallcollect.ts:18)`);
}
const expected = new Set(["hc.title", "hc.hint", ...ids.flatMap((id) => [`hc.${id}.name`, `hc.${id}.story`])]);
for (const k of new Set([...EN.keys(), ...ES.keys()])) if (!expected.has(k)) hard.sinTipo.push(`${k}: clave hc.* sin tipo en el catálogo (hallcollect.ts:18-31)`);

// --- Consumidores reales (solo lectura): vitrina pinta nombre/historia; spawn resuelve ids ---
for (const needle of ['t("hc.title")', "t(`hc.${c.id}.name`)", "t(`hc.${this.storyId}.name`)", "t(`hc.${this.storyId}.story`)", 't("hc.hint")', "COLLECTIBLES.forEach", "collectState(ids)", "nextStory(this.storyIds"])
  if (!hallprops.includes(needle)) hard.sinUso.push(`hallprops.ts sin consumidor: ${needle}`);
if (!collectspawn.includes("COLLECTIBLES[Math.floor(r() * COLLECTIBLES.length)].id")) hard.sinUso.push("collectspawn.ts no elige el id del catálogo (heredado, solo cita)");
if (!raid.includes("COLLECTIBLES.find((c) => c.id === spot.id)")) hard.sinUso.push("raid.ts no resuelve el id del catálogo (heredado, solo cita)");

// --- Barrido: literales hc.* usados en src/** resuelven; patrones dinámicos presentes ---
const corpus = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && p !== "src/i18n.ts" && p !== "src/i18n-menus.ts") corpus.push(read(p)); } };
walk("src");
const allSrc = corpus.join("\n");
const dictAll = new Map([...EN, ...ES]);
for (const m of allSrc.matchAll(/"(hc\.[\w.-]+)"/g)) if (!dictAll.has(m[1])) hard.pares.push(`${m[1]}: usado en src/** sin clave en i18n-menus`);
for (const pat of ["hc.${c.id}.name", "hc.${this.storyId}.name", "hc.${this.storyId}.story"]) if (!allSrc.includes(pat)) hard.sinUso.push(`sin patrón dinámico ${pat} en src/**`);

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`catálogo [${ids.join(", ")}] (${ids.length}); kinds [${kindTypes.join(",")}]; hc.* EN=${EN.size} ES=${ES.size}`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
