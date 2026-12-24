// Spawn de oleada: Waves.spawn (waves.ts:205) y su punto en la línea (spawnZ/spawnWidth de waves.json).
// Criterio citado de aparicion-justa (pickSpawnOnLine en spawnpoint.ts: el mas lejano de 12 al azar, min 6 m,
// repliegue al extremo): aqui se mide que el spawn de oleada lo consume, ejecutando Waves.spawn en submuestra
// y la funcion pura por semilla. Conteos de oleada (next/queue) solo se citan intactos, sin recontarlos.
// Uso: npx vite-node tools/spawn-oleada.ts [semillas=2000] [desde=1]
import "../tests/cortesdom";
import { existsSync, readFileSync } from "node:fs";
import * as THREE from "three";
import { Waves, extraWave } from "../src/game/waves";
import data from "../src/data/waves.json";
import { rng } from "../src/game/raidgen";

const nums = process.argv.slice(2).filter((a) => /^\d+$/.test(a));
const N = Number(nums[0] ?? 2000), FROM = Number(nums[1] ?? 1);
type Cat = "consumo" | "criterio" | "ejecucion" | "intactos";
const cats: Cat[] = ["consumo", "criterio", "ejecucion", "intactos"];
const bad: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const att: Record<Cat, number> = Object.fromEntries(cats.map((c) => [c, 0])) as Record<Cat, number>;
const ej: Partial<Record<Cat, string[]>> = {};
const mark = (c: Cat, s: string, fail: boolean) => { att[c]++; if (fail) { bad[c]++; (ej[c] ??= []).length < 6 && ej[c]!.push(s); } };

const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const spawnFile = "src/game/spawnpoint.ts";
const srcSpawn = existsSync(spawnFile) ? readFileSync(spawnFile, "utf8") : "";
const pickSpawnOnLine = (existsSync(spawnFile) ? ((await import("../src/game/spawnpoint").catch(() => null)) as { pickSpawnOnLine?: (x0: number, x1: number, z: number, p: { x: number; z: number }, r: () => number, minDist?: number) => { x: number; z: number; dist: number } } | null)?.pickSpawnOnLine : undefined);
const W2 = data.spawnWidth / 2, Z = data.spawnZ;

// --- Consumo citado: waves.spawn pasa por el criterio y el camino viejo desaparece ---
{
  mark("consumo", "waves.spawn no usa pickSpawnOnLine (waves.ts:205)", !/pickSpawnOnLine\(/.test(srcWaves));
  mark("consumo", "waves.ts sin import de spawnpoint", !/from "\.\/spawnpoint"/.test(srcWaves));
  mark("consumo", "camino viejo vivo: spawn con (Math.random()-0.5)*spawnWidth sin mirar al jugador", /\(Math\.random\(\) - 0\.5\) \* data\.spawnWidth/.test(srcWaves));
  mark("consumo", "spawnpoint.ts ausente o sin pickSpawnOnLine exportada", !/export function pickSpawnOnLine/.test(srcSpawn));
  mark("consumo", "spawnAt (punto dado, incursiones) tocado", !/spawnAt\(kind: keyof typeof KINDS, pos: THREE\.Vector3\)/.test(srcWaves));
  mark("consumo", "update ya no despacha la cola con this.spawn(this.queue.shift()!)", !/this\.spawn\(this\.queue\.shift\(\)!\)/.test(srcWaves));
}
// --- Criterio puro por semilla: punto en la línea a >=6 m del jugador ---
for (let seed = FROM; seed < FROM + N; seed++) {
  const r = rng(seed);
  const onLine = r() < 0.5;
  const player = onLine ? { x: (r() - 0.5) * data.spawnWidth, z: Z } : { x: (r() - 0.5) * 60, z: Z + (r() - 0.5) * 40 };
  if (typeof pickSpawnOnLine !== "function") { mark("criterio", `s${seed}: pickSpawnOnLine ausente`, true); continue; }
  const p = pickSpawnOnLine(-W2, W2, Z, player, rng(seed * 31 + 7), 6);
  const ok = p.dist >= 6 && Math.abs(p.x) <= W2 + 1e-9 && p.z === Z;
  mark("criterio", `s${seed}: player=(${player.x.toFixed(1)},${player.z.toFixed(1)}) punto=(${p.x.toFixed(1)},${p.z}) dist=${p.dist.toFixed(2)}`, !ok);
}
// --- Ejecución real de Waves.spawn (submuestra): el Dummy nace en punto del criterio ---
const EJ = Math.min(N, 50);
let minDist = Infinity;
for (let i = 0; i < EJ; i++) {
  const seed = FROM + i, r = rng(seed * 17 + 3);
  const onLine = r() < 0.6;
  const pp = onLine ? { x: (r() - 0.5) * data.spawnWidth, z: Z } : { x: (r() - 0.5) * 60, z: Z + (r() - 0.5) * 40 };
  const dummies: unknown[] = [];
  const w = new Waves(new THREE.Scene(), dummies as never[], (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div"), () => new THREE.Vector3(pp.x, 0, pp.z), () => {}, { onWaveEnd: () => {}, onAllDone: () => {}, onPlayerHit: () => {} });
  (w as unknown as { spawn: (k: string) => void }).spawn("basic");
  const d = dummies[dummies.length - 1] as { group: THREE.Group };
  const pos = d.group.position;
  const dist = Math.hypot(pos.x - pp.x, pos.z - pp.z);
  minDist = Math.min(minDist, dist);
  mark("ejecucion", `s${seed}: nace en (${pos.x.toFixed(1)},${pos.z}) a ${dist.toFixed(2)} m del jugador (${pp.x.toFixed(1)},${pp.z.toFixed(1)})`, !(dist >= 6 && Math.abs(pos.x) <= W2 + 1e-9 && pos.z === Z));
  w.stop();
}
// --- Conteos intactos (olas-sanas, citado): cola, modificador y extras sin tocar ---
{
  mark("intactos", "next() ya no construye la cola desde la oleada (Object.entries)", !/Object\.entries\(w\)/.test(srcWaves));
  mark("intactos", "extra de modificador (cyberpistol) desaparecido", !/WAVE_MODIFIERS\[this\.mod\]\.extraSmall/.test(srcWaves));
  mark("intactos", "spawnInterval ya no marca el ritmo de salida", !/this\.spawnT = data\.spawnInterval/.test(srcWaves));
  const totals = data.waves.map((w) => Object.values(w).reduce((a, b) => a + (b as number), 0));
  mark("intactos", `totales de waves.json cambiados: ${totals.join(",")}`, totals.join(",") !== "6,8,7,8,6");
  const ex = extraWave(1, 1);
  mark("intactos", `extraWave(1,1) sin cyberpistol: ${JSON.stringify(ex)}`, !(ex.cyberpistol > 0));
}
const out: Record<string, unknown> = {
  semillas: [FROM, FROM + N - 1],
  obs: { criterioDistMin: pickSpawnOnLine ? "medido (ver ejemplos si falla)" : "sin funcion", ejecucionDistMin: +minDist.toFixed(2), ejecucionN: EJ, totalesJson: data.waves.map((w) => Object.values(w).reduce((a, b) => a + (b as number), 0)) },
  categorias: {},
};
for (const c of cats) (out.categorias as Record<string, unknown>)[c] = { intentos: att[c], violaciones: bad[c], por1000: +(bad[c] * 1000 / Math.max(1, att[c])).toFixed(1), ejemplos: ej[c] ?? [] };
console.log(JSON.stringify(out, null, 1));
