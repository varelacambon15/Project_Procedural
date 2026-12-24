// Interior de la fase de pasillos de buildMap (raid.ts:1277-1383 en esta base): en
// buildmap-costes fue el 2,6-7,6 % de buildMap como bloque unico (citado sin recontar).
// Aqui se separa planCorridors, la preparacion por tramo, suelos/techos/paredes de cada
// segmento (con kit.wallRelief del tema dentro), la decoracion de tramos rectos, la zona
// ancha (chic), los herrajes (legGear), la iluminacion lightLeg (bloque negro de luces) y
// las piezas de forma, si la sonda corridorsProbe de raid.ts existe; si no, solo totales.
// Muestra de A: temas 0/5 rooms:8 prep forced + secretas rooms:6, x2.
// Uso: npx vite-node tools/corridors-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface CorridorsProbe {
  on: boolean;
  planMs: number; prepMs: number; segMs: number; decorMs: number; chicMs: number; gearMs: number; lightMs: number; piecesMs: number; corridorsMs: number;
  corridors: number; legs: number; segs: number; chicLegs: number; bendLegs: number; decorMeshes: number; gearMeshes: number; formPieces: number; lightCalls: number;
  reset(): void;
}
const probe = (raid as unknown as { corridorsProbe?: CorridorsProbe }).corridorsProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const SUBS = ["plan", "prep", "seg", "decor", "chic", "gear", "light", "pieces"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { plan: Math.round(probe.planMs), prep: Math.round(probe.prepMs), seg: Math.round(probe.segMs), decor: Math.round(probe.decorMs), chic: Math.round(probe.chicMs), gear: Math.round(probe.gearMs), light: Math.round(probe.lightMs), pieces: Math.round(probe.piecesMs), corridors: Math.round(probe.corridorsMs) };
    fases.difSuma = SUBS.reduce((a, n) => a + fases[n], 0) - fases.corridors;
    pcounts = { corridors: probe.corridors, legs: probe.legs, segs: probe.segs, chicLegs: probe.chicLegs, bendLegs: probe.bendLegs, decorMeshes: probe.decorMeshes, gearMeshes: probe.gearMeshes, formPieces: probe.formPieces, lightCalls: probe.lightCalls };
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
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.corridors ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { plan: med("plan"), prep: med("prep"), seg: med("seg"), decor: med("decor"), chic: med("chic"), gear: med("gear"), light: med("light"), pieces: med("pieces"), corridors: med("corridors"), difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    fila.sharePhase = Object.fromEntries(SUBS.map((n) => [n, shareDe(n)]));
    fila.shareRig = +(med("corridors") / totRig * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} sharePhase=${JSON.stringify(fila.sharePhase)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda) pasillos=${fila.conteos.pasillos}`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
