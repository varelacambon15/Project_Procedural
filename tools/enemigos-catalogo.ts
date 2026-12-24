// Catálogo de enemigos: mide SOLO lo declarado en dummies.ts (Kind:46-57, Shape:45, KINDS:71-130)
// y en sus consumidores puros (waves/waves.json, defensa, raidgen, niveles a mano, foedefs, stageboss).
// Uso: npx vite-node tools/enemigos-catalogo.ts [semillas=2000] [desde=1]
import "../tests/fakedom";
import { readFileSync } from "node:fs";
import { KINDS, UNARMED_KINDS } from "../src/game/dummies";
import { HUMANOID_FOR_KIND } from "../src/game/enemymodels";
import { extraWave } from "../src/game/waves";
import { coreWave } from "../src/game/defense";
import { rng, roomEnemies } from "../src/game/raidgen";
import { HAND_LEVELS } from "../src/game/procnetlevels";
import { FOE_VOICES } from "../src/game/foedefs";
import { STAGE_BOSS_KINDS } from "../src/game/stageboss";
import wavesData from "../src/data/waves.json";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
const SHAPES = new Set(["humanoid", "drone", "spider", "roller", "turret", "hound", "repairer", "sentinel", "gunroller", "bomber", "swarmling", "mech", "pylon", "core", "coremod"]); // dummies.ts:45
const GUNS = new Set(["rifle", "sniper", "pistol", "shotgun", "crossbow"]); // dummies.ts:53
const MELEES = new Set(["pistol", "smg", "shotgun", "rifle", "sniper"]); // dummies.ts:55
const num = (v: unknown) => typeof v === "number" && Number.isFinite(v);

type Cat = "camposKind" | "opcionalesRango" | "formasShape" | "duplicados" | "jefeWarden" | "miniJefeMech" | "jefesEtapa" | "consumidosWaves" | "consumidosDefensa" | "consumidosRaid" | "consumidosMano" | "tablasWavesJson" | "foedefsVoces" | "enemyaiRefs" | "vozCobertura" | "armaHumanoide" | "modeloHumanoide" | "tablasStats";
const cats: Cat[] = ["camposKind", "opcionalesRango", "formasShape", "duplicados", "jefeWarden", "miniJefeMech", "jefesEtapa", "consumidosWaves", "consumidosDefensa", "consumidosRaid", "consumidosMano", "tablasWavesJson", "foedefsVoces", "enemyaiRefs", "vozCobertura", "armaHumanoide", "modeloHumanoide", "tablasStats"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

// --- Catálogo estático (una pasada por kind) ---
for (const [name, k] of Object.entries(KINDS)) {
  mark("camposKind", `${name}: key=${k.key} health=${k.health} level=${k.level}`,
    k.key !== name || !num(k.health) || !(k.health > 0) || !num(k.level) || !Number.isInteger(k.level) || !(k.level >= 1));
  const optBad = (k.scale !== undefined && (!num(k.scale) || !(k.scale > 0)))
    || (k.fly !== undefined && (!num(k.fly) || k.fly < 0))
    || (k.cy !== undefined && (!num(k.cy) || k.cy < 0))
    || (k.top !== undefined && (!num(k.top) || !(k.top > 0)))
    || (k.cy !== undefined && k.top !== undefined && num(k.cy) && num(k.top) && !(k.top > k.cy))
    || (k.gun !== undefined && !GUNS.has(k.gun)) || (k.melee !== undefined && !MELEES.has(k.melee))
    || (k.boss !== undefined && typeof k.boss !== "boolean") || (k.glitch !== undefined && typeof k.glitch !== "boolean")
    || (k.shield !== undefined && typeof k.shield !== "boolean") || (k.fixed !== undefined && typeof k.fixed !== "boolean")
    || (k.paint !== undefined && !(num(k.paint.suit) && num(k.paint.dark) && num(k.paint.vest)));
  mark("opcionalesRango", `${name}: scale=${k.scale} fly=${k.fly} cy=${k.cy} top=${k.top} gun=${k.gun} melee=${k.melee}`, optBad);
  mark("formasShape", `${name}: shape=${k.shape}`, k.shape !== undefined && !SHAPES.has(k.shape));
}
mark("jefeWarden", `warden.boss=${KINDS.warden?.boss}`, KINDS.warden?.boss !== true);
mark("miniJefeMech", `mech.boss=${KINDS.mech?.boss}`, KINDS.mech?.boss !== true);
for (const b of STAGE_BOSS_KINDS) mark("jefesEtapa", b, !(b in KINDS) || KINDS[b]?.boss !== true);
{ // duplicados en el literal fuente (un duplicado en el objeto se lo comería JS en silencio)
  const src = readFileSync("src/game/dummies.ts", "utf8");
  const block = src.slice(src.indexOf("export const KINDS"), src.indexOf("\n};", src.indexOf("export const KINDS")));
  const keys = [...block.matchAll(/^  ([a-z]+): \{/gm)].map((m) => m[1]);
  const dups = keys.filter((k, i) => keys.indexOf(k) !== i);
  mark("duplicados", `fuente: ${keys.length} claves, dup=${dups.join(",")}`, dups.length > 0 || keys.length !== Object.keys(KINDS).length);
}
// --- Consumidores puros (sin semilla donde la composición no la usa; con rng donde sí) ---
for (const t of ["speed", "damage", "ranged"] as const) for (const k of Object.keys(wavesData[t])) mark("tablasWavesJson", `${t}.${k}`, !(k in KINDS));
// Cobertura de voz declarada (foedefs.ts:22 + tests/audio-enemigos.test.ts:60): por tipo; fuera
// generadores y la familia núcleo (core, coremod, nodule, condenser, overcharge: suena por bossfx.ts).
const SIN_VOZ = new Set(["pylon", "core", "coremod", "nodule", "condenser", "overcharge"]);
for (const name of Object.keys(KINDS)) mark("vozCobertura", name, !SIN_VOZ.has(name) && !(name in FOE_VOICES));
// Humanoide (sin shape, dummies.ts:44) armado salvo apoyo declarado; y con modelo humanoide asignado (enemymodels.ts:27).
for (const [name, k] of Object.entries(KINDS)) {
  if (!k.shape) mark("armaHumanoide", name, !UNARMED_KINDS.includes(name) && !k.gun && !k.melee);
  if (!k.shape) mark("modeloHumanoide", name, !(name in HUMANOID_FOR_KIND));
}
// Rangos de las tablas de stats de oleada (waves.json): números finitos ≥0 (turret/pylon a 0: fijo/generador).
for (const t of ["speed", "damage"] as const) for (const [k, v] of Object.entries(wavesData[t]))
  mark("tablasStats", `${t}.${k}=${v}`, !num(v) || v < 0);
for (const [k, r] of Object.entries(wavesData.ranged))
  mark("tablasStats", `ranged.${k}`, !(r.range > 0 && r.interval > 0 && r.orbSpeed >= 0 && r.orbDamage >= 0));
for (const k of Object.keys(FOE_VOICES)) mark("foedefsVoces", k, !(k in KINDS));
for (const k of ["large", "sturdy", "boss", "warden", "guardian", "small", "glitch", "elite", "commander", "gunroller", "bomber", "mech"]) mark("enemyaiRefs", k, !(k in KINDS)); // enemyai.ts:153,163
for (const h of HAND_LEVELS) for (const room of h.rooms) for (const k of room.enemies) mark("consumidosMano", `${h.id}/${room.id}: ${k}`, !(k in KINDS));

for (let seed = FROM; seed < FROM + N; seed++) {
  for (let w = 1; w <= 60; w++) {
    const comp = (w <= wavesData.waves.length ? wavesData.waves[w - 1] : extraWave(w - wavesData.waves.length, w)) as Record<string, number>;
    for (const k of Object.keys(comp)) mark("consumidosWaves", `s${seed} oleada ${w}: ${k}`, !(k in KINDS));
  }
  const rd = rng(seed);
  for (let w = 1; w <= 40; w++) for (const k of coreWave(w, rd)) mark("consumidosDefensa", `s${seed} oleada ${w}: ${k}`, !(k in KINDS));
  const rr = rng(seed ^ 0x51ed27);
  for (let d = 0; d <= 2; d++) for (let step = 0; step < 10; step++)
    for (const k of roomEnemies(rr, step, 10, d)) mark("consumidosRaid", `s${seed} d${d} paso${step}: ${k}`, !(k in KINDS));
}
const out: Record<string, unknown> = { semillas: [FROM, FROM + N - 1], kinds: Object.keys(KINDS).length, bossFlagged: Object.entries(KINDS).filter(([, k]) => k.boss).map(([n]) => n), categorias: {} };
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
