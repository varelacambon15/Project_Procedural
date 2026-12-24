// Inventario de textos de la pantalla de resumen (tarea resumen-textos, base reloj 49e9068d).
// Uso: node tools/resumen-inventario.mjs   (desde la raíz; sin dependencias)
// Pantalla real: showRunSummary (src/game/main.ts:2008-2040), invocada por el hook de main.ts:3577.
// Modos y resultados: tipo Run (main.ts:1995): mode raid|hack|campaign|hunt, result won|lost|extracted|left.
//   Titulo dinamico sum.${res} (main.ts:2038). Filas por modo: campaign cp.sum.* (:2027, solo las que
//   pinta esta pantalla), raid sum.rooms (:2028), hack sum.depth (:2029), hunt sin fila propia.
//   Filas comunes: sum.time/kills/heads/credits (:2030), tension.lostCredits/lostItems si hay perdida
//   (:2031-2032), sum.level si sube de nivel (:2033) y en el bloque XP (:2037). Cierre: sum.loot
//   (:2036), sum.skip (:2038), sum.ok (:2040). Familias: sum.* en i18n-menus.ts, cp.sum.* y tension.* en i18n.ts.
// Diccionarios fusionados ES/EN (i18n.ts + i18n-menus.ts encima, como en runtime).
// Uso real: barrido completo de src/** + index.html (literal o dinamico citado).
// Clasifica: completa/usada, falta par, vacia, huecos descuadrados, sin uso, clave sin pantalla.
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

// --- Pantalla y dominios reales ---
const mainSrc = read("src/game/main.ts");
const runSeg = mainSrc.slice(mainSrc.indexOf("type Run ="), mainSrc.indexOf("};", mainSrc.indexOf("type Run =")) + 2);
const modes = [...runSeg.match(/mode: ([^;]+)/)[1].matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const results = [...runSeg.match(/result\?: ([^;]+)/)[1].matchAll(/"([a-z]+)"/g)].map((x) => x[1]);
const showSeg = seg(mainSrc, "function showRunSummary()", "nav.setRoot(el)");

// --- Uso real: barrido completo ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const literalHits = (k) => corpus.includes(`"${k}"`) || corpus.includes(`'${k}'`) || corpus.includes(`data-i18n="${k}"`);
const dynRes = corpus.includes("`sum.${res}`") || corpus.includes("`sum.${"); // main.ts:2038

// --- Familias esperadas: clave -> cita del consumidor ---
const families = new Map();
const fam = (name, keys, cite) => families.set(name, { keys, cite });
fam("titulo por resultado", results.map((r) => `sum.${r}`), "main.ts:1995,2011-2012,2038");
fam("fila campana", ["cp.sum.level", "cp.sum.challenge"], "main.ts:2027");
fam("fila raid", ["sum.rooms"], "main.ts:2028");
fam("fila hack", ["sum.depth"], "main.ts:2029");
fam("filas comunes", ["sum.time", "sum.kills", "sum.heads", "sum.credits"], "main.ts:2030");
fam("filas de perdida", ["tension.lostCredits", "tension.lostItems"], "main.ts:2031-2032");
fam("nivel/bloque XP", ["sum.level"], "main.ts:2033,2037");
fam("botin y cierre", ["sum.loot", "sum.skip", "sum.ok"], "main.ts:2036,2038,2040");
const expected = new Map();
for (const [name, f] of families) for (const k of f.keys) if (!expected.has(k)) expected.set(k, name);
const dictKeys = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => k.startsWith("sum.") || k.startsWith("cp.sum.") || k === "tension.lostCredits" || k === "tension.lostItems"))].sort();
const sinPantalla = dictKeys.filter((k) => !expected.has(k));

function usageOf(k) {
  if (literalHits(k)) return "literal";
  const m = k.match(/^sum\.([a-z]+)$/);
  if (m && results.includes(m[1])) return dynRes ? "dinamico sum.${res} main.ts:2038" : "sin uso";
  return "sin uso";
}
function probsOf(k) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push("falta par");
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacia");
  if (en !== undefined && es !== undefined && placeholders(en).join(",") !== placeholders(es).join(",")) probs.push("huecos descuadrados");
  // Los valores van al lado.txt/num de cada fila (main.ts:2027-2033): la etiqueta no lleva huecos.
  // Si una etiqueta trajera {..} sin suministro en showRunSummary, faltaria quien la rellene.
  if (placeholders(en).length || placeholders(es).length) {
    const ph = new Set([...placeholders(en), ...placeholders(es)]);
    const sin = [...ph].filter((p) => !showSeg.includes("{" + p + ":") && !showSeg.includes(`${p}:`) && !showSeg.includes(`{ ${p}`));
    probs.push(`huecos en etiqueta: ${[...ph].join(",")}${sin.length ? " (sin suministro visible)" : ""}`);
  }
  if (usageOf(k) === "sin uso") probs.push("sin uso");
  return probs;
}
console.log(`Pantalla showRunSummary (main.ts:2008-2040); hook en main.ts:3577.`);
console.log(`Modos (Run, main.ts:1995): ${modes.join(", ")}; resultados: ${results.join(", ")} (hunt sin fila propia: solo comunes).`);
console.log("Familias (consumidor citado en cada una):");
let falta = 0, vacias = 0, huecos = 0, sinUso = 0, completa = 0;
for (const [name, f] of families) {
  const ks = f.keys;
  const pf = (pred) => ks.filter(pred).length;
  falta += pf((k) => EN.get(k) === undefined || ES.get(k) === undefined);
  vacias += pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()));
  huecos += pf((k) => probsOf(k).some((p) => p.startsWith("huecos")));
  sinUso += pf((k) => probsOf(k).includes("sin uso"));
  completa += pf((k) => !probsOf(k).length);
  console.log(`- ${name} (${f.cite}): ${ks.length} claves, falta ${pf((k) => EN.get(k) === undefined || ES.get(k) === undefined)}, vacias ${pf((k) => (EN.get(k) !== undefined && !EN.get(k).trim()) || (ES.get(k) !== undefined && !ES.get(k).trim()))}, huecos ${pf((k) => probsOf(k).some((p) => p.startsWith("huecos")))}, sin uso ${pf((k) => probsOf(k).includes("sin uso"))}`);
}
console.log(`Claves sum.*/cp.sum.*/tension.lost* en diccionarios: ${dictKeys.length}; esperadas de la pantalla: ${expected.size}\n`);
console.log("| Clave | Familia | EN / ES | Huecos | Estado |");
console.log("|---|---|---|---|---|");
for (const k of [...expected.keys()].sort()) {
  const p = probsOf(k);
  console.log(`| ${k} | ${expected.get(k)} | ${esc(EN.get(k))} / ${esc(ES.get(k))} | ${placeholders(EN.get(k)).join(",") || "—"} | ${p.length ? p.join("; ") : "completa/usada"} |`);
}
for (const k of sinPantalla) console.log(`| ${k} | sin pantalla | ${esc(EN.get(k))} / ${esc(ES.get(k))} | ${placeholders(EN.get(k)).join(",") || "—"} | clave sin pantalla${probsOf(k).length ? "; " + probsOf(k).join("; ") : ""} |`);
const forzadas = [...read("tests/tension.test.ts").matchAll(/"((?:tension|sum|cp\.sum)\.[a-zA-Z.]+)"/g)].map((x) => x[1]);
console.log(`\nResumen: completa/usada ${completa}/${expected.size}, falta par ${falta}, vacias ${vacias}, huecos ${huecos}, sin uso ${sinUso}, clave sin pantalla ${sinPantalla.length}${sinPantalla.length ? " (" + sinPantalla.join(", ") + ")" : ""}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; dinamico sum.\${res} presente: ${dynRes}.`);
console.log(`Forzadas por test: tests/tension.test.ts:73-75 exige tension.lostCredits y tension.lostItems en ES y EN (${[...new Set(forzadas)].join(", ")}).`);
console.log(`Valores de fila (no etiquetas): txt/num construidos en main.ts:2027-2033; tension.lostCredits suma unit.cr en main.ts:2031. El valor de cp.sum.level usa cp.st.e\${} y cp.lvN (main.ts:2007), familia cp.* fuera de alcance aqui.`);
