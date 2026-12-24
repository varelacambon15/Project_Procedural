// luces-hall (carril D): el alumbrado declarado del hall existe una vez, dentro de su caja y en su nº.
// Node sin deps; parseo citado de world/luminaires/lummesh. Las funciones puras y LumBatch se
// ejercitan con construcción real en tests/luces-hall.test.ts (dicho: aquí parseo, allí reales).
// Heredado sin recontar: nightcity-sana ya midió los 23 spots de neón/sodio y las 8 keyLights
// de nightcity.ts; aquí solo el sistema de luces del juego (PointLight + pintadas del hall).
// Uso: node tools/luces-hall.mjs   (exit 1 si hay violaciones)
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const world = read("src/game/world.ts"), wl = world.split(/\r?\n/);
const lum = read("src/game/luminaires.ts"), ll = lum.split(/\r?\n/);
const mesh = read("src/game/lummesh.ts"), ml = mesh.split(/\r?\n/);
const hard = { ids: [], cotas: [], campos: [], total: [], duplicados: [], declaraciones: [] };
const avisos = [];

// Caja del hall declarada: world.ts:83-85 (z en [0,BACKworld], W=48, H=7.5; muros en x=+-W/2)
const mDim = wl[84].match(/const W = ([\d.]+), FRONT = (-?[\d.]+), BACK = ([\d.]+), H = ([\d.]+), RF = BACK \+ ([\d.]+)/);
const W = +mDim[1], FRONT = +mDim[2], BACKW = +mDim[3], H = +mDim[4], RF = BACKW + +mDim[5];
const RH = +wl[862].match(/RH = ([\d.]+)/)[1]; // world.ts:863 sala de oleadas

// --- Luces reales: 8 PointLight declaradas (world.ts:938,943) ---
if (!wl[937].includes("8 luces en total")) hard.total.push("sin el total declarado de 8 luces (world.ts:938)");
const mPL = wl[942].match(/new THREE\.PointLight\(WARM, ([\d.]+), ([\d.]+), ([\d.]+)\)/);
if (!mPL) hard.campos.push("PointLight sin intensidad/distancia/decaimiento (world.ts:943)");
else if (!(+mPL[1] > 0 && +mPL[2] > 0 && +mPL[3] > 0)) hard.campos.push(`PointLight con campo no positivo (${mPL[1]},${mPL[2]},${mPL[3]})`);
const lampLine = wl[938];
const fixed = [...lampLine.matchAll(/\[(-?\d+),\s*(-?\d+),\s*(H|RH)\]/g)].map((x) => ({ x: +x[1], z: +x[2], y: x[3] === "H" ? H : RH }));
const rzs = [-8, -30, -52, -72].map((rz) => ({ x: 0, z: RF - rz, y: H })); // rangePt world.ts:87,939
const lamps = [...fixed.slice(0, 2), ...rzs, ...fixed.slice(2)].map((e) => ({ ...e, ly: e.y - 0.8 })); // luz en y-0.8 (943)
if (lamps.length !== 8) hard.total.push(`luces reales: ${lamps.length} (declaradas 8 en world.ts:938)`);
{
  const seen = new Set();
  for (const l of lamps) { const k = `${l.x},${l.ly.toFixed(2)},${l.z}`; if (seen.has(k)) hard.duplicados.push(`PointLight duplicada en ${k}`); seen.add(k); }
}
const hallLamps = lamps.filter((l) => Math.abs(l.x) <= W / 2 && l.z >= 0 && l.z <= BACKW && l.ly <= H);
if (hallLamps.length !== 2) hard.cotas.push(`luces reales dentro de la caja del hall: ${hallLamps.length} (esperadas las 2 de world.ts:939)`);

// --- Pintadas del hall: hueLamp (world.ts:526-532) + barras de las 2 lámparas del hall (942) ---
const SIGN_Y = +wl[514].match(/SIGN_Y = ([\d.]+)/)[1]; // 515
if (!wl[527].includes('hallLum.put("tubes"')) hard.campos.push("hueLamp sin put(tubes) (world.ts:528)");
const painted = [];
for (const mm of world.matchAll(/hueLamp\((-?[\d.]+),\s*(-?[\d.]+),\s*(true|false)\)/g)) {
  const alongX = mm[3] === "true";
  painted.push({ kind: "tubes", x: +mm[1], y: SIGN_Y + 0.75, z: +mm[2], yaw: alongX ? Math.PI / 2 : 0, half: 1.05 / 2, wide: 0.46 }); // luminaires.ts:52-57
}
for (const l of hallLamps) painted.push({ kind: "bar", x: l.x, y: l.y, z: l.z, yaw: 0, half: 2.4 / 2, wide: 0.45 }); // world.ts:942, luminaires.ts:78
for (const p of painted) {
  const alongZ = Math.abs(Math.sin(p.yaw)) > 0.5;
  const ex = alongZ ? p.wide / 2 : p.half, ez = alongZ ? p.half : p.wide / 2;
  if (Math.abs(p.x) - ex < -W / 2 || Math.abs(p.x) + ex > W / 2 || p.z - ez < 0 || p.z + ez > BACKW || p.y < 0 || p.y > H)
    hard.cotas.push(`${p.kind} en (${p.x},${p.y},${p.z}) asoma de la caja del hall x[±${W / 2}] z[0,${BACKW}] y[0,${H}] (world.ts:83-85)`);
}
{
  const seen = new Set();
  for (const p of painted) { const k = `${p.kind}@${p.x},${p.y},${p.z},yaw${p.yaw}`; if (seen.has(k)) hard.duplicados.push(`pintada duplicada exacta: ${k} (duplicaría render en hallLum)`); seen.add(k); }
}

// --- Declaraciones de luminaires/lummesh: tipos, fixture completo, estilos, salas uOn ---
const kinds = [...ll[10].matchAll(/"([a-z]+)"/g)].map((x) => x[1]); // luminaires.ts:11
if (kinds.length !== 17 || new Set(kinds).size !== 17) hard.declaraciones.push(`LumKind: ${kinds.length} tipos, ${new Set(kinds).size} únicos (luminaires.ts:11)`);
const covered = new Set([...lum.matchAll(/kind === "([a-z]+)"/g)].map((x) => x[1]));
const uncovered = kinds.filter((k) => !covered.has(k));
if (!(uncovered.length === 1 && uncovered[0] === "box")) hard.declaraciones.push(`fixture() sin rama para: ${uncovered.join(",") || "ninguno"} (esperado solo box por caída final, luminaires.ts:132-135)`);
for (const [i, l] of ll.entries()) if (l.includes("return { parts, lens, halos")) for (const f of ["src:", "half:", "reach:", "wide:"]) if (!l.includes(f)) hard.declaraciones.push(`return de fixture en luminaires.ts:${i + 1} sin ${f}`);
if (!/export interface PutOpt \{ tint: number/.test(mesh)) hard.campos.push("PutOpt sin tint obligatorio (lummesh.ts:134)");
const uOnLen = +ml[140].match(/Float32Array\((\d+)\)/)[1]; // 141
if (uOnLen !== 16) hard.declaraciones.push(`uOn de ${uOnLen} salas (declarado 16 en lummesh.ts:51,141)`);
for (const n of [150, 173, 207]) if (!ml[n - 1].includes("Math.min(15")) hard.declaraciones.push(`sin clamp de sala a 15 en lummesh.ts:${n}`);
const modes = [...ml[195].matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
if (modes.join(",") !== "lens,paint,halo") hard.ids.push(`mallas del lote [${modes}] (lummesh.ts:196-200: tres nombres lum_<modo>, uno por modo)`);
const styleLines = ll.slice(140, 150);
if (styleLines.length !== 10) hard.declaraciones.push(`LUM_STYLE: ${styleLines.length} entradas (10 temas, luminaires.ts:140-151)`);
for (const [i, l] of styleLines.entries()) {
  const at = `LUM_STYLE luminaires.ts:${141 + i}`;
  for (const f of ["ceil:", "hall:", "wall:", "L:", "per:", "drop:", "k:", "power:", "dead:", "flick:", "beacon:", "tint:"]) if (!l.includes(f)) hard.declaraciones.push(`${at} sin ${f} (interfaz 139)`);
  for (const f of ["ceil", "hall", "wall"]) { const v = l.match(new RegExp(`${f}:\\s*"([a-z]+)"`))?.[1]; if (!kinds.includes(v)) hard.declaraciones.push(`${at} ${f}=${v} fuera de LumKind`); }
  const num = (f) => +l.match(new RegExp(`${f}:\\s*([\\d.]+)`))?.[1];
  if (!(num("L") > 0 && num("k") > 0 && num("power") > 0 && num("drop") >= 0)) hard.declaraciones.push(`${at} con L/k/power/drop no válido`);
  const dead = num("dead"), flick = num("flick");
  if (!(dead >= 0 && flick >= 0 && dead + flick < 1)) hard.declaraciones.push(`${at} dead+flick=${dead}+${flick} no deja hueco a "on" (stateOf luminaires.ts:163)`);
  if (!/beacon:\s*"(red|amber)"/.test(l)) hard.declaraciones.push(`${at} beacon fuera de red|amber`);
}

// --- Aviso fuera del hall: filas de tubos del campo (día) tras el muro del fondo ---
{
  let fuera = 0, filas = 0;
  for (let z = 0; z > FRONT; z -= 8) { filas++; if (z - 4 < FRONT - 1) fuera += 5; } // techo 349 llega a FRONT-1; muro 345 en FRONT
  if (fuera) avisos.push(`${fuera} tubos de día del campo en z=-84, tras el muro/­techo (world.ts:345,349,350-352): fuera de la caja del hall, petición a world.ts`);
}

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`luces reales: ${lamps.length} (hall ${hallLamps.length}, campo 4, oleadas 2); pintadas del hall: ${painted.length} (5 hue + 2 barras)`);
console.log(`declaraciones: ${kinds.length} kinds, estilos ${styleLines.length}, uOn ${uOnLen} salas, mallas [${modes.join(",")}]`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
