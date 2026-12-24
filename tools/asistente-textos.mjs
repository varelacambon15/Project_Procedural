// asistente-textos (carril D): toda línea que el asistente del hall puede decir existe en ES y EN,
// y toda línea declarada tiene disparador real. Node sin deps; parseo citado de i18n-menus.ts
// (MENUS_EN :3 / MENUS_ES :123, claves bot.* en :117/:238) y hallbot.ts. Construcción real en test.
// Barrido de usos en todo src/** (incluida src/game/ui/** y patrones dinámicos `bot.${kind}`).
// Uso: node tools/asistente-textos.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const menus = read("src/i18n-menus.ts");
const hallbot = read("src/game/hallbot.ts"), hb = hallbot.split(/\r?\n/);
const main = read("src/game/main.ts");
const hard = { pares: [], vacios: [], placeholders: [], sinDisparador: [], disparadorSinLinea: [] };
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");

const dictOf = (from, to) => {
  const a = menus.indexOf(from), b = to ? menus.indexOf(to, a) : menus.length;
  const hits = [...menus.slice(a, b).matchAll(/"(bot\.[\w.]+)": "([^"]*)"/g)];
  if (hits.length !== new Set(hits.map((x) => x[1])).size) hard.pares.push(`${from}: clave bot.* duplicada en el bloque (${hits.length} ocurrencias)`);
  return new Map(hits.map((x) => [x[1], x[2]]));
};
const EN = dictOf("export const MENUS_EN", "export const MENUS_ES");
const ES = dictOf("export const MENUS_ES", null);

// Declaración de alcance: BOT_LINES (hallbot.ts:28), BotEvent (:24), greet (:190-191), friend (:196), furn (main.ts:1038)
const botLines = {};
for (const m of hb[27].matchAll(/(\w+): (\d+)/g)) botLines[m[1]] = +m[2];
const botEvents = [...hb[23].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const expected = new Map(); // clave -> cómo se alcanza
for (const [kind, n] of Object.entries(botLines)) for (let i = 0; i < n; i++) expected.set(`bot.${kind}.${i}`, `pick() bot.${kind}.* (hallbot.ts:193-196, BOT_LINES ${n})`);
for (let i = 0; i < 3; i++) { expected.set(`bot.hello.${i}`, "greet() k<3 (hallbot.ts:190-191)"); expected.set(`bot.helloAnon.${i}`, "greet() sin nombre k<3 (hallbot.ts:191)"); }
expected.set("bot.friend", 'respaldo de {n} en pick() (hallbot.ts:196)');
expected.set("bot.furn", 'compra de mueble (main.ts:1038)');

// Usos literales en todo src/** (además de los patrones dinámicos ya citados)
const usedLiteral = new Set();
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts")) { for (const m of read(p).matchAll(/"(bot\.[\w.]+)"/g)) usedLiteral.add(m[1]); } } };
walk("src");

for (const k of new Set([...EN.keys(), ...ES.keys()])) {
  const en = EN.get(k), es = ES.get(k);
  if (en === undefined) hard.pares.push(`${k}: falta en EN (i18n-menus.ts:117)`);
  if (es === undefined) hard.pares.push(`${k}: falta en ES (i18n-menus.ts:238)`);
  if (en !== undefined && !en.trim()) hard.vacios.push(`${k}: EN vacío`);
  if (es !== undefined && !es.trim()) hard.vacios.push(`${k}: ES vacío`);
  if (en !== undefined && es !== undefined && ph(en) !== ph(es)) hard.placeholders.push(`${k}: huecos EN {${ph(en)}} ≠ ES {${ph(es)}}`);
  if ((en && /\{(?!\})/.test(en.replace(/\{(\w+)\}/g, ""))) || (es && /\{(?!\})/.test(es.replace(/\{(\w+)\}/g, "")))) hard.placeholders.push(`${k}: llave sin cerrar`);
  if (!expected.has(k) && !usedLiteral.has(k)) hard.sinDisparador.push(`${k}: declarada sin disparador (fuera de BOT_LINES/greet/furn y sin uso literal en src/**)`);
}
for (const k of expected.keys()) if (!EN.has(k) || !ES.has(k)) hard.disparadorSinLinea.push(`${k}: alcanzable (${expected.get(k)}) pero ausente en ${!EN.has(k) ? "EN" : ""}${!EN.has(k) && !ES.has(k) ? " y " : ""}${!ES.has(k) ? "ES" : ""}`);

// Contrato de huecos: pick()/greet(hello)/furn pasan solo {n}; helloAnon no pasa nada (hallbot.ts:191,196)
for (const [k, v] of EN) {
  if (k.startsWith("bot.helloAnon.") && ph(v)) hard.placeholders.push(`${k}: lleva {${ph(v)}} pero greet() no pasa params a helloAnon`);
  if (!k.startsWith("bot.helloAnon.") && ph(v) && ph(v) !== "n") hard.placeholders.push(`${k}: huecos {${ph(v)}} fuera del contrato {n}`);
}

// Disparador real por clase (cita textual en código)
const trig = (id, ok, cita) => { if (!ok) hard.disparadorSinLinea.push(`${id}: sin disparador real (${cita})`); };
trig("idle", hallbot.includes('this.line("idle"'), "hallbot.ts:152");
trig("shot", hallbot.includes('furious ? "rage" : "shot"'), "hallbot.ts:106");
trig("rage", hallbot.includes('furious ? "rage" : "shot"'), "hallbot.ts:106");
trig("forgive", hallbot.includes('this.line("forgive"'), "hallbot.ts:131");
trig("near", hallbot.includes('this.line("near"'), "hallbot.ts:150");
trig("bored", hallbot.includes('this.line("bored"'), "hallbot.ts:146");
trig("wake", hallbot.includes('this.line("wake"'), "hallbot.ts:147");
trig("drone", hallbot.includes('this.line("drone"') && main.includes("hallBot.defendDrone()"), "hallbot.ts:112 + main.ts:462");
trig("event*", hallbot.includes("const { text, key } = this.pick(e)"), "hallbot.ts:119");
for (const e of botEvents) trig(`evento ${e}`, main.includes(`hallBot.event(`) && (main.includes(`"${e}"`)), `main.ts hallBot.event("${e}")`);
trig("hello", hallbot.includes("bot.hello.${k}") && hallbot.includes("Math.random() * 3"), "hallbot.ts:190-191");
trig("friend", hallbot.includes('t("bot.friend")'), "hallbot.ts:196");
trig("furn", main.includes('t("bot.furn"'), "main.ts:1038");
if (!/bot\.\$\{kind\}\.\$\{k\}/.test(hallbot)) hard.disparadorSinLinea.push("pick(): sin construcción dinámica `bot.${kind}.${k}` (hallbot.ts:195)");

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
const perKind = Object.entries(botLines).map(([k, n]) => `${k}:${n}`).join(" ");
console.log(`claves bot.* EN=${EN.size} ES=${ES.size}; alcanzables declaradas=${expected.size}; BOT_LINES ${perKind}`);
console.log(`eventos BotEvent (${botEvents.length}): ${botEvents.join(", ")}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones`);
