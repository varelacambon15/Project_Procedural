// Desglose por llamada del bloque gear del bucle de salas (raid.ts:1066-1067 en esta base): en
// surf-costes fue 13-138 ms, el 81,3-95,2 % de surf como bloque unico (citado sin recontar).
// Aqui se separa coverMeshes(hung), el bucle liftMat propio, coverMeshes(parts), decalMesh
// y la colocacion propia, si la sonda gearProbe de raid.ts existe; si no, totales de rig().
// Muestra de A: temas 0/5 rooms:8 prep forced + secretas rooms:6, x2.
// Uso: npx vite-node tools/gear-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface GearProbe {
  on: boolean;
  hungMs: number; liftMs: number; partsMs: number; decalMs: number; placeMs: number; gearMs: number;
  rooms: number; hungPieces: number; hungMeshes: number; partsPieces: number; partsMeshes: number; decals: number; decalMeshes: number; placed: number;
  reset(): void;
}
const probe = (raid as unknown as { gearProbe?: GearProbe }).gearProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const SUBS = ["hung", "lift", "parts", "decal", "place"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { hung: Math.round(probe.hungMs), lift: Math.round(probe.liftMs), parts: Math.round(probe.partsMs), decal: Math.round(probe.decalMs), place: Math.round(probe.placeMs), gear: Math.round(probe.gearMs) };
    fases.difSuma = SUBS.reduce((a, n) => a + fases[n], 0) - fases.gear;
    pcounts = { rooms: probe.rooms, hungPieces: probe.hungPieces, hungMeshes: probe.hungMeshes, partsPieces: probe.partsPieces, partsMeshes: probe.partsMeshes, decals: probe.decals, decalMeshes: probe.decalMeshes, placed: probe.placed };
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
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.gear ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { hung: med("hung"), lift: med("lift"), parts: med("parts"), decal: med("decal"), place: med("place"), gear: med("gear"), difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    fila.shareGear = Object.fromEntries(SUBS.map((n) => [n, shareDe(n)])); // (share por pasada, luego mediana)
    fila.shareRig = +(med("gear") / totRig * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareGear=${JSON.stringify(fila.shareGear)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda)`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
