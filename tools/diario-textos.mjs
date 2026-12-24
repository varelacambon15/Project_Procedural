// diario-textos (carril D): umbrales de racha (streaks.ts:10,20-26), reto diario y cadena semanal
// (challenges.ts:10-16,42-44) declarados una vez, con textos ch.*/streak.reached ES+EN y huecos
// suministrados por sus llamadores (main.ts:954-960,1110,1744,2164,2176,2189).
// Heredado sin recontar: recompensas-textos (contracts/desafíos/buffs en otra rama).
// Node sin deps; parseo citado. Uso: node tools/diario-textos.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const streaks = read("src/game/streaks.ts");
const chal = read("src/game/challenges.ts"), chl = chal.split(/\r?\n/);
const gen = read("src/weapons/generator.ts");
const main = read("src/game/main.ts");
const i18n = read("src/i18n.ts");
const hard = { ids: [], pares: [], huecos: [], cantidades: [], sinEtiqueta: [], sinUso: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const dictOf = (from, to) => {
  const a = i18n.indexOf(from), b = to ? i18n.indexOf(to, a) : i18n.length;
  return new Map([...i18n.slice(a, b).matchAll(/"((?:ch|streak)\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
};
const EN = dictOf("const en: Dict", "const es: Dict");
const ES = dictOf("const es: Dict", "Object.assign(en, MENUS_EN)");
function pair(k, where) {
  const en = EN.get(k), es = ES.get(k);
  if (en === undefined) hard.pares.push(`${k}: falta EN (${where})`);
  if (es === undefined) hard.pares.push(`${k}: falta ES (${where})`);
  if (en !== undefined && !en.trim()) hard.pares.push(`${k}: EN vacío`);
  if (es !== undefined && !es.trim()) hard.pares.push(`${k}: ES vacío`);
  if (en !== undefined && es !== undefined && ph(en) !== ph(es)) hard.huecos.push(`${k}: huecos EN {${ph(en)}} ≠ ES {${ph(es)}}`);
  return [en ?? "", es ?? ""];
}

// --- Racha: ventana positiva y 5 umbrales crecientes en n y en créditos (streaks.ts:10,20-26) ---
const windowS = +streaks.match(/STREAK_WINDOW = (\d+)/)[1];
if (!(windowS > 0)) hard.cantidades.push(`STREAK_WINDOW=${windowS} no positivo (streaks.ts:10)`);
const tierSeg = streaks.slice(streaks.indexOf("export const STREAK_TIERS"), streaks.indexOf("];", streaks.indexOf("export const STREAK_TIERS")));
const tiers = [...tierSeg.matchAll(/\{ n: (\d+), credits: (\d+) \}/g)].map((x) => ({ n: +x[1], credits: +x[2] }));
if (!tiers.length) hard.ids.push("STREAK_TIERS ilegible (streaks.ts:20-26)");
for (let i = 1; i < tiers.length; i++) {
  if (!(tiers[i].n > tiers[i - 1].n)) hard.ids.push(`umbral ${i}: n=${tiers[i].n} no crece tras ${tiers[i - 1].n} (streaks.ts:20-26)`);
  if (!(tiers[i].credits > tiers[i - 1].credits)) hard.cantidades.push(`umbral n=${tiers[i].n}: créditos ${tiers[i].credits} no crecen tras ${tiers[i - 1].credits}`);
}
for (const t of tiers) if (!(t.n > 0 && t.credits > 0)) hard.cantidades.push(`umbral {n:${t.n},credits:${t.credits}} no positivo (streaks.ts:20-26)`);

// --- Diario: armas y mods únicos; fórmulas declaradas de puntos y créditos (challenges.ts:10-11,42-44) ---
const weapons = [...chl[9].match(/DAILY_WEAPONS = \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const dmods = [...chl[10].match(/DAILY_MODS[^=]*= \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
if (new Set(weapons).size !== weapons.length) hard.ids.push(`DAILY_WEAPONS repetidas [${weapons}] (challenges.ts:10)`);
if (new Set(dmods).size !== dmods.length) hard.ids.push(`DAILY_MODS repetidos [${dmods}] (challenges.ts:11)`);
for (const needle of ["Math.max(0, wave) * 100", "80 + 30 * Math.max(0, wave)", "Math.min(700"]) if (!chal.includes(needle)) hard.cantidades.push(`sin fórmula declarada: ${needle} (challenges.ts:42-44)`);

// --- Cadena semanal: 3 etapas en orden, goals positivos, premio con rareza real (challenges.ts:14-16) ---
const chainKinds = [...chl[13].match(/ChainKind = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const chain = [...chl[14].matchAll(/kind: "(\w+)", goal: (\d+)/g)].map((x) => ({ kind: x[1], goal: +x[2] }));
if (JSON.stringify(chain.map((c) => c.kind)) !== JSON.stringify(chainKinds)) hard.ids.push(`WEEK_CHAIN [${chain.map((c) => c.kind)}] ≠ ChainKind [${chainKinds}] (challenges.ts:14-15)`);
for (const c of chain) if (!(c.goal > 0)) hard.cantidades.push(`etapa ${c.kind}: goal=${c.goal} no positivo (challenges.ts:15)`);
const prize = chl[15].match(/credits: (\d+), rarity: "(\w+)"/);
const rarities = [...gen.slice(gen.indexOf("export const RARITIES"), gen.indexOf("];", gen.indexOf("export const RARITIES"))).matchAll(/id: "(\w+)"/g)].map((x) => x[1]);
if (!prize || !(+prize[1] > 0)) hard.cantidades.push("WEEK_PRIZE.credits no positivo (challenges.ts:16)");
else if (!rarities.includes(prize[2])) hard.cantidades.push(`WEEK_PRIZE.rarity=${prize[2]} fuera de RARITIES (challenges.ts:16, generator.ts:119-125)`);

// --- Textos: huecos exactos de cada llamador ---
const EXPECTED = {
  "ch.dailyTitle": "", "ch.dailyDesc": "m,w", "ch.firstPrize": "", "ch.triesDone": "b,n", "ch.play": "",
  "ch.go": "m,w", "ch.paid": "c,s", "ch.record": "s", "ch.done": "b,s",
  "ch.weekTitle": "", "ch.weekPrize": "c", "ch.weekClaim": "c", "ch.weekPaid": "c,n",
  "ch.stageDone": "n,of", "ch.weekDone": "", "streak.reached": "c,n",
};
for (const c of chain) EXPECTED[`ch.step.${c.kind}`] = c.kind === "raid" ? "" : "n"; // main.ts:954 suministra {n: goal}
for (const [k, want] of Object.entries(EXPECTED)) {
  const [en, es] = pair(k, "etiqueta de diario/racha");
  if (ph(en) !== want || ph(es) !== want) hard.huecos.push(`${k}: huecos {${ph(en)}}/{${ph(es)}} ≠ {${want}}`);
}
for (const k of new Set([...EN.keys(), ...ES.keys()])) if (!(k in EXPECTED)) hard.sinEtiqueta.push(`${k}: clave ch.*/streak.* sin etiqueta declarada (revisar familia en i18n.ts)`);

// --- Consumidores reales (solo lectura) ---
for (const needle of ['"ch.dailyTitle"', '"ch.dailyDesc"', '"ch.firstPrize"', '"ch.triesDone"', '"ch.play"', '"ch.go"', '"ch.paid"', '"ch.record"', '"ch.done"', '"ch.weekTitle"', '"ch.weekPrize"', '"ch.weekClaim"', '"ch.weekPaid"', '"ch.stageDone"', '"ch.weekDone"', '"streak.reached"', "ch.step.${c.kind}", "finishDaily(", "chainEvent(challenges", "claimWeek(challenges", "dailyChallenge("])
  if (!main.includes(needle)) hard.sinUso.push(`main.ts sin consumidor: ${needle}`);

// --- Barrido: literales ch.*/streak.* usados en src/** resuelven; patrón dinámico presente ---
const corpus = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && p !== "src/i18n.ts" && p !== "src/i18n-menus.ts") corpus.push(read(p)); } };
walk("src");
const allSrc = corpus.join("\n");
for (const m of allSrc.matchAll(/"(ch\.[\w.]+|streak\.[\w.]+)"/g)) if (!EN.has(m[1]) && !ES.has(m[1])) hard.pares.push(`${m[1]}: usado en src/** sin clave en i18n.ts`);
if (!allSrc.includes("ch.step.${c.kind}")) hard.sinUso.push("sin patrón dinámico ch.step.${c.kind} en src/** (main.ts:954)");

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`racha: ventana=${windowS}s, ${tiers.length} umbrales [${tiers.map((t) => `${t.n}→${t.credits}`).join(", ")}]; cadena [${chain.map((c) => `${c.kind}${c.goal}`).join(", ")}] premio ${prize?.[1]}/${prize?.[2]}; ch.*+streak EN=${EN.size} ES=${ES.size}`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
