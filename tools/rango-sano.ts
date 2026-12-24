// rango-sano (carril D): el campo de tiro cumple en puro lo que declara.
// Real importado: rangeprops.ts (puro, sin imports) — targetScore, TARGETS, TARGET, TAPE, layout.
// El papel de rangekit.ts no es importable desde Node directo (sus imports internos van sin
// extensión: `../i18n` da ERR_MODULE_NOT_FOUND; probado): aquí se mide con parseo citado de sus
// invariantes y se ejercita de verdad en tests/rango-sano.test.ts con stub DOM (como en temas).
// Uso: node tools/rango-sano.ts [intentos=2000] [semilla=1]  (exit 1 si hay violaciones)
import { readFileSync } from "node:fs";
import { RANGE_DIST, RANGE_LANES, RAIL, TAPE, TAPE_NUMBERS, TARGET, TARGETS, TRAP, targetScore } from "../src/game/rangeprops.ts";

const N = Number(process.argv[2] ?? 2000), SEED = Number(process.argv[3] ?? 1);
function mulberry32(a: number) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED);
let fails = 0;
const bad = (m: string) => { fails++; console.log(`VIOLACION ${m}`); };
const kit = readFileSync(new URL("../src/game/rangekit.ts", import.meta.url), "utf8");

// Oraculo de puntuacion desde lo dibujado en la silueta (rangekit.ts:62-64):
// anillos [fraccion, puntos] con radio horizontal r*400 px sobre lienzo 248x400 y papel TARGET.w x TARGET.h
// => metros = r*400*TARGET.w/248 = r*1,0; vertical = r/0,82 (la elipse dibuja r*400/0,82 px).
const ringM = [...kit.matchAll(/\[([\d.]+), (\d)\]/g)].filter((m) => Number(m[2]) >= 5).map((m) => ({ r: Number(m[1]) * 400 * TARGET.w / 248, pts: Number(m[2]) }));
const headM = kit.match(/ellipse\(124, 84, (\d+), (\d+),/)!;
const rx = Number(headM[1]) * TARGET.w / 248, ry = Number(headM[2]) * TARGET.h / 400;
const headInText = kit.match(/Math\.hypot\(l\.x \/ ([\d.]+), \(l\.y - \(0\.5 - 84 \/ 400\)\) \/ ([\d.]+)\)/)!;
if (Math.abs(rx - Number(headInText[1])) > 1e-9 || Math.abs(ry - Number(headInText[2])) > 1e-9)
  bad(`cabeza: la elipse dibujada (${rx}×${ry} m) no coincide con la formula de impacto (${headInText[1]}×${headInText[2]})`);
const oracle = (u: number, v: number) => { const r = Math.hypot(u, v * 0.82); if (r < 0.04) return 10; for (const g of [...ringM].sort((a, b) => a.r - b.r)) if (r < g.r) return g.pts; return 0; };
if (!kit.includes("ellipse(124, 236, 16, 19")) bad("sin elipse del 10 dibujada (16×19 px) en la silueta");
else if (Math.abs(16 * TARGET.w / 248 - 0.04) > 1e-9) bad("elipse del 10 no equivale a 0,04 m");

// --- A: 2000 disparos sobre el papel (puntos en el plano y fuera de el) ---
const ALLOWED = new Set([0, 5, 7, 8, 9, 10]);
let prevByRay = new Map<string, number>();
for (let i = 0; i < N; i++) {
  const u = (rnd() * 2 - 1) * 0.45, v = (rnd() * 2 - 1) * 0.65;
  const s = targetScore(u, v);
  if (!ALLOWED.has(s)) bad(`puntuacion fuera del conjunto declarado: ${s} en (${u.toFixed(3)},${v.toFixed(3)})`);
  const want = oracle(u, v);
  if (s !== want) bad(`puntuacion ${s} != oraculo dibujado ${want} en (${u.toFixed(3)},${v.toFixed(3)})`);
  // monotonia por radio a lo largo del mismo rayo: nunca sube al alejarse del centro
  const key = `${Math.atan2(v, u).toFixed(2)}`;
  const r = Math.hypot(u, v * 0.82), prev = prevByRay.get(key);
  if (prev && r > 0.31 && s > prev) bad(`la puntuacion sube alejandose (${prev} -> ${s})`);
  if (!prev || r < 0.31) prevByRay.set(key, s);
}
for (const [u, v] of [[Number.NaN, 0], [0, Number.NaN], [Infinity, 0], [0, -Infinity]] as const)
  if (targetScore(u, v) !== 0) bad(`entrada no finita (${u},${v}) no puntua 0`);
console.log(`A disparos: ${N} puntos contra el oraculo de los anillos dibujados`);

// --- B: catalogo de blancos alcanzable y dentro de sus calles ---
const lanes = TARGETS.map((t) => t.lane);
if (new Set(lanes).size !== TARGETS.length || lanes.some((l) => l < 0 || l >= RANGE_LANES.length)) bad(`calles duplicadas o fuera de RANGE_LANES: [${lanes}]`);
if (TARGETS.length !== RANGE_LANES.length) bad(`hay ${TARGETS.length} blancos para ${RANGE_LANES.length} calles`);
for (const t of TARGETS) {
  if (!(RANGE_DIST as readonly number[]).includes(t.dist)) bad(`blanco calle ${t.lane}: distancia ${t.dist} sin rotulo en RANGE_DIST`);
  if (!(-t.dist > RAIL.z1 && -t.dist > TRAP.z1)) bad(`blanco calle ${t.lane}: a ${t.dist} m fuera del raíl/parabalas`);
  if (!(Math.abs(t.dx) + TARGET.w / 2 < 2.5)) bad(`blanco calle ${t.lane}: dx=${t.dx} sale de su calle (mitad 2,5 m)`);
}
if (!(TARGET.y - TARGET.h / 2 > 0 && TARGET.y + TARGET.h / 2 < 2.2)) bad("papel fuera de la franja de tiro dibujada");
if (!(TARGET.holes > 0)) bad("TARGET.holes no positivo");
console.log(`B catalogo: ${TARGETS.length} blancos, calles [${lanes.join(",")}], distancias [${TARGETS.map((t) => t.dist).join(",")}]`);

// --- C: cinta metrica coherente con las distancias rotuladas ---
if (new Set(TAPE_NUMBERS).size !== TAPE_NUMBERS.length) bad("TAPE_NUMBERS con duplicados");
for (let i = 1; i < TAPE_NUMBERS.length; i++) if (TAPE_NUMBERS[i] <= TAPE_NUMBERS[i - 1]) bad("TAPE_NUMBERS no creciente");
for (const d of RANGE_DIST) if (!(TAPE_NUMBERS as readonly number[]).includes(d)) bad(`distancia rotulada ${d} sin numero en la cinta`);
if (!(TAPE.last > Math.max(...TAPE_NUMBERS))) bad("la cinta no llega tras el ultimo numero");
if (!(-TAPE.last > TRAP.z1)) bad("la cinta entra en el parabalas");
// el atlas de numeros (rangekit.ts:126) tiene 4x3=12 huecos
if (!kit.includes("cols = 4, rows = 3")) bad("no se encontro la rejilla 4x3 del atlas de numeros");
else if (TAPE_NUMBERS.length !== 12) bad(`TAPE_NUMBERS tiene ${TAPE_NUMBERS.length} numeros para 12 huecos del atlas`);
console.log(`C cinta: ${TAPE_NUMBERS.length} numeros, ultima marca ${TAPE.last} m`);

// --- D: invariantes declarados del papel (parseo citado de rangekit.ts) ---
const checks: [string, boolean][] = [
  ["abatido/girando no puntua: guarda P.turn>0 antes de puntuar (rangekit.ts:161)", kit.indexOf("if (P.turn > 0) return;") > 0 && kit.indexOf("if (P.turn > 0) return;") < kit.indexOf("P.last =")],
  ["temporizador nunca baja de 0: Math.max(0, P.turn - dt) (rangekit.ts:211)", kit.includes("P.turn = Math.max(0, P.turn - dt)")],
  ["al llenarse (TARGET.holes) se gira 1,6 s: P.turn = 1.6 (rangekit.ts:163)", kit.includes("if (P.n >= TARGET.holes) { P.turn = 1.6; P.back = false; }")],
  ["reinicio a mitad de giro: n=0, agujeros=0, disparos=0, ultimo=-1 (rangekit.ts:211)", kit.includes("P.n = 0; P.holes.count = 0; P.shots = 0; P.last = -1;")],
  ["capacidad de agujeros instanciada = TARGET.holes (rangekit.ts:154)", kit.includes("new THREE.InstancedMesh(holeGeo, holeMat, TARGET.holes)")],
  ["indice de agujero = P.n antes de incrementar (rangekit.ts:162)", kit.indexOf("holes.setMatrixAt(P.n, _m)") < kit.indexOf("P.n++; holes.count = P.n;")],
  ["cabeza puntua 10 antes que los anillos (rangekit.ts:163)", kit.includes("P.last = head ? 10 : targetScore(l.x, l.y - CHEST_V)")],
];
for (const [name, ok] of checks) if (!ok) bad(`patron ausente: ${name}`);
console.log(`D papel: ${checks.filter(([, ok]) => ok).length}/${checks.length} patrones declarados presentes`);

console.log(fails ? `\nRESULTADO: ${fails} violaciones` : "\nRESULTADO: sin violaciones");
process.exit(fails ? 1 : 0);
