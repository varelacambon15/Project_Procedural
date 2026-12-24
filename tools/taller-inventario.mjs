// Inventario de textos del taller/inventario (tarea taller-textos, base reloj 49e9068d).
// Uso: node tools/taller-inventario.mjs   (desde la raíz; sin dependencias)
// Universo: claves consumidas en ui/workshop.ts y ui/inventory.ts (literal t("..") o en el
// fichero, y plantillas t(`prefijo${x}sufijo`) expandidas contra el diccionario) + todas las
// shop.* de los diccionarios. Par ES/EN sobre diccionarios fusionados como en runtime
// (i18n.ts y luego i18n-menus.ts encima), huecos {} emparejados, y uso real en src/**+index.html.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const lineOf = (src, tok) => { const i = src.indexOf(tok); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const menus = read("src/i18n-menus.ts"), i18n = read("src/i18n.ts");
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
function dict(text) {
  const m = new Map();
  for (const x of text.matchAll(/"([a-zA-Z0-9_.\-]+)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
  return m;
}
const I_EN = dict(seg(i18n, "const en", "const es")), I_ES = dict(seg(i18n, "const es", "Object.assign(en"));
const M_EN = dict(seg(menus, "MENUS_EN", "MENUS_ES")), M_ES = dict(seg(menus, "MENUS_ES"));
const EN = new Map([...I_EN, ...M_EN]), ES = new Map([...I_ES, ...M_ES]); // menus pisa a i18n, como Object.assign
const srcOf = (m, k) => (M_EN.has(k) || M_ES.has(k)) && (m === EN ? M_EN.has(k) : M_ES.has(k)) ? "i18n-menus" : (I_EN.has(k) || I_ES.has(k)) ? "i18n.ts" : "—";
const allKeys = [...new Set([...EN.keys(), ...ES.keys()])];

// --- Consumo en taller/inventario ---
const tallerFiles = ["src/game/ui/workshop.ts", "src/game/ui/inventory.ts"];
const tallerSrc = tallerFiles.map(read).join("\n");
const consumed = new Map(); // clave -> cita (fichero:línea)
const cite = (file, src, tok) => `${file.replace("src/game/ui/", "ui/")}:${lineOf(src, tok)}`;
tallerFiles.forEach((f) => {
  const src = read(f);
  for (const x of src.matchAll(/\bt\("([a-zA-Z0-9_.\-]+)"/g)) if (!consumed.has(x[1])) consumed.set(x[1], cite(f, src, x[0]));
  for (const x of src.matchAll(/`([^`$\n]*)\$\{[^}]+\}([^`\n]*)`/g)) {
    const pre = x[1], suf = x[2];
    if (!pre.includes(".") && !suf.includes(".")) continue;
    const rx = new RegExp("^" + pre.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "[^.]+(?:\\.[^.]+)*" + suf.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "$");
    // Dominio real de sp.${sel}: solo SUPER_IDS (supers.ts); sp.stats no es producible ni se consume.
    const spIds = pre === "sp." && suf === "" ? [...read("src/game/supers.ts").match(/SUPER_IDS[^=]*=\s*\[([^\]]+)\]/)[1].matchAll(/"([a-z]+)"/g)].map((y) => y[1]) : null;
    for (const k of allKeys) if (rx.test(k) && (!spIds || spIds.includes(k.slice(pre.length))) && !consumed.has(k)) consumed.set(k, `${cite(f, src, x[0])} (plantilla \`${pre}${"${…}"}${suf}\`)`);
  }
});
// Literales sueltos del fichero (listas de claves, ternarios sin t() directo)
for (const k of allKeys) if (!consumed.has(k) && tallerSrc.includes(`"${k}"`)) {
  const f = tallerFiles.find((x) => read(x).includes(`"${k}"`));
  consumed.set(k, `${cite(f, read(f), `"${k}"`)} (literal en fichero)`);
}
const universe = new Set([...consumed.keys(), ...allKeys.filter((k) => k.startsWith("shop."))]);

// --- Uso real global: barrido completo de src/** (incluido src/game/ui/** y main.ts) ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const dynPrefixes = [...new Set([...corpus.matchAll(/`([A-Za-z][A-Za-z0-9_.-]*)\$\{/g)].map((x) => x[1]).filter((p) => p.includes(".") && p.length >= 3))];
const usedGlobal = (k) => corpus.includes(k) || dynPrefixes.some((p) => k.startsWith(p) && k.length > p.length);
// Patrones dinámicos de la tienda (uso citado): t(`shop.crate.${id}`), t(`shop.err.${reason}`), t(`shop.where.${r}`) en ui/shop.ts
const shopSrc = read("src/game/ui/shop.ts");
const shopDyn = [...shopSrc.matchAll(/t\(`(shop\.[^`]+\$\{[^}]+\}[^`]*)`/g)].map((x) => `ui/shop.ts:${lineOf(shopSrc, x[0])} \`${x[1]}\``);
const inShopTs = corpusFiles.some((f) => f.endsWith(join("ui", "shop.ts")));
const placeholders = (v) => [...(v ?? "").matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
const esc = (s) => (s ?? "—").replaceAll("|", "\\|");

const rows = [];
for (const k of [...universe].sort()) {
  const en = EN.get(k), es = ES.get(k), probs = [];
  if (en === undefined || es === undefined) probs.push(`falta ${en === undefined ? "EN" : "ES"} (src EN:${srcOf(EN, k)} ES:${srcOf(ES, k)})`);
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacía");
  if (en !== undefined && es !== undefined && placeholders(en) !== placeholders(es)) probs.push(`huecos EN{${placeholders(en)}} ES{${placeholders(es)}}`);
  const ident = en !== undefined && es !== undefined && en === es;
  if (ident) probs.push("ES=EN");
  const used = usedGlobal(k);
  if (!used) probs.push("sin uso");
  rows.push({ k, en, es, probs, used, ident, cite: consumed.get(k) ?? "DICCIONARIO (shop.*)" });
}
const c = (f) => rows.filter(f).length;
console.log(`Universo taller/inventario: ${rows.length} claves (${consumed.size} consumidas en ui/workshop.ts+ui/inventory.ts, +${rows.length - consumed.size} shop.* solo de diccionario).`);
console.log(`Resumen: completas/usadas ${c((r) => !r.probs.length || (r.probs.length === 1 && r.probs[0] === "ES=EN"))}, falta par ${c((r) => r.probs.some((p) => p.startsWith("falta")))}, vacías ${c((r) => r.probs.includes("vacía"))}, huecos descuadrados ${c((r) => r.probs.some((p) => p.startsWith("huecos")))}, sin uso ${c((r) => r.probs.includes("sin uso"))}, ES=EN ${c((r) => r.ident)}.`);
console.log("\n| Clave | Consume (taller) | Problema | EN / ES |");
console.log("|---|---|---|---|");
for (const r of rows.filter((r) => r.probs.length)) console.log(`| ${r.k} | ${esc(r.cite)} | ${r.probs.join("; ")} | ${esc(r.en)} / ${esc(r.es)} |`);
console.log(`\nPrefijos de plantilla en taller/inventario ya expandidos contra diccionario; dinámicos globales con punto: ${dynPrefixes.length} patrones.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** (ui/shop.ts incluido: ${inShopTs}) + index.html; toda clave "sin uso" tiene 0 hits literales y ningún patrón dinámico la produce.`);
console.log(`Patrones dinámicos de tienda contados como uso: ${shopDyn.join("; ") || "ninguno"}.`);
console.log("Nota: sp.stats ({a} en i18n.ts) queda fuera del universo y sin consumo real: la plantilla sp.${sel} solo toma SUPER_IDS (src/game/supers.ts:7) y no hay literal en src/**.");
