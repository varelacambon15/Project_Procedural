// Despertar de torreta: el cibercapitan despliega mini-torretas cada TURRET_COOLDOWN (squad.ts:242-247)
// sin ningun aviso, mientras el comandante si avisa con order_suppress (squad.ts:170, cue del banco,
// radio.ts:8). Se ejecuta Squad real por semilla: despliegues, avisos en el tick del despliegue,
// repeticion por episodio, guardamudos del emisor puro e intactos (comandante, SHAFT, wind de robot).
// Uso: npx vite-node tools/torreta-avisos.ts [semillas=2000] [desde=1]
import { readFileSync } from "node:fs";
import { Squad } from "../src/game/squad";
import * as squadai from "../src/game/squadai";
import { robotWind } from "../src/game/enemyai";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "despertar" | "repeticion" | "mudos" | "intactos";
const cats: Cat[] = ["despertar", "repeticion", "mudos", "intactos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const wakeFn = (squadai as unknown as { turretWakeCallout?: (kind: string) => string | null }).turretWakeCallout;
const SIT = "order_suppress"; // (cue declarado: el que ya usa el comandante en squad.ts:170)
const srcSquad = readFileSync("src/game/squad.ts", "utf8");
const srcRadio = readFileSync("src/game/radio.ts", "utf8");
const srcShaft = readFileSync("src/game/shaftevents.ts", "utf8");
const covers = (): { min: { x: number; z: number }; max: { x: number; z: number } }[] => [];
let despliegues = 0;

// --- Despertar + repeticion por semilla: cibercapitan que ve al jugador, 20 s de ticks de 0,5 s ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const cap = { num: 1, key: "cybercaptain", pos: { x: r() * 4 - 2, z: r() * 4 - 2 }, alive: true, sees: true, reach: 20 };
  const raso = { num: 2, key: "cyberpistol", pos: { x: 3, z: 1 }, alive: true, sees: true, reach: 20 };
  const player = { x: cap.pos.x + 2, z: cap.pos.z + 10 };
  const sq = new Squad();
  let dep = 0, wakes = 0, wakeEnDespliegue = 0;
  for (let t = 0; t < 20; t += 0.5) {
    const out = sq.tick(0.5, t, [cap, raso], player, covers);
    const w = out.callouts.filter((c) => c.situacion === SIT && c.num === cap.num).length;
    dep += out.turrets.length; wakes += w;
    if (out.turrets.length) wakeEnDespliegue += w;
  }
  despliegues += dep;
  mark("despertar", `s${seed}: despliegues=${dep} avisosEnTick=${wakeEnDespliegue}`, dep < 1 || wakeEnDespliegue !== dep);
  mark("repeticion", `s${seed}: avisos=${wakes} despliegues=${dep}`, wakes > dep);
}
// --- Mudos: el emisor puro solo habla para quien despliega torreta y no es mudo (MUTE squad.ts:36) ---
{
  const kinds = ["commander", "cybercaptain", "warden", "boss", "glitch", "caster", "basic", "gunner", "sniper"];
  for (const k of kinds) {
    const want = k === "commander" || k === "cybercaptain" ? SIT : null;
    const got = typeof wakeFn === "function" ? wakeFn(k) : null;
    mark("mudos", `${k}: emisor=${got} declarado=${want}`, got !== want);
  }
}
// --- Intactos citados: comandante sigue avisando una vez, SHAFT dice sh.sentry, wind de torreta 0,4 s ---
for (let seed = FROM; seed < FROM + Math.min(N, 200); seed++) {
  const sq = new Squad();
  const cmd = { num: 1, key: "commander", pos: { x: 0, z: 12 }, alive: true, sees: true, reach: 20 };
  const o1 = sq.tick(0.02, 0, [cmd], { x: 0, z: 0 }, covers);
  const o2 = sq.tick(0.02, 0.04, [cmd], { x: 0, z: 0 }, covers);
  const w1 = o1.callouts.filter((c) => c.situacion === SIT).length;
  mark("intactos", `s${seed}: comandante t1 torretas=${o1.turrets.length} avisos=${w1} t2 torretas=${o2.turrets.length}`, o1.turrets.length !== 1 || w1 !== 1 || o2.turrets.length !== 0);
}
{
  mark("intactos", "SHAFT sentryWake ya no dice sh.sentry (shaftevents.ts:227)", !srcShaft.includes('? "sh.sentry"'));
  mark("intactos", "wind de robot de torreta cambiado (enemyai.ts:164)", robotWind("turret") !== 0.4);
  mark("intactos", "order_suppress fuera del banco de radio (radio.ts:8)", !srcRadio.includes('"order_suppress"'));
  mark("intactos", "relevo de callouts en waves tocado (waves.ts:476)", !readFileSync("src/game/waves.ts", "utf8").includes("this.radio!.say(c.situacion"));
  void srcSquad;
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { ejecutor: typeof wakeFn === "function" ? "turretWakeCallout (squadai) + Squad real" : "Squad real sin emisor puro", desplieguesCibercapitan: despliegues },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
