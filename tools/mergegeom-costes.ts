// Coste de la llamada mergeGeometries (merge.ts:22 en esta base, interior en THREE
// BufferGeometryUtils): en merge-costes fue el 15,6-24,7 % de mergeStatic como una sola
// marca (citado sin recontar). Aqui se mide su tiempo por llamada principal de raid.ts
// y por buckets de tamano de grupo (nº de geos), si la sonda mergeProbe de merge.ts
// existe y raid.ts la arma solo en esa llamada; si no, solo totales de rig().
// Muestra de A/buildmap-costes: objetivos temas 0/5 rooms:8 prep forced y secretas
// rooms:6, x2. Uso: npx vite-node tools/mergegeom-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as mer from "../src/game/merge";

interface Bucket { calls: number; geos: number; verts: number; ms: number }
interface MergeProbe {
  on: boolean; armed: boolean;
  mergeMs: number; totalMs: number;
  calls: number; groups: number; geosTotal: number; vertsTotal: number;
  buckets: Bucket[];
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
const BUCKETS = ["2-9 geos", "10-32 geos", "33+ geos"];

function unaPasada(caso: Caso, encendida: boolean) {
  let datos: Record<string, unknown> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    datos = {
      mergeMs: Math.round(probe.mergeMs), totalMergeMs: Math.round(probe.totalMs),
      calls: probe.calls, groups: probe.groups, geosTotal: probe.geosTotal, vertsTotal: probe.vertsTotal,
      buckets: probe.buckets.map((b) => ({ calls: b.calls, geos: b.geos, verts: b.verts, ms: Math.round(b.ms) })),
    };
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas };
  r.raid.end();
  return { totalMs: Math.round(totalMs), datos, conteos };
}

const salida: Record<string, unknown> = { sonda: !!probe, casos: {} };
for (const caso of CASOS) {
  const apagada = [unaPasada(caso, false), unaPasada(caso, false)];
  const fila: Record<string, unknown> = { apagadaMs: apagada.map((x) => x.totalMs), conteos: apagada[0].conteos };
  if (probe) {
    const encendida = [unaPasada(caso, true), unaPasada(caso, true)];
    fila.encendidaMs = encendida.map((x) => x.totalMs);
    const med = (k: string) => Math.round(mediana(encendida.map((x) => (x.datos[k] as number) ?? 0)));
    const totRig = Math.max(1, mediana(encendida.map((x) => x.totalMs)));
    const shareDe = (num: number, den: number) => +(num / Math.max(1, den) * 100).toFixed(1);
    fila.medida = { mergeMs: med("mergeMs"), totalMergeMs: med("totalMergeMs"), calls: encendida[0].datos.calls, groups: encendida[0].datos.groups, geosTotal: encendida[0].datos.geosTotal, vertsTotal: encendida[0].datos.vertsTotal };
    fila.shareMergeStatic = shareDe(med("mergeMs"), med("totalMergeMs"));
    fila.shareRig = shareDe(med("mergeMs"), totRig);
    fila.buckets = BUCKETS.map((nombre, i) => {
      const b0 = (encendida[0].datos.buckets as Bucket[])[i];
      const ms = Math.round(mediana(encendida.map((x) => ((x.datos.buckets as Bucket[])[i]?.ms ?? 0))));
      return { bucket: nombre, calls: b0.calls, geos: b0.geos, verts: b0.verts, ms, shareMergeGeom: shareDe(ms, med("mergeMs")) };
    });
    console.log(`${caso.id}: apagada=${fila.apagadaMs} medida=${JSON.stringify(fila.medida)} shareMergeStatic=${fila.shareMergeStatic}% shareRig=${fila.shareRig}% buckets=${JSON.stringify(fila.buckets)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda)`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
