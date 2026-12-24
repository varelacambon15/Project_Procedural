// Muñecos del campo de tiro (dummies.ts) y constantes puras suyas: mide SOLO lo declarado.
// spawnDummies exige Three/DOM (crea Dummy): la colocación se parsea del literal (dummies.ts:2350-2366)
// y los valores salen de las tablas reales importadas. Uso: npx vite-node tools/dummies-sanos.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync } from "node:fs";
import { ENEMY_HEALTH_SCALE, IMPACT, KINDS, WAVES_ROOM_Z, enemyWeapon, impactKnock, randomLook, UNARMED_KINDS } from "../src/game/dummies";
import { HUMANOID_FOR_KIND } from "../src/game/enemymodels";
import { RANGE, RANGE_LANES } from "../src/game/rangeprops";
import { extraWave } from "../src/game/waves";
import { rng } from "../src/game/raidgen";
import wavesData from "../src/data/waves.json";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const finite = (v: unknown) => typeof v === "number" && Number.isFinite(v);
const MELEES = new Set(["pistol", "smg", "shotgun", "rifle", "sniper"]); // dummies.ts:55
const GUNS = new Set(["rifle", "sniper", "pistol", "shotgun", "crossbow"]); // dummies.ts:53
const EXTRAS = new Set(["helmet", "vest", "pack", "visor", "pads"]); // dummies.ts:196

type Cat = "tipoCalleExiste" | "camposCalle" | "colocacionZ" | "colocacionX" | "conteoColocacion" | "constantesPuras" | "impactKnock" | "armaCalle" | "modeloCalle" | "tintaCalle" | "lookSemillas" | "consumidosWaves" | "elementosColor";
const cats: Cat[] = ["tipoCalleExiste", "camposCalle", "colocacionZ", "colocacionX", "conteoColocacion", "constantesPuras", "impactKnock", "armaCalle", "modeloCalle", "tintaCalle", "lookSemillas", "consumidosWaves", "elementosColor"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

// --- Colocación literal de spawnDummies (dummies.ts:2350-2366) ---
const src = readFileSync("src/game/dummies.ts", "utf8");
const block = src.slice(src.indexOf("export function spawnDummies"), src.indexOf("\n}", src.indexOf("export function spawnDummies")));
const adds = [...block.matchAll(/add\("(\w+)",\s*(lanes\[(\d)\]|0),\s*(-?[\d.]+)\)/g)];
const calleKinds = adds.map((m) => m[1]);
const calleZ = adds.map((m) => Number(m[4])); // (grupo 3 = índice de calle; el 4 = z)
// Zona de entrenamiento: tres muñecos en x=-21,5, z en [-6,-8.5,-11]; tipo basic en -8.5, small en el resto.
const trainMatch = block.match(/pt\((-?[\d.]+),\s*z\)/);
const trainZs = [...(block.match(/\[(-6, -8\.5, -11)\]/)?.[1].split(", ").map(Number) ?? [])];
calleKinds.push("small", "basic", "small");
for (const z of trainZs) calleZ.push(z);
const laneIdx = adds.filter((m) => m[2].startsWith("lanes")).map((m) => Number(m[2].slice(6, -1)));
const paths = [...block.matchAll(/setPath\(pt\((-?[\d.]+),\s*(-?[\d.]+)\),\s*pt\((-?[\d.]+),\s*(-?[\d.]+)\),\s*([\d.]+)\)/g)];
const streetTypes = [...new Set(calleKinds)];

for (const k of calleKinds) mark("tipoCalleExiste", k, !(k in KINDS));
mark("conteoColocacion", `colocaciones=${calleKinds.length}`, calleKinds.length !== 15);
for (const z of calleZ) mark("colocacionZ", `z=${z}`, !(z < 0 && z >= RANGE.FRONT));
for (const i of laneIdx) mark("colocacionX", `lanes[${i}]`, !(i >= 0 && i < RANGE_LANES.length));
for (const m of paths) {
  const [, x1, , x2, , sp] = m;
  mark("colocacionX", `path ${x1}..${x2} v=${sp}`, !(Math.abs(Number(x1)) <= RANGE.W / 2 && Math.abs(Number(x2)) <= RANGE.W / 2 && Number(sp) > 0));
}
if (trainMatch) mark("colocacionX", `entrenamiento x=${trainMatch[1]}`, !(Math.abs(Number(trainMatch[1])) <= RANGE.W / 2));
else mark("colocacionX", "sin zona de entrenamiento", true);

// --- Ficha de cada tipo de calle (KINDS) ---
for (const name of streetTypes) {
  const k = KINDS[name];
  const camposMal = !k || k.key !== name || !finite(k.health) || !(k.health > 0) || !Number.isInteger(k.level) || k.level < 1
    || (k.scale !== undefined && (!finite(k.scale) || !(k.scale > 0)))
    || !finite(k.cy) || !finite(k.top) || !(k.top > k.cy)
    || (k.melee !== undefined && !MELEES.has(k.melee)) || (k.gun !== undefined && !GUNS.has(k.gun));
  mark("camposCalle", `${name}: health=${k?.health} level=${k?.level} cy=${k?.cy} top=${k?.top}`, camposMal);
  const w = k ? enemyWeapon(name) : null;
  mark("armaCalle", `${name}: ${w}`, !w || (!MELEES.has(w) && !GUNS.has(w)));
  mark("modeloCalle", name, !(name in HUMANOID_FOR_KIND));
}
// Tinta por tipo (HUMANOID_TINT, dummies.ts:159-185; no exportada: presencia en el literal)
const tintBlock = src.slice(src.indexOf("const HUMANOID_TINT"), src.indexOf("\n};", src.indexOf("const HUMANOID_TINT")));
for (const name of streetTypes) mark("tintaCalle", name, !new RegExp(`^  ${name}: \\{`, "m").test(tintBlock));
// Colores de elemento declarados (ELEMENT_COLOR, dummies.ts:132; claves parseadas, no exportada)
const elBlock = src.match(/const ELEMENT_COLOR[^}]+}/)?.[0] ?? "";
const elKeys = [...elBlock.matchAll(/(\w+): "#/g)].map((m) => m[1]).sort();
mark("elementosColor", elKeys.join(","), JSON.stringify(elKeys) !== JSON.stringify(["cortante", "electrico", "explosive", "fuego"]));

// --- Constantes puras declaradas ---
mark("constantesPuras", `ENEMY_HEALTH_SCALE=${ENEMY_HEALTH_SCALE}`, !(ENEMY_HEALTH_SCALE > 0 && ENEMY_HEALTH_SCALE <= 1));
const burnCap = Number(src.match(/const BURN_DPS_CAP = ([\d.]+)/)?.[1]); // dummies.ts:133 (no exportada: parseada)
mark("constantesPuras", `BURN_DPS_CAP=${burnCap}`, !(finite(burnCap) && burnCap > 0));
mark("constantesPuras", `WAVES_ROOM_Z=${WAVES_ROOM_Z}`, !(finite(WAVES_ROOM_Z) && WAVES_ROOM_Z > 0));
mark("constantesPuras", `IMPACT flinch=${IMPACT.flinch.head}/${IMPACT.flinch.body}/${IMPACT.flinch.limb} knock=${IMPACT.knock}/${IMPACT.knockBig} ref=${IMPACT.knockRef}`,
  !(IMPACT.flinch.head > IMPACT.flinch.body && IMPACT.flinch.body > IMPACT.flinch.limb && IMPACT.flinch.limb > 0 && IMPACT.knock > 0 && IMPACT.knockBig > IMPACT.knock && IMPACT.knockRef > 0));
for (const name of UNARMED_KINDS) mark("constantesPuras", `UNARMED ${name}`, !(name in KINDS));

// --- Barrido por semilla: aspecto al azar e impacto; consumo en oleadas ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  for (let i = 0; i < 10; i++) {
    const look = randomLook(r);
    mark("lookSemillas", `s${seed} bulk=${look.bulk}`, !(look.bulk >= 0.92 && look.bulk < 1.12) || !look.extras.every((e) => EXTRAS.has(e)) || !finite(look.suit) || !finite(look.dark) || !finite(look.vest));
  }
  for (const dmg of [0, 10, 60, 600]) for (const big of [false, true]) for (const mass of [0.5, 1, 2]) {
    const v = impactKnock(dmg, big, mass), cap = (big ? IMPACT.knockBig : IMPACT.knock) / mass;
    mark("impactKnock", `s${seed} dmg=${dmg} big=${big} m=${mass} v=${v}`, !(v >= 0 && v <= cap + 1e-12) || (dmg === 0 && v !== 0));
    mark("impactKnock", `fixed dmg=${dmg}`, impactKnock(dmg, big, mass, true) !== 0);
  }
  for (let w = 1; w <= 60; w++) {
    const comp = (w <= wavesData.waves.length ? wavesData.waves[w - 1] : extraWave(w - wavesData.waves.length, w)) as Record<string, number>;
    for (const k of Object.keys(comp)) mark("consumidosWaves", `s${seed} oleada ${w}: ${k}`, !(k in KINDS));
  }
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], tiposCalle: streetTypes, colocaciones: calleKinds.length, categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
