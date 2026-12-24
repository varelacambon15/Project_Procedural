// ambiente-zonas (carril D): toda zona de ambiente declarada resuelve de verdad y no hay muertas.
// Sistema: AMBIENCES (ambdefs.ts:36-104, tipo Ambience :23-29) con capas TextureId y sucesos
// EventId sintetizados en ambsynth.ts (TEXTURES :93, EVENTS :227); el selector de zonas es
// ambScene() (ambdefs.ts:215-228), llamado desde main.ts:3160. Ninguna zona usa fichero de audio:
// ambdefs/ambience/ambsynth no citan assets/sonidos (eso es el pack de armas en audio.ts:205).
// Parseo citado de fuentes TS (sin deps). Uso: node tools/ambiente-zonas.mjs (exit 1 si FAIL).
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
const quoted = (s) => [...s.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const nums = (s) => [...s.matchAll(/-?[\d.]+/g)].map((m) => Number(m[0]));
const finite = (v) => typeof v === "number" && Number.isFinite(v);

const defs = read("src/game/ambdefs.ts");
const synth = read("src/game/ambsynth.ts");

// --- registro de síntesis: uniones de tipos y diccionarios reales deben coincidir ---
const texUnion = new Set(quoted(synth.match(/export type TextureId = ([^;]+);/)[1]));
const evUnion = new Set(quoted(synth.match(/export type EventId =([\s\S]*?);/)[1]));
const texKeys = new Set([...between(synth, "export const TEXTURES", "\n};").matchAll(/\n {2}(\w+):/g)].map((m) => m[1]));
const evKeys = new Set([...between(synth, "export const EVENTS", "\n};").matchAll(/\n {2}(\w+):/g)].map((m) => m[1]));
for (const [name, union, keys] of [["TextureId", texUnion, texKeys], ["EventId", evUnion, evKeys]])
  for (const id of union) if (!keys.has(id)) fail(`${name} «${id}» está en el tipo pero sin síntesis en el diccionario`);
for (const [name, union, keys] of [["TextureId", texUnion, texKeys], ["EventId", evUnion, evKeys]])
  for (const id of keys) if (!union.has(id)) fail(`síntesis «${id}» registrada pero fuera del tipo ${name} (muerta: nada la nombra)`);
console.log(`síntesis: ${texKeys.size} texturas, ${evKeys.size} sucesos (uniones ${texUnion.size}/${evUnion.size})`);

const finishes = new Set(quoted(read("src/game/acoustics.ts").match(/export type Finish = ([^;]+);/)[1]));
const roles = new Set(quoted(defs.match(/export type Role = ([^;]+);/)[1]));
const ats = new Set(quoted(defs.match(/export interface EventDef \{[^}]*at\?: ([^;]+)/)[1]));

// --- AMBIENCES: una zona por AmbId, segmentos por marca de clave ---
const ambBlock = between(defs, "export const AMBIENCES", "\nexport const AMB_IDS");
const marks = [...ambBlock.matchAll(/\n {2}(\w+): \{/g)];
const segs = {};
marks.forEach((m, i) => { segs[m[1]] = ambBlock.slice(m.index, i + 1 < marks.length ? marks[i + 1].index : undefined); });
const zoneIds = Object.keys(segs);
if (new Set(zoneIds).size !== zoneIds.length) fail(`ids de zona duplicados: [${zoneIds}]`);
const ambUnion = new Set(quoted(defs.match(/export type AmbId =([\s\S]*?);/)[1]));
for (const id of ambUnion) if (!segs[id]) fail(`AmbId «${id}» sin definición en AMBIENCES`);
for (const id of zoneIds) if (!ambUnion.has(id)) fail(`zona «${id}» definida pero fuera del tipo AmbId (muerta)`);
console.log(`zonas: ${zoneIds.length} (${zoneIds.join(", ")})`);

const usedTex = new Set(), usedEv = new Set();
for (const [id, seg] of Object.entries(segs)) {
  const at = `zona ${id}`;
  const finish = seg.match(/finish: "([^"]+)"/)?.[1];
  if (!finishes.has(finish)) fail(`${at}: finish «${finish}» fuera del tipo Finish (acoustics.ts:9)`);
  const trim = Number(seg.match(/trim: (-?[\d.]+)/)?.[1]);
  if (!finite(trim)) fail(`${at}: trim no finito (${trim}); el tipo lo exige (ambdefs.ts:25)`);
  const every = seg.match(/every: \[([\d.]+), ([\d.]+)\]/)?.slice(1).map(Number);
  if (!every || !(every[0] > 0 && every[0] <= every[1])) fail(`${at}: every=${every} inválido (exige 0 < min ≤ max, ambdefs.ts:27)`);
  const debris = seg.match(/debris: "([^"]+)"/)?.[1];
  if (!evKeys.has(debris)) fail(`${at}: debris «${debris}» sin síntesis en EVENTS`);
  usedEv.add(debris);
  // capas: L("rol","tex",db,{...}) y tense(rate,db?) → tex "tension".
  // El objeto de opciones puede anidar llaves (lfo): se lee el trozo desde cada L( hasta el cierre de capa.
  const layerHeads = [...seg.matchAll(/L\("(\w+)", "(\w+)", (-?[\d.]+)/g)];
  const layers = layerHeads.map((m) => { const chunk = seg.slice(m.index, m.index + 260); const end = chunk.search(/(?<!\b(?:lp|bp|hp))\)\s*[,)]/); return { role: m[1], tex: m[2], dbS: m[3], opts: end >= 0 ? chunk.slice(0, end) : chunk }; });
  const tensed = [...seg.matchAll(/tense\((-?[\d.]+)(?:, (-?[\d.]+))?\)/g)];
  if (!layers.length && !tensed.length) fail(`${at}: sin capas (la cama sonaría en silencio, ambience.ts:71)`);
  for (const { role, tex, dbS, opts } of layers) {
    const db = Number(dbS);
    if (!roles.has(role)) fail(`${at}: rol «${role}» fuera del tipo Role`);
    if (!texKeys.has(tex)) fail(`${at}: textura «${tex}» sin síntesis en TEXTURES`);
    usedTex.add(tex);
    if (!finite(db)) fail(`${at}: capa ${tex} con db no finito`);
    const rate = opts.match(/rate: (-?[\d.]+)/)?.[1]; if (rate !== undefined && !(Number(rate) > 0)) fail(`${at}: capa ${tex} rate=${rate} ≤ 0`);
    const f = opts.match(/f: (-?[\d.]+)/), q = opts.match(/q: (-?[\d.]+)/);
    if (f && !(Number(f[1]) > 0)) fail(`${at}: capa ${tex} filtro f=${f[1]} ≤ 0`);
    if (q && !(Number(q[1]) > 0)) fail(`${at}: capa ${tex} filtro q=${q[1]} ≤ 0`);
    const lfo = opts.match(/lfo: \{ hz: (-?[\d.]+), depth: (-?[\d.]+), on: "(\w+)" \}/);
    if (lfo) {
      if (!(Number(lfo[1]) > 0)) fail(`${at}: capa ${tex} lfo.hz=${lfo[1]} ≤ 0`);
      if (!(Number(lfo[2]) >= 0)) fail(`${at}: capa ${tex} lfo.depth=${lfo[2]} < 0`);
      if (lfo[3] === "nivel" && Number(lfo[2]) > 1) fail(`${at}: capa ${tex} lfo.depth=${lfo[2]} > 1 en nivel (declarado 0..1, ambdefs.ts:19)`);
    }
  }
  for (const m of tensed) { usedTex.add("tension"); const rate = Number(m[1]); if (!(rate > 0)) fail(`${at}: tense rate=${rate} ≤ 0`); }
  // sucesos propios: ev("id", w, "at"?, db?) — por defecto at="pared", db=0 (ambdefs.ts:32)
  const evs = [...seg.matchAll(/ev\("(\w+)", (-?[\d.]+)(?:, "(\w+)")?(?:, (-?[\d.]+))?\)/g)];
  if (!evs.length) warn(`${at}: sin sucesos propios (pickEvent devuelve null y no suena ninguno)`);
  for (const m of evs) {
    const [, eid, wS, atPos, dbS] = m;
    if (!evKeys.has(eid)) fail(`${at}: suceso «${eid}» sin síntesis en EVENTS`);
    usedEv.add(eid);
    if (!(Number(wS) > 0)) fail(`${at}: suceso ${eid} peso=${wS} ≤ 0 (pickEvent nunca lo elegiría)`);
    if (atPos && !ats.has(atPos)) fail(`${at}: suceso ${eid} at=«${atPos}» fuera de pared|techo|suelo|lejos`);
    if (dbS !== undefined && !finite(Number(dbS))) fail(`${at}: suceso ${eid} db no finito`);
  }
}
ok(`las ${zoneIds.length} zonas: finish/trim/every/debris válidos, capas y sucesos con síntesis existente`);

// --- STYLE_EVENTS y PROP_EVENTS: ids con síntesis; claves de estilo alcanzables ---
const styleBlock = between(defs, "export const STYLE_EVENTS", "};");
const styleKeys = [...styleBlock.matchAll(/(\w+): \[ev\(/g)].map((m) => m[1]);
for (const m of styleBlock.matchAll(/ev\("(\w+)", (-?[\d.]+)/g)) {
  if (!evKeys.has(m[1])) fail(`STYLE_EVENTS: suceso «${m[1]}» sin síntesis en EVENTS`);
  if (!(Number(m[2]) > 0)) fail(`STYLE_EVENTS: suceso ${m[1]} peso=${m[2]} ≤ 0`);
  usedEv.add(m[1]);
}
const raidgen = read("src/game/raidgen.ts");
const themeStyles = new Set([...between(raidgen, "export const RAID_THEMES", "];").matchAll(/styles: \[([^\]]*)\]/g)].flatMap((m) => quoted(m[1])));
const roomsetStyles = new Set(quoted(read("src/game/roomsets.ts").match(/ROOMSET_STYLES = \[([^\]]*)\]/)[1]));
const shapes = new Set(quoted(raidgen.match(/export type RoomShape = ([^;]+);/)[1]));
const reachableStyles = new Set([...themeStyles, ...roomsetStyles, ...shapes]); // raid.ts:1579 pasa [style, shape]
for (const k of styleKeys) if (!reachableStyles.has(k)) fail(`STYLE_EVENTS «${k}» inalcanzable: ni estilo de tema, ni de roomset, ni forma de sala (raid.ts:1579)`);
ok(`STYLE_EVENTS: ${styleKeys.length} claves (${styleKeys.join(", ")}), todas alcanzables por [style, shape]`);
const propBlock = between(defs, "export const PROP_EVENTS", "};");
for (const k of [...propBlock.matchAll(/^ {2}(\w+):/gm)].map((m) => m[1])) {
  if (!evUnion.has(k)) fail(`PROP_EVENTS clave «${k}» fuera del tipo EventId`);
  usedEv.add(k);
}
const reactBlock = between(defs, "export function reactionOf", "\n// ---------------------------------------------------------------- qué ambiente toca");
for (const eid of quoted(reactBlock)) if (evKeys.has(eid) && evUnion.has(eid)) usedEv.add(eid);
const reactAmbience = quoted(read("src/game/ambience.ts").match(/const REACT: EventId\[\] = \[([^\]]*)\]/)[1]);
for (const eid of reactAmbience) { if (!evKeys.has(eid)) fail(`ambience.ts REACT «${eid}» sin síntesis en EVENTS`); usedEv.add(eid); }
ok(`PROP_EVENTS y reacciones: claves y sucesos de respuesta con síntesis existente`);

// --- cajas fijas de ambScene (ambdefs.ts:212, 220-227): min<max y volumen > 0 ---
for (const [name, b] of [["HALL", "const HALL"], ["ROOM", "const ROOM"]]) {
  const seg = defs.match(new RegExp(`${name.replace("HALL", "HALL").replace("ROOM", "ROOM")} = \\{([^}]*)\\}`))?.[1] ?? between(defs, b, "}").replace(/^.*= \{/, "");
  const v = Object.fromEntries([...seg.matchAll(/(\w+): (-?[\d.]+)/g)].map((m) => [m[1], Number(m[2])]));
  if (!(v.x0 < v.x1 && v.z0 < v.z1)) fail(`caja ${name}: min≥max en algún eje (${JSON.stringify(v)})`);
  else ok(`caja ${name}: suelo ${(v.x1 - v.x0)}×${(v.z1 - v.z0)} m (válida)`);
}
const ambSceneBlock = between(defs, "export function ambScene", null);
for (const m of ambSceneBlock.matchAll(/mk\((?:c\.night \? "(\w+)" : "(\w+)"|"(\w+)"), "\w+", ([\d.]+), ([\d.]+), ([\d.]+)/g)) {
  const id = m[1] ?? m[2] ?? m[3], [w, d, h] = m.slice(4).map(Number);
  if (!(w > 0 && d > 0 && h > 0) || !(w * d * h > 0)) fail(`ambScene zona ${id}: espacio ${w}×${d}×${h} inválido (volumen 0)`);
}
ok(`espacios fijos de ambScene con dimensiones numéricas: volumen > 0 en todos`);

// --- consumidores: toda zona alcanzable desde ambScene; ningún literal pide zona inexistente ---
const raidThemeIds = [...between(raidgen, "export const RAID_THEMES", "];").matchAll(/\{ id: "([^"]+)"/g)].map((m) => m[1]);
const fallback = defs.match(/\(theme in AMBIENCES \? \(theme as AmbId\) : "(\w+)"\)/)?.[1];
const literalIds = new Set([...ambSceneBlock.matchAll(/mk\((?:c\.night \? "(\w+)" : "(\w+)"|"(\w+)")/g)].flatMap((m) => m.slice(1).filter(Boolean)));
for (const id of literalIds) if (!segs[id]) fail(`ambScene pide la zona «${id}» que no existe en AMBIENCES`);
const reachable = new Set([...literalIds, ...raidThemeIds.filter((t) => segs[t]), fallback].filter(Boolean));
for (const id of zoneIds) if (!reachable.has(id)) fail(`zona «${id}» definida sin consumidor: ambScene nunca la devuelve (muerta)`);
ok(`consumidores: ambScene alcanza las ${zoneIds.length} zonas (literales [${[...literalIds].join(", ")}] + temas de incursión + defecto «${fallback}»)`);
if (!segs[fallback]) fail(`defecto de ambOfTheme «${fallback}» no existe en AMBIENCES`);

// --- síntesis muerta (informativo: la biblioteca puede guardar piezas para otros usos) ---
const deadTex = [...texKeys].filter((t) => !usedTex.has(t));
const deadEv = [...evKeys].filter((e) => !usedEv.has(e));
if (deadTex.length) warn(`texturas sintetizadas sin uso en ninguna zona: [${deadTex.join(", ")}]`);
if (deadEv.length) warn(`sucesos sintetizados sin uso en zonas/estilos/reacciones: [${deadEv.join(", ")}]`);
if (!deadTex.length && !deadEv.length) ok(`sin síntesis muerta: las ${texKeys.size} texturas y los ${evKeys.size} sucesos se usan`);

console.log(fails ? `\nRESULTADO: ${fails} FAIL` : "\nRESULTADO: sin FAIL");
process.exit(fails ? 1 : 0);
