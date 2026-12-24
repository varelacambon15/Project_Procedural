// Interior del bloque doors del bucle de salas (raid.ts:1136-1159 en esta base): en
// rooms-costes fue 5-9 ms, el 0,7-2,3 % de la fase de salas como bloque unico (citado sin
// recontar). Aqui se separa umbrales propios, marcos (llamada kit.doorFrame del tema o
// jambas propias si no hay), compuertas Gate de gates.ts y la llamada dress solo si
// kit.plain, si la sonda doorsProbe de raid.ts existe; si no, solo totales de rig().
// Muestra de A: temas 0/5 rooms:8 prep forced + secretas rooms:6, x2.
// Uso: npx vite-node tools/doors-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface DoorsProbe {
  on: boolean;
  threshMs: number; frameMs: number; gateMs: number; dressMs: number; doorsMs: number;
  rooms: number; doorsTotal: number; frameKit: number; frameFallback: number; gates: number; gateChildren: number;
  reset(): void;
}
const probe = (raid as unknown as { doorsProbe?: DoorsProbe }).doorsProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const SUBS = ["thresh", "frame", "gate", "dress"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { thresh: Math.round(probe.threshMs), frame: Math.round(probe.frameMs), gate: Math.round(probe.gateMs), dress: Math.round(probe.dressMs), doors: Math.round(probe.doorsMs) };
    fases.difSuma = SUBS.reduce((a, n) => a + fases[n], 0) - fases.doors;
    pcounts = { rooms: probe.rooms, doorsTotal: probe.doorsTotal, frameKit: probe.frameKit, frameFallback: probe.frameFallback, gates: probe.gates, gateChildren: probe.gateChildren };
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas };
  r.raid.end();
  return { totalMs: Math.round(totalMs), fases, pcounts, conteos };
}

const salida: Record<string, unknown> = { sonda: !!probe, casos: {} };
for (const caso of CASOS) {
  const apagada = [unaPasada(caso, false), unaPasada(caso, false)];
  const fila: Record<string, unknown> = { apagadaMs: apagada.map((x) => x.totalMs), conteos: apagada[0].conteos };
  if (probe) {
    const encendida = [unaPasada(caso, true), unaPasada(caso, true)];
    fila.encendidaMs = encendida.map((x) => x.totalMs);
    const med = (k: string) => Math.round(mediana(encendida.map((x) => x.fases[k] ?? 0)));
    const totRig = Math.max(1, mediana(encendida.map((x) => x.totalMs)));
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.doors ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { thresh: med("thresh"), frame: med("frame"), gate: med("gate"), dress: med("dress"), doors: med("doors"), difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    fila.shareDoors = Object.fromEntries(SUBS.map((n) => [n, shareDe(n)]));
    fila.shareRig = +(med("doors") / totRig * 100).toFixed(2);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareDoors=${JSON.stringify(fila.shareDoors)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda) salas=${fila.conteos.salas}`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
