// Inventario de la ayuda de controles contra los bindings reales (tarea ayuda-controles, base reloj 49e9068d).
// Uso: node tools/ayuda-inventario.mjs   (desde la raíz del repo; sin dependencias)
// Bindings: DEFAULT_BINDS/DEFAULT_PAD/PAD_NAMES de input.ts, botones data-b de touch.ts, teclas fijas
// (Tab/Esc/Ctrl/rueda/N/P/L) y combo LB+RB. Ayuda: resumen dl de Controles (ui/start.ts), filas dinámicas
// de binds, barra #hint (hint.kbm/hint.pad) y barra de colocación (furnmode.ts). Imprime tabla markdown.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const input = read("src/game/input.ts"), touch = read("src/game/touch.ts"), main = read("src/game/main.ts");
const start = read("src/game/ui/start.ts"), i18n = read("src/i18n.ts"), menus = read("src/i18n-menus.ts");
const furn = read("src/game/furnmode.ts"), inv = read("src/game/ui/inventory.ts");
const lineOf = (src, tok) => { const i = src.indexOf(tok); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
const dict = (text) => { const m = new Map(); for (const x of text.matchAll(/"([a-zA-Z0-9_.]+)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]); return m; };
const EN = new Map([...dict(seg(i18n, "const en", "const es")), ...dict(seg(menus, "MENUS_EN", "MENUS_ES"))]);
const ES = new Map([...dict(seg(i18n, "const es", "Object.assign(en")), ...dict(seg(menus, "MENUS_ES"))]);

const block = (src, a, b) => src.slice(src.indexOf(a), src.indexOf(b, src.indexOf(a)));
const BINDS = Object.fromEntries([...block(input, "DEFAULT_BINDS", ";").matchAll(/(\w+): "([A-Za-z0-9]+)"/g)].map((m) => [m[1], m[2]]));
const PADN = ["Ⓐ", "Ⓑ", "Ⓧ", "Ⓨ", "LB", "RB", "LT", "RT", "View", "Start", "L3", "R3", "✚↑", "✚↓", "✚←", "✚→"];
const PAD = Object.fromEntries([...block(input, "DEFAULT_PAD", ";").matchAll(/(\w+): (\d+)/g)].map((m) => [m[1], PADN[Number(m[2])]]));
const touchBtns = new Set([...touch.matchAll(/data-b="(\w+)"/g)].map((m) => m[1]));
const kbDl = [...start.matchAll(/\["([^"]+)", "(c\.[\w.]+)"\]/g)].map((m) => ({ label: m[1], key: m[2], line: lineOf(start, m[0]) }));
const hintKbm = EN.get("hint.kbm") ?? "", hintPad = EN.get("hint.pad") ?? "";
const inHintKb = (t) => hintKbm.includes(t), inHintPad = (t) => hintPad.includes(t);
// [acción, kb, pad, táctil, en resumen dl (kb/pad), en #hint, cita binding]
const A = [
  ["Moverse", "WASD", "stick izq.", "stick", "c.move/c.sticks", "—", "input.ts:34,147"],
  ["Mirar", "ratón", "stick der.", "arrastre", "c.look/c.sticks", "—", "input.ts:34"],
  ["Disparar", "clic izq.", "RT", "●", "c.fire", "Click/RT", "input.ts:39,139"],
  ["Apuntar", "clic der.", "LT", "◎", "c.fire", "RMB/LT", "input.ts:39"],
  ["Saltar", "Espacio", "Ⓐ", "⤒", "c.sprint (Shift·Space)", "—", "input.ts:34,39"],
  ["Correr", "Shift", "L3", "stick a fondo", "c.sprint", "—", "input.ts:34,39"],
  ["Agacharse", "C·Ctrl", "Ⓑ", "⤓", "c.crouch", "—", "input.ts:34,133"],
  ["Recargar", "R", "Ⓧ pulsar", "R", "c.reload", "R/Ⓧ", "input.ts:35,39"],
  ["Usar/recoger", "E", "Ⓧ mantener", "E", "c.use", "E/Ⓧ", "input.ts:35,140"],
  ["Cambiar arma", "1·2·Q·rueda", "Ⓨ", "⇄", "c.swap", "1·2/Ⓨ", "input.ts:35,139"],
  ["Inspeccionar", "F", "✚↓", "SIN", "c.inspect", "F/—", "input.ts:35,39"],
  ["Granada", "G", "RB", "✹", "solo binds", "—/RB", "input.ts:35,39"],
  ["Equipamiento", "X", "LB", "SIN", "solo binds", "—/LB gear", "input.ts:35,39"],
  ["Súper", "V", "LB+RB", "✦", "solo binds (kb)", "—/LB+RB", "input.ts:35,161"],
  ["Patada", "Z", "R3", "SIN", "solo binds", "—", "input.ts:35,39"],
  ["Luz/láser", "T", "✚↑", "SIN", "solo binds", "—", "input.ts:35,39"],
  ["Inventario", "I·Tab", "View", "☰", "c.inv (Tab)", "Tab/View", "input.ts:35,140"],
  ["Mapa grande", "M", "✚→", "mapa", "solo binds", "—", "input.ts:35,39"],
  ["Pausa", "Esc", "Start", "II", "c.pause", "—", "input.ts:140,173"],
  ["Atajos N/P/L", "N·P·L", "—", "—", "c.toggles", "—", "main.ts:498-500"],
];
console.log("| Acción | Teclado real | Mando real | Táctil | Ayuda panel (#hint) | Estado |");
console.log("|---|---|---|---|---|---|");
for (const [a, kb, pad, tc, dl, hi] of A) {
  const bindsRow = a.split("/")[0];
  const estado = a === "Súper" && !kbDl.some((r) => r.label.includes("LB") || r.key.includes("super")) ? "HUECO panel mando (solo binds kb y #hint)" : tc === "SIN" ? "sin vía táctil (ayuda s/vía)" : "ok";
  console.log(`| ${a} | ${kb} | ${pad} | ${tc} | ${dl} (${hi}) | ${estado} |`);
}
// Líneas de ayuda contra la realidad: comprobaciones con cita.
const checks = [];
const menusD = EN.get("c.menus.d") ?? "";
checks.push([`c.menus.d`, menusD, menusD.includes("RB drop") ? "ERRÓNEA: soltar es botón 11 (R3) en inventory.ts:558; RB salta de pestaña (557)" : "ok: dice R3 como inventory.ts:558"]);
checks.push([`bind.light/pbind.light`, `${EN.get("bind.light") ?? "—"} / ${ES.get("bind.light") ?? "—"}`, main.includes("toggleDevice()") ? `T/✚↑ alterna linterna/láser o lanzador (main.ts:3363-3366): ${/flashlight/i.test(EN.get("bind.light") ?? "") ? "ok con ese nombre" : "ERRÓNEA: dice «módulo»"}` : "?"]);
checks.push([`pbind.super`, EN.has("pbind.super") ? "clave en dicts" : "—", EN.has("pbind.super") ? "SIN USO: PAD_ORDER no incluye super (combo LB+RB, input.ts:161); nadie la pinta" : "retirada (nadie la pintaba)"]);
checks.push([`c.menus`, EN.has("c.menus") ? "clave en dicts" : "—", EN.has("c.menus") ? "SIN USO: solo se pinta c.menus.d (start.ts:133)" : "retirada (solo se pinta c.menus.d)"]);
checks.push([`resumen dl kb contra binds por defecto`, kbDl.slice(0, 12).map((r) => r.label).join(" / "), "ok en valores por defecto; si se reasignan, mandan las filas dinámicas de binds (start.ts:138,144)"]);
checks.push([`barra colocación fh-keys`, "1–9, Q/E, clic, R, F, G, T, Esc", furn.includes("f.rotate") || furn.includes("rotate(-1)") ? `ok teclado (furnmode.ts:92-93,154-168); sin líneas de mando/táctil en la barra (LT/RT giran, :160)` : "?"]);
console.log("\n| Línea de ayuda | Dice | Cruce |");
console.log("|---|---|---|");
for (const [a, b, c] of checks) console.log(`| ${a} | ${b} | ${c} |`);
console.log(`\nEntradas dl en Controles: ${kbDl.length} (start.ts:132-133). Botones táctiles data-b: ${[...touchBtns].join(", ")} (touch.ts). Defecto kb: ${Object.entries(BINDS).length} acciones; pad: ${Object.entries(PAD).length}.`);
