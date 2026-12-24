// Inventario de textos y leyenda del mapa (tarea mapa-textos, base reloj 49e9068d).
// Uso: node tools/mapa-inventario.mjs   (desde la raíz; sin dependencias)
// (a) Claves map.* de i18n-menus.ts contra sus consumidores en el mapa grande/minimapa
//     (main.ts drawBigMap/drawFloorPlan, mapdraw.ts drawPlan/mapIcon, floorplan.ts planes).
// (b) Símbolos dibujados (PlanExitKind + resto de marcas de drawPlan) frente a la leyenda
//     del mapa grande (LEGEND en main.ts, iconos vía mapIcon). Solo lectura: no toca lógica.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const lineOf = (src, tok) => { const i = src.indexOf(tok); return i < 0 ? 0 : src.slice(0, i).split("\n").length; };
const menus = read("src/i18n-menus.ts"), main = read("src/game/main.ts");
const mapdraw = read("src/game/mapdraw.ts"), floorplan = read("src/game/floorplan.ts");
const seg = (src, a, b) => src.slice(src.indexOf(a), b ? src.indexOf(b, src.indexOf(a)) : undefined);
function dict(text) {
  const m = new Map();
  for (const x of text.matchAll(/"([a-zA-Z0-9_.\-]+)":\s*"((?:[^"\\]|\\.)*)"/g)) m.set(x[1], x[2]);
  return m;
}
const EN = dict(seg(menus, "MENUS_EN", "MENUS_ES")), ES = dict(seg(menus, "MENUS_ES"));
const mapKeys = [...new Set([...EN.keys(), ...ES.keys()].filter((k) => k.startsWith("map.")))].sort();

// Consumidores literales en main.ts (mapa grande) + expansión dinámica verificada leyendo el código:
//  - t(`map.${x}`) con x en LEGEND (main.ts, lista extraída abajo) -> map.objective/extract/goal/terminal/locked/door/chest/loot
//  - t(`map.role.${r.role}`) (main.ts label) solo llega con role start/loot: fight/boss se suprimen en la misma línea.
const legendKinds = [...(main.match(/const LEGEND[^=]*=\s*\[([^\]]+)\]/)?.[1].matchAll(/"([a-z]+)"/g) ?? [])].map((x) => x[1]);
const consumed = new Map(); // clave -> cita
const add = (k, cite) => { if (!consumed.has(k)) consumed.set(k, cite); };
for (const x of main.matchAll(/t\("(map\.[a-zA-Z.]+)"\)/g)) add(x[1], `main.ts:${lineOf(main, x[0])}`);
for (const k of legendKinds) add(`map.${k}`, `main.ts:${lineOf(main, "const LEGEND")} (dinámica t(\`map.${"${x}"}\`))`);
add("map.role.start", `main.ts:${lineOf(main, "map.role.")} (dinámica, role start)`);
add("map.role.loot", `main.ts:${lineOf(main, "map.role.")} (dinámica, role loot)`);

// (b) Símbolos: PlanExitKind (floorplan) dibujados por mapIcon (mapdraw) y generados por cada plan.
const exitKinds = [...(floorplan.match(/type PlanExitKind = ([^;]+);/)?.[1].matchAll(/"([a-z]+)"/g) ?? [])].map((x) => x[1]);
const iconKinds = [...mapdraw.matchAll(/kind === "([a-z]+)"/g)].map((x) => x[1]); // último kind cae en el else (extract, flecha en aro)
const sizeKinds = [...(mapdraw.match(/const SIZE[^=]*=\s*\{([^}]+)\}/)?.[1].matchAll(/([a-z]+):/g) ?? [])].map((x) => x[1]);
const genCite = {
  door: `floorplan.ts:${lineOf(floorplan, "kind: \"door\"")} (hub/raid/arena)`,
  locked: `floorplan.ts:${lineOf(floorplan, "marks?.locked ? \"locked\"")} (raid, sala en combate)`,
  terminal: `floorplan.ts:${lineOf(floorplan, "kind: \"terminal\"")} (cacería)`,
  extract: `floorplan.ts:${lineOf(floorplan, "exit ? \"extract\"")} (meta-salida) / hunt extract`,
  goal: `floorplan.ts:${lineOf(floorplan, "kind: \"goal\"")} (raid, sala del jefe si no es la actual)`,
  objective: `floorplan.ts:${lineOf(floorplan, "kind: marks.goal.exit ? \"extract\" : \"objective\"")} (raid)`,
  chest: `floorplan.ts:${lineOf(floorplan, "kind: \"chest\" | \"loot\"")} (marks.loot)`,
  loot: `floorplan.ts:${lineOf(floorplan, "kind: \"chest\" | \"loot\"")} (marks.loot, color de rareza)`,
};

console.log(`Claves map.*: ${mapKeys.length} (EN ${[...EN.keys()].filter((k) => k.startsWith("map.")).length} / ES ${[...ES.keys()].filter((k) => k.startsWith("map.")).length}).`);
console.log("\n## (a) Textos del mapa consumidos");
console.log("| Clave | Pinta (cita) | EN | ES | Estado |");
console.log("|---|---|---|---|---|");
let faltaPar = 0, vacias = 0, ident = 0;
for (const k of mapKeys) {
  const en = EN.get(k), es = ES.get(k), cite = consumed.get(k) ?? "— sin consumo —";
  const probs = [];
  if (en === undefined || es === undefined) { probs.push(`falta ${en === undefined ? "EN" : "ES"}`); faltaPar++; }
  if ((en !== undefined && !en.trim()) || (es !== undefined && !es.trim())) { probs.push("vacía"); vacias++; }
  if (en !== undefined && es !== undefined && en === es) { probs.push("ES=EN"); ident++; }
  if (!consumed.has(k)) probs.push("sin consumo");
  console.log(`| ${k} | ${cite} | ${en ?? "—"} | ${es ?? "—"} | ${probs.length ? probs.join("; ") : "completa/usada"} |`);
}
console.log(`\nRoles que nunca llegan a t(\`map.role...\`): fight/boss (suprimidos en main.ts:${lineOf(main, "map.role.")}); sin claves map.role.fight/boss y no se piden.`);

console.log("\n## (b) Símbolos dibujados frente a leyenda (mapa grande)");
console.log("| Símbolo | Dibuja (cita) | Leyenda | Clave |");
console.log("|---|---|---|---|");
for (const k of exitKinds) {
  const inLegend = legendKinds.includes(k), inIcon = iconKinds.includes(k) || k === "extract", inSize = sizeKinds.includes(k);
  const iconLine = lineOf(mapdraw, `kind === "${k}"`) || lineOf(mapdraw, "poly(g, [0, -r * 0.6"); // extract: rama else
  console.log(`| ${k} | ${genCite[k] ?? "?"}; mapIcon ${inIcon ? "sí" : "NO"} (mapdraw.ts:${iconLine}), SIZE ${inSize ? "sí" : "NO"} | ${inLegend ? `LEGEND main.ts:${lineOf(main, "const LEGEND")}` : "SIN LEYENDA"} | map.${k} ${EN.has(`map.${k}`) && ES.has(`map.${k}`) ? "EN+ES" : "FALTA PAR"} |`);
}
const otros = [
  ["jugador (flecha con rumbo)", `mapdraw.ts:${lineOf(mapdraw, "Jugador: punta")}`],
  ["enemigos (punto; triángulo/hueco si jefe con daltonismo)", `mapdraw.ts:${lineOf(mapdraw, "Enemigos (E07)")}`],
  ["dron aliado (mismo punto, tono ally)", `mapdraw.ts:${lineOf(mapdraw, "f.ally ? tone")}`],
  ["sala actual (borde brillante)", `mapdraw.ts:${lineOf(mapdraw, "r.current ? \"rgba")}`],
  ["sala sin visitar (contorno a trazos) / vista / despejada (+ ✓)", `mapdraw.ts:${lineOf(mapdraw, "setLineDash")} y :${lineOf(mapdraw, "state === \"clear\"")}`],
  ["pasillos (trazo grueso)", `mapdraw.ts:${lineOf(mapdraw, "plan.paths")}`],
  ["edificios (cacería)", `mapdraw.ts:${lineOf(mapdraw, "kind === \"building\"")}`],
  ["marca de borde con punta (goal/objective/extract fuera de ventana)", `mapdraw.ts:${lineOf(mapdraw, "Fuera de la ventana")}`],
  ["sala secreta abierta (rect sin estado/papel)", `floorplan.ts:${lineOf(floorplan, "Sala secreta")}`],
];
console.log("\nSímbolos dibujados SIN entrada de leyenda:");
for (const [n, c] of otros) console.log(`- ${n} (${c})`);
console.log(`\nResumen: falta par ${faltaPar}, vacías ${vacias}, ES=EN ${ident}; tipos de salida ${exitKinds.length}, en LEGEND ${legendKinds.length}, con icono ${exitKinds.filter((k) => iconKinds.includes(k) || k === "extract").length}; otros símbolos sin leyenda ${otros.length}.`);
console.log("Nota: la leyenda filtra a los tipos presentes en la planta (main.ts kinds), así que no se pinta leyenda sin símbolo en esa planta.");
