// Interior del bloque covers del bucle de salas (raid.ts:1159-1229 en esta base): en
// rooms-costes fue el 27,6-44,9 % de la fase de salas como un solo bloque (citado sin
// recontar). Aqui se subdivide en dress (raid.ts:1159), lightCols (1161-1172) y el bucle
// de coberturas por tipo (kit/deck/block/pad/hazard/pillar/rack/platform/wall/barrier/
// other, :1173-1229), si la sonda coversProbe existe; si no, totales de rig() + conteos.
// Muestra de A/buildmap-costes: objetivos temas 0/5 rooms:8 prep forced y secretas
// rooms:6, x2. Uso: npx vite-node tools/covers-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface CoversProbe {
  on: boolean;
  dressMs: number; lightColsMs: number; loopMs: number; coversMs: number; kitCallMs: number; kitRestMs: number;
  kindMs: Record<string, number>; kindCounts: Record<string, number>;
  reset(): void;
}
const probe = (raid as unknown as { coversProbe?: CoversProbe }).coversProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const KINDS = ["kit", "deck", "block", "pad", "hazard", "pillar", "rack", "platform", "wall", "barrier", "other"];

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let kinds: Record<string, unknown> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { dress: Math.round(probe.dressMs), lightCols: Math.round(probe.lightColsMs), loop: Math.round(probe.loopMs), covers: Math.round(probe.coversMs), kitCall: Math.round(probe.kitCallMs), kitRest: Math.round(probe.kitRestMs) };
    fases.difSuma = fases.dress + fases.lightCols + fases.loop - fases.covers;
    kinds = Object.fromEntries(KINDS.filter((k) => (probe.kindCounts[k] ?? 0) > 0).map((k) => [k, { n: probe.kindCounts[k], ms: Math.round(probe.kindMs[k] ?? 0) }]));
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas };
  const kindCountsMapa: Record<string, number> = {};
  for (const rm of r.map.rooms) for (const c of rm.covers) { const k = c.kind ?? "(sin kind)"; kindCountsMapa[k] = (kindCountsMapa[k] ?? 0) + 1; }
  r.raid.end();
  return { totalMs: Math.round(totalMs), fases, kinds, conteos, kindCountsMapa };
}

const salida: Record<string, unknown> = { sonda: !!probe, casos: {} };
for (const caso of CASOS) {
  const apagada = [unaPasada(caso, false), unaPasada(caso, false)];
  const fila: Record<string, unknown> = { apagadaMs: apagada.map((x) => x.totalMs), conteos: apagada[0].conteos, kindCountsMapa: apagada[0].kindCountsMapa };
  if (probe) {
    const encendida = [unaPasada(caso, true), unaPasada(caso, true)];
    fila.encendidaMs = encendida.map((x) => x.totalMs);
    const med = (k: string) => Math.round(mediana(encendida.map((x) => x.fases[k] ?? 0)));
    const totRig = Math.max(1, mediana(encendida.map((x) => x.totalMs)));
    const medKind = (k: string, f: string) => Math.round(mediana(encendida.map((x) => ((x.kinds[k] as { ms: number })?.[f] ?? 0))));
    fila.fasesMs = { dress: med("dress"), lightCols: med("lightCols"), loop: med("loop"), covers: med("covers"), difSuma: med("difSuma"), kitCall: med("kitCall"), kitRest: med("kitRest") };
    fila.kinds = Object.fromEntries(KINDS.filter((k) => encendida[0].kindCountsMapa[k] !== undefined || ((encendida[0].kinds[k] as { n?: number })?.n ?? 0) > 0).map((k) => [k, { n: (encendida[0].kinds[k] as { n?: number })?.n ?? 0, ms: medKind(k, "ms") }]));
    fila.shareRig = +(med("covers") / totRig * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareRig=${fila.shareRig}% kinds=${JSON.stringify(fila.kinds)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda) kinds=${JSON.stringify(fila.kindCountsMapa)}`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
