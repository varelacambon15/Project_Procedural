// Inventario de textos de menús (tarea menus-textos, base reloj 49e9068d).
// Uso: node tools/menus-textos-inventario.mjs   (desde la raíz; sin dependencias)
// Claves: MENUS_EN/MENUS_ES de i18n-menus.ts + claves de menú que viven en i18n.ts
// (prefijos ui./set./c./shop./save./dlg./hint. consumidos por ui/ y main.ts).
// Por clave: presente ES/EN, no vacía, huecos {x} emparejados, ES=EN, duplicadas en el dict,
// solapes con i18n.ts y uso real en src/** + index.html (literal o construcción dinámica).
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const lineOf = (src, tok) => { const i = src.indexOf(tok); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const menus = read("src/i18n-menus.ts"), i18n = read("src/i18n.ts");
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
function dict(text) {
  const m = new Map(), dups = [];
  for (const x of text.matchAll(/"([a-zA-Z0-9_.\-]+)":\s*"((?:[^"\\]|\\.)*)"/g)) {
    if (m.has(x[1])) dups.push(x[1]);
    m.set(x[1], x[2]);
  }
  return { m, dups };
}
const MEN_EN = dict(seg(menus, "MENUS_EN", "MENUS_ES")), MEN_ES = dict(seg(menus, "MENUS_ES"));
const I_EN = dict(seg(i18n, "const en", "const es")), I_ES = dict(seg(i18n, "const es", "Object.assign(en"));
// Prefijos de menú que viven en i18n.ts (consumidos por ui/ y por main.ts en pantallas de menú).
const MENU_PREFIX = ["ui.", "set.", "c.", "shop.", "save.", "dlg.", "hint."];
const inI18nMenu = (k) => MENU_PREFIX.some((p) => k.startsWith(p));
const menuInI18n = [...new Set([...I_EN.m.keys(), ...I_ES.m.keys()].filter(inI18nMenu))].sort();

// Uso real: todo src/** salvo los dos diccionarios, más index.html (data-i18n).
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpus = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts")).map((f) => readFileSync(f, "utf8")).join("\n") + read("index.html");
const dynPrefixes = [...new Set([...corpus.matchAll(/`([A-Za-z][A-Za-z0-9_.-]*)\$\{/g)].map((x) => x[1]).filter((p) => p.includes(".") && p.length >= 3))];
const litUsed = (k) => corpus.includes(k);
const dynUsed = (k) => dynPrefixes.some((p) => k.startsWith(p) && k.length > p.length);
const placeholders = (v) => [...(v ?? "").matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");

const rows = [], counts = { completaUsada: 0, faltaPar: 0, vacia: 0, huecos: 0, sinUso: 0, identica: 0 };
function classify(k, enM, esM, srcName) {
  const en = enM.get(k), es = esM.get(k);
  const probs = [];
  if (en === undefined || es === undefined) probs.push(`falta ${en === undefined ? "EN" : "ES"}`);
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) probs.push("vacía");
  if (en !== undefined && es !== undefined && placeholders(en) !== placeholders(es)) probs.push(`huecos EN{${placeholders(en)}} ES{${placeholders(es)}}`);
  const ident = en !== undefined && es !== undefined && en === es;
  if (ident) probs.push("ES=EN");
  const usedLit = litUsed(k), usedDyn = dynUsed(k);
  if (!usedLit && !usedDyn) probs.push("sin uso");
  rows.push({ k, src: srcName, en, es, probs, usedLit, usedDyn, ident });
}
for (const k of [...new Set([...MEN_EN.m.keys(), ...MEN_ES.m.keys()])].sort()) classify(k, MEN_EN.m, MEN_ES.m, "i18n-menus");
for (const k of menuInI18n) classify(k, I_EN.m, I_ES.m, "i18n.ts");
for (const r of rows) {
  if (!r.probs.length || (r.probs.length === 1 && r.probs[0] === "ES=EN")) counts.completaUsada++;
  if (r.probs.some((p) => p.startsWith("falta"))) counts.faltaPar++;
  if (r.probs.includes("vacía")) counts.vacia++;
  if (r.probs.some((p) => p.startsWith("huecos"))) counts.huecos++;
  if (r.probs.includes("sin uso")) counts.sinUso++;
  if (r.ident) counts.identica++;
}
console.log(`Claves de menú: ${MEN_EN.m.size} (i18n-menus EN) / ${MEN_ES.m.size} (ES); en i18n.ts con prefijo de menú: ${menuInI18n.length}.`);
console.log(`Duplicadas en dict: menusEN [${MEN_EN.dups.join(", ")}] menusES [${MEN_ES.dups.join(", ")}] i18nEN [${I_EN.dups.join(", ")}] i18nES [${I_ES.dups.join(", ")}].`);
const overlap = [...MEN_EN.m.keys()].filter((k) => I_EN.m.has(k) || I_ES.m.has(k));
console.log(`Solapes menus∩i18n.ts (menus gana por Object.assign): ${overlap.length ? overlap.join(", ") : "0"}.`);
console.log(`Resumen: completas/usadas ${counts.completaUsada}, falta par ${counts.faltaPar}, vacías ${counts.vacia}, huecos descuadrados ${counts.huecos}, sin uso ${counts.sinUso}, ES=EN ${counts.identica}.`);
console.log("\n| Clave | Fuente | Problema | Uso | EN / ES |");
console.log("|---|---|---|---|---|");
for (const r of rows.filter((r) => r.probs.length)) console.log(`| ${r.k} | ${r.src} | ${r.probs.join("; ")} | ${r.usedLit ? "literal" : r.usedDyn ? `dinámica (${dynPrefixes.filter((p) => r.k.startsWith(p)).join(",")})` : "—"} | ${r.en ?? "—"} / ${r.es ?? "—"} |`);
console.log(`\nPrefijos dinámicos detectados en consumidores: ${dynPrefixes.join(", ")}.`);
