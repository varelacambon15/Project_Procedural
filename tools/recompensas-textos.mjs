// recompensas-textos (carril D): los tipos de recompensa con nombre propio pintado al cobrar —
// contratos (contracts.ts:5,33-50), desafíos de campaña (campaign.ts:40-46,434-438) y buffs de
// hack (hackgen.ts:10,12) — están declarados una vez, con textos ES+EN y huecos que sus llamadores
// suministran (main.ts:523-525,1111,1929,2222,2242,2593,2616). Node sin deps; parseo citado.
// Uso: node tools/recompensas-textos.mjs   (exit 1 si hay violaciones)
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(join(ROOT, p), "utf8");
const contracts = read("src/game/contracts.ts"), cl = contracts.split(/\r?\n/);
const campaign = read("src/game/campaign.ts"), cal = campaign.split(/\r?\n/);
const hackgen = read("src/game/hackgen.ts");
const main = read("src/game/main.ts");
const i18n = read("src/i18n.ts");
const hard = { ids: [], pares: [], huecos: [], cantidades: [], sinTipo: [], sinUso: [] };
const avisos = [];
const ph = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const dictOf = (from, to) => {
  const a = i18n.indexOf(from), b = to ? i18n.indexOf(to, a) : i18n.length;
  return new Map([...i18n.slice(a, b).matchAll(/"([\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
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
const subsetHoles = (k, allowed, where) => {
  const [en, es] = pair(k, where);
  for (const [lang, s] of [["EN", en], ["ES", es]]) {
    const got = ph(s).split(",").filter(Boolean);
    if (got.some((h) => !allowed.includes(h))) hard.huecos.push(`${k} ${lang}: huecos {${got}} fuera de {${allowed}} (${where})`);
  }
};

// --- Contratos: 7 kinds declarados, todos generados con goal/reward positivos (contracts.ts:33-50) ---
const kinds = [...cl[4].match(/ContractKind = ([^;]+);/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const genSeg = cl.slice(29, 51).join("\n");
const genKinds = new Set([...genSeg.matchAll(/kind: "(\w+)"/g)].map((x) => x[1]));
for (const k of kinds) if (!genKinds.has(k)) hard.ids.push(`contrato ${k}: declarado sin generar nunca (contracts.ts:33-50)`);
for (const k of genKinds) if (!kinds.includes(k)) hard.ids.push(`contrato generado ${k}: fuera del tipo (contracts.ts:5)`);
for (const m of genSeg.matchAll(/(goal|reward): ([\d.]+)/g)) if (!(+m[2] > 0)) hard.cantidades.push(`contratos: ${m[1]}=${m[2]} no positivo (contracts.ts:33-50)`);
for (const k of kinds) subsetHoles(`ct.${k}`, ["d", "n", "w"], "contractText suministra {n,w,d} main.ts:525");
for (const k of EN.keys()) { const m = k.match(/^ct\.(\w+)$/); if (m && /^[a-z]+$/.test(m[1]) && kinds.includes(m[1]) === false && ["done", "paid", "any", "claim", "title", "daily", "weekly", "use", "claimed", "assign", "chain", "entries"].includes(m[1]) === false && !k.startsWith("ct.d")) { /* familias ct.* ajenas (ct.explode...) no son de contratos: se ignoran */ } }

// --- Desafíos de campaña: 14 tipos = CHALLENGE_BASE_REWARD positivos (campaign.ts:40-46,434-438) ---
const chalTypes = [...cal.slice(39, 42).join("\n").matchAll(/"(\w+)"/g)].map((x) => x[1]);
const baseSeg = cal.slice(433, 438).join("\n");
const baseKeys = [...baseSeg.matchAll(/(\w+): (\d+)/g)].map((x) => x[1]);
if (JSON.stringify(baseKeys) !== JSON.stringify(chalTypes)) hard.ids.push(`CHALLENGE_BASE_REWARD [${baseKeys}] ≠ tipos [${chalTypes}] (campaign.ts:434-438)`);
for (const m of baseSeg.matchAll(/(\w+): (\d+)/g)) if (!(+m[2] > 0)) hard.cantidades.push(`desafío ${m[1]}: recompensa base ${m[2]} no positiva (campaign.ts:434-438)`);
for (const t of chalTypes) subsetHoles(`cp.ch.${t}`, ["n"], "challengeText suministra {n} main.ts:1929");

// --- Buffs de hack: 5 declarados = valores (0,1) (hackgen.ts:10,12) ---
const buffs = [...hackgen.match(/HACK_BUFFS[^=]*= \[([^\]]+)\]/)[1].matchAll(/"(\w+)"/g)].map((x) => x[1]);
const buffSeg = hackgen.slice(hackgen.indexOf("HACK_BUFF_VALUE"));
const buffVals = [...buffSeg.matchAll(/(\w+): ([\d.]+)/g)].filter((x) => buffs.includes(x[1])).map((x) => [x[1], +x[2]]);
if (JSON.stringify(buffVals.map((x) => x[0])) !== JSON.stringify(buffs)) hard.ids.push(`HACK_BUFF_VALUE [${buffVals.map((x) => x[0])}] ≠ HACK_BUFFS [${buffs}] (hackgen.ts:10-12)`);
for (const [b, v] of buffVals) if (!(v > 0 && v < 1)) hard.cantidades.push(`buff ${b}=${v}: fuera de (0,1) para pintarlo como +N % (hackgen.ts:12, main.ts:2593)`);
for (const b of buffs) { const [en, es] = pair(`hk.buff.${b}`, "nombre pintado sin params main.ts:2593,2616"); if (ph(en) || ph(es)) hard.huecos.push(`hk.buff.${b}: huecos {${ph(en)}}/{${ph(es)}} pero se llama sin params`); }

// --- Plantillas de pago: huecos exactos de sus llamadores ---
for (const [k, want] of Object.entries({ "ct.done": "c,what", "ct.paid": "c", "ct.any": "", "cp.chStart": "c,r", "cp.chWon": "c,r", "hk.gotBuff": "b", "streak.reached": "c,n", "ch.paid": "c,s", "ch.weekPaid": "c,n" })) {
  const [en, es] = pair(k, "plantilla de pago");
  if (ph(en) !== want || ph(es) !== want) hard.huecos.push(`${k}: huecos {${ph(en)}}/{${ph(es)}} ≠ {${want}}`);
}

// --- Clave con tipo inexistente (solo las claves de tipo de cada familia) ---
for (const id of [...EN.keys(), ...ES.keys()]) {
  const cm = id.match(/^cp\.ch\.(\w+)$/);
  if (cm && cm[1] !== "hud" && !chalTypes.includes(cm[1])) hard.sinTipo.push(`${id}: desafío «${cm[1]}» fuera del catálogo (campaign.ts:40-42)`);
  const bm = id.match(/^hk\.buff\.(\w+)$/);
  if (bm && !buffs.includes(bm[1])) hard.sinTipo.push(`${id}: buff «${bm[1]}» fuera del catálogo (hackgen.ts:10)`);
  const km = id.match(/^ct\.(\w+)$/);
  if (km && ["kills", "headshots", "longKills", "fistKills", "wave", "waveClean", "bossKills"].includes(km[1]) === false && kinds.includes(km[1]) === false && /^[a-z]/.test(km[1]) && ["done", "paid", "any", "claim", "claimed", "title", "daily", "weekly", "use", "assign", "chain", "entries"].includes(km[1]) === false && km[1].length > 2 && !["explode", "fury", "ignite", "pellets", "pull", "shards", "strike", "export", "retry", "take", "other"].includes(km[1]) && !id.startsWith("ct.d."))
    hard.sinTipo.push(`${id}: posible clave de contrato sin tipo (contracts.ts:5) — revisar familia ct.*`);
}

// --- Consumidores reales (solo lectura) ---
for (const needle of ["t(`ct.${c.kind}`", 't("ct.done"', 't("ct.paid"', "t(`cp.ch.${c.type}`", 't("cp.chStart"', 't("cp.chWon"', "t(`hk.buff.${b}`)", "t(`hk.buff.${id}`)", 't("hk.gotBuff"', 't("streak.reached"'])
  if (!main.includes(needle)) hard.sinUso.push(`main.ts sin consumidor: ${needle}`);
for (const needle of ["claimAll(contracts)", "contractText(c)", "challengeText(ch)"]) if (!main.includes(needle)) hard.sinUso.push(`main.ts sin consumidor: ${needle}`);

// --- Barrido: literales de pago usados en src/** resuelven; patrones dinámicos presentes ---
const corpus = [];
const walk = (d) => { for (const e of readdirSync(join(ROOT, d), { withFileTypes: true })) { const p = `${d}/${e.name}`; if (e.isDirectory()) walk(p); else if (e.name.endsWith(".ts") && p !== "src/i18n.ts" && p !== "src/i18n-menus.ts") corpus.push(read(p)); } };
walk("src");
const allSrc = corpus.join("\n");
for (const m of allSrc.matchAll(/"(ct\.done|ct\.paid|cp\.chStart|cp\.chWon|hk\.gotBuff|streak\.reached|ch\.paid|ch\.weekPaid)"/g))
  if (!EN.has(m[1]) && !ES.has(m[1])) hard.pares.push(`${m[1]}: usado en src/** sin clave en i18n.ts`);
for (const pat of ["ct.${c.kind}", "cp.ch.${c.type}", "hk.buff.${"]) if (!allSrc.includes(pat)) hard.sinUso.push(`sin patrón dinámico ${pat} en src/**`);

const nHard = Object.values(hard).reduce((a, b) => a + b.length, 0);
console.log(`contratos [${kinds.join(",")}]; desafíos ${chalTypes.length} [${chalTypes.join(",")}]; buffs [${buffs.join(",")}]`);
for (const a of avisos) console.log(`AVISO ${a}`);
if (nHard) { for (const [k, v] of Object.entries(hard)) for (const m of v) console.log(`VIOLACION[${k}] ${m}`); console.log(`\nRESULTADO: ${nHard} violaciones (${Object.entries(hard).map(([k, v]) => `${k} ${v.length}`).join(", ")})`); process.exit(1); }
console.log(`\nRESULTADO: sin violaciones (${avisos.length} avisos)`);
