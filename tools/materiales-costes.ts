// Interior de la fase de materiales de buildMap (raid.ts:928-1047 en esta base): en
// buildmap-costes fue el 0-0,6 % de buildMap como bloque unico (citado sin recontar).
// Aqui se separa kit/cielo, materiales de muro/techo/pantallas, el resto de fijos,
// los helpers y caches definidos, y el arranque de LumBatch/SignSheet, si la sonda
// materialesProbe de raid.ts existe; si no, solo totales de rig(). Las creaciones bajo
// demanda de las caches (accentFor/bodyMat/glow) ocurren luego durante el resto de
// buildMap y se cuentan aparte. Muestra de A: temas 0/5 rooms:8 prep forced + secretas
// rooms:6, x2. Uso: npx vite-node tools/materiales-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface MaterialesProbe {
  on: boolean;
  kitMs: number; wallCeilMs: number; fixedMs: number; helpersMs: number; batchMs: number; materialesMs: number;
  accentCreated: number; glowCreated: number; bodyCreated: number; ceilAdjusted: number;
  reset(): void;
}
const probe = (raid as unknown as { materialesProbe?: MaterialesProbe }).materialesProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const SUBS = ["kit", "wallCeil", "fixed", "helpers", "batch"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { kit: Math.round(probe.kitMs), wallCeil: Math.round(probe.wallCeilMs), fixed: Math.round(probe.fixedMs), helpers: Math.round(probe.helpersMs), batch: Math.round(probe.batchMs), materiales: Math.round(probe.materialesMs) };
    fases.difSuma = SUBS.reduce((a, n) => a + fases[n], 0) - fases.materiales;
    pcounts = { accentCreated: probe.accentCreated, glowCreated: probe.glowCreated, bodyCreated: probe.bodyCreated, ceilAdjusted: probe.ceilAdjusted };
  }
  let mallas = 0;
  const mats = new Set<unknown>();
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) { mallas++; const m = (o as THREE.Mesh).material; if (Array.isArray(m)) m.forEach((x) => mats.add(x)); else mats.add(m); } });
  const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas, materialesDistintos: mats.size };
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
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.materiales ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { kit: med("kit"), wallCeil: med("wallCeil"), fixed: med("fixed"), helpers: med("helpers"), batch: med("batch"), materiales: med("materiales"), difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    fila.sharePhase = Object.fromEntries(SUBS.map((n) => [n, shareDe(n)]));
    fila.shareRig = +(med("materiales") / totRig * 100).toFixed(3);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} sharePhase=${JSON.stringify(fila.sharePhase)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)} mats=${fila.conteos.materialesDistintos}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda) mats=${fila.conteos.materialesDistintos}`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
