// Desglose por llamada del bloque decoKit del bucle de salas (raid.ts:1230-1254 en esta base): en
// rooms-costes fue 15-63 ms, el 2,5-18,6 % de la fase de salas como bloque unico (citado sin
// recontar). Aqui se separa la deco propia de raid.ts (prep + bucle de piezas) de las llamadas
// negras al kit (shell/emblem/signature) y de extras.sweep, si la sonda decoProbe existe; si
// no, solo totales de rig(). Muestra de A: temas 0/5 rooms:8 + secretas rooms:6, x2.
// Uso: npx vite-node tools/decokit-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface DecoProbe {
  on: boolean;
  decoPrepMs: number; decoBuildMs: number; shellMs: number; emblemMs: number; signatureMs: number; sweepMs: number; decoKitMs: number;
  rooms: number; decoPieces: number; shellCalls: number; shellMeshes: number; emblemCalls: number; emblemMeshes: number; signatureCalls: number; signatureMeshes: number; sweepCalls: number; sweepMeshes: number;
  reset(): void;
}
const probe = (raid as unknown as { decoProbe?: DecoProbe }).decoProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const SUBS = ["decoPrep", "decoBuild", "shell", "emblem", "signature", "sweep"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { decoPrep: Math.round(probe.decoPrepMs), decoBuild: Math.round(probe.decoBuildMs), shell: Math.round(probe.shellMs), emblem: Math.round(probe.emblemMs), signature: Math.round(probe.signatureMs), sweep: Math.round(probe.sweepMs), decoKit: Math.round(probe.decoKitMs) };
    fases.difSuma = SUBS.reduce((a, n) => a + fases[n], 0) - fases.decoKit;
    pcounts = { rooms: probe.rooms, decoPieces: probe.decoPieces, shellCalls: probe.shellCalls, shellMeshes: probe.shellMeshes, emblemCalls: probe.emblemCalls, emblemMeshes: probe.emblemMeshes, signatureCalls: probe.signatureCalls, signatureMeshes: probe.signatureMeshes, sweepCalls: probe.sweepCalls, sweepMeshes: probe.sweepMeshes };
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
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.decoKit ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { decoPrep: med("decoPrep"), decoBuild: med("decoBuild"), shell: med("shell"), emblem: med("emblem"), signature: med("signature"), sweep: med("sweep"), decoKit: med("decoKit"), difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    fila.shareDecoKit = Object.fromEntries(SUBS.map((n) => [n, shareDe(n)])); // (share por pasada, luego mediana)
    fila.shareRig = +(med("decoKit") / totRig * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareDecoKit=${JSON.stringify(fila.shareDecoKit)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda)`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
