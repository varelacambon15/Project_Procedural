// usos-hall (carril D): todo prompt de uso del hall (hb.use.*) tiene ES+EN con huecos emparejados
// y manejador real, y todo prop usable (HallPropId) está registrado y tiene prompt —salvo furniture,
// que main.ts intercepta antes con fs.use/openFurniture() (:3299,3337). Node sin deps; parseo citado
// de hallprops.ts/i18n-menus.ts/main.ts. Barrido de usos en todo src/** (incluida ui/).
// Uso: node tools/usos-hall.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const hp = read("src/game/hallprops.ts"), hl = hp.split(/\r?\n/);
const menus = read("src/i18n-menus.ts");
const main = read("src/game/main.ts");
const hard = { pares: [], huecos: [], manejador: [], sinPrompt: [], promptSinProp: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");

const dictOf = (from, to) => {
  const a = menus.indexOf(from), b = to ? menus.indexOf(to, a) : menus.length;
  return new Map([...menus.slice(a, b).matchAll(/"((?:hb|fs)\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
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

// Declaración: HallPropId (hallprops.ts:19), registros, ramas de interact() (:466-478), prompt() (:479)
const propIds = [...hl[18].match(/HallPropId = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const registered = new Set([...hp.matchAll(/(?:cProps\.push|addProp)\(\{ id: "(\w+)"/g)].map((x) => x[1]));
const interactSeg = hl.slice(465, 478).join("\n");
const promptSeg = hl[478];
if (!/t\(`hb\.use\.\$\{id\}`, \{ c:/.test(promptSeg) || !/s: t\(`hb\.st\./.test(promptSeg)) hard.manejador.push("prompt() sin params {c}/{s} (hallprops.ts:479)");

const EXPECT_PH = { vending: "c", coffee: "c", radio: "s" };
for (const id of propIds) {
  if (!registered.has(id)) hard.sinPrompt.push(`${id}: en HallPropId sin registro de prop (cProps.push/addProp)`);
  if (id === "furniture") continue; // clase aparte abajo
  const k = `hb.use.${id}`;
  const [en] = pair(k, "i18n-menus.ts:117,238");
  const want = EXPECT_PH[id] ?? "";
  if (ph(en) !== want) hard.huecos.push(`${k}: huecos {${ph(en)}} ≠ esperados {${want}} (los rellena prompt() hallprops.ts:479)`);
  if (!new RegExp(`id === "${id}"`).test(interactSeg)) hard.manejador.push(`${id}: sin rama en interact() (hallprops.ts:466-478)`);
}
// furniture: prompt fs.use y manejador openFurniture interceptados en main ANTES que lo genérico
{
  const [en, es] = pair("fs.use", "i18n-menus.ts fs.use");
  if (ph(en) || ph(es)) hard.huecos.push(`fs.use: huecos {${ph(en)}}/{${ph(es)}} sin params en main.ts:3299`);
  const pPrompt = main.indexOf('near.id === "furniture"');
  const pGeneric = main.indexOf("hallProps.prompt(near.id");
  const pUse = main.indexOf('openFurniture()', main.indexOf("3337") >= 0 ? 0 : main.indexOf("else if (near && near.id"));
  if (!(pPrompt > 0 && pGeneric > pPrompt && main.includes('t("fs.use")'))) hard.manejador.push("furniture: sin interceptación de prompt fs.use antes de hallProps.prompt (main.ts:3299-3300)");
  if (!main.includes('near.id === "furniture") openFurniture()')) hard.manejador.push("furniture: sin interceptación openFurniture() antes de interact genérico (main.ts:3337-3338)");
  avisos.push("furniture sin hb.use.furniture ni rama en interact(): inalcanzable hoy porque main.ts intercepta antes (:3299,3337)");
  if (EN.has("hb.use.furniture") || ES.has("hb.use.furniture")) avisos.push("hb.use.furniture existe en diccionario pero main lo intercepta con fs.use (texto muerto si se llamara prompt())");
}
// prompt sin prop: hb.use.* cuyo sufijo no es HallPropId
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  const m = k.match(/^hb\.use\.(\w+)$/);
  if (m && !propIds.includes(m[1])) hard.promptSinProp.push(`${k}: prompt sin prop usable en HallPropId (hallprops.ts:19)`);
}
// Respuestas de las ramas (familia): conteos por los multiplicadores del código
for (const [fam, seg, params] of [["hb.water", hl[471], ""], ["hb.tip", hl[472], ""], ["hb.arcade", hl[476], "n"]]) {
  const n = +(seg.match(/Math\.random\(\) \* (\d+)/)?.[1] ?? NaN);
  if (!n) { hard.manejador.push(`${fam}: sin multiplicador legible en interact()`); continue; }
  for (let i = 0; i < n; i++) { const [en] = pair(`${fam}.${i}`, "respuesta de interact()"); if (ph(en) !== params) hard.huecos.push(`${fam}.${i}: huecos {${ph(en)}} ≠ {${params}}`); }
}
for (const [k, want] of [["hb.drink", "s"], ["hb.noCredits", "c"], ["hb.coffee", ""]]) {
  const [en] = pair(k, "respuesta de interact()");
  if (ph(en) !== want) hard.huecos.push(`${k}: huecos {${ph(en)}} ≠ {${want}} (hallprops.ts:470-476)`);
}
// Hooks cableados en main (HallHooks :69-80 ← main.ts:455-464)
for (const h of ["openStorage", "spend", "drink", "coffee", "toast"]) if (!main.includes(`${h}:`) && !main.includes(`${h}()`)) hard.manejador.push(`hook ${h} sin cablear en main.ts (HallHooks hallprops.ts:69-80)`);
if (!/openStorage\(\)/.test(hp) || !/drink\(DRINK_SEC\)/.test(hp) || !/coffee\(\)/.test(hp)) hard.manejador.push("interact() sin llamadas a hooks (hallprops.ts:467-477)");

// Barrido: únicos llamadores de prompt/interact del hall y única construcción hb.use.* en src/**
const callers = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && /hallProps\.(prompt|interact)\(|hb\.use\.\$\{/.test(read(p))) callers.push(p); } };
walk("src");
const badCallers = callers.filter((p) => !/src\/game\/(main|hallprops)\.ts$/.test(p.replaceAll("\\", "/")));
if (badCallers.length) hard.manejador.push(`llamadores inesperados de prompt/interact fuera de main/hallprops: ${badCallers.join(",")}`);
avisos.push("golpeables sin prompt por diseño: bag (hitBag hallprops.ts:481) y dartboard (dart :459-463); no son HallPropId");

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`HallPropId (${propIds.length}): ${propIds.join(", ")}; registrados: ${registered.size}; hb.use.* EN=${[...EN.keys()].filter((k) => k.startsWith("hb.use.")).length}`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
