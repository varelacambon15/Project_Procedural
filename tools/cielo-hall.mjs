// cielo-hall (carril D): las declaraciones de cielo propias del hub (hubatmo + fondo/techo de
// world.ts) resuelven a datos válidos y tienen consumidor real. SKIES (sky.ts:128-141) es de los
// temas al aire libre: heredado de temas-completos, aquí solo resolución básica + consumidor.
// Node sin deps; parseo citado. Uso: node tools/cielo-hall.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const hub = read("src/game/hubatmo.ts"), hl = hub.split(/\r?\n/);
const world = read("src/game/world.ts"), wl = world.split(/\r?\n/);
const sky = read("src/game/sky.ts"), sl = sky.split(/\r?\n/);
const hard = { valores: [], zonas: [], coherencia: [], consumidor: [], heredado: [] };
const avisos = [];
const hexOk = (n) => Number.isInteger(n) && n >= 0 && n <= 0xffffff;
const atmoOf = (line) => {
  const f = line.match(/fog: \{ color: (0x[\da-f]+), near: ([\d.]+), far: ([\d.]+) \}/);
  const h = line.match(/hemi: \{ sky: (0x[\da-f]+), ground: (0x[\da-f]+), intensity: ([\d.]+) \}/);
  if (!f || !h) return null;
  return { fog: { color: +f[1], near: +f[2], far: +f[3] }, hemi: { sky: +h[1], ground: +h[2], intensity: +h[3] } };
};
function checkAtmo(a, where) {
  if (!hexOk(a.fog.color) || !hexOk(a.hemi.sky) || !hexOk(a.hemi.ground)) hard.valores.push(`${where}: color fuera de hex 0x000000-0xffffff (hubatmo.ts:5-10)`);
  if (!(a.fog.near > 0 && a.fog.far > a.fog.near)) hard.valores.push(`${where}: fog near=${a.fog.near} far=${a.fog.far} no válido (near<far)`);
  if (!(a.hemi.intensity > 0)) hard.valores.push(`${where}: intensity=${a.hemi.intensity} no positiva`);
}

// Declaraciones hubatmo: BASE (:21-24) = hall; range (:29-32); room (:33-36)
const zonesType = [...hl[2].match(/HubZone = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const declared = {
  hall: { day: atmoOf(hl[21]), night: atmoOf(hl[22]) },
  range: { day: atmoOf(hl[29]), night: atmoOf(hl[30]) },
  room: { day: atmoOf(hl[33]), night: atmoOf(hl[34]) },
};
if (!/hall: BASE/.test(hub)) hard.zonas.push("hall no referencia BASE (hubatmo.ts:28)");
for (const z of zonesType) for (const m of ["day", "night"]) {
  const a = declared[z]?.[m];
  if (!a) { hard.zonas.push(`${z}.${m}: sin declaración (hubatmo.ts:19-37)`); continue; }
  checkAtmo(a, `${z}.${m}`);
}
const gradingKeys = [...hub.slice(hub.indexOf("GRADING"), hub.indexOf("};", hub.indexOf("GRADING"))).matchAll(/^  (\w+):/gm)].map((x) => x[1]);
if (JSON.stringify([...gradingKeys].sort()) !== JSON.stringify([...zonesType].sort())) hard.zonas.push(`GRADING [${gradingKeys}] ≠ HubZone [${zonesType}] (hubatmo.ts:3,27)`);

// Coherencia con lo fijo de world.ts: hemisferio y niebla base de setNight (:982,1000) = BASE;
// fondo inicial de día (:946) = fondo de día de setNight (:999)
const wHemi = wl[981].match(/0x([\da-f]+) : 0x([\da-f]+)\); hemi\.groundColor\.set\(on \? 0x([\da-f]+) : 0x([\da-f]+)\); hemi\.intensity = on \? ([\d.]+) : ([\d.]+)/);
const wFog = wl[999].match(/new THREE\.Fog\(on \? 0x([\da-f]+) : 0x([\da-f]+), on \? ([\d.]+) : ([\d.]+), on \? ([\d.]+) : ([\d.]+)\)/);
const wBg = wl[998].match(/const bg = on \? 0x([\da-f]+) : 0x([\da-f]+)/);
const wBg0 = wl[945].match(/scene\.background = new THREE\.Color\((0x[\da-f]+)\)/);
if (!wHemi || !wFog || !wBg || !wBg0) hard.coherencia.push("literales base de world.ts ilegibles (:946,982,999-1000)");
else {
  const [ , nSky, dSky, nGnd, dGnd, nInt, dInt ] = wHemi.map((v, i) => i === 0 ? v : isNaN(+v) ? +("0x" + v) : +v);
  const bw = { day: declared.hall.day, night: declared.hall.night };
  if (!(bw.day.hemi.sky === dSky && bw.day.hemi.ground === dGnd && bw.day.hemi.intensity === dInt)) hard.coherencia.push("BASE day hemi ≠ world setNight día (hubatmo.ts:22 vs world.ts:982)");
  if (!(bw.night.hemi.sky === nSky && bw.night.hemi.ground === nGnd && bw.night.hemi.intensity === nInt)) hard.coherencia.push("BASE night hemi ≠ world setNight noche (hubatmo.ts:23 vs world.ts:982)");
  // wFog grupos: 1 nightColor,2 dayColor,3 nightNear,4 dayNear,5 nightFar,6 dayFar
  const fN = +(("0x" + wFog[1])), fD = +(("0x" + wFog[2]));
  if (!(bw.day.fog.color === fD && bw.day.fog.near === +wFog[4] && bw.day.fog.far === +wFog[6])) hard.coherencia.push("BASE day fog ≠ world setNight día (hubatmo.ts:22 vs world.ts:1000)");
  if (!(bw.night.fog.color === fN && bw.night.fog.near === +wFog[3] && bw.night.fog.far === +wFog[5])) hard.coherencia.push("BASE night fog ≠ world setNight noche (hubatmo.ts:23 vs world.ts:1000)");
  if (+wBg0[1] !== +("0x" + wBg[2])) hard.coherencia.push("fondo inicial world.ts:946 ≠ fondo de día setNight :999");
  for (const c of [+("0x" + wBg[1]), +("0x" + wBg[2])]) if (!hexOk(c)) hard.coherencia.push(`fondo base ${c} fuera de hex`);
}
if (!/skyOwner\.on\) \{ applyAtmo\(atmoZone\); return; \}/.test(world) || !/!skyOwner\.on && scene\.fog/.test(world)) hard.coherencia.push("respaldo skyOwner (no tocar fondo/niebla con cielo de partida) no citado en world.ts:970,998");

// Techos físicos del hub: hall (world.ts:187-190) y sala de mando (:902-904)
for (const [name, line] of [["hall", wl[186]], ["room", wl[901]]]) {
  const m = line.match(/color: (0x[\da-f]+), roughness: ([\d.]+)/);
  if (!m) { hard.valores.push(`techo ${name}: material ilegible (world.ts)`); continue; }
  if (!hexOk(+m[1])) hard.valores.push(`techo ${name}: color ${m[1]} fuera de hex`);
  if (!(+m[2] > 0 && +m[2] <= 1)) hard.valores.push(`techo ${name}: roughness=${m[2]} fuera de (0,1]`);
}
if (!/tagPbr\(ceilMat, "techo"/.test(world) || !/tagPbr\(ceilMatArena, "techo"/.test(world)) hard.coherencia.push("techo sin tagPbr techo (world.ts:189,903)");

// SKIES heredado (temas-completos): solo resolución básica + consumidor. Requisitos de SkyLook (:7-19).
const skyKeys = [...sky.slice(sky.indexOf("export const SKIES"), sky.indexOf("};", sky.indexOf("export const SKIES"))).matchAll(/^  (\w+): \{/gm)].map((x) => x[1]);
if (new Set(skyKeys).size !== skyKeys.length || skyKeys.length !== 4) hard.heredado.push(`SKIES [${skyKeys}] no son 4 únicos (sky.ts:128)`);
for (const hex of sky.slice(sky.indexOf("export const SKIES")).matchAll(/0x[\da-f]+/g)) if (!hexOk(+hex[0])) hard.heredado.push(`SKIES: ${hex[0]} fuera de hex`);
for (const [name, re] of [["cover", /cover: ([\d.]+)/g], ["stars", /stars: ([\d.]+)/g], ["lit", /lit: ([\d.]+)/g], ["glow", /glow: ([\d.]+)/g]]) {
  const seg = sky.slice(sky.indexOf("export const SKIES"));
  for (const m of seg.matchAll(re)) { const v = +m[1]; if (!(v >= 0 && v <= 1)) hard.heredado.push(`SKIES ${name}=${v} fuera de 0..1 (sky.ts:11-14)`); }
}
for (const k of ["top:", "mid:", "haze:", "far:", "below:"]) if (!sky.includes(k)) hard.heredado.push(`SKIES sin ${k} de SkyLook (sky.ts:8-16)`);

// Consumidor real en src/** (barrido completo)
const corpus = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts")) corpus.push(read(p)); } };
walk("src");
const allSrc = corpus.join("\n");
for (const needle of ["hubAtmosphere(zone, night)", "hubZone(__p)", "scene.add(ceil)", "scene.add(roomCeil)", "new Sky(this.scene, kit.sky", "new Sky(sc, SKIES.hunt)"])
  if (!allSrc.includes(needle)) hard.consumidor.push(`sin consumidor citado: ${needle}`);

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`zonas [${zonesType.join(",")}]; GRADING day/night por zona; techos hall/room; SKIES [${skyKeys.join(",")}] heredado`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
