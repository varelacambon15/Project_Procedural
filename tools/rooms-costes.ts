// Interior de la fase de salas de buildMap (bucle raid.ts:1048-1276 en esta base): en
// buildmap-costes fue el 13-60 % de buildMap como UNA sola fase (citado sin recontar). Aqui
// se subdivide por bloques del bucle —setup, surf, light, walls, doors, covers, decoKit y
// props— si la sonda roomsProbe de raid.ts existe; si no, solo totales de rig().
// Muestra de A/buildmap-costes: objetivos temas 0/5 rooms:8 prep forced y secretas rooms:6, x2.
// Uso: npx vite-node tools/rooms-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface RoomsProbe {
  on: boolean;
  setupMs: number; surfMs: number; lightMs: number; wallsMs: number; doorsMs: number; coversMs: number; decoKitMs: number; propsMs: number; salasMs: number;
  rooms: number; covers: number; doors: number; deco: number; props: number;
  reset(): void;
}
const probe = (raid as unknown as { roomsProbe?: RoomsProbe }).roomsProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const FASES = ["setup", "surf", "light", "walls", "doors", "covers", "decoKit", "props"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { setup: Math.round(probe.setupMs), surf: Math.round(probe.surfMs), light: Math.round(probe.lightMs), walls: Math.round(probe.wallsMs), doors: Math.round(probe.doorsMs), covers: Math.round(probe.coversMs), decoKit: Math.round(probe.decoKitMs), props: Math.round(probe.propsMs), salas: Math.round(probe.salasMs) };
    fases.difSuma = FASES.reduce((a, n) => a + fases[n], 0) - fases.salas;
    pcounts = { rooms: probe.rooms, covers: probe.covers, doors: probe.doors, deco: probe.deco, props: probe.props };
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas, covers: r.map.rooms.reduce((a, x) => a + x.covers.length, 0) };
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
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.salas ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { setup: med("setup"), surf: med("surf"), light: med("light"), walls: med("walls"), doors: med("doors"), covers: med("covers"), decoKit: med("decoKit"), props: med("props"), salas: med("salas"), difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    fila.shareSalas = Object.fromEntries(FASES.map((n) => [n, shareDe(n)])); // (share por pasada, luego mediana)
    fila.shareRig = +(med("salas") / totRig * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareSalas=${JSON.stringify(fila.shareSalas)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda)`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
