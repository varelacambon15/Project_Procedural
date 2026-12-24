// Inventario de textos del HUD en juego (tarea hud-textos, base reloj 49e9068d).
// Uso: node tools/hud-inventario.mjs   (desde la raíz; sin dependencias)
// Criterio de universo (consumidor citado): la capa HUD que pinta el overlay de partida —
//  - ficheros dedicados escaneados enteros: ui/modulehud.ts, bossbar.ts, reticles.ts, galleryfx.ts (HUD de galería);
//  - zonas de main.ts acotadas por anclas que escriben en DOM del HUD: hud() (arma/munición/hint), superHud/
//    gadgetHud/nadeHud (títulos gd./gr.), creditsHud (tension.hudRisk), xpHud, aviso afx.onFire, renderHuntTerm,
//    healthHud+campaignHud+objMarkHud (vida/escudo, modestatus, objetivo cpobj, marca), prompt/pickcard, tipsTick (tip.*);
//  - index.html: data-i18n dentro de #crhud (unit.cr);
//  - barras de enemigo/jefe: patrón kindName foe.${key}/dummy.${key} (dummies.ts:10, pintado en :919) expandido;
//  - familia de diccionario hud/hint (*.hud, hint.*, tension.hudRisk) para cazar huérfanas sin consumidor HUD.
// No incluye toast() genérico de menús ni t(variable) de productores ajenos (se listan como patrones al final).
// Par ES/EN sobre diccionarios fusionados como en runtime (i18n.ts y luego i18n-menus.ts encima),
// huecos {} emparejados, y uso real con barrido completo de src/** + index.html (lección taller-textos):
// literal en corpus o producido por un patrón dinámico t(`prefijo${...}`) citado en el barrido.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const lineOf = (src, tok) => { const i = src.indexOf(tok); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const menus = read("src/i18n-menus.ts"), i18n = read("src/i18n.ts"), main = read("src/game/main.ts");
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
function dict(text) {
  const m = new Map();
  for (const x of text.matchAll(/"([a-zA-Z0-9_.\-]+)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
  return m;
}
const I_EN = dict(seg(i18n, "const en", "const es")), I_ES = dict(seg(i18n, "const es", "Object.assign(en"));
const M_EN = dict(seg(menus, "MENUS_EN", "MENUS_ES")), M_ES = dict(seg(menus, "MENUS_ES"));
const EN = new Map([...I_EN, ...M_EN]), ES = new Map([...I_ES, ...M_ES]); // menus pisa a i18n, como en runtime
const srcOf = (m, k) => (m === EN ? M_EN.has(k) : M_ES.has(k)) ? "i18n-menus" : (I_EN.has(k) || I_ES.has(k)) ? "i18n.ts" : "—";
const allKeys = [...new Set([...EN.keys(), ...ES.keys()])];

// --- Zonas HUD ---
const slice = (a, b) => main.slice(main.indexOf(a), b ? main.indexOf(b, main.indexOf(a)) : undefined);
const zones = [
  ["ui/modulehud.ts", read("src/game/ui/modulehud.ts"), 0],
  ["bossbar.ts", read("src/game/bossbar.ts"), 0],
  ["reticles.ts", read("src/game/reticles.ts"), 0],
  ["galleryfx.ts", read("src/game/galleryfx.ts"), 0],
  ["main.ts hud()", slice("function hud() {", "// ---------- Módulos de información"), main.indexOf("function hud() {")],
  ["main.ts super/gadget/nade", slice("const superHud = () => {", "// Daltonismo"), main.indexOf("const superHud = () => {")],
  ["main.ts creditsHud", slice("function creditsHud() {", "// ---------- Nivel y habilidades"), main.indexOf("function creditsHud() {")],
  ["main.ts xpHud", slice("function xpHud(", "let machineT"), main.indexOf("function xpHud(")],
  ["main.ts aviso afx", slice("afx.onFire = (id) =>", "\n").split("\n")[0], main.indexOf("afx.onFire = (id) =>")],
  ["main.ts renderHuntTerm", slice("function renderHuntTerm() {", "function startRaid()"), main.indexOf("function renderHuntTerm() {")],
  ["main.ts health/campaign/objMark", slice("function healthHud() {", "// Arriba a la derecha: mapa 2D"), main.indexOf("function healthHud() {")],
  ["main.ts prompt/pickcard", slice('$("prompt").hidden = !ground', "if (f.slot1 && inv.equip[0])"), main.indexOf('$("prompt").hidden = !ground')],
  ["main.ts tipsTick", slice("function tipsTick(", "// usado por las pruebas automáticas"), main.indexOf("function tipsTick(")],
];
const consumed = new Map(); // clave -> cita
const varPatterns = [];
const escRx = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
for (const [name, text, base] of zones) {
  const absLine = (tok) => (base ? main.slice(0, base).split("\n").length - 1 : 0) + lineOf(text, tok);
  for (const x of text.matchAll(/\bt\("([a-zA-Z0-9_.\-]+)"/g)) if (!consumed.has(x[1])) consumed.set(x[1], `${name}:${absLine(x[0])}`);
  for (const x of text.matchAll(/`([^`$\n]*)\$\{[^}]+\}([^`\n]*)`/g)) {
    const pre = x[1], suf = x[2];
    if (!pre.includes(".") && !suf.includes(".")) continue;
    const rx = new RegExp("^" + escRx(pre) + "[^.]+(?:\\.[^.]+)*" + escRx(suf) + "$");
    for (const k of allKeys) if (rx.test(k) && !consumed.has(k)) consumed.set(k, `${name}:${absLine(x[0])} (plantilla \`${pre}${"${…}"}${suf}\`)`);
  }
  for (const x of text.matchAll(/\bt\((?!\s*["`])([A-Za-z_$][\w$.[\]]*(?:\([^)]*\))?)/g)) varPatterns.push(`${name}:${absLine(x[0])} t(${x[1]}…)`);
}
// index.html: data-i18n dentro de la línea de #crhud
const html = read("index.html");
html.split("\n").forEach((ln, i) => {
  if (!ln.includes('id="crhud"')) return;
  for (const x of ln.matchAll(/data-i18n="([a-zA-Z0-9_.\-]+)"/g)) if (!consumed.has(x[1])) consumed.set(x[1], `index.html:${i + 1} (#crhud)`);
});
// Barras de enemigo/jefe: kindName en dummies.ts
const dummies = read("src/game/dummies.ts");
for (const k of allKeys.filter((k) => k.startsWith("foe.") || k.startsWith("dummy.")))
  if (!consumed.has(k)) consumed.set(k, `dummies.ts:${lineOf(dummies, "kindName")} (patrón foe./dummy., barra :${lineOf(dummies, "hpname")})`);
// Auditoría de dominio: toda plantilla de zona HUD se contrasta con los valores reales que el
// código puede pasarle (uniones de tipos y registros citados); una clave producible ausente del
// diccionario entra en el universo y sale como falta de par/vacía, no se esconde tras la expansión.
const unionOf = (file, type) => {
  const src = read(file), m = src.match(new RegExp("type " + type + " = ([^;]+);"));
  return m ? [...new Set([...m[1].matchAll(/"([A-Za-z0-9_]+)"/g)].map((x) => x[1]))] : [];
};
const domains = [
  ["wavemods.ts", "WaveModifier", (v) => [`wm.${v}`, `wm.d.${v}`]],
  ["gadgets.ts", "GadgetKind", (v) => [`gd.${v}`]],
  ["grenades.ts", "GrenadeKind", (v) => [`gr.${v}`]],
  ["tips.ts", "TipId", (v) => [`tip.${v}`, `tip.${v}.d`]],
  ["weapons/types.ts", "RarityId", (v) => [`rarity.${v}`]],
  ["roomevent.ts", "Good", (v) => [`ev.buy.${v}`]],
  ["armor.ts", "ArmorEpic", (v) => [`ar.fx.${v}`]],
  ["armor.ts", "ArmorLegendary", (v) => [`ar.fx.${v}`]],
];
for (const [file, type, mk] of domains) {
  const src = read(`src/${file.startsWith("weapons") ? file : "game/" + file}`);
  const at = lineOf(src, "type " + type);
  for (const v of unionOf(`src/${file.startsWith("weapons") ? file : "game/" + file}`, type))
    for (const k of mk(v)) if (!consumed.has(k)) consumed.set(k, `dominio ${file}:${at} (${type})`);
}
{
  const defSrc = read("src/game/defense.ts"), builds = defSrc.slice(defSrc.indexOf("BUILDINGS") >= 0 ? defSrc.indexOf("BUILDINGS") : defSrc.indexOf("export const BUILDS"), defSrc.indexOf("];", defSrc.indexOf("export const BUILDS")));
  for (const x of builds.matchAll(/id: "([a-z]+)"/g)) { const k = `df.b.${x[1]}`; if (!consumed.has(k)) consumed.set(k, `dominio defense.ts:${lineOf(defSrc, "export const BUILDS")} (BUILDS)`); }
  // kindName (dummies.ts:10): prueba foe.<k> y solo si falta usa dummy.<k>; falta real = ninguno de los dos en EN+ES.
  for (const x of dummies.matchAll(/^\s{2}(\w+): \{ key:/gm)) {
    const foeK = `foe.${x[1]}`, dumK = `dummy.${x[1]}`;
    const has = (k) => EN.has(k) && ES.has(k);
    if (!has(foeK) && !has(dumK) && !consumed.has(foeK)) consumed.set(foeK, `dominio dummies.ts:${lineOf(dummies, "key:")} (KINDS sin foe ni dummy)`);
  }
}
// Familia de diccionario hud/hint (caza de huérfanas)
const family = allKeys.filter((k) => /(^|\.)hud(\.|$)/i.test(k) || k.startsWith("hint."));
const universe = new Set([...consumed.keys(), ...family]);

// --- Uso real global: barrido completo de src/** (incluido ui/** y main.ts) + index.html ---
const files = [];
const walk = (d) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith(".ts") && files.push(p); } };
walk(join(root, "src"));
const corpusFiles = files.filter((f) => !f.endsWith("i18n.ts") && !f.endsWith("i18n-menus.ts"));
const corpus = corpusFiles.map((f) => readFileSync(f, "utf8")).join("\n") + html;
const dynPrefixes = [...new Set([...corpus.matchAll(/`([A-Za-z][A-Za-z0-9_.-]*)\$\{/g)].map((x) => x[1]).filter((p) => p.includes(".") && p.length >= 3))];
const usedGlobal = (k) => corpus.includes(k) || dynPrefixes.some((p) => k.startsWith(p) && k.length > p.length);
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
  rows.push({ k, en, es, probs, used, ident, cite: consumed.get(k) ?? "DICCIONARIO (familia hud/hint)" });
}
const c = (f) => rows.filter(f).length;
console.log(`Universo HUD: ${rows.length} claves (${consumed.size} consumidas en zonas HUD, +${rows.length - consumed.size} de familia hud/hint solo diccionario; familia en diccionario: ${family.length}).`);
console.log(`Resumen: completas/usadas ${c((r) => !r.probs.length || (r.probs.length === 1 && r.probs[0] === "ES=EN"))}, falta par ${c((r) => r.probs.some((p) => p.startsWith("falta")))}, vacías ${c((r) => r.probs.includes("vacía"))}, huecos descuadrados ${c((r) => r.probs.some((p) => p.startsWith("huecos")))}, sin uso ${c((r) => r.probs.includes("sin uso"))}, ES=EN ${c((r) => r.ident)}.`);
console.log("\n| Clave | Consume (HUD) | Problema | EN / ES |");
console.log("|---|---|---|---|");
for (const r of rows.filter((r) => r.probs.length)) console.log(`| ${r.k} | ${esc(r.cite)} | ${r.probs.join("; ")} | ${esc(r.en)} / ${esc(r.es)} |`);
console.log(`\nZonas escaneadas: ${zones.map(([n, t]) => `${n} (${(t.match(/\bt\(/g) ?? []).length} t)`).join(", ")}.`);
console.log(`Barrido completo: ${corpusFiles.length} ficheros .ts de src/** + index.html; patrones dinámicos con punto: ${dynPrefixes.length}; toda clave "sin uso" tiene 0 hits literales y ningún patrón la produce.`);
console.log(`Patrones t(variable) en zonas HUD (productores fuera de la zona, no expandidos): ${[...new Set(varPatterns)].join("; ") || "ninguno"}.`);
