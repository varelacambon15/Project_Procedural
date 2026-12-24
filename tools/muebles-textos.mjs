// muebles-textos (carril D): todo mueble de FURNITURE (hallprops.ts:54-62) tiene fs.n.*/fs.d.*
// ES+EN no vacíos con huecos emparejados, y ninguna clave fs.n.*/fs.d.* queda sin mueble.
// Consumidores dinámicos citados: main.ts:1001,1008,1036-1038 y furnmode.ts:207-241 (fs.n.${id}).
// Node sin deps; parseo citado de hallprops.ts/furnplace.ts/i18n-menus.ts; barrido de src/**.
// Uso: node tools/muebles-textos.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const hp = read("src/game/hallprops.ts"), hl = hp.split(/\r?\n/);
const fp = read("src/game/furnplace.ts");
const menus = read("src/i18n-menus.ts");
const main = read("src/game/main.ts");
const furnmode = read("src/game/furnmode.ts");
const hard = { pares: [], huecos: [], sinMueble: [], sinUso: [], categorias: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const dictOf = (from, to) => {
  const a = menus.indexOf(from), b = to ? menus.indexOf(to, a) : menus.length;
  return new Map([...menus.slice(a, b).matchAll(/"(fs\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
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

// Catálogo (hallprops.ts:54-62) y clases (furnplace.ts:16-27)
const catSeg = hl.slice(53, 62).join("\n");
const catalog = [...catSeg.matchAll(/\{ id: "(\w+)", price: \d+, level: \d+, cat: "(\w+)" \}/g)].map((x) => ({ id: x[1], cat: x[2] }));
if (catalog.length === 0) hard.pares.push("catálogo FURNITURE ilegible (hallprops.ts:54-62)");
const ids = catalog.map((c) => c.id);
const wall = [...fp.match(/WALL_FURNITURE = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const floor = [...fp.slice(fp.indexOf("FOOTPRINT"), fp.indexOf("};", fp.indexOf("FOOTPRINT"))).matchAll(/(\w+): \{ w:/g)].map((x) => x[1]);
const fixed = ids.filter((id) => !wall.includes(id) && !floor.includes(id));
const cats = [...new Set(catalog.map((c) => c.cat))];

// (a) nombre + descripción por mueble; huecos: ningún consumidor pasa params a fs.n./fs.d.
for (const id of ids) for (const kind of ["n", "d"]) {
  const [en, es] = pair(`fs.${kind}.${id}`, "tienda de muebles main.ts:1001,1008");
  if (ph(en) || ph(es)) hard.huecos.push(`fs.${kind}.${id}: huecos {${ph(en)}}/{${ph(es)}} sin params en el consumidor`);
}
// Categorías pintadas con fs.cat.${f.cat} / fs.cat.${c} (main.ts:1001,1003)
for (const c of [...cats, "all"]) pair(`fs.cat.${c}`, "categorías main.ts:1001,1003");

// (b) clave de mueble sin mueble: fs.n.*/fs.d.* cuyo id no está en FURNITURE
const strayIds = new Set();
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  const m = k.match(/^fs\.(?:n|d)\.(\w+)$/);
  if (m && !ids.includes(m[1])) strayIds.add(m[1]);
}
for (const id of strayIds) hard.sinMueble.push(`${id}: fs.n.${id}/fs.d.${id} sin mueble en FURNITURE (hallprops.ts:54-62)`);

// Consumidores dinámicos presentes (barrido completo en el test)
for (const [file, txt, needle] of [["main.ts", main, "t(`fs.n.${f.id}`)"], ["main.ts", main, "t(`fs.d.${f.id}`)"], ["furnmode.ts", furnmode, "t(`fs.n.${"]]) 
  if (!txt.includes(needle)) hard.sinUso.push(`${file}: sin patrón ${needle} (consumidor dinámico de fs.n./fs.d.)`);

// (c) el resto de fs.* (tienda) debe tener uso literal en src/** o patrón fs.cat.
const literalUsed = new Set();
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && p !== "src/i18n-menus.ts") for (const m of read(p).matchAll(/"(fs\.[\w.]+)"/g)) literalUsed.add(m[1]); } };
walk("src");
// Declarada sin uso (no es clave de mueble): fs.modeHelp ES+EN, 0 hits fuera de i18n-menus;
// el modo de colocación pinta la ayuda con fs.key.* (furnmode.ts:236). Se declara, no se borra de paso.
const DECLARED_UNUSED = new Set(["fs.modeHelp"]);
for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  if (/^fs\.(n|d)\./.test(k) || /^fs\.cat\./.test(k)) continue; // cubiertas por patrón dinámico arriba
  pair(k, "resto de la tienda"); // par ES/EN también para el resto de fs.*
  if (!literalUsed.has(k) && DECLARED_UNUSED.has(k)) avisos.push(`${k}: declarada sin uso literal en src/** (furnmode usa fs.key.*)`);
  else if (!literalUsed.has(k)) hard.sinUso.push(`${k}: declarada sin uso literal en src/** (fuera de i18n-menus.ts)`);
}
// Categoría sin texto (si pair() ya lo contó en pares, no duplicar)
for (const c of [...cats, "all"]) if (!EN.has(`fs.cat.${c}`) || !ES.has(`fs.cat.${c}`)) hard.categorias.push(`fs.cat.${c}: falta en EN o ES`);

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`catálogo ${ids.length} [${ids.join(",")}]; pared ${wall.length}, suelo ${floor.length}, fijos [${fixed.join(",")}]; fs.* EN=${EN.size} ES=${ES.size}; sinMueble ids=[${[...strayIds].join(",")}]`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
