// temas-completos (★ carril D): todo tema elegible, completo en datos.
// Sistemas medidos por separado:
//  (1) temas de incursión: RAID_THEMES (raidgen.ts:52-65) + PALETTES (raid.ts:133-140, acceso
//      directo sin defecto en raid.ts:929) + kits de ambientación (themes/index.ts:15-31; el
//      genérico está declarado como defecto para temas sin kit) + etapas de campaña
//      (src/data/campaign.json, consumidas en campaign.ts:135,333).
//  (2) cielos al aire libre: SKIES (sky.ts:128-141, tipo SkyLook sky.ts:7-19) usados por los
//      kits openSky (skyline/arena/nexus) y por la cacería (clonehunt.ts:359).
// nightcity.ts no es un tema elegible: es atrezo fijo de la galería de noche, fuera del inventario.
// Parseo citado de fuentes TS/JSON (sin deps). Uso: node tools/temas-completos.mjs (exit 1 si FAIL).
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
let fails = 0;
const fail = (m) => { fails++; console.log(`FAIL ${m}`); };
const warn = (m) => console.log(`WARN ${m}`);
const ok = (m) => console.log(`ok   ${m}`);
const between = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
const numIn = (seg, key) => { const m = seg.match(new RegExp(`${key}: (-?[\\d.]+)`)); return m ? Number(m[1]) : null; };
const in01 = (v) => typeof v === "number" && v >= 0 && v <= 1;

// --- (1a) RAID_THEMES ---
const raidgen = read("src/game/raidgen.ts");
const roomStyles = new Set([
  ...raidgen.match(/type RoomStyle = ([^;]+);/)[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1)),
  ...read("src/game/roomsets.ts").match(/ROOMSET_STYLES = \[([^\]]*)\]/)[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1)),
]);
const themesBlock = between(raidgen, "export const RAID_THEMES", "];");
const themes = [...themesBlock.matchAll(/\{ id: "([^"]+)"([^}]*)\}/g)].map((m) => ({ id: m[1], body: m[2] }));
const themeIds = themes.map((t) => t.id);
if (!themes.length) fail("RAID_THEMES vacío o no parseado");
if (new Set(themeIds).size !== themeIds.length) fail(`ids de tema duplicados: [${themeIds}]`);
console.log(`temas de incursión: ${themeIds.length} (${themeIds.join(", ")})`);

const palBlock = between(read("src/game/raid.ts"), "const PALETTES = [", "];");
const palettes = [...palBlock.matchAll(/\{ floor: "([^"]+)", wall: "([^"]+)", trim: (0x[0-9a-f]+), accent: (0x[0-9a-f]+) \}/gi)].map((m) => ({ floor: m[1], wall: m[2], trim: m[3], accent: m[4] }));
console.log(`PALETTES: ${palettes.length} entradas`);
for (const [i, p] of palettes.entries()) {
  if (!/^#[0-9a-f]{6}$/i.test(p.floor) || !/^#[0-9a-f]{6}$/i.test(p.wall)) fail(`PALETTES[${i}]: suelo/muro no es color #rrggbb (${p.floor}/${p.wall})`);
  for (const k of ["trim", "accent"]) { const v = parseInt(p[k], 16); if (!(v >= 0 && v <= 0xffffff)) fail(`PALETTES[${i}].${k}=${p[k]} fuera de rango de color`); }
}
if (palettes.length && palBlock.match(/\{ floor:/g)?.length !== palettes.length) fail(`PALETTES: ${palBlock.match(/\{ floor:/g)?.length} entradas pero ${palettes.length} parseadas completas`);

for (const t of themes) {
  const b = t.body, at = `tema ${t.id}`;
  const styles = [...(b.match(/styles: \[([^\]]*)\]/)?.[1].match(/"([^"]+)"/g) ?? [])].map((s) => s.slice(1, -1));
  if (!styles.length) fail(`${at}: styles vacío (RaidTheme lo exige, raidgen.ts:52)`);
  for (const s of styles) if (!roomStyles.has(s)) fail(`${at}: estilo «${s}» fuera del tipo RoomStyle`);
  const shapes = numIn(b, "shapes"), columns = numIn(b, "columns"), platforms = numIn(b, "platforms");
  if (!in01(shapes)) fail(`${at}: shapes=${shapes} fuera de 0..1`);
  if (!in01(columns)) fail(`${at}: columns=${columns} fuera de 0..1`);
  if (platforms !== null && !in01(platforms)) fail(`${at}: platforms=${platforms} fuera de 0..1`);
  const pair = (key) => b.match(new RegExp(`${key}: \\[([\\d.]+), ([\\d.]+)\\]`))?.slice(1).map(Number);
  const size = pair("size"), cw = pair("corridorW");
  if (!size || !(size[0] > 0 && size[0] <= size[1])) fail(`${at}: size=${size} inválido (exige 0 < min ≤ max)`);
  if (!cw || !(cw[0] > 0 && cw[0] <= cw[1])) fail(`${at}: corridorW=${cw} inválido`);
  const pals = b.match(/palettes: \[([^\]]*)\]/)?.[1].split(",").map((x) => x.trim()).filter(Boolean);
  if (!pals?.length) fail(`${at}: palettes vacío (raidgen.ts:500 elige por índice)`);
  for (const p of pals ?? []) {
    const i = Number(p);
    if (!Number.isInteger(i) || i < 0 || i >= palettes.length) fail(`${at}: palettes índice ${p} fuera de PALETTES (0..${palettes.length - 1}); raid.ts:929 indexa sin defecto`);
  }
}
ok(`RAID_THEMES: campos obligatorios presentes y en rango en los ${themes.length} temas; paletas referenciadas existen`);

// --- (1b) kits declarados (con genérico como defecto declarado) ---
const kitsBlock = between(read("src/game/themes/index.ts"), "const KITS", "};");
const kitKeys = [...kitsBlock.matchAll(/(\w+): \w+Kit,/g)].map((m) => m[1]);
for (const id of themeIds) if (!kitKeys.includes(id)) warn(`tema ${id} sin kit propio (cae al genérico declarado en index.ts:28-31)`);
for (const k of kitKeys) if (!themeIds.includes(k)) fail(`kit ${k} registrado pero ningún RAID_THEME lo elige (muerto)`);
ok(`kits registrados: ${kitKeys.length} (${kitKeys.join(", ")})`);
// kits al aire libre: openSky exige sky enlazado a su SKIES.<tema>
for (const [file, id] of [["skyline", "skyline"], ["arena", "arena"], ["nexus", "nexus"]]) {
  const src = read(`src/game/themes/${file}.ts`);
  if (!src.includes("openSky: true")) fail(`kit ${id}: openSky no declarado`);
  if (!src.includes(`sky: SKIES.${id}`)) fail(`kit ${id}: sin sky enlazado (SKIES.${id}) con openSky activo`);
}
const openSkyAll = [...themeIds].filter((id) => { try { return read(`src/game/themes/${id}.ts`).includes("openSky: true"); } catch { return false; } });
ok(`kits openSky (${openSkyAll.join(", ")}): cielo propio enlazado desde SKIES`);

// --- (1c) etapas de campaña: su tema existe ---
const stages = JSON.parse(read("src/data/campaign.json")).stages;
for (const st of stages) if (!themeIds.includes(st.theme)) fail(`etapa ${st.id}: theme «${st.theme}» no está en RAID_THEMES (raidgen caería a aleatorio)`);
ok(`campaña: ${stages.length} etapas, todas con tema en RAID_THEMES (${stages.map((s) => s.theme).join(", ")})`);

// --- (2) SKIES: campos obligatorios de SkyLook (sky.ts:7-19) ---
const skySrc = read("src/game/sky.ts");
const skiesBlock = between(skySrc, "export const SKIES", "};");
const lookSegs = {};
{
  const marks = [...skiesBlock.matchAll(/\n {2}(\w+): \{/g)];
  marks.forEach((m, i) => { lookSegs[m[1]] = skiesBlock.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : undefined); });
}
for (const key of ["skyline", "arena", "nexus", "hunt"]) {
  const seg = lookSegs[key], at = `cielo ${key}`;
  if (!seg) { fail(`${at}: no parseado en SKIES`); continue; }
  for (const f of ["top", "mid", "haze"]) if (numIn(seg, f) === null && !new RegExp(`${f}: 0x[0-9a-f]+`).test(seg)) fail(`${at}: falta ${f} (obligatorio en SkyLook)`);
  const far = seg.match(/far: \{([^}]*)\}/)?.[1] ?? "";
  for (const f of ["color", "height", "lit", "window"]) if (!new RegExp(`${f}:`).test(far)) fail(`${at}: far.${f} ausente (obligatorio)`);
  if (!(numIn(far, "height") > 0)) fail(`${at}: far.height=${numIn(far, "height")} no > 0`);
  if (!in01(numIn(far, "lit"))) fail(`${at}: far.lit=${numIn(far, "lit")} fuera de 0..1 («ventanas encendidas (0 a 1)», sky.ts:13)`);
  const below = seg.match(/below: \{([^}]*)\}/)?.[1] ?? "";
  for (const f of ["depth", "color", "line"]) if (!new RegExp(`${f}:`).test(below)) fail(`${at}: below.${f} ausente (obligatorio)`);
  if (!(numIn(below, "depth") > 0)) fail(`${at}: below.depth=${numIn(below, "depth")} no > 0`);
  const stars = numIn(seg, "stars"); if (stars !== null && !in01(stars)) fail(`${at}: stars=${stars} fuera de 0..1`);
  const cover = numIn(seg.match(/clouds: \{([^}]*)\}/)?.[1] ?? "", "cover"); if (cover !== null && !in01(cover)) fail(`${at}: clouds.cover=${cover} fuera de 0..1`);
}
ok(`SKIES: los 4 cielos traen top/mid/haze, far y below obligatorios, con rangos 0..1 sanos`);

// --- nombres visibles ES/EN (cp.sc.<tema>) ---
const i18n = read("src/i18n.ts");
const enBlock = between(i18n, "const en", "const es");
const esBlock = between(i18n, "const es", "const DICTS");
const nameOf = (block, id) => block.match(new RegExp(`"cp\\.sc\\.${id}": "([^"]*)"`))?.[1];
for (const id of themeIds) {
  const en = nameOf(enBlock, id), es = nameOf(esBlock, id);
  if (!en) fail(`tema ${id}: sin nombre EN (cp.sc.${id})`);
  if (!es) fail(`tema ${id}: sin nombre ES (cp.sc.${id})`);
  if (en && es) {
    const holes = (s) => (s.match(/\{[^}]*\}/g) ?? []).length;
    if (holes(en) !== holes(es)) fail(`tema ${id}: huecos {{}} distintos EN (${holes(en)}) vs ES (${holes(es)})`);
    if (!en.trim() || !es.trim()) fail(`tema ${id}: nombre vacío en algún idioma`);
  }
}
ok(`nombres cp.sc.*: los ${themeIds.length} temas con nombre en ES y EN, mismos huecos`);

console.log(fails ? `\nRESULTADO: ${fails} FAIL` : "\nRESULTADO: sin FAIL");
process.exit(fails ? 1 : 0);
