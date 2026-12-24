// Coste por subfases de buildMap (raid.ts:928): build() era el 99,7-100 % de rig() en a-raidstart-coste
// (2 515-4 944 ms/llamada, citado sin recontar). Muestra reducida de sus casos (objetivos temas 0/5 y
// secretas con/sin), x2 pasadas: total sin instrumentar/apagada y, si la sonda buildMapProbe existe en
// raid.ts, tiempos por subfase (materiales, salas, pasillos, extras, vestido, merge, final).
// Uso: npx vite-node tools/buildmap-costes.ts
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
  let fases: Record<string, number> = {};
  if (encendida && probe) { probe.marks.length = 0; probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    const ms = probe.marks;
    for (let i = 0; i < ms.length; i++) fases[ms[i].phase] = Math.round(ms[i].ms - (i ? ms[i - 1].ms : 0));
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas };
  r.raid.end();
  return { totalMs: Math.round(totalMs), fases, conteos };
}

const salida: Record<string, unknown> = { sonda: !!probe, casos: {} };
for (const caso of CASOS) {
  const apagada = [unaPasada(caso, false), unaPasada(caso, false)];
  const fila: Record<string, unknown> = { apagadaMs: apagada.map((x) => x.totalMs), conteos: apagada[0].conteos };
  if (probe) {
    const encendida = [unaPasada(caso, true), unaPasada(caso, true)];
    fila.encendidaMs = encendida.map((x) => x.totalMs);
    const nombres = Object.keys(encendida[0].fases);
    fila.fasesMs = Object.fromEntries(nombres.map((n) => [n, Math.round(mediana(encendida.map((x) => x.fases[n] ?? 0)))]));
    const tot = Math.max(1, mediana(encendida.map((x) => x.totalMs)));
    fila.shares = Object.fromEntries(nombres.map((n) => [n, +(((fila.fasesMs as Record<string, number>)[n] / tot) * 100).toFixed(1)]));
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
  console.log(`${caso.id}: apagada=${fila.apagadaMs} ${probe ? `encendida=${fila.encendidaMs} fases=${JSON.stringify(fila.fasesMs)}` : "(sin sonda)"}`);
}
console.log(JSON.stringify(salida, null, 1));
