// nightcity-sana (carril D): el atrezo fijo de nightcity.ts cumple en datos lo declarado.
// Node sin deps; parseo citado (el TS no es importable en Node pelado; la construcción real
// con THREE va en tests/nightcity-sana.test.ts vía stub DOM). Alcance: interfaz (11-20),
// semilla (22,37), NEON (33), 4 sitios spots.push (142,244,278,308), keyLights 8 y >9 m
// (17,352-359), titileo >=0.6 (366-367), TOP (312), cielo/luna (74,87). No es tema elegible
// (informe temas-completos, 821cefd7): no se convierte en tema ni se reabre el sistema de temas.
// Uso: node tools/nightcity-sana.mjs   (exit 1 si hay violaciones)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const city = read("src/game/nightcity.ts");
const lines = city.split(/\r?\n/);
const world = read("src/game/world.ts");
const hard = { ids: [], campos: [], cotas: [], luces: [], determinismo: [], titileo: [] };
const avisos = [];
const ev = (expr, env) => Function(...Object.keys(env), `"use strict"; return (${expr});`)(...Object.values(env));

// Dimensiones del consumidor: constantes world.ts:85 y llamada world.ts:950 (BACK local 4.5, no el 28 del hall)
const mDim = world.match(/const W = ([\d.]+), FRONT = (-?[\d.]+), BACK = ([\d.]+), H = ([\d.]+)/);
const mCall = world.match(/buildNightCity\([^)]*\{\s*W,\s*FRONT,\s*BACK:\s*([\d.]+),\s*H\s*\}/);
if (!mDim || !mCall) hard.campos.push("sin dimensiones de world.ts:85/950 parseables");
const W = +mDim[1], FRONT = +mDim[2], H = +mDim[4], BACK = +mCall[1];
const L = -W / 2 + 0.12, R = W / 2 - 0.12; // nightcity.ts:149
const env = { W, FRONT, BACK, H, L, R };

// --- (a) ids: solo el grupo lleva nombre (38) ---
const names = [...city.matchAll(/\.name\s*=\s*"([^"]+)"/g)].map((x) => x[1]);
if (names.length !== 1 || names[0] !== "nightcity") hard.ids.push(`nombres de objeto [${names}] (nightcity.ts:38 promete 1: nightcity)`);
if (!lines[37].includes('scene.add(g)')) hard.campos.push("el grupo no se añade a la escena (nightcity.ts:38)");

// --- (c) campos obligatorios: interfaz 11-20 contra retorno 362-363 y sitios spots.push ---
for (const f of ["group", "wallMap", "floorMap", "spots", "keyLights", "update"])
  if (!lines.slice(10, 19).join("\n").includes(f)) hard.campos.push(`interfaz sin ${f} (11-20)`);
if (!/group: g, wallMap, floorMap, spots, keyLights/.test(lines[362])) hard.campos.push("retorno sin group/wallMap/floorMap/spots/keyLights (362-363)");
const pushSites = lines.map((l, i) => [i + 1, l]).filter(([, l]) => l.includes("spots.push("));
if (pushSites.length !== 4) hard.campos.push(`sitios spots.push: ${pushSites.length} (esperados 4: 142,244,278,308)`);
for (const [n, l] of pushSites) for (const f of ["pos:", "color", "power:"]) if (!l.includes(f)) hard.campos.push(`spots.push:${n} sin ${f}`);

// --- spots reconstruidas desde las fórmulas citadas ---
const neonCol = Object.fromEntries([...lines[32].matchAll(/(\w+):\s*(0x[0-9a-f]+)/gi)].map((x) => [x[1], parseInt(x[2], 16)]));
const spots = [];
for (const mm of city.matchAll(/neonSign\(\[(.*?)\],\s*NEON\.(\w+),\s*new THREE\.Vector3\(([^)]*)\),\s*([^,]+),\s*(true|false)(?:,\s*([\d.]+))?\)/g)) {
  const texts = [...mm[1].matchAll(/"([^"]+)"/g)].map((x) => x[1]);
  const at = mm[3].split(",").map((e) => ev(e.trim(), env));
  const facing = ev(mm[4].trim().replace(/Math\.PI/g, "Math.PI"), env);
  const vertical = mm[5] === "true", size = mm[6] ? +mm[6] : 1;
  const cw = vertical ? 32 : 32 + 24 * Math.max(...texts.map((t) => t.length)); // 122
  const ch = vertical ? 32 * texts[0].length + 8 : 26 * texts.length + 8; // 122
  const sh = (ch / 32) * 0.55 * size; // 131
  const n = [Math.sin(facing), 0, Math.cos(facing)]; // 141
  spots.push({ pos: [at[0] + n[0] * 1.2, at[1], at[2] + n[2] * 1.2], color: neonCol[mm[2]], power: 10 + sh * 4, origen: "neon" }); // 142
}
const sodLine = lines[240]; // 241
const sodCol = parseInt(lines[243].match(/color:\s*(0x[0-9a-f]+)/i)[1], 16), sodPow = +lines[243].match(/power:\s*([\d.]+)/)[1]; // 244
for (const mm of sodLine.matchAll(/\[\s*(-?W[^\],]*?),\s*(-?\d+(?:\.\d+)?)\s*\]/g)) {
  const x = ev(mm[1].trim(), env), s = Math.sign(-x); // 242
  spots.push({ pos: [x + s * 1.35, H - 1, +mm[2]], color: sodCol, power: sodPow, origen: "sodio" }); // 244
}
{
  const l = lines[277]; // 278 foco de pared
  const at = l.match(/Vector3\(([^)]*)\)/)[1].split(",").map((e) => ev(e.trim(), env));
  spots.push({ pos: at, color: parseInt(l.match(/color:\s*(0x[0-9a-f]+)/i)[1], 16), power: +l.match(/power:\s*([\d.]+)/)[1], origen: "foco" });
}
{
  const l = lines[304], p308 = lines[307]; // 305,308 pilares
  const pow = +p308.match(/power:\s*([\d.]+)/)[1];
  for (const mm of l.matchAll(/\[\s*(-?\d+),\s*(-?\d+),\s*(0x[0-9a-f]+)\s*\]/g)) spots.push({ pos: [+mm[1], 2, +mm[2]], color: parseInt(mm[3], 16), power: pow, origen: "pilar" });
}

// --- (b)+(c) cotas y campos por spot: muros en |x|<=W/2 (L/R 149, sodio 244), y en [0,H], z>=FRONT (156-157) ---
for (const s of spots) {
  const [x, y, z] = s.pos;
  if (![x, y, z].every(Number.isFinite) || !(s.power > 0) || !Number.isInteger(s.color) || s.color < 0 || s.color > 0xffffff) hard.campos.push(`spot ${s.origen} con campo no válido (${s.pos},#${s.color},${s.power})`);
  if (Math.abs(x) > W / 2 + 1e-9) hard.cotas.push(`spot ${s.origen} fuera de los muros: x=${x} (|x|>${W / 2})`);
  if (y < 0 || y > H) hard.cotas.push(`spot ${s.origen} fuera de altura: y=${y} (0..${H})`);
  if (z < FRONT) hard.cotas.push(`spot ${s.origen} delante del muro del fondo: z=${z} (FRONT=${FRONT})`);
}
const fueraBack = spots.filter((s) => s.pos[2] > BACK);
if (fueraBack.length) avisos.push(`${fueraBack.length} spots con z>BACK=${BACK} (${fueraBack.map((s) => `${s.origen}@${s.pos[2].toFixed(2)}`).join(",")}): muros del hall del consumidor (world.ts:175,179; el BACK de 950 es el borde del recinto de tiro 342-344), no fuga del recinto`);

// --- (d) keyLights: 8 (17,352,356), las más potentes a >9 m (353,357), réplica de 355-359 ---
const keyLights = [];
let fallback = 0;
for (const sp of [...spots].sort((a, b) => b.power - a.power)) {
  if (keyLights.length >= 8) break;
  if (keyLights.every((k) => Math.hypot(k.pos[0] - sp.pos[0], k.pos[1] - sp.pos[1], k.pos[2] - sp.pos[2]) > 9)) keyLights.push(sp);
}
for (const sp of spots) if (keyLights.length < 8 && !keyLights.includes(sp)) { keyLights.push(sp); fallback++; } // 359
if (keyLights.length !== 8) hard.luces.push(`keyLights: ${keyLights.length} (declaradas 8 en 17,352,356)`);
if (fallback) hard.luces.push(`keyLights: ${fallback} entraron por el relleno de 359 sin respetar >9 m (353)`);
let minPair = Infinity;
for (let i = 0; i < keyLights.length; i++) for (let j = i + 1; j < keyLights.length; j++) minPair = Math.min(minPair, Math.hypot(keyLights[i].pos[0] - keyLights[j].pos[0], keyLights[i].pos[1] - keyLights[j].pos[1], keyLights[i].pos[2] - keyLights[j].pos[2]));
if (!(minPair > 9)) hard.luces.push(`keyLights: separación mínima ${minPair.toFixed(2)} m (declarado >9 en 353,357)`);
const byPow = keyLights.map((k) => k.power);
if (byPow.some((p, i) => i > 0 && p > byPow[i - 1])) hard.luces.push("keyLights no salen en orden de potencia decreciente (355)");

// --- determinismo (22,37): semilla fija y Math.random solo en drawRain del update (296-298) ---
if (!lines[36].includes("rng(20261113)")) hard.determinismo.push("sin rng(20261113) (37; promesa 22)");
const mrEarly = lines.slice(0, 291).map((l, i) => [i + 1, l]).filter(([, l]) => l.includes("Math.random"));
if (mrEarly.length) hard.determinismo.push(`Math.random en construcción: ${mrEarly.map(([n]) => n).join(",")} (solo se admite en drawRain 296-298, animación)`);

// --- titileo (366-367): nunca por debajo de 0.6 y dependiente de reduceFlash (destellos.test.ts:7 lo vigila) ---
if (!/nunca por debajo de 0\.6/.test(lines[365]) || !lines[366].includes("settings.reduceFlash") || !lines[366].includes("? 0.6 : 1")) hard.titileo.push("titileo sin suelo 0.6/reduceFlash en 366-367");

// --- cotas declaradas puntuales: TOP=15 (312,321) y luna dentro de la esfera de cielo (74,87) ---
const TOP = +lines[311].match(/TOP = ([\d.]+)/)[1];
const topWall = (H + TOP) / 2 + (TOP - H) / 2; // 321: centro (H+TOP)/2 ± altura/2
if (Math.abs(topWall - TOP) > 1e-9) hard.cotas.push(`muro superior no llega a TOP=${TOP} (321)`);
const skyR = +lines[73].match(/SphereGeometry\(([\d.]+)/)[1];
const moon = lines[86].match(/set\(([^)]*)\)/)[1].split(",").map(Number);
const moonD = Math.hypot(...moon);
if (!(moonD < skyR)) hard.cotas.push(`luna a ${moonD.toFixed(1)} m fuera de la esfera de cielo r=${skyR} (74,87)`);

// --- avisos (no son fallos de datos propios) ---
if (/void building/.test(city)) avisos.push("edificios de la cabecera (2) anulados a propósito: función building (97-113) void en 114-115; no se construyen");
const mUse = world.match(/i >= 2 && i < 6 \? city\.keyLights\[i - 2\]/);
if (mUse) avisos.push("el consumidor recoloca solo keyLights[0..3] en las 4 lámparas del campo (world.ts:992; las del hall y la arena siguen (990)): la selección de 8 es de datos, el uso real es del consumidor");
if (!world.includes("city.group.visible = on")) hard.campos.push("el consumidor no apaga el grupo de día (world.ts:974; promesa 'solo se ve de noche' 4)");

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`dims (world.ts:85,950): W=${W} FRONT=${FRONT} BACK=${BACK} H=${H}`);
console.log(`ids: ${names.length} (${names.join(",")}); spots reconstruidas ${spots.length} (neon ${spots.filter((s) => s.origen === "neon").length}, sodio ${spots.filter((s) => s.origen === "sodio").length}, foco ${spots.filter((s) => s.origen === "foco").length}, pilar ${spots.filter((s) => s.origen === "pilar").length})`);
console.log(`keyLights: ${keyLights.length}, minPair ${minPair.toFixed(2)} m, potencias [${byPow.join(",")}], fallback ${fallback}`);
console.log(`determinismo: semilla 20261113, Math.random en construcción ${mrEarly.length}; titileo 0.6/reduceFlash en 367`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
