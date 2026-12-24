// Inventario de acciones jugables y su equivalente táctil (tarea movil-tactil, base reloj 49e9068d).
// Uso: node tools/tactil-inventario.mjs   (desde la raíz del repo; sin dependencias)
// Lee los botones data-b de src/game/touch.ts, el mapeo táctil de input.read() en input.ts
// y los controles táctiles de colocación. Sale por stdout en markdown.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const touch = read("src/game/touch.ts"), input = read("src/game/input.ts");
const furn = read("src/game/furnmode.ts"), css = read("src/game/game.css");
const dialog = read("src/game/ui/dialog.ts"), start = read("src/game/ui/start.ts"), main = read("src/game/main.ts");
const common = read("src/game/ui/common.ts");
const cite = (src, name, token) => {
  const i = src.indexOf(token);
  return i < 0 ? `${name}:—` : `${name}:${src.slice(0, i).split("\n").length}`;
};
const has = (src, t) => src.includes(t);
const touchBlock = input.slice(input.indexOf("const t = this.touch;"), input.indexOf("const len = Math.hypot"));
const btn = (b) => (has(touch, `data-b="${b}"`) ? "botón" : "SIN");
const map = (t) => (has(touchBlock, t) ? "mapeado" : "sin mapear");
const si = (cond, txt) => (cond ? txt : "SIN");

// [acción, teclado/mando, condición táctil, texto si hay, cita]
const rowsDef = [
  ["Moverse", "WASD / stick", has(touch, 'data-zone="stick"'), "stick virtual izq.", cite(touch, "touch.ts", 'data-zone="stick"')],
  ["Mirar", "ratón / stick der.", has(touch, 'data-zone="look"'), "arrastre zona der. (+desde disparar)", cite(touch, "touch.ts", 'data-zone="look"')],
  ["Disparar", "clic izq. / RT", btn("fire") !== "SIN" && map("t.fire") === "mapeado", "botón ● mantenido", cite(touch, "touch.ts", 'data-b="fire"')],
  ["Apuntar", "clic der. / LT", btn("aim") !== "SIN", "botón ◎ alterna", cite(touch, "touch.ts", 'data-b="aim"')],
  ["Saltar", "Espacio / Ⓐ", btn("jump") !== "SIN", "botón ⤒", cite(touch, "touch.ts", 'data-b="jump"')],
  ["Correr", "Shift / L3", has(touch, "STICK_R * 1.15"), "empujar el stick a fondo", cite(touch, "touch.ts", "STICK_R * 1.15")],
  ["Agacharse", "C / Ⓑ", btn("crouch") !== "SIN", "botón ⤓ mantenido", cite(touch, "touch.ts", 'data-b="crouch"')],
  ["Recargar", "R / Ⓧ pulsar", btn("reload") !== "SIN" && map('tp("reload")') === "mapeado", "botón R", cite(input, "input.ts", 'tp("reload")')],
  ["Usar / interactuar (tap)", "E / Ⓧ mantener", btn("use") !== "SIN" && map('tp("use")') === "mapeado", "botón E (pulsar)", cite(input, "input.ts", 'tp("use")')],
  ["Recoger/equipar del suelo (mantener E)", "E mantenido", has(touch, "useHeld") && has(touchBlock, "t.useHeld"), "botón E mantenido", cite(touch, "touch.ts", "useHeld")],
  ["Cambiar arma", "Q/rueda / Ⓨ", btn("swap") !== "SIN", "botón ⇄ (alterna 1/2)", cite(touch, "touch.ts", 'data-b="swap"')],
  ["Granada", "G / RB", btn("nade") !== "SIN", "botón ✹", cite(touch, "touch.ts", 'data-b="nade"')],
  ["Súper", "V / LB+RB", btn("super") !== "SIN", "botón ✦", cite(touch, "touch.ts", 'data-b="super"')],
  ["Equipamiento (gadget)", "X / LB", btn("gadget") !== "SIN" && map('tp("gadget")') === "mapeado", "botón ◆", cite(touch, "touch.ts", 'data-b="gadget"')],
  ["Gancho mantenido (gadgetHeld)", "X mantenido", has(touchBlock, "t.gadgetHeld"), "botón ◆ mantenido", cite(input, "input.ts", "t.gadgetHeld")],
  ["Patada", "Z / R3", btn("kick") !== "SIN" && map('tp("kick")') === "mapeado", "botón de patada", cite(touch, "touch.ts", 'data-b="kick"')],
  ["Luz/láser del arma", "T / ✚↑", btn("light") !== "SIN" && map('tp("light")') === "mapeado", "botón de luz", cite(touch, "touch.ts", 'data-b="light"')],
  ["Inspeccionar arma", "F / ✚↓", btn("inspect") !== "SIN" && map('tp("inspect")') === "mapeado", "botón de inspección", cite(touch, "touch.ts", 'data-b="inspect"')],
  ["Inventario", "Tab/I / View", btn("inv") !== "SIN", "botón ☰", cite(touch, "touch.ts", 'data-b="inv"')],
  ["Pausa", "Esc / Start", btn("pause") !== "SIN", "botón II", cite(touch, "touch.ts", 'data-b="pause"')],
  ["Mapa grande", "M / ✚→", btn("map") !== "SIN", "botón de mapa", cite(touch, "touch.ts", 'data-b="map"')],
  ["Colocación: elegir, rejilla, resto", "1–9/T/QE/clic/R/F/G/Esc", has(furn, "data-fb=") && has(css, "body.touch #furnbar .fh-slot"), "chips 44px + barra táctil + botones HUD", cite(furn, "furnmode.ts", "data-fb=")],
  ["Zoom del visor 3D (menús)", "rueda / gatillos", has(common, "pinch") || has(common, "zoomBy") && has(common, 'data-zoom'), "—", cite(common, "common.ts", "zoomBy")],
  ["Renombrar (texto con OSK propia)", "teclado", has(dialog, "data-k="), "teclado en pantalla", cite(dialog, "dialog.ts", "data-k=")],
  ["Nombre de jugador (texto libre)", "campo de texto", false, "SIN (sin OSK en ese campo)", cite(start, "start.ts", "data-name")],
  ["Nota de sesión F9 (texto, dev)", "F9 + texto", has(main, "sessionnote") && has(touch, "sessionnote"), "SIN (sin OSK ni botón)", cite(main, "main.ts", "sessionnote")],
];
const sin = rowsDef.filter((r) => !r[2]);
console.log("| Acción | Teclado/mando | Táctil | Fuente |");
console.log("|---|---|---|---|");
for (const [a, kb, ok, txt, src] of rowsDef) console.log(`| ${a} | ${kb} | ${ok ? txt : si(false, "SIN")} | ${src} |`);
const jugables = sin.filter((r) => !/Renombrar|Nombre|Nota|Zoom/.test(r[0]));
console.log(`\nSIN jugables (Frame/colocación): ${jugables.length} [${jugables.map((r) => r[0]).join("; ")}]. Otros SIN: ${sin.length - jugables.length} (zoom de visor y textos libres).`);
