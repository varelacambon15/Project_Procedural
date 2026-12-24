// Interior del bloque light del bucle de salas (raid.ts:1072 en esta base): en rooms-costes
// fue 8-38 ms, el 2,4-6,2 % de la fase de salas como bloque unico (citado sin recontar).
// Aqui se separa la preparacion del objeto RoomSite en raid.ts (label/doors/tops/sealed) de
// la llamada lightRoom (raidlum.ts, bloque negro de luces), si la sonda lightProbe existe;
// si no, solo totales de rig(). Muestra de A: temas 0/5 rooms:8 + secretas rooms:6, x2.
// Uso: npx vite-node tools/light-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface LightProbe {
  on: boolean;
  prepMs: number; callMs: number; lightMs: number;
  rooms: number; luminaires: number; doorsEntries: number; topsEntries: number; sealedRooms: number;
  reset(): void;
}
const probe = (raid as unknown as { lightProbe?: LightProbe }).lightProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const SUBS = ["prep", "call"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { prep: Math.round(probe.prepMs), call: Math.round(probe.callMs), light: Math.round(probe.lightMs) };
    fases.difSuma = SUBS.reduce((a, n) => a + fases[n], 0) - fases.light;
    pcounts = { rooms: probe.rooms, luminaires: probe.luminaires, doorsEntries: probe.doorsEntries, topsEntries: probe.topsEntries, sealedRooms: probe.sealedRooms };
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
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.light ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { prep: med("prep"), call: med("call"), light: med("light"), difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    fila.shareLight = Object.fromEntries(SUBS.map((n) => [n, shareDe(n)])); // (share por pasada, luego mediana)
    fila.shareRig = +(med("light") / totRig * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareLight=${JSON.stringify(fila.shareLight)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda)`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
