// Inventario de menús vivos (tarea menus-vivos, base reloj 49e9068d).
// Uso: node tools/menus-inventario.mjs  (desde la raíz; sin dependencias)
// Cruza: (a) data-* pintados en plantillas/index contra closest() de cada manejador;
// (b) pantallas .screen de index.html contra quién les quita hidden / las abre;
// (c) entradas del menú principal/pausa (start.ts) contra las ramas de su click();
// (d) terminales del hall (main.ts near.id) contra su destino.
// Imprime tablas markdown y un resumen de sospechosos.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const lineOf = (src, tok, from = 0) => { const i = src.indexOf(tok, from); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const html = read("index.html"), main = read("src/game/main.ts"), start = read("src/game/ui/start.ts");
const inv = read("src/game/ui/inventory.ts"), ws = read("src/game/ui/workshop.ts"), shop = read("src/game/ui/shop.ts");
const ach = read("src/game/ui/achscreen.ts"), dlg = read("src/game/ui/dialog.ts");

// data-* pintados (en `<... data-x=` o en plantillas) por fichero, sin contar los closest/querySelector de lectura.
function painted(src) {
  const m = new Map();
  for (const x of src.matchAll(/<[^>]*?\bdata-([a-z0-9-]+)(?=[\s=>/])/gi)) {
    const k = x[1].toLowerCase();
    if (!m.has(k)) m.set(k, lineOf(src, x[0]));
  }
  return m;
}
function handled(src) {
  const m = new Map();
  for (const x of src.matchAll(/closest(?:<[^>]+>)?\(\s*["'`]([^"'`]+)["'`]/g)) {
    for (const a of x[1].matchAll(/\[data-([a-z0-9-]+)/gi)) {
      const k = a[1].toLowerCase();
      if (!m.has(k)) m.set(k, lineOf(src, x[0]));
    }
    if (x[1].includes("[data-uid]")) { const k = "uid"; if (!m.has(k)) m.set(k, lineOf(src, x[0])); }
  }
  for (const x of src.matchAll(/hit\("([a-z0-9-]+)"\)/g)) { const k = x[1]; if (!m.has(k)) m.set(k, lineOf(src, x[0])); }
  return m;
}
// Pantallas con su manejador principal
const screens = [...html.matchAll(/<div class="screen[^"]*" id="([a-z]+)"/g)].map((x) => x[1]);
console.log("## Pantallas declaradas (index.html) y quién las abre");
console.log("| Pantalla | Abre (cita) | Cierra (cita) |");
console.log("|---|---|---|");
const openers = {
  start: src0(main, "function openStart"), inventory: src0(main, "invScreen.open(storage)"),
  workbench: src0(main, "bench.open()"), shop: src0(main, "shop.open()"),
  contracts: src0(main, "function openContracts"), achievements: src0(main, "function openAchievements"),
  forge: src0(main, "function openForge"), furniture: src0(main, "function openFurniture"),
  raidmenu: src0(main, "function openRaidMenu"), dialog: src0(dlg, "ask(title"),
};
function src0(src, tok) { const l = lineOf(src, tok); return l ? `${tok} :${l}` : "(sin cita)"; }
for (const s of screens) console.log(`| #${s} | ${openers[s] ?? "—"} | ${src0(main, `$("${s}").hidden = true`) || src0(main, `$("${s}")`)} |`);

console.log("\n## data-* pintados sin manejador / manejados sin pintar (por pantalla)");
const segHtml = (id) => { const a = html.indexOf(`id="${id}"`); const b = html.indexOf('<div class="screen', a + 1); return html.slice(a, b < 0 ? undefined : b); };
const achDesk = main.slice(main.indexOf('$("achievements").addEventListener'), main.indexOf("function challengePanel"));
const pairs = [
  ["start (menú+ajustes)", [start, segHtml("start")], [start]],
  ["inventory", [inv, segHtml("inventory")], [inv]],
  ["workshop", [ws, segHtml("workbench")], [ws]],
  ["shop", [shop, segHtml("shop")], [shop]],
  ["achievements", [ach], [achDesk]],
  ["dialog", [dlg], [dlg]],
  ["contracts/forge/furniture/raidmenu (main)", [main], [main]],
];
const sospechosos = [];
for (const [name, paintSrcs, handSrcs] of pairs) {
  const P = new Map(), H = new Map();
  for (const s of paintSrcs) for (const [k, v] of painted(s)) if (!P.has(k)) P.set(k, v);
  for (const s of handSrcs) for (const [k, v] of handled(s)) if (!H.has(k)) H.set(k, v);
  // data-* solo informativos (miniaturas/canvas/foco drag): no son entradas
  const info = new Set(["thumb", "photo", "accicon", "furnicon", "nadethumb", "gadgetthumb", "armorthumb", "reveal-thumb", "watch", "holofig", "nav", "navfirst", "navmodal", "uid", "hole", "why", "armor", "gd", "nade", "eqslot", "packzone", "storezone", "dropzone", "armorslot", "gadgetslot", "nadeslot", "skill", "super", "i18n", "confirm", "set", "name", "tune", "holdat", "tunebox", "stick", "stickinfo", "slot", "to", "kind", "rarity", "xp", "res", "drop", "k"]);
  // Pintados vía helpers (el regex de etiquetas no los ve): se añaden con su cita.
  const MANUAL = {
    inventory: { armor: "inventory.ts:319", gd: "inventory.ts:217", nade: "inventory.ts:378", skill: "inventory.ts:199", uid: "common.ts tileHTML" },
    workshop: { uid: "common.ts tileHTML" },
    "contracts/forge/furniture/raidmenu (main)": { diff: "chip() main.ts:2629", dtheme: "chip() main.ts:2629", rooms: "chip() main.ts:2629", rou: "chip() main.ts:2629", stheme: "chip() main.ts:2629", fgfx: "btn() main.ts:1051,1058", fgup: "btn() main.ts:1051,1059", fglvl: "btn() main.ts:1051,1061", fgcraft: "btn() main.ts:1051,1068", achclaim: "achscreen.ts:21" },
  };
  for (const [k, v] of Object.entries(MANUAL[name] ?? {})) if (!P.has(k)) P.set(k, v);
  console.log(`\n### ${name}`);
  console.log("| data-* | pintado | manejado |");
  console.log("|---|---|---|");
  for (const k of [...new Set([...P.keys(), ...H.keys()])].sort()) {
    const p = P.get(k), h = H.get(k);
    const estado = p && h ? "ok" : p && !h ? (info.has(k) ? "informativo" : "SOSPECHOSO pintado sin manejador") : "SOSPECHOSO manejado sin pintar";
    if (estado.startsWith("SOSPECHOSO")) sospechosos.push(`${name}: data-${k} (${estado})`);
    console.log(`| data-${k} | ${p ?? "—"} | ${h ?? "—"} |`);
  }
}

console.log("\n## Entradas del menú principal/pausa (start.ts)");
const itemsTitle = [...start.matchAll(/\["([a-z]+)", (?:t\(|`)/g)].map((x) => x[1]);
const branches = [...start.matchAll(/if \(m === "([a-z]+)"\)/g)].map((x) => x[1]);
const panels = [...start.matchAll(/type Panel = ([^;]+);/g)][0][1];
console.log(`Paneles: ${panels}`);
console.log(`Ids pintados (título/pausa): ${[...new Set(itemsTitle)].join(", ")}`);
console.log(`Ramas en click(): ${[...new Set(branches)].join(", ")}`);
for (const id of new Set(itemsTitle)) if (!branches.includes(id) && !["settings", "saves", "controls"].includes(id)) sospechosos.push(`start: entrada ${id} sin rama`);
for (const id of new Set(branches)) if (!itemsTitle.includes(id)) sospechosos.push(`start: rama ${id} sin entrada pintada`);

console.log("\n## Terminales del hall (near.id en main.ts) y destino");
{ const seen = new Map(); for (const x of main.matchAll(/near\.id === "(\w+)"/g)) if (!seen.has(x[1])) seen.set(x[1], lineOf(main, x[0])); for (const [id, l] of seen) console.log(`- near.id ${id} (main.ts:${l})`); }
console.log(`openRaidMenu modos (main.ts:3346): raid/hunt/survival/defense/hack/shaft`);
const raidPainted = [...main.matchAll(/data-(hack|go|hunt|surv|def|shaft|rooms|diff|rou|stheme|dtheme|cpstage|level|sumok|dfb|dfup|dfsell|dfclose|hkb|hkgo|hkx)="[^"]*"/g)].map((x) => x[1]);
// chip() pinta data-rooms/diff/rou/stheme/dtheme dinámicamente (main.ts:2629): se añaden a mano.
console.log(`data-* de raidmenu pintados en main.ts: ${[...new Set([...raidPainted, "rooms", "diff", "rou", "stheme", "dtheme"])].join(", ")} (rooms/diff/rou/stheme/dtheme vía chip(), main.ts:2629)`);
if (!raidPainted.includes("hack")) sospechosos.push("raidmenu: rama data-hack (startHack) sin botón pintado en openRaidMenu");

console.log(`\n## Resumen: ${screens.length} pantallas, ${sospechosos.length} sospechosos`);
for (const s of sospechosos) console.log(`- ${s}`);
console.log(`\nNotas de cruce manual (verificadas leyendo el código): lang pinta su etiqueta con plantilla (start.ts:71) y tiene rama (start.ts:205); la variante inspect del taller nunca se activa (bench.inspect solo se pone a false, main.ts:3347; ramas vivas quedarían en workshop.ts:160-213 si alguien la encendiera); el terminal hack abre la campaña (main.ts:2651,3346) y el modo Hack por sectores solo arranca por debug __game.startHack (main.ts:3572).`);
