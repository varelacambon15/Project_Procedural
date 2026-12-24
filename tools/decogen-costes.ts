// Generacion de room.deco sin consumidor (la construccion va bloqueada por allowDeco:false en
// los diez temas, medido en decokit-costes). Sede: roomsets.ts Build.deco* (:87-98), dentro de
// buildRoomSet (:416), llamada solo desde raidgen.ts:265 en la generacion del mapa. Aqui se
// mide el empuje de specs (pushMs) contra su contenedora buildRoomSet (themedMs) y contra rig(),
// si la sonda decogenProbe de roomsets.ts existe; si no, solo conteos del mapa y totales de rig().
// Muestra de A: temas 0/5 rooms:8 prep forced + secretas rooms:6, x2.
// Uso: npx vite-node tools/decogen-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as roomsets from "../src/game/roomsets";

interface DecogenProbe {
  on: boolean;
  pushMs: number; themedMs: number;
  pieces: number; themedRooms: number; decoRooms: number;
  box: number; cyl: number; torus: number; plane: number;
  reset(): void;
}
const probe = (roomsets as unknown as { decogenProbe?: DecogenProbe }).decogenProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { push: Math.round(probe.pushMs), themed: Math.round(probe.themedMs) };
    pcounts = { pieces: probe.pieces, themedRooms: probe.themedRooms, decoRooms: probe.decoRooms, box: probe.box, cyl: probe.cyl, torus: probe.torus, plane: probe.plane };
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const conteos = {
    salas: r.map.rooms.length,
    pasillos: r.map.corridors.length,
    colliders: r.colliders.length,
    mallas,
    decoPiezas: r.map.rooms.reduce((a, x) => a + (x.deco?.length ?? 0), 0),
    salasConDeco: r.map.rooms.filter((x) => (x.deco?.length ?? 0) > 0).length,
  };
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
    fila.fasesMs = { push: med("push"), themed: med("themed") };
    fila.probeCounts = encendida[0].pcounts;
    fila.shareRig = { push: +(med("push") / totRig * 100).toFixed(3), themed: +(med("themed") / totRig * 100).toFixed(2) };
    fila.pushSobreThemed = +(med("push") / Math.max(1, med("themed")) * 100).toFixed(2);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareRig=${JSON.stringify(fila.shareRig)} push/themed=${fila.pushSobreThemed}% counts=${JSON.stringify(fila.probeCounts)} mapaDeco=${fila.conteos.decoPiezas}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda) mapaDeco=${fila.conteos.decoPiezas} salasConDeco=${fila.conteos.salasConDeco}`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
