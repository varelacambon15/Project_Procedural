// Interior de la subfase Vestido de buildMap (raid.ts:1385-1410 en esta base): en buildmap-costes fue
// el 6-78 % de buildMap como UNA sola marca (65-78 % en casos de 8 salas, citado sin recontar). Aqui se
// subdivide en finish (lum/signs.finish), traverses (dress por material + projectUV + dressObject) y
// buildSigns (carteleria), si la sonda buildMapProbe de raid.ts existe; si no, solo totales de rig().
// Muestra de buildmap-costes/A: objetivos temas 0/5 rooms:8 prep forced y secretas con/sin rooms:6, x2.
// Uso: npx vite-node tools/buildmap-vestido.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

const probe = (raid as unknown as { buildMapProbe?: { on: boolean; marks: { phase: string; ms: number }[] } }).buildMapProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

function unaPasada(caso: Caso, encendida: boolean) {
  let vestido: Record<string, number> = {};
  if (encendida && probe) { probe.marks.length = 0; probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    const ms = probe.marks;
    const f = (i: number) => (ms[i] ? Math.round(ms[i].ms - (i ? ms[i - 1].ms : 0)) : 0);
    vestido = { finishMs: f(0), traversesMs: f(1), signsMs: f(2), vestidoMs: ms.length ? Math.round(ms[ms.length - 1].ms) : 0 };
    vestido.difSumaMs = vestido.finishMs + vestido.traversesMs + vestido.signsMs - vestido.vestidoMs;
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas };
  r.raid.end();
  return { totalMs: Math.round(totalMs), vestido, conteos };
}

const salida: Record<string, unknown> = { sonda: !!probe, casos: {} };
for (const caso of CASOS) {
  const apagada = [unaPasada(caso, false), unaPasada(caso, false)];
  const fila: Record<string, unknown> = { apagadaMs: apagada.map((x) => x.totalMs), conteos: apagada[0].conteos };
  if (probe) {
    const encendida = [unaPasada(caso, true), unaPasada(caso, true)];
    fila.encendidaMs = encendida.map((x) => x.totalMs);
    const med = (k: string) => Math.round(mediana(encendida.map((x) => x.vestido[k] ?? 0)));
    const totRig = Math.max(1, mediana(encendida.map((x) => x.totalMs)));
    const vTot = med("vestidoMs");
    fila.vestidoMs = { finish: med("finishMs"), traverses: med("traversesMs"), signs: med("signsMs"), total: vTot, difSuma: med("difSumaMs") };
    fila.shareVestido = Object.fromEntries(["finish", "traverses", "signs"].map((n) => [n, +((med(`${n}Ms`) / Math.max(1, vTot)) * 100).toFixed(1)]));
    fila.shareRig = +((vTot / totRig) * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} vestido=${JSON.stringify(fila.vestidoMs)} shareVestido=${JSON.stringify(fila.shareVestido)} shareRig=${fila.shareRig}%`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda)`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
