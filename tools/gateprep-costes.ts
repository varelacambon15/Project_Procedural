// Coste en runtime de prepare() de las compuertas (gates.ts:127 en esta base): el constructor
// (medido en doors-costes, 2-3 ms) solo monta marco fijo; las hojas nacen al cerrar/preparar.
// Aqui se fuerza prepare() sobre las Gate del rig (sin navegador): primera llamada por compuerta
// (fria si es el primer ancho en el proceso, caliente si shared("hoja",w) ya cachea), repeticion
// idempotente (guarda gates.ts:128) y cierre animado con ticks fijos de update(). La sonda
// gateProbe de gates.ts mide lo mismo con ella encendida. Muestra de A x2.
// Uso: npx vite-node tools/gateprep-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as gatesMod from "../src/game/gates";

interface GateProbe {
  on: boolean;
  realMs: number; repeatMs: number;
  realCalls: number; repeatCalls: number; leafMeshes: number;
  reset(): void;
}
const probe = (gatesMod as unknown as { gateProbe?: GateProbe }).gateProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const r1 = (n: number) => +n.toFixed(2);

interface GateLike { width: number; group: THREE.Group; prepare(): void; set(g: "closed"): void; update(dt: number): unknown; motion: { t: number }; }
const contarMallas = (g: THREE.Group) => { let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };

function unaPasada(caso: Caso, encendida: boolean) {
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const rigMs = performance.now() - t0;
  const gatesMap = (r.raid as unknown as { gates: Map<number, GateLike[]> }).gates;
  const todas: GateLike[] = [...gatesMap.values()].flat();
  // Estado al salir del rig: la del atajo secreto puede venir ya preparada (raidextras set closed en build).
  const yaPreparadas = todas.filter((g) => g.group.children.length > 3).length;
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const tP0 = performance.now();
  const porGate: { w: number; ms: number; mallasAntes: number; mallasDespues: number }[] = [];
  for (const g of todas) {
    const antes = contarMallas(g.group);
    const s = performance.now();
    g.prepare();
    porGate.push({ w: g.width, ms: performance.now() - s, mallasAntes: antes, mallasDespues: contarMallas(g.group) });
  }
  const prepTotalMs = performance.now() - tP0;
  // Repeticion idempotente sobre todas.
  const tR0 = performance.now();
  for (const g of todas) g.prepare();
  const repeatTotalMs = performance.now() - tR0;
  // Cierre animado: set closed + 40 ticks de 0.05 (2 s de movimiento, sin navegador).
  const tC0 = performance.now();
  for (const g of todas) { g.set("closed"); for (let i = 0; i < 40; i++) g.update(0.05); }
  const closeTotalMs = performance.now() - tC0;
  let pcounts: Record<string, number> = {};
  if (encendida && probe) {
    probe.on = false;
    pcounts = { realCalls: probe.realCalls, repeatCalls: probe.repeatCalls, leafMeshes: probe.leafMeshes, realMs: Math.round(probe.realMs * 100) / 100, repeatMs: Math.round(probe.repeatMs * 100) / 100 };
  }
  const anchos = [...new Set(todas.map((g) => g.width))];
  const primeraPorAncho = anchos.map((w) => porGate.find((p) => p.w === w)?.ms ?? 0);
  const resto = porGate.filter((p, i) => porGate.findIndex((q) => q.w === p.w) !== i).map((p) => p.ms);
  const conteos = {
    salas: r.map.rooms.length, compuertas: todas.length, anchos: anchos.join("/"),
    yaPreparadas,
    mallasPorPrepare: porGate.length ? mediana(porGate.map((p) => p.mallasDespues - p.mallasAntes)) : 0,
    colliders: r.colliders.length,
  };
  r.raid.end();
  return {
    rigMs: Math.round(rigMs), prepTotalMs: Math.round(prepTotalMs * 100) / 100, repeatTotalMs: Math.round(repeatTotalMs * 100) / 100, closeTotalMs: Math.round(closeTotalMs * 100) / 100,
    primeraAnchoMs: Math.round(mediana(primeraPorAncho) * 100) / 100, restoMedianaMs: Math.round(mediana(resto) * 100) / 100,
    porGateMs: porGate.map((p) => Math.round(p.ms * 100) / 100),
    pcounts, conteos,
  };
}

const salida: Record<string, unknown> = { sonda: !!probe, casos: {} };
for (const caso of CASOS) {
  const apagada = [unaPasada(caso, false), unaPasada(caso, false)];
  const fila: Record<string, unknown> = { apagadaRigMs: apagada.map((x) => x.rigMs), conteos: apagada[0].conteos, prepTotalMs: apagada.map((x) => x.prepTotalMs), repeatTotalMs: apagada[0].repeatTotalMs, closeTotalMs: apagada[0].closeTotalMs };
  if (probe) {
    const encendida = [unaPasada(caso, true), unaPasada(caso, true)];
    fila.encendidaRigMs = encendida.map((x) => x.rigMs);
    fila.probeCounts = encendida[0].pcounts;
    fila.med = {
      prepMs: r1(mediana(encendida.map((x) => x.prepTotalMs))),
      repeatMs: r1(mediana(encendida.map((x) => x.repeatTotalMs))),
      closeMs: r1(mediana(encendida.map((x) => x.closeTotalMs))),
      primeraAnchoMs: r1(mediana(encendida.map((x) => x.primeraAnchoMs))),
      restoMs: r1(mediana(encendida.map((x) => x.restoMedianaMs))),
      prepPorGateMs: r1(mediana(encendida.flatMap((x) => x.porGateMs))),
    };
    console.log(`${caso.id}: rig=${fila.apagadaRigMs} prep=${fila.med.prepMs}ms primeraAncho=${fila.med.primeraAnchoMs} resto=${fila.med.restoMs} repeat=${fila.med.repeatMs} close=${fila.med.closeMs} counts=${JSON.stringify(fila.probeCounts)} compuertas=${apagada[0].conteos.compuertas} anchos=${apagada[0].conteos.anchos} mallas/+prepare=${apagada[0].conteos.mallasPorPrepare} yaPrep=${apagada[0].conteos.yaPreparadas}`);
  } else {
    console.log(`${caso.id}: rig=${fila.apagadaRigMs} prep=${fila.prepTotalMs} (sin sonda) compuertas=${apagada[0].conteos.compuertas}`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
