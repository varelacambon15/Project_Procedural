// Inventario de acciones jugables y su equivalente en mando (tarea mando-completo).
// Uso: node tools/mando-inventario.mjs   (desde la raíz del repo; sin dependencias)
// Lee DEFAULT_BINDS/DEFAULT_PAD de src/game/input.ts y los huecos cableados a mano
// (sticks, View/Start, cruceta en menús y en furnmode). Sale por stdout en markdown.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const input = read("src/game/input.ts"), furn = read("src/game/furnmode.ts");
const dialog = read("src/game/ui/dialog.ts"), start = read("src/game/ui/start.ts"), main = read("src/game/main.ts");
const cite = (src, name, token) => {
  const i = src.indexOf(token);
  return i < 0 ? `${name}:—` : `${name}:${src.slice(0, i).split("\n").length}`;
};
const block = (src, name) => {
  const i = src.indexOf(`const ${name}`);
  return i < 0 ? "" : src.slice(i, src.indexOf("};", i));
};
const pairs = (src, name) => Object.fromEntries([...block(src, name).matchAll(/(\w+):\s*("(?:[^"]+)"|\d+)/g)].map((m) => [m[1], m[2].replaceAll('"', "")]));
const binds = pairs(input, "DEFAULT_BINDS"), pad = pairs(input, "DEFAULT_PAD");
const padNames = [...block(input, "PAD_NAMES").matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const btn = (a) => (pad[a] != null ? `${padNames[Number(pad[a])] ?? pad[a]} (${pad[a]})` : "—");
const key = (a) => String(binds[a] ?? "—").replace(/^Key|^Digit/, "");
const row = (accion, teclado, mando, fuente) => `| ${accion} | ${teclado} | ${mando} | ${fuente} |`;
const has = (src, t) => src.includes(t);

const sticks = has(input, "p.axes[0]") && has(input, "p.axes[2]");
const rows = [
  row("Moverse (±)", "WASD", sticks ? "Stick izq. ejes 0/1" : "SIN", cite(input, "input.ts", "p.axes[0]")),
  row("Mirar", "Ratón", sticks ? "Stick der. ejes 2/3" : "SIN", cite(input, "input.ts", "p.axes[2]")),
  row("Disparar / apuntar", "Clic izq./der.", `${btn("fire")} / ${btn("aim")}`, cite(input, "input.ts", "P.fire")),
  row("Saltar / correr / agacharse", `${key("jump")} / ${key("sprint")} / ${key("crouch")}`, `${btn("jump")} / ${btn("sprint")} / ${btn("crouch")}`, cite(input, "input.ts", "P.sprint")),
  row("Recargar / usar-recoger", `${key("reload")} / ${key("use")}`, `${btn("useReload")} (pulsar/mantener)`, cite(input, "input.ts", "useReload")),
  row("Cambiar arma", `${key("swap")} / rueda`, btn("swap"), cite(input, "input.ts", '"swap"')),
  row("Arma 1 / 2 directa", `${key("slot1")} / ${key("slot2")}`, pad.swap ? `${btn("swap")} alterna ambas (sin bind directo)` : "SIN", cite(input, "input.ts", "slot1")),
  row("Granada / equipamiento / súper", `${key("grenade")} / ${key("gadget")} / ${key("super")}`, `${btn("grenade")} / ${btn("gadget")} / LB+RB a la vez`, cite(input, "input.ts", "f.super = true")),
  row("Patada / inspeccionar / luz / mapa", `${key("kick")} / ${key("inspect")} / ${key("light")} / ${key("map")}`, `${btn("kick")} / ${btn("inspect")} / ${btn("light")} / ${btn("map")}`, cite(input, "input.ts", 'e("kick")')),
  row("Inventario / pausa", `${key("inventory")} o Tab / Esc`, has(input, "edges[8]") ? "View (8) / Start (9)" : "SIN", cite(input, "input.ts", "edges[8]")),
  row("Menús: navegar / confirmar / atrás", "Flechas / Enter / Esc", "Cruceta (12–15) / Ⓐ (0) / Ⓑ (1) + cursor stick izq.", cite(main, "main.ts", "navEdges[12]")),
  row("Colocación: elegir pieza", "1–9 / clic en hueco", has(furn, "edges[14]") ? "✚← (14) anterior / ✚→ (15) siguiente" : "SIN", cite(furn, "furnmode.ts", "f.digit")),
  row("Colocación: rejilla sí/no", "T / botón Rejilla", has(furn, "edges[12]") ? "✚↑ (12)" : "SIN", cite(furn, "furnmode.ts", "this.grid = !this.grid")),
  row("Colocación: girar/colocar/recoger/mover/salir", "Q/E, clic, R, F, G, Esc", "LT/RT, Ⓐ (0), Ⓧ (2), ✚↓ (13), Ⓑ (1)", cite(furn, "furnmode.ts", "edges[0]")),
  row("Escribir renombrando (arma/partida)", "Teclado físico", has(dialog, 'data-k=') ? "Teclado en pantalla (cruceta+Ⓐ)" : "SIN", cite(dialog, "dialog.ts", "data-k=")),
  row("Escribir nombre de jugador", "Campo de texto", "SIN (sin teclado en pantalla)", cite(start, "start.ts", "data-name")),
  row("Nota de sesión F9 (dev)", "F9 + texto", "SIN (texto; F8 marca sí va en View)", cite(main, "main.ts", "sessionnote")),
];
const sinJugable = rows.filter((r) => r.includes("| SIN |")).length;
console.log("| Acción | Teclado/ratón | Mando | Fuente |");
console.log("|---|---|---|---|");
console.log(rows.join("\n"));
console.log(`\nFilas SIN equivalente: ${sinJugable} (jugables: elegir pieza y rejilla en colocación; texto/dev: nombre de jugador y nota F9).`);
