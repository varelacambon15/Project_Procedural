// Interior de mergeStatic (merge.ts:35, llamada en raid.ts:1413): en buildmap-costes fue
// el 7-26 % de buildMap como UNA sola marca (citado sin recontar). Aqui se subdivide en
// matrix (updateMatrixWorld), walk (agrupacion por material), prep (geos de fuse en
// merge.ts:13-21), merge (mergeGeometries:22) y mesh (crear/detach:25-30), si la sonda
// mergeProbe de merge.ts existe y raid.ts la arma solo en su llamada principal; si no,
// solo totales de rig(). Muestra de buildmap-costes/A: objetivos temas 0/5 rooms:8 prep
// forced y secretas con/sin rooms:6, x2. Uso: npx vite-node tools/merge-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as mer from "../src/game/merge";

interface MergeProbe {
  on: boolean; armed: boolean;
  matrixMs: number; walkMs: number; prepMs: number; mergeMs: number; meshMs: number; totalMs: number;
  calls: number; groups: number; mergedMeshes: number; removed: number;
  reset(): void;
}
const probe = (mer as unknown as { mergeProbe?: MergeProbe }).mergeProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const FASES = ["matrix", "walk", "prep", "merge", "mesh"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { matrix: Math.round(probe.matrixMs), walk: Math.round(probe.walkMs), prep: Math.round(probe.prepMs), merge: Math.round(probe.mergeMs), mesh: Math.round(probe.meshMs), total: Math.round(probe.totalMs) };
    fases.difSuma = fases.matrix + fases.walk + fases.prep + fases.merge + fases.mesh - fases.total;
    pcounts = { calls: probe.calls, groups: probe.groups, mergedMeshes: probe.mergedMeshes, removed: probe.removed };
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
    const totMerge = med("total");
    fila.fasesMs = { matrix: med("matrix"), walk: med("walk"), prep: med("prep"), merge: med("merge"), mesh: med("mesh"), total: totMerge, difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.total ?? 1)) * 100)).toFixed(1));
    fila.shareMerge = Object.fromEntries(FASES.map((n) => [n, shareDe(n)])); // (share por pasada, luego mediana: las medianas por fase no suman 100)
    fila.shareRig = +((totMerge / totRig) * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareMerge=${JSON.stringify(fila.shareMerge)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda)`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
