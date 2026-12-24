// Entrada de jefe de oleada (waves.ts:205 spawn, kinds con boss:true): hoy solo suena el chime generico
// de oleada (main onWaveStart) y se ve la barra; ningun aviso especifico de jefe. Se ejecuta Waves.spawn
// real (submuestra) capturando onWarn, y el emisor puro bossEnterWarn (enemyai) por semilla si existe.
// Fases: parseo citado de los relevos announce+phaseBlow (coreboss/stageboss ya medidos en jefes-fases).
// Uso: npx vite-node tools/jefe-avisos.ts [semillas=2000] [desde=1]
import "../tests/cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { Waves, type WaveEvents } from "../src/game/waves";
import { KINDS } from "../src/game/dummies";
import * as enemyai from "../src/game/enemyai";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "entrada" | "repeticion" | "mudos" | "fases";
const cats: Cat[] = ["entrada", "repeticion", "mudos", "fases"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const enterFn = (enemyai as unknown as { bossEnterWarn?: (isBoss: boolean) => { kind: string; dur: number; heavy: boolean } | null }).bossEnterWarn;
const emisor = (isBoss: boolean) => (typeof enterFn === "function" ? enterFn(isBoss) : null);
const esSpec = (v: unknown) => !!v && typeof v === "object" && (v as { kind?: unknown }).kind === "charge" && (v as { dur?: unknown }).dur === 0.6 && (v as { heavy?: unknown }).heavy === true && !("situacion" in (v as object));
const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const srcBossfight = readFileSync("src/game/bossfight.ts", "utf8");
const srcRaid = readFileSync("src/game/raid.ts", "utf8");
const scene = new THREE.Scene();
const warns: { kind: string; dur: number; heavy: boolean }[] = [];
const ev = { onWaveEnd() {}, onAllDone() {}, onPlayerHit() {}, onWarn: (k: string, _at: unknown, dur: number, heavy: boolean) => { warns.push({ kind: k, dur, heavy }); } } as unknown as WaveEvents;
const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => new THREE.Vector3(0, 1.6, 0), () => {}, ev);
const spawnPriv = (w as unknown as { spawn: (k: string) => void }).spawn.bind(w);
const BOSSES = ["warden", "mech"];
const EJ = Math.min(N, 50);
let ejecutados = 0;
// --- Entrada ejecutada + repeticion: spawn real de jefe de oleada, un aviso por spawn como mucho ---
for (let i = 0; i < EJ; i++) {
  const key = BOSSES[i % BOSSES.length];
  warns.length = 0;
  spawnPriv(key); ejecutados++;
  const n = warns.filter((x) => x.kind === "charge" && x.dur === 0.6 && x.heavy).length;
  mark("entrada", `ej${i}: ${key} avisosEntrada=${n} totalWarns=${warns.length}`, n !== 1);
  mark("repeticion", `ej${i}: ${key} avisos=${n} en un spawn`, n > 1);
}
w.stop();
// --- Criterio puro por semilla: jefe -> spec charge/heavy; no jefe -> null (sin emisor: todo null) ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const isBoss = r() < 0.5;
  const got = emisor(isBoss);
  mark("entrada", `s${seed}: isBoss=${isBoss} emisor=${JSON.stringify(got)}`, isBoss ? !esSpec(got) : got !== null);
}
// --- Mudos/no-voz: el aviso es cue posicional (warnsfx), no voz de radio; jamas lleva situacion ---
for (const key of Object.keys(KINDS)) {
  const got = emisor(!!KINDS[key].boss) as unknown as Record<string, unknown> | null;
  const voz = !!got && ("situacion" in got || "voz" in got);
  mark("mudos", `${key}: emisor=${JSON.stringify(got)} voz=${voz}`, voz || (!!KINDS[key].boss && !esSpec(got)) || (!KINDS[key].boss && got !== null));
}
// --- Fases citadas (jefes-fases): cada sistema anuncia su fase con texto + phaseBlow; entrada raid con goal ---
{
  mark("fases", "core: phase sin announce+phaseBlow (waves.ts:853)", !srcWaves.includes('case "phase": this.w.announce(ev.n === 2 ? "core.phase2" : "core.phase3"); this.w.phaseBlow?.(ev.n)'));
  mark("fases", "etapa: phase sin announce+phaseBlow (bossfight.ts:224)", !srcBossfight.includes('this.w.announce(ev.n === 2 ? "sb.phase2" : "sb.phase3"); this.w.phaseBlow?.(ev.n)'));
  mark("fases", "raid generico: bossPhases sin announce+onBossPhase (raid.ts:1806)", !srcRaid.includes("this.hooks.onBossPhase?.(want); this.hooks.announce(`rd.phase${want}`)"));
  mark("fases", "raid: entrada de jefe sin goal (raid.ts:1762)", !srcRaid.includes('"core.goal" : "rd.goal.boss"'));
  mark("fases", "spawnAt (incursiones) emite entrada: relay debe vivir solo en spawn (waves.ts:205)", /private spawn\(kind[\s\S]{0,400}bossEnterWarn/.test(srcWaves) === false && srcWaves.includes("bossEnterWarn"));
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { ejecutor: typeof enterFn === "function" ? "bossEnterWarn (enemyai) + Waves.spawn real" : "Waves.spawn real sin emisor", spawnsJefeEjecutados: ejecutados },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
