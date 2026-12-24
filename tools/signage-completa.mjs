// signage-completa (carril D): todo rótulo declarado resuelve en ES y EN, es único en su ámbito
// y tiene consumidor real. Node sin deps; parseo citado de signage.ts/i18n.ts/raidgen.ts (los datos
// viven en TS con tipos Two de signage.ts:10; la construcción real se ejercita en el test).
// Uso: node tools/signage-completa.mjs   (exit 1 si hay violaciones)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const sign = read("src/game/signage.ts"), sl = sign.split(/\r?\n/);
const i18n = read("src/i18n.ts");
const raidgen = read("src/game/raidgen.ts"), raid = read("src/game/raid.ts"), main = read("src/game/main.ts");
const hard = { vacios: [], placeholders: [], duplicados: [], temas: [], iconos: [], i18n: [], consumidor: [], tamanos: [] };
const avisos = [];
const pairs = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
function checkPair(id, es, en) {
  pairs.push({ id, es, en });
  if (!es.trim()) hard.vacios.push(`${id}: ES vacío`);
  if (!en.trim()) hard.vacios.push(`${id}: EN vacío`);
  if (ph(es) !== ph(en)) hard.placeholders.push(`${id}: {${ph(es)}} ES ≠ {${ph(en)}} EN`);
  if (es === en) avisos.push(`${id}: ES y EN idénticos («${es}»)`);
}
function dupCheck(scope, items) {
  for (const side of [0, 1]) {
    const seen = new Set();
    for (const [id, v] of items) { const t = v[side]; if (seen.has(t)) hard.duplicados.push(`${scope}: ${side ? "EN" : "ES"} repetido «${t}» (${id})`); seen.add(t); }
  }
}

// Temas válidos (raidgen.ts:53-64)
const themeIds = [...raidgen.matchAll(/\{ id: "(\w+)"/g)].map((x) => x[1]);
if (themeIds.length !== 10 || new Set(themeIds).size !== 10) hard.temas.push(`RAID_THEMES: ${themeIds.length} temas, ${new Set(themeIds).size} únicos (raidgen.ts:53-64)`);

// ROOM_NAMES (signage.ts:13-22): start + boss + 7 rooms por tema
const roomThemes = {};
sl.slice(12, 22).forEach((line, ti) => {
  const m = line.match(/^\s+(\w+): \{ start: \["([^"]*)", "([^"]*)"\], boss: \["([^"]*)", "([^"]*)"\], rooms: \[(.*)\] \}/);
  if (!m) { hard.temas.push(`ROOM_NAMES línea ${ti + 13} sin forma start/boss/rooms`); return; }
  const [, theme, sEs, sEn, bEs, bEn, roomsTxt] = m;
  const rooms = [...roomsTxt.matchAll(/\["([^"]*)", "([^"]*)"\]/g)].map((x) => [x[1], x[2]]);
  roomThemes[theme] = rooms;
  if (rooms.length !== 7) hard.temas.push(`ROOM_NAMES.${theme}: ${rooms.length} rooms (se reparten en orden, signage.ts:11,57)`);
  checkPair(`room.${theme}.start`, sEs, sEn); checkPair(`room.${theme}.boss`, bEs, bEn);
  rooms.forEach(([es, en], i) => checkPair(`room.${theme}.rooms[${i}]`, es, en));
  dupCheck(`ROOM_NAMES.${theme}`, [["start", [sEs, sEn]], ["boss", [bEs, bEn]], ...rooms.map((r, i) => [`rooms[${i}]`, r])]);
});
{
  const keys = Object.keys(roomThemes);
  if (keys.join(",") !== themeIds.join(",")) hard.temas.push(`ROOM_NAMES temas [${keys}] ≠ RAID_THEMES [${themeIds}]`);
  const m = sl[55].match(/return \["([^"]*)", "([^"]*)"\]/);
  if (!m) hard.consumidor.push("literal loot sin forma pareada (signage.ts:56)");
  else checkPair("room.loot", m[1], m[2]);
}

// WARNINGS (signage.ts:27-36) e iconos (union :24, dibujo icon() :100-119)
const iconUnion = [...sl[23].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const iconHead = sl.slice(99, 119).join("\n");
let warnTotal = 0;
sl.slice(26, 36).forEach((line, ti) => {
  const m = line.match(/^\s+(\w+): \[(.*)\],?$/);
  if (!m) { hard.temas.push(`WARNINGS línea ${ti + 27} sin forma`); return; }
  const entries = [...m[2].matchAll(/\["(\w+)", \["([^"]*)", "([^"]*)"\]\]/g)];
  warnTotal += entries.length;
  entries.forEach((e, i) => {
    const [, icon, es, en] = e;
    if (!iconUnion.includes(icon)) hard.iconos.push(`WARNINGS.${m[1]}[${i}]: icono «${icon}» fuera de la unión (signage.ts:24)`);
    if (!iconHead.includes(`k === "${icon}"`)) hard.iconos.push(`WARNINGS.${m[1]}[${i}]: icono «${icon}» sin rama de dibujo en icon() (signage.ts:107-118)`);
    checkPair(`warn.${m[1]}[${i}]`, es, en);
  });
  dupCheck(`WARNINGS.${m[1]}`, entries.map((e, i) => [`[${i}]`, [e[2], e[3]]]));
});

// READOUTS (signage.ts:40-49): etiqueta Two + valores no vacíos; <=4 filas (slice(0,4) :212)
let readTotal = 0;
sl.slice(39, 49).forEach((line, ti) => {
  const m = line.match(/^\s+(\w+): \[(.*)\],?$/);
  if (!m) { hard.temas.push(`READOUTS línea ${ti + 40} sin forma`); return; }
  const rows = [...m[2].matchAll(/\[\["([^"]*)", "([^"]*)"\], \[([^\]]*)\]\]/g)];
  readTotal += rows.length;
  if (rows.length > 4) hard.consumidor.push(`READOUTS.${m[1]}: ${rows.length} filas, pero dataDraw solo pinta 4 (signage.ts:212)`);
  rows.forEach((r, i) => {
    checkPair(`read.${m[1]}[${i}]`, r[1], r[2]);
    const vals = [...r[3].matchAll(/"([^"]*)"/g)].map((x) => x[1]);
    if (!vals.length || vals.some((v) => !v.trim())) hard.vacios.push(`read.${m[1]}[${i}]: valores vacíos o sin valores`);
  });
  dupCheck(`READOUTS.${m[1]}`, rows.map((r, i) => [`[${i}]`, [r[1], r[2]]]));
});

// Claves sg.* de i18n: presentes en EN (i18n.ts:38) y ES (:245), placeholders emparejados
const usedKeys = [...new Set([...sign.matchAll(/"sg\.(\w+)"/g)].map((x) => `sg.${x[1]}`))].sort();
const dictOf = (name) => {
  const at = i18n.indexOf(`const ${name}: Dict = {`);
  const seg = i18n.slice(at, i18n.indexOf(`const ${name === "en" ? "es" : "zz"}`, at));
  return new Map([...seg.matchAll(/"(sg\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
};
const enD = dictOf("en"), esD = dictOf("es");
for (const k of usedKeys) {
  if (!enD.has(k)) hard.i18n.push(`${k}: falta en EN (i18n.ts:5)`);
  if (!esD.has(k)) hard.i18n.push(`${k}: falta en ES (i18n.ts:213)`);
  if (enD.has(k) && esD.has(k)) {
    if (!enD.get(k).trim() || !esD.get(k).trim()) hard.vacios.push(`${k}: texto vacío`);
    if (ph(enD.get(k)) !== ph(esD.get(k))) hard.placeholders.push(`${k}: placeholders EN ≠ ES`);
    pairs.push({ id: k, es: esD.get(k), en: enD.get(k) });
    if (enD.get(k) === esD.get(k)) avisos.push(`${k}: EN y ES idénticos («${enD.get(k)}»)`);
  }
}

// Consumidor real por registro + montaje (raid.ts:13,1410; repaint main.ts:922)
if (!/ROOM_NAMES\[map\.theme\]/.test(sign)) hard.consumidor.push("ROOM_NAMES sin consumo en roomName() (signage.ts:56)");
if (!/WARNINGS\[map\.theme\]/.test(sign) || !/warnDraw\(warns\[i\]\[0\], warns\[i\]\[1\], i\)\)/.test(sign)) hard.consumidor.push("WARNINGS sin consumo en el reparto (signage.ts:228,268)");
if (!/READOUTS\[map\.theme\]/.test(sign) || !/rows\.slice\(0, 4\)/.test(sign)) hard.consumidor.push("READOUTS sin consumo en dataDraw (signage.ts:212)");
if (!raid.includes('from "./signage"') || !/buildSigns\(map/.test(raid)) hard.consumidor.push("buildSigns sin montar en raid.ts (1410)");
if (!main.includes("raid.signs?.repaint()")) hard.consumidor.push("sin repintado al cambiar idioma (main.ts:922)");

// Tamaños y tipos colocados: 6 kinds de PlacedSign (signage.ts:123) con note() en el reparto
const kinds = [...sl[122].match(/kind: ([^;]+);/)?.[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
for (const k of kinds) if (!sign.includes(`note("${k}"`)) hard.tamanos.push(`kind «${k}» de PlacedSign sin note() en el reparto (signage.ts:123)`);
if (!/Math\.abs\(t0\) \+ w \/ 2 > half - 0\.4/.test(sign) || !/y \+ h \/ 2 > ctx\.wallH\(r\) - 0\.15/.test(sign)) hard.tamanos.push("onWall sin guarda de cotas de sala (signage.ts:185)");

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`rótulos: ${pairs.length} parejas (${Object.keys(roomThemes).length} temas x9 + loot + ${warnTotal} avisos + ${readTotal} lecturas + ${usedKeys.length} sg)`);
console.log(`iconos: unión ${iconUnion.length}; avisos: ${warnTotal}; lecturas: ${readTotal}; claves sg: ${usedKeys.join(",")}`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
