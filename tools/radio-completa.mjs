// radio-completa (★ radio, carril D): mide la radio de escuadra de `radio.ts` contra el disco.
// `radio.ts` no declara estaciones de música: declara 4 voces y 13 situaciones (líneas 5-9) y carga
// su manifiesto `assets/sonidos/voces/indice.json` (fetch `./sonidos/voces/indice.json`, radio.ts:43).
// Como VOICES/SITUATIONS no se exportan, aquí se parsean de la fuente (parseo citado, sin DOM).
// Uso: node tools/radio-completa.mjs   → exit 1 si hay FAIL (faltan ficheros, duplicados, inválidos).
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = readFileSync(join(root, "src/game/radio.ts"), "utf8");
const voices = (src.match(/const VOICES = \[([^\]]*)\]/s)?.[1].match(/"([^"]+)"/g) ?? []).map((s) => s.slice(1, -1));
const situations = (src.match(/new Set\(\[([\s\S]*?)\]\)/)?.[1].match(/"([^"]+)"/g) ?? []).map((s) => s.slice(1, -1));
const dir = join(root, "assets/sonidos/voces");
const indice = join(dir, "indice.json");

let fails = 0;
const fail = (m) => { fails++; console.log(`FAIL ${m}`); };
const warn = (m) => console.log(`WARN ${m}`);

if (!voices.length || !situations.length) fail(`no se parsean VOICES/SITUATIONS de radio.ts (voces=${voices.length}, situaciones=${situations.length})`);
if (!existsSync(indice)) fail(`no existe el manifiesto ${indice}`);
const raw = existsSync(indice) ? JSON.parse(readFileSync(indice, "utf8")) : [];
if (!Array.isArray(raw)) fail("el manifiesto no es un array");
console.log(`radio.ts declara ${voices.length} voces × ${situations.length} situaciones; manifiesto con ${raw.length} líneas`);

const keyOf = (v, s, n) => `${v}|${s}|${n}`;
const seenKey = new Map(), seenFile = new Map();
const byCombo = new Map(voices.flatMap((v) => situations.map((s) => [`${v}|${s}`, 0])));
let minDur = Infinity, maxDur = 0, checked = 0;

function wavSeconds(file) {
  const buf = readFileSync(file);
  if (buf.length < 44 || buf.toString("ascii", 0, 4) !== "RIFF" || buf.toString("ascii", 8, 12) !== "WAVE") return 0;
  let fmt = null, data = 0;
  for (let off = 12; off + 8 <= buf.length;) {
    const id = buf.toString("ascii", off, off + 4), size = buf.readUInt32LE(off + 4);
    if (id === "fmt ") fmt = { ch: buf.readUInt16LE(off + 10), rate: buf.readUInt32LE(off + 12), bits: buf.readUInt16LE(off + 22) };
    if (id === "data") data = size;
    off += 8 + size + (size % 2);
  }
  if (!fmt || !fmt.rate || !fmt.ch || !fmt.bits || !data) return 0;
  return data / (fmt.rate * fmt.ch * (fmt.bits / 8));
}

for (const [i, e] of raw.entries()) {
  const at = `manifiesto[${i}]`;
  if (!e || typeof e !== "object") { fail(`${at}: entrada no objeto`); continue; }
  if (!voices.includes(e.voz)) fail(`${at}: voz «${e.voz}» no está en VOICES de radio.ts`);
  if (!situations.includes(e.situacion)) fail(`${at}: situación «${e.situacion}» no está en SITUATIONS de radio.ts`);
  if (!Number.isInteger(e.n) || e.n <= 0) fail(`${at}: n=${e.n} no es entero > 0`);
  if (typeof e.archivo !== "string" || !e.archivo) { fail(`${at}: archivo vacío`); continue; }
  const k = keyOf(e.voz, e.situacion, e.n);
  if (seenKey.has(k)) fail(`${at}: clave duplicada ${k} (ya en [${seenKey.get(k)}])`);
  seenKey.set(k, i);
  if (seenFile.has(e.archivo)) fail(`${at}: archivo repetido «${e.archivo}» (ya en [${seenFile.get(e.archivo)}])`);
  seenFile.set(e.archivo, i);
  const combo = `${e.voz}|${e.situacion}`;
  if (byCombo.has(combo)) byCombo.set(combo, byCombo.get(combo) + 1);
  const file = join(dir, e.archivo);
  if (!existsSync(file)) { fail(`${at}: NO existe en disco assets/sonidos/voces/${e.archivo}`); continue; }
  const size = statSync(file).size;
  if (size <= 0) { fail(`${at}: ${e.archivo} tiene tamaño 0`); continue; }
  const dur = wavSeconds(file);
  if (!(dur > 0)) fail(`${at}: ${e.archivo} sin duración WAV válida (cabecera rota o datos=0)`);
  else {
    minDur = Math.min(minDur, dur); maxDur = Math.max(maxDur, dur); checked++;
    if (typeof e.duracion_s === "number") {
      if (!(e.duracion_s > 0)) fail(`${at}: duracion_s=${e.duracion_s} no es > 0`);
      else if (Math.abs(e.duracion_s - dur) > 0.2) fail(`${at}: duracion_s declarada ${e.duracion_s} ≠ cabecera WAV ${dur.toFixed(2)} s (${e.archivo})`);
    }
  }
}

console.log("\nCobertura voz × situación (líneas; 0 = hueco sin frases):");
for (const v of voices) console.log(`  ${v}: ` + situations.map((s) => `${s}=${byCombo.get(`${v}|${s}`) ?? 0}`).join(" "));
const empty = [...byCombo.entries()].filter(([, n]) => n === 0);
if (empty.length) warn(`${empty.length} combinaciones voz×situación vacías: ${empty.map(([k]) => k).join(", ")} (say() devuelve false ahí: no se promete cobertura completa)`);

const walk = (d, pre) => readdirSync(d, { withFileTypes: true }).flatMap((x) => x.isDirectory() ? walk(join(d, x.name), `${pre}${x.name}/`) : [`${pre}${x.name}`]);
const onDisk = walk(dir, "").filter((f) => f.toLowerCase().endsWith(".wav"));
const orphans = onDisk.filter((f) => !seenFile.has(f));
if (orphans.length) warn(`${orphans.length} WAV en disco no referenciados por el manifiesto: ${orphans.slice(0, 5).join(", ")}${orphans.length > 5 ? "…" : ""}`);
console.log(`\nWAV comprobados: ${checked}/${seenFile.size} referenciados existen con tamaño>0 y duración>0 (min ${minDur === Infinity ? "—" : minDur.toFixed(2)} s, max ${maxDur.toFixed(2)} s); en disco: ${onDisk.length} WAV`);
console.log(fails ? `\nRESULTADO: ${fails} FAIL` : "\nRESULTADO: sin FAIL");
process.exit(fails ? 1 : 0);
