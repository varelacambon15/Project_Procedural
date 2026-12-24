// pistas-musica (carril D): toda pista que el juego puede poner está declarada una vez y resuelve
// a fichero existente >0 (todo es fichero: base + id + ".ogg", music.ts:126,164,271,284; servido
// desde assets/music por publicDir vite.config.ts:82), y no hay .ogg en el árbol sin pista ni escapes.
// Node sin deps; parseo citado del catálogo. Estaciones de hall (hallprops.ts:83, solo lectura):
// ambient = lista del hall, neon/pulse = síntesis, off = silencio. Uso: node tools/pistas-musica.mjs
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const music = read("src/game/music.ts"), ml = music.split(/\r?\n/);
const hallprops = read("src/game/hallprops.ts");
const menus = read("src/i18n-menus.ts");
const main = read("src/game/main.ts");
const hard = { ids: [], ficheros: [], sinPista: [], escapes: [], estaciones: [], rejilla: [] };
const avisos = [];

// --- Declaraciones del catálogo (music.ts) ---
const loopIds = new Set();
for (const m of ml[11].match(/HALL_PLAYLIST = \[([^\]]+)\]/)[1].matchAll(/"([^"]+)"/g)) loopIds.add(m[1]); // :12
const pickTxt = ml.slice(19, 36).join("\n"); // pickTrack :20-35
for (const m of pickTxt.replace(/case "[^"]+":/g, "").matchAll(/"([a-z][a-z0-9-]*)"/g)) if (m[1] !== "hall") loopIds.add(m[1]); // "hall" es centinela de lista (:25,140); las escenas van tras case
const warmTxt = ml.slice(273, 281).join("\n"); // warmSoon :275-280 (solo precarga, mismo conjunto)
for (const m of warmTxt.replace(/g === "[^"]+"/g, "").matchAll(/"([a-z][a-z0-9-]*)"/g)) if (!loopIds.has(m[1])) hard.ids.push(`warmSoon nombra ${m[1]} fuera de pickTrack/HALL_PLAYLIST (music.ts:277-278)`);
const stingIds = [...ml[12].match(/STINGS = \{([^}]+)\}/)[1].matchAll(/: "([^"]+)"/g)].map((x) => x[1]); // :13
if (new Set(stingIds).size !== stingIds.length) hard.ids.push(`STINGS con id repetido [${stingIds}] (music.ts:13)`);
const gridBlock = ml.slice(68, 72).join("\n"); // music.ts:69-72
const gridIds = [...gridBlock.matchAll(/(?:^|,)\s*(\w+): \{/g)].map((x) => x[1]);
if (new Set(gridIds).size !== gridIds.length) hard.ids.push(`GRID con clave repetida [${gridIds}] (music.ts:68-73)`);
const declared = new Map();
for (const id of loopIds) declared.set(id, "bucle");
for (const id of stingIds) { if (declared.has(id)) hard.ids.push(`id ${id} en bucle y en STINGS (music.ts:12-13,20-35)`); declared.set(id, "sting"); }

// --- (d) escapes: todo id es código simple bajo assets/music/<id>.ogg ---
for (const id of declared.keys()) if (!/^[a-z0-9][a-z0-9-]*$/.test(id)) hard.escapes.push(`id «${id}» fuera del patrón de árbol (music.ts:164,271,284)`);

// --- (b) existencia y tamaño >0 (solo lectura) ---
const TREE = "assets/music";
let disk = [];
try { disk = readdirSync(join(ROOT, TREE), { withFileTypes: true }).filter((e) => e.isFile()).map((e) => e.name); }
catch { hard.ficheros.push(`árbol ${TREE} ilegible`); }
const oggDisk = new Set(disk.filter((f) => f.endsWith(".ogg")).map((f) => f.slice(0, -4)));
for (const [id, kind] of declared) {
  const p = join(ROOT, TREE, `${id}.ogg`);
  try { const s = statSync(p); if (s.size <= 0) hard.ficheros.push(`${id} (${kind}): assets/music/${id}.ogg con tamaño 0`); }
  catch { hard.ficheros.push(`${id} (${kind}): falta assets/music/${id}.ogg (declarada en music.ts)`); }
}

// --- (c) .ogg en disco sin pista ---
for (const id of oggDisk) if (!declared.has(id)) hard.sinPista.push(`${id}.ogg en assets/music sin pista que lo nombre`);
for (const f of disk) if (!f.endsWith(".ogg")) avisos.push(`${f} en assets/music: no es audio de pista (metadato; sin consumo en código)`);

// --- GRID: claves = bucles salvo ambient-03 declarado sin rejilla (music.ts:66); ends dentro de musica.json ---
const sinRejilla = [...loopIds].filter((id) => !gridIds.includes(id));
if (!(sinRejilla.length === 1 && sinRejilla[0] === "ambient-03")) hard.rejilla.push(`bucles sin GRID: [${sinRejilla}] (esperado solo ambient-03, music.ts:66)`);
for (const id of gridIds) if (!loopIds.has(id)) hard.rejilla.push(`GRID.${id} sin pista de bucle en pickTrack/HALL_PLAYLIST (music.ts:68-73)`);
const meta = JSON.parse(read("assets/music/musica.json"));
for (const id of gridIds) {
  const g = gridBlock.match(new RegExp(`\\b${id}: \\{([^}]+)\\}`))?.[1] ?? "";
  const end = +(g.match(/end: ([\d.]+)/)?.[1] ?? NaN);
  if (!meta[id]) { hard.rejilla.push(`GRID.${id} sin entrada en musica.json`); continue; }
  if (!(end > 0 && end <= meta[id].dur + 1e-9)) hard.rejilla.push(`GRID.${id}.end=${end} fuera de dur=${meta[id].dur} (musica.json)`);
  if (!(meta[id].loopEnd > 0 && meta[id].loopEnd <= meta[id].dur + 1e-9)) hard.rejilla.push(`musica.json ${id}.loopEnd=${meta[id].loopEnd} fuera de dur=${meta[id].dur}`);
}
for (const id of stingIds) if (!meta[id]) hard.rejilla.push(`sting ${id} sin entrada en musica.json`);
for (const id of Object.keys(meta)) if (!declared.has(id)) hard.rejilla.push(`musica.json.${id} sin pista declarada`);

// --- (e) estaciones del hall (hallprops.ts:83-84, solo lectura) contra su fuente ---
const stations = [...hallprops.match(/const STATIONS = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
for (const s of stations) for (const langBlock of [menus.slice(menus.indexOf("export const MENUS_EN"), menus.indexOf("export const MENUS_ES")), menus.slice(menus.indexOf("export const MENUS_ES"))])
  if (!langBlock.includes(`"hb.st.${s}":`)) hard.estaciones.push(`estación ${s} sin clave hb.st.${s} en un idioma (i18n-menus.ts:117,238)`);
if (!/station === "ambient"/.test(hallprops) || !/HALL_PLAYLIST/.test(music)) hard.estaciones.push("ambient sin lista del hall (hallprops.ts:613, music.ts:12)");
if (!/station === "neon" \|\| this\.station === "pulse"/.test(hallprops)) hard.estaciones.push("neon/pulse sin rama de síntesis (hallprops.ts:615,629)");
if (!/setMusicOn\(this\.station === "ambient"\)/.test(hallprops)) hard.estaciones.push("off/neon/pulse sin corte de la música del director (hallprops.ts:613)");

// --- Consumidores ----
if (!main.includes('new MusicDirector("./music/")')) hard.ids.push('MusicDirector sin instanciar con base ./music/ (main.ts:246)');
for (const s of ["levelUp", "victory", "defeat", "legendary", "levelDone"]) if (!main.includes(`music.sting("${s}")`)) hard.ids.push(`STINGS.${s} sin emisor music.sting en main.ts`);

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`declaradas: ${declared.size} (bucles ${loopIds.size}, stings ${stingIds.length}); .ogg en assets/music: ${oggDisk.size}; GRID ${gridIds.length}; estaciones [${stations.join(",")}]`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
