// Desglose del lote kit.cover+solidCover del bucle de covers (raid.ts:1177 en esta base): en
// covers-costes fue 54-173 ms, el 50-57 % del bucle, como lote unico (citado sin recontar).
// Aqui se separa la llamada kit.cover (bloque negro del tema) de solidCover (raid.ts:298:
// guard + escaneo de boxes + caja invisible de rescate), si la sonda solidProbe existe;
// si no, solo totales de rig(). Muestra de A: temas 0/5 rooms:8 + secretas rooms:6, x2.
// Uso: npx vite-node tools/solidcover-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raid from "../src/game/raid";

interface SolidProbe {
  on: boolean;
  kitCallMs: number; solidMs: number; scanMs: number; createMs: number; lotMs: number; coversMs: number;
  calls: number; boxesKit: number; fallback: number; covered: number; skipped: number;
  reset(): void;
}
const probe = (raid as unknown as { solidProbe?: SolidProbe }).solidProbe;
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
    fases = { kitCall: Math.round(probe.kitCallMs), solid: Math.round(probe.solidMs), scan: Math.round(probe.scanMs), create: Math.round(probe.createMs), lot: Math.round(probe.lotMs), covers: Math.round(probe.coversMs) };
    fases.difLot = fases.kitCall + fases.solid - fases.lot;
    fases.difSolid = fases.scan + fases.create - fases.solid;
    pcounts = { calls: probe.calls, boxesKit: probe.boxesKit, fallback: probe.fallback, covered: probe.covered, skipped: probe.skipped };
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const conteos = { salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas, boxes: (r.raid as unknown as { boxes: unknown[] }).boxes.length };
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
    const shareDe = (n: string, den: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases[den] ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { kitCall: med("kitCall"), solid: med("solid"), scan: med("scan"), create: med("create"), lot: med("lot"), difLot: med("difLot"), difSolid: med("difSolid"), covers: med("covers") };
    fila.probeCounts = encendida[0].pcounts;
    fila.shareLot = { kitCall: shareDe("kitCall", "lot"), solid: shareDe("solid", "lot") }; // (share por pasada, luego mediana)
    fila.shareCovers = +(med("lot") / Math.max(1, med("covers")) * 100).toFixed(1);
    fila.shareRig = +(med("lot") / totRig * 100).toFixed(1);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} shareLot=${JSON.stringify(fila.shareLot)} shareCovers=${fila.shareCovers}% shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda)`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
