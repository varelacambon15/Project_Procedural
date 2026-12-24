// Entrada a sala en incursión sin objetivo de campaña ni jefe ni tarea (raid.ts:1765 begin): el anuncio
// rd.goal.<objetivo> solo salía si la sala no era pre-poblada, y populate() (raid.ts:247) marca pre casi
// todas las salas purge normales: entran mudas. Se ejecuta Raid real (tests/salabot) entrando en cada sala
// y el emisor puro roomGoalSay (raidgen) por semilla si existe. Limpieza ya avisa (onClear -> rd.cleared).
// Uso: npx vite-node tools/sala-avisos.ts [semillas=2000] [desde=1]
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_ORIGIN } from "../src/game/raid";
import { generateRaid, type RoomGoal } from "../src/game/raidgen";
import * as raidgen from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "umbral" | "repeticion" | "mudos" | "intactos";
const cats: Cat[] = ["umbral", "repeticion", "mudos", "intactos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const sayFn = (raidgen as unknown as { roomGoalSay?: (goal: RoomGoal) => string | null }).roomGoalSay;
const emisor = (goal: RoomGoal): string | null => (typeof sayFn === "function" ? sayFn(goal) : null);
const srcRaid = readFileSync("src/game/raid.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");

// --- Ejecucion real (submuestra): Raid de verdad; se entra en cada sala de combate y se mira el anuncio ---
const EJ = Math.min(N, 12);
let ejecutados = 0;
for (let i = 0; i < EJ; i++) {
  const r = rig({ raid: { rooms: 4, difficulty: 0, theme: "arena" } }, FROM + i);
  ejecutados++;
  const O = RAID_ORIGIN;
  const centro = (st: (typeof r.states)[number]) => new THREE.Vector3(O.x + st.room.cx, 0, O.z + st.room.cz);
  const entra = (p: THREE.Vector3, ticks: number) => { for (let t = 0; t < ticks; t++) r.raid.update(0.1, p); };
  entra(centro(r.states[0]), 2); // (populate(): las salas normales nacen pre-pobladas)
  let rePurgaHecha = false;
  for (const st of r.states) {
    if (st.room.kind !== "fight" || !st.room.enemies.length || st.cleared) continue;
    const antes = r.said.length;
    entra(centro(st), 3);
    const delta = r.said.slice(antes);
    const goal = st.room.goal as string;
    if (goal === "purge" && !st.task) {
      const n = delta.filter((k) => k === "rd.goal.purge").length;
      mark("umbral", `ej${i} sala${st.room.i}: purge pre=${!!st.pre} aviso=${n} delta=${JSON.stringify(delta)}`, n !== 1);
      if (!rePurgaHecha) {
        rePurgaHecha = true;
        entra(centro(r.states[0]), 2); // (sale de la sala)
        const antesRe = r.said.length;
        entra(centro(st), 3); // (re-entra: ni un segundo anuncio)
        const re = r.said.slice(antesRe).filter((k) => k === "rd.goal.purge").length;
        mark("repeticion", `ej${i} sala${st.room.i}: re-entrada anuncia ${re} (primera vez ${n})`, re !== 0 || n !== 1);
      }
    } else {
      const esperado = st.task ? `ob.goal.${goal}` : `rd.goal.${goal}`;
      mark("intactos", `ej${i} sala${st.room.i}: ${goal} task=${!!st.task} espera ${esperado} delta=${JSON.stringify(delta)}`, !delta.includes(esperado));
    }
  }
  r.raid.end();
}
// --- Criterio puro por semilla: cada sala purge declarada en el mapa genera su clave de entrada ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const m = generateRaid(seed, { rooms: 4, difficulty: (seed % 3) as 0 | 1 | 2, theme: "arena" });
  for (const room of m.rooms) {
    if (room.kind !== "fight" || room.goal !== "purge" || !room.enemies.length) continue;
    const got = emisor(room.goal);
    mark("umbral", `s${seed} sala${room.i}: emisor=${JSON.stringify(got)}`, got !== "rd.goal.purge");
    mark("repeticion", `s${seed} sala${room.i}: 2ª llamada=${JSON.stringify(emisor(room.goal))}`, emisor(room.goal) !== got);
  }
}
// --- Mudos/no-voz: el emisor devuelve la clave de texto declarada, jamas situación/voz de radio ---
for (const goal of ["purge", "waves", "timed"] as RoomGoal[]) {
  const got = emisor(goal) as unknown as Record<string, unknown> | string | null;
  const voz = !!got && typeof got === "object" && ("situacion" in got || "voz" in got);
  mark("mudos", `${goal}: emisor=${JSON.stringify(got)} voz=${voz}`, voz || got !== `rd.goal.${goal}`);
}
// --- Intactos citados: ramas de entrada y limpieza que ya avisan siguen como estaban ---
{
  mark("intactos", "campaña: cp.goal tocada (raid.ts:1759)", !srcRaid.includes("this.hooks.announce(`cp.goal.${o.type}`"));
  mark("intactos", "jefe: goal tocada (raid.ts:1762)", !srcRaid.includes('st.room.enemies.includes("core") ? "core.goal" : "rd.goal.boss"'));
  mark("intactos", "tarea: ob.goal tocada (raid.ts:1764)", !srcRaid.includes("this.hooks.announce(`ob.goal.${st.task.kind}`)"));
  mark("intactos", "limpieza: onClear tocado (raid.ts:1930)", !srcRaid.includes("this.hooks.onClear(this.fightsDone, this.fights)"));
  mark("intactos", "contrarreloj: timedOk/Fail tocados (raid.ts:1934-1935)", !(srcRaid.includes('announce("rd.timedOk"') && srcRaid.includes('announce("rd.timedFail")')));
  mark("intactos", "main: toast rd.cleared tocado (main.ts:1943)", !srcMain.includes('toast(t("rd.cleared"'));
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { ejecutor: typeof sayFn === "function" ? "roomGoalSay (raidgen) + Raid real" : "Raid real sin emisor puro", incursionesEjecutadas: ejecutados },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
