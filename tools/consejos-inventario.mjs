// Inventario de consejos/pistas y sus claves ES/EN (tarea consejos-completos, base reloj 49e9068d).
// Uso: node tools/consejos-inventario.mjs   (desde la raíz del repo; sin dependencias)
// Sistemas: avisos de primera vez (tips.ts → tip.<id>[.d], mostrados en main.ts), consejo de carga
// (loading.ts LOAD_TIP_COUNT → load.tip.N), tablón del hall (hallprops.ts → hb.tip.N), pistas de salas
// secretas (raidgen.ts RAID_THEMES → se.hint.<tema>, mostradas en raidextras.ts) y hints de controles
// (hint.kbm/hint.pad en main.ts). Comprueba presencia en EN y ES en i18n.ts + i18n-menus.ts.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const i18n = read("src/i18n.ts"), menus = read("src/i18n-menus.ts");
const tips = read("src/game/tips.ts"), loading = read("src/game/loading.ts");
const hall = read("src/game/hallprops.ts"), raidgen = read("src/game/raidgen.ts");
const main = read("src/game/main.ts"), raidX = read("src/game/raidextras.ts");
const start = read("src/game/ui/start.ts");
const lineOf = (src, tok) => { const i = src.indexOf(tok); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
const dict = (text) => { const m = new Map(); for (const x of text.matchAll(/"((?:tip\.|load\.tip|hb\.(?:tip|note|poster)|se\.hint\.|hint\.|set\.tips)[\w.]*)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]); return m; };
const EN = new Map([...dict(seg(i18n, "const en", "const es")), ...dict(seg(menus, "MENUS_EN", "MENUS_ES"))]);
const ES = new Map([...dict(seg(i18n, "const es", "Object.assign(en")), ...dict(seg(menus, "MENUS_ES"))]);

const tipIds = [...tips.slice(tips.indexOf("export const TIPS"), tips.indexOf("];", tips.indexOf("export const TIPS"))).matchAll(/id: "(\w+)"/g)].map((m) => m[1]);
const loadCount = Number(/LOAD_TIP_COUNT = (\d+)/.exec(loading)[1]);
const hbCount = Number(/Math\.random\(\) \* (\d+)\)\}/.exec(hall.slice(hall.indexOf("hb.tip.")))[1]);
const themes = [...raidgen.slice(raidgen.indexOf("RAID_THEMES"), raidgen.indexOf("];", raidgen.indexOf("RAID_THEMES"))).matchAll(/\{\s*id: "(\w+)"/g)].map((m) => m[1]);

const noteIdx = [...hall.matchAll(/t\("hb\.(note|poster)\.(\d+s?)"\)/g)].map((m) => `hb.${m[1]}.${m[2]}`);
const rows = []; // [clave, sistema, cita declaración, cita muestra]
for (const k of [...new Set(noteIdx)]) rows.push([k, "tablón notas/carteles", `hallprops.ts:${lineOf(hall, "hb.note.")}`, `hallprops.ts:${lineOf(hall, `"${k}"`)}`]);
rows.push(["load.tipLabel", "carga (rótulo)", "loading.ts:119", "loading.ts:119"]);
for (const id of tipIds) for (const suf of ["", ".d"]) rows.push([`tip.${id}${suf}`, "primera vez", `tips.ts:${lineOf(tips, `id: "${id}"`)}`, `main.ts:${lineOf(main, "tip.${id}")}`]);
for (let i = 0; i < loadCount; i++) rows.push([`load.tip.${i}`, "carga", `loading.ts:9 (LOAD_TIP_COUNT=${loadCount})`, `loading.ts:${lineOf(loading, "load.tip.${pickTip()}")}`]);
for (let i = 0; i < hbCount; i++) rows.push([`hb.tip.${i}`, "tablón hall", `hallprops.ts:${lineOf(hall, "hb.tip.")}`, `hallprops.ts:${lineOf(hall, "hb.tip.")}`]);
for (const th of themes) rows.push([`se.hint.${th}`, "secreta", `raidgen.ts:${lineOf(raidgen, `id: "${th}"`)}`, `raidextras.ts:${lineOf(raidextrasOr(raidX), "se.hint.")}`]);
rows.push(["hint.kbm", "controles", `main.ts:${lineOf(main, "hint.kbm")}`, `main.ts:${lineOf(main, "hint.kbm")}`]);
rows.push(["hint.pad", "controles", `main.ts:${lineOf(main, "hint.pad")}`, `main.ts:${lineOf(main, "hint.pad")}`]);
for (const k of ["set.tips", "set.tipsAgain", "set.tipsAgainBtn", "set.tipsReset"]) rows.push([k, "ajustes avisos", `start.ts:${lineOf(start, k.replace("set.", "")) || lineOf(main, k)}`, `main.ts:${lineOf(main, k)} / start.ts`]);
function raidextrasOr(x) { return x; }

console.log("| Clave | Sistema | Declarado/muestra | ES | EN | Estado |");
console.log("|---|---|---|---|---|---|");
let gaps = 0;
const expected = new Set();
for (const [k, sys, decl, show] of rows) {
  expected.add(k);
  const es = ES.has(k), en = EN.has(k);
  let estado = es && en ? "completo" : en ? "falta ES" : es ? "falta EN" : "SIN CLAVE";
  if (estado !== "completo") gaps++;
  // Paridad de {k} en los avisos (se sustituye por la tecla): si difiere, no es legible igual.
  if (k.endsWith(".d") && es && en && (EN.get(k).includes("{k}") !== ES.get(k).includes("{k}"))) { estado += " + {k} no emparejado"; gaps++; }
  if ((es && !ES.get(k).trim()) || (en && !EN.get(k).trim())) { estado += " + valor vacío"; gaps++; }
  if (es && en && ES.get(k) === EN.get(k)) { estado += " + ES=EN idénticos"; gaps++; }
  console.log(`| ${k} | ${sys} | ${decl} → ${show} | ${es ? "sí" : "—"} | ${en ? "sí" : "—"} | ${estado} |`);
}
const allKeys = new Set([...EN.keys(), ...ES.keys()]);
const unused = [...allKeys].filter((k) => !expected.has(k)).sort();
console.log(`\nClaves de consejos: ${expected.size} esperadas. Huecos (falta ES/EN, sin clave o {k} descuadrado): ${gaps}.`);
console.log(`Claves sin uso en las familias tip/hint/load.tip/hb.tip/se.hint/set.tips: ${unused.length}${unused.length ? " [" + unused.join(", ") + "]" : ""}.`);
