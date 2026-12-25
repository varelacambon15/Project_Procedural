// Inventario de textos de la pantalla de logros (tarea logros-textos, base reloj 49e9068d).
// Uso: node tools/logros-inventario.mjs   (desde la raíz; sin dependencias)
// Pantalla real: achievementsHTML/card (src/game/ui/achscreen.ts:9-23). Consumidor por logro:
// nombre t(`ach.${id}`) sin args (:12); descripción t(`ach.${id}.d`, {n,m,d}) (:12);
// categorías t(`ach.c.${cat}`) (:22, CATS achievements.ts:9); grados t(`ach.g.${k}`)
// (:11, GRADES achievements.ts:39); cromo ach.title/full/of/claim/none (:14,19-21).
// Catálogo en datos: ACHS (achievements.ts:15-36), 20 logros. Los umbrales/valores son de
// logros-completos (carril D): se citan sin recontar; aquí solo textos y huecos.
// Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima, como en runtime).
// Uso real: barrido completo de src/** + index.html (literal o dinámico citado).
// Clasifica: completa/usada, falta par, vacía, huecos descuadrados, sin uso, clave sin pantalla.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const menus = read("src/i18n-menus.ts"), i18n = read("src/i18n.ts");
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
function dict(text) {
  const m = new Map();
  for (const x of text.matchAll(/"([a-zA-Z0-9_.\-]+)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
  return m;
}
const EN = new Map([...dict(seg(i18n, "const en", "const es")), ...dict(seg(menus, "MENUS_EN", "MENUS_ES"))]);
const ES = new Map([...dict(seg(i18n, "const es", "Object.assign(en")), ...dict(seg(menus, "MENUS_ES"))]);
const placeholders = (v) => [...(v ?? "").matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort();
const esc = (s) => (s ?? "—").replaceAll("|", "\\|");

// --- Catálogo real en datos ---
const achSrc = read("src/game/achievements.ts");
const ids = [...seg(achSrc, "export const ACHS", "];").matchAll(/id: "([A-Za-z]+)"/g)].map((x) => x[1]);
const cats = [...seg(achSrc, "export const CATS", ";").matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const grades = [...seg(achSrc, "export const GRADES", ";").matchAll(/"([a-z]+)"/g)].map((x) => x[1]);

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const literalHits = (k) => corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`) || corpus.includes(`data-i18n="${k}"`);
const dynAch = corpus.includes("`ach.${");
const dynAchD = corpus.includes("}.d`") && dynAch;
const dynCat = corpus.includes("`ach.c.${");
const dynGrade = corpus.includes("`ach.g.${");

// --- Familias esperadas: clave -> cita del consumidor ---
const families = new Map();
const fam = (name, keys, cite) => families.set(name, { keys, cite });
fam("nombres por logro", ids.map((id) => `ach.${id}`), "achscreen.ts:12 (sin args)");
fam("descripciones por logro", ids.map((id) => `ach.${id}.d`), "achscreen.ts:12 (args {n,m,d})");
fam("categorias", cats.map((c) => `ach.c.${c}`), "achscreen.ts:22; CATS achievements.ts:9");
fam("grados", grades.map((g) => `ach.g.${g}`), "achscreen.ts:11; GRADES achievements.ts:39");
fam("cromo de pantalla", ["ach.title", "ach.full", "ach.of", "ach.claim", "ach.none"], "achscreen.ts:14,19-21");
fam("avisos de medalla y cobro", ["ach.got", "ach.gotMore", "ach.paid", "ach.waiting"], "main.ts:939,949; ach.waiting forzada por tests/logros.test.ts:18");
const expected = new Map();
for (const [name, f] of families) for (const k of f.keys) if (!expected.has(k)) expected.set(k, name);
const dictCand = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => k.startsWith("ach.")))].sort();
const sinPantalla = dictCand.filter((k) => !expected.has(k));

// Huecos suministrados por el constructor de cada familia (achscreen.ts:12,20,21).
const SUPPLIED = new Map(ids.map((id) => [`ach.${id}.d`, ["d", "m", "n"]]));
SUPPLIED.set("ach.of", ["n"]);
SUPPLIED.set("ach.claim", ["c", "n"]);
SUPPLIED.set("ach.got", ["a", "g", "n"]);
SUPPLIED.set("ach.gotMore", ["a", "g", "n"]);
SUPPLIED.set("ach.paid", ["c"]);

function usageOf(k) {
  if (literalHits(k)) return "literal";
  let m = k.match(/^ach\.c\.([a-z]+)$/);
  if (m && cats.includes(m[1])) return dynCat ? "dinamico ach.c.${} achscreen.ts:22" : "sin uso";
  m = k.match(/^ach\.g\.([a-z]+)$/);
  if (m && grades.includes(m[1])) return dynGrade ? "dinamico ach.g.${} achscreen.ts:11" : "sin uso";
  m = k.match(/^ach\.([A-Za-z]+)(\.d)?$/);
  if (m && ids.includes(m[1])) return dynAch ? "dinamico ach.${} achscreen.ts:12" : "sin uso";
  return "sin uso";
}
function probsOf(k) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push("falta par");
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacia");
  if (en !== undefined && es !== undefined && placeholders(en).join(",") !== placeholders(es).join(",")) probs.push("huecos descuadrados");
  const ph = [...new Set([...placeholders(en), ...placeholders(es)])];
  const allowed = SUPPLIED.get(k) ?? [];
  const extra = ph.filter((p) => !allowed.includes(p));
  if (extra.length) probs.push(`huecos sin suministro: ${extra.join(",")}`);
  if (usageOf(k) === "sin uso") probs.push("sin uso");
  return probs;
}
console.log(`Pantalla achievementsHTML/card (achscreen.ts:9-23). Catálogo ACHS (achievements.ts:15-36): ${ids.length} logros (${ids.join(",")}).`);
console.log(`CATS (achievements.ts:9): ${cats.join(",")}; GRADES (achievements.ts:39): ${grades.join(",")}; MEDALS=${ids.length * 3}. Umbrales/valores: logros-completos, citados sin recontar.`);
let falta = 0, vacias = 0, huecos = 0, sinUso = 0;
for (const [name, f] of families) {
  const ks = f.keys;
  const pf = (pred) => ks.filter(pred).length;
  falta += pf((k) => EN.get(k) === undefined || ES.get(k) === undefined);
  vacias += pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()));
  huecos += pf((k) => probsOf(k).some((p) => p.startsWith("huecos")));
  sinUso += pf((k) => probsOf(k).includes("sin uso"));
  console.log(`- ${name} (${f.cite}): ${ks.length} claves, falta ${pf((k) => EN.get(k) === undefined || ES.get(k) === undefined)}, vacias ${pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()))}, huecos ${pf((k) => probsOf(k).some((p) => p.startsWith("huecos")))}, sin uso ${pf((k) => probsOf(k).includes("sin uso"))}`);
}
const completa = [...expected.keys()].filter((k) => !probsOf(k).length).length;
console.log(`Esperadas unicas de la pantalla: ${expected.size}; candidatas ach.* en diccionarios: ${dictCand.length}\n`);
console.log("| Clave con problema | Familia | Problema | EN / ES |");
console.log("|---|---|---|---|");
for (const k of [...expected.keys()].sort()) {
  const p = probsOf(k);
  if (p.length) console.log(`| ${k} | ${expected.get(k)} | ${p.join("; ")} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
}
for (const k of sinPantalla) console.log(`| ${k} | sin pantalla | clave sin pantalla${probsOf(k).length ? "; " + probsOf(k).join("; ") : ""} | ${esc(EN.get(k))} / ${esc(ES.get(k))} |`);
console.log(`\nResumen: completa/usada ${completa}/${expected.size}, falta par ${falta}, vacias ${vacias}, huecos ${huecos}, sin uso ${sinUso}, clave sin pantalla ${sinPantalla.length}${sinPantalla.length ? " (" + sinPantalla.join(", ") + ")" : ""}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; dinamicos ach=\${} ${dynAch} ach.c=\${} ${dynCat} ach.g=\${} ${dynGrade}.`);
console.log(`Heredado citado sin recontar: umbrales/valores del catálogo (logros-completos); cromo ui.back (achscreen.ts:19); ach.title aquí solo como cabecera (también opción de pausa en pausa-textos).`);
