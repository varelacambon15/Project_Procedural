// logros-completos (carril D): todo logro de ACHS (achievements.ts:15-36) tiene id único,
// nombre (ach.<id>) y descripción (ach.<id>.d) ES+EN con huecos emparejados, umbrales positivos
// y monótonos, categoría declarada con texto, y ninguna clave ach.* de logro queda sin logro.
// Evaluación pura suya: value()/check() (achievements.ts:68-81); consumidores dinámicos en
// ui/achscreen.ts:11-22 y main.ts:939. Node sin deps; parseo citado. Uso: node tools/logros-completos.mjs
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const ach = read("src/game/achievements.ts"), al = ach.split(/\r?\n/);
const menus = read("src/i18n-menus.ts");
const hard = { ids: [], pares: [], huecos: [], umbrales: [], sinLogro: [], sinUso: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const dictOf = (from, to) => {
  const a = menus.indexOf(from), b = to ? menus.indexOf(to, a) : menus.length;
  return new Map([...menus.slice(a, b).matchAll(/"(ach\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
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

// Catálogo (achievements.ts:15-36), categorías (:8-9), contadores (:6-7), umbrales FAR/MASTERY (:13)
const catalog = [...al.slice(14, 36).join("\n").matchAll(/\{ id: "(\w+)", cat: "(\w+)", goals: \[([\d, ]+)\], from: "(\w+)" \}/g)]
  .map((x) => ({ id: x[1], cat: x[2], goals: x[3].split(",").map((v) => +v), from: x[4] }));
const ids = catalog.map((c) => c.id);
if (!catalog.length) hard.ids.push("catálogo ACHS ilegible (achievements.ts:15-36)");
if (new Set(ids).size !== ids.length) hard.ids.push(`id repetido en ACHS [${ids}]`);
const cats = [...al[7].match(/AchCat = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const snapKeys = [...al[6].match(/Snapshot \{([^}]+)\}/)[1].matchAll(/(\w+): number/g)].map((x) => x[1]);
const counterBase = [...al[5].match(/Counter = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
for (const c of catalog) {
  if (!cats.includes(c.cat)) hard.umbrales.push(`${c.id}: categoría ${c.cat} no declarada en AchCat (achievements.ts:8)`);
  if (c.from !== "arsenal" && !snapKeys.includes(c.from) && !counterBase.includes(c.from)) hard.umbrales.push(`${c.id}: from=${c.from} ni contador, ni Snapshot ni arsenal (achievements.ts:6-10)`);
  if (c.goals.length !== 3 || c.goals.some((g) => !(g > 0)) || !(c.goals[0] < c.goals[1] && c.goals[1] < c.goals[2])) hard.umbrales.push(`${c.id}: goals [${c.goals}] no son 3 positivos monótonos (achievements.ts:10)`);
}
for (const cat of cats) pair(`ach.c.${cat}`, "categorías ui/achscreen.ts:22");
for (const g of ["bronze", "silver", "gold"]) pair(`ach.g.${g}`, "grados ui/achscreen.ts:11, main.ts:939");

// Nombre + descripción por logro. Huecos: achscreen pasa {n: goal, m: MASTERY, d: FAR} (:12);
// el nombre no recibe params en ningún consumidor. Descripción debe llevar {n}.
for (const id of ids) {
  const [enName] = pair(`ach.${id}`, "nombre ui/achscreen.ts:12, main.ts:939");
  if (ph(enName)) hard.huecos.push(`ach.${id}: el nombre lleva huecos {${ph(enName)}} sin params en el consumidor`);
  const [enDesc, esDesc] = pair(`ach.${id}.d`, "descripción ui/achscreen.ts:12");
  const allowed = new Set(["n", "m", "d"]);
  for (const p of [...enDesc.matchAll(/\{(\w+)\}/g)].map((x) => x[1])) if (!allowed.has(p)) hard.huecos.push(`ach.${id}.d: hueco {${p}} no suministrado por achscreen {n,m,d}`);
  if (!enDesc.includes("{n}") || !esDesc.includes("{n}")) hard.huecos.push(`ach.${id}.d: sin {n} (umbral del grado que pinta achscreen.ts:12)`);
}
// Coherencia declarada de textos: far promete distancia, arsenal promete maestría por arma.
if (!EN.get("ach.far.d")?.includes("{d}")) hard.huecos.push("ach.far.d sin {d} (FAR achievements.ts:13,62-65)");
if (!EN.get("ach.arsenal.d")?.includes("{m}")) hard.huecos.push("ach.arsenal.d sin {m} (MASTERY achievements.ts:13,69)");

// Clave sin logro: ach.<x>/ach.<x>.d con x fuera de ACHS (excluidas familias c./g. y generales)
const GENERAL = new Set(["title", "of", "claim", "none", "full", "paid", "got", "gotMore", "waiting"]);
const stray = new Set();
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  const m = k.match(/^ach\.(\w+)(\.d)?$/);
  if (m && !GENERAL.has(m[1]) && !ids.includes(m[1])) stray.add(m[1]);
}
for (const id of stray) hard.sinLogro.push(`${id}: ach.${id}/ach.${id}.d sin logro en ACHS (achievements.ts:15-36)`);

// Generales: par ES/EN y huecos esperados según sus llamadores literales
const EXPECT_GENERAL = { "ach.of": "n", "ach.claim": "c,n", "ach.paid": "c", "ach.got": "a,g", "ach.gotMore": "a,g,n", "ach.waiting": "n" };
for (const k of Object.keys(EXPECT_GENERAL)) {
  const [en, es] = pair(k, "generales de logros");
  if (ph(en) !== EXPECT_GENERAL[k] || ph(es) !== EXPECT_GENERAL[k]) hard.huecos.push(`${k}: huecos {${ph(en)}}/{${ph(es)}} ≠ {${EXPECT_GENERAL[k]}} según su llamador`);
}
for (const k of ["ach.title", "ach.none", "ach.full"]) pair(k, "generales de logros");

// Uso real: barrido completo de src/** (incluida ui/) — literales o patrones dinámicos citados
const corpus = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && p !== "src/i18n-menus.ts") corpus.push(read(p)); } };
walk("src");
const allSrc = corpus.join("\n");
for (const pat of ["t(`ach.${", "t(`ach.${a.id}.d`", "t(`ach.c.${", "t(`ach.g.${"]) if (!allSrc.includes(pat)) hard.sinUso.push(`sin patrón dinámico ${pat} en src/** (consumidor de ach.*)`);
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  if (/^ach\.\w+(\.d)?$/.test(k) && (ids.includes(k.slice(4).replace(/\.d$/, "")) || GENERAL.has(k.slice(4).replace(/\.d$/, "")))) continue; // dinámico o literal abajo
  if (k.startsWith("ach.c.") || k.startsWith("ach.g.")) continue; // dinámico arriba
  if (!allSrc.includes(`"${k}"`)) hard.sinUso.push(`${k}: sin uso literal en src/** (fuera de i18n-menus.ts)`);
}
for (const k of ["ach.title", "ach.of", "ach.claim", "ach.none", "ach.full", "ach.paid", "ach.got", "ach.gotMore", "ach.waiting"])
  if (!allSrc.includes(`"${k}"`)) hard.sinUso.push(`${k}: sin uso literal en src/**`);

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`ACHS ${catalog.length} ids [${ids.join(",")}]; cats [${cats.join(",")}]; ach.* EN=${EN.size} ES=${ES.size}; sinLogro=[${[...stray].join(",")}]`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
