// Alarma de rastreo del hack de sala (roomtask.ts:181 trace 0..1, :210 HUD cambia a variante T al pasar 0,25):
// el progreso, el corte de repetidor y la complecion ya avisan (squad/step/say y done/fail en raid), pero el
// rastreo sube en silencio hasta perder el pirateo. Se ejecuta HackTask real (fuera del anillo el rastreo
// sube; dentro baja) y el emisor puro traceAlerts (roomtask) por semilla si existe.
// Uso: npx vite-node tools/hack-avisos.ts [semillas=2000] [desde=1]
import { readFileSync } from "node:fs";
import { HackTask, type TaskEvent, type TaskSpot } from "../src/game/roomtask";
import * as roomtask from "../src/game/roomtask";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "umbral" | "repeticion" | "mudos" | "intactos";
const cats: Cat[] = ["umbral", "repeticion", "mudos", "intactos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const alertsFn = (roomtask as unknown as { traceAlerts?: (trace: number, seen: ReadonlySet<number>) => number[] }).traceAlerts;
const THS: readonly number[] = [0.25, 0.5, 0.75]; // (declarados: 0,25 es el cambio de HUD de roomtask.ts:210; cuartos)
const emisor = (trace: number, seen: ReadonlySet<number>): number[] => (typeof alertsFn === "function" ? alertsFn(trace, seen) : []);
const esperado = (trace: number, seen: ReadonlySet<number>) => THS.filter((t) => trace >= t && !seen.has(t));
const srcRaid = readFileSync("src/game/raid.ts", "utf8");
const srcMain = readFileSync("src/game/main.ts", "utf8");
const srcTask = readFileSync("src/game/roomtask.ts", "utf8");

// --- Ejecucion real (submuestra): HackTask de incursión, hold largo para no completar por progreso ---
const AT: TaskSpot = { kind: "console", x: 0, z: 0, solid: false, q: 0 };
const FAR = { x: 20, y: 0, z: 20 }, IN = { x: 0, y: 0, z: 0 };
const EJ = Math.min(N, 50);
let ejecutados = 0;
for (let i = 0; i < EJ; i++) {
  const h = new HackTask({ raid: true, difficulty: 0, hold: 300 }, AT, [], 10);
  let alarms = 0;
  const run = (p: { x: number; y: number; z: number }, secs: number) => { for (let s = 0; s < secs; s++) { h.tick(1, p); for (const e of h.drain() as TaskEvent[]) if (e.t === "alarm") alarms++; } };
  ejecutados++;
  run(FAR, 50); // (rastreo subiendo: cruza 0,25 / 0,5 / 0,75 sin llegar a 1)
  const trasSubida = alarms;
  mark("umbral", `ej${i}: alarmas=${trasSubida} trace=${h.trace.toFixed(2)}`, trasSubida !== 3);
  run(IN, 40); // (dentro: transmite y el rastreo baja)
  run(FAR, 50); // (fuera: vuelve a subir y recruza en papel)
  mark("repeticion", `ej${i}: alarmas totales=${alarms} tras bajar y recruzar`, alarms !== 3);
  for (let s = 0; s < 30 && h.status === "run"; s++) h.tick(1, FAR);
  mark("intactos", `ej${i}: rastreo lleno no falla (status=${h.status})`, h.status !== "failed");
}
// --- Criterio puro por semilla: rastreo hasta 1 emite cada umbral una vez; bajar y resubir no repite ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const seen = new Set<number>(); const emitted: number[] = [];
  let trace = 0;
  while (trace < 1) { trace = Math.min(1, trace + (1 + Math.floor(r() * 9)) / 100); for (const t of emisor(trace, seen)) { seen.add(t); emitted.push(t); } }
  mark("umbral", `s${seed}: emitidos=${JSON.stringify(emitted)}`, JSON.stringify(emitted) !== JSON.stringify([...THS]));
  let baja = 0.05; const seen2 = new Set(seen); const extra: number[] = [];
  while (baja < 0.9) { baja = Math.min(0.9, baja + 0.07); for (const t of emisor(baja, seen2)) extra.push(t); }
  mark("repeticion", `s${seed}: repetidos=${JSON.stringify(extra)}`, extra.length !== 0 || new Set(emitted).size !== emitted.length);
}
// --- Mudos/no-voz: el emisor devuelve numeros de umbral, jamas situacion/voz de radio ---
{
  const casos: number[] = [0, 0.24, 0.25, 0.6, 1];
  for (const trace of casos) {
    const seen = new Set<number>();
    const got = emisor(trace, seen) as unknown as Record<string, unknown>[] | number[];
    const voz = Array.isArray(got) && got.some((x) => typeof x === "object" && x !== null && ("situacion" in (x as object) || "voz" in (x as object)));
    mark("mudos", `trace=${trace}: got=${JSON.stringify(got)} voz=${voz}`, voz || JSON.stringify(got) !== JSON.stringify(esperado(trace, seen)));
  }
  for (const [trace, seenArr] of [[0.6, [0.25, 0.5]], [0.9, [0.25, 0.5, 0.75]]] as [number, number[]][]) {
    const seen = new Set(seenArr);
    const got = emisor(trace, seen);
    mark("mudos", `trace=${trace} seen=${JSON.stringify(seenArr)}: got=${JSON.stringify(got)}`, JSON.stringify(got) !== JSON.stringify(esperado(trace, seen)));
  }
}
// --- Intactos citados: relevos de raid/main y eventos ya avisados del HackTask siguen ---
{
  mark("intactos", "raid: say sin announce (raid.ts:440)", !srcRaid.includes('this.hooks.announce(e.key, e.p)'));
  mark("intactos", "raid: step sin onTask (raid.ts:441)", !srcRaid.includes('this.hooks.onTask?.("step", at())'));
  mark("intactos", "raid: fin done/fail sin onTask (raid.ts:459)", !srcRaid.includes('this.hooks.onTask?.(ok ? "done" : "fail", at())'));
  mark("intactos", "main: onTask alarm sin gateSound (main.ts:1958)", !srcMain.includes('gateSound(ev === "alarm" ? "unlock"'));
  mark("intactos", "corte de repetidor tocado (squad+cut)", !(srcTask.includes('this.emit({ t: "squad", n: 2 + this.opt.difficulty })') && srcTask.includes('this.say("ob.hack.cut")')));
  mark("intactos", "repetidor reparado tocado (step+relayOk)", !(srcTask.includes('this.emit({ t: "step" })') && srcTask.includes('this.say("ob.hack.relayOk")')));
  mark("intactos", "enlace perdido tocado (lost)", !srcTask.includes('this.say("ob.hack.lost")'));
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { ejecutor: typeof alertsFn === "function" ? "traceAlerts (roomtask) + HackTask real" : "HackTask real sin emisor puro", tareasEjecutadas: ejecutados },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
