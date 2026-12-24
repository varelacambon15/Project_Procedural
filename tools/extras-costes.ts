// Interior de la fase de extras de buildMap (raid.ts:1384 -> raidextras.ts:86 en esta base): en
// buildmap-costes la fase fue el 0-2,1 % de buildMap como bloque unico (citado sin recontar).
// El plan previo planExtras (secretplan.ts:134, llamado en raid.ts:281 antes de construir) es
// otra fase y no se mide aqui. Se separa buildSecret/buildShortcut/buildDare dentro de build(),
// si la sonda extrasProbe de raidextras.ts existe; si no, solo totales de rig() y del plan.
// Muestra de A: temas 0/5 rooms:8 prep forced + secretas rooms:6, x2.
// Uso: npx vite-node tools/extras-costes.ts
import "../tests/fakedom";
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import * as raidextras from "../src/game/raidextras";

interface ExtrasProbe {
  on: boolean;
  secretMs: number; shortcutMs: number; dareMs: number; extrasMs: number;
  secretCalls: number; shortcutCalls: number; dareCalls: number;
  secretChildren: number; shortcutChildren: number; dareChildren: number;
  reset(): void;
}
const probe = (raidextras as unknown as { extrasProbe?: ExtrasProbe }).extrasProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const SUBS = ["secret", "shortcut", "dare"] as const;

function unaPasada(caso: Caso, encendida: boolean) {
  let fases: Record<string, number> = {};
  let pcounts: Record<string, number> = {};
  if (encendida && probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const r = rig(caso.opts, caso.seed);
  const totalMs = performance.now() - t0;
  if (encendida && probe) {
    probe.on = false;
    fases = { secret: Math.round(probe.secretMs), shortcut: Math.round(probe.shortcutMs), dare: Math.round(probe.dareMs), extras: Math.round(probe.extrasMs) };
    fases.difSuma = SUBS.reduce((a, n) => a + fases[n], 0) - fases.extras;
    pcounts = { secretCalls: probe.secretCalls, shortcutCalls: probe.shortcutCalls, dareCalls: probe.dareCalls, secretChildren: probe.secretChildren, shortcutChildren: probe.shortcutChildren, dareChildren: probe.dareChildren };
  }
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const plan = (r.map as unknown as { extras?: { secret: unknown; shortcut: unknown; dare: { kind?: string } | null } }).extras;
  const conteos = {
    salas: r.map.rooms.length, pasillos: r.map.corridors.length, colliders: r.colliders.length, mallas,
    planSecret: plan?.secret ? 1 : 0, planShortcut: plan?.shortcut ? 1 : 0, planDare: plan?.dare ? 1 : 0, dareKind: plan?.dare?.kind ?? "",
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
    const shareDe = (n: string) => +(mediana(encendida.map((x) => ((x.fases[n] ?? 0) / Math.max(1, x.fases.extras ?? 1)) * 100)).toFixed(1));
    fila.fasesMs = { secret: med("secret"), shortcut: med("shortcut"), dare: med("dare"), extras: med("extras"), difSuma: med("difSuma") };
    fila.probeCounts = encendida[0].pcounts;
    fila.sharePhase = Object.fromEntries(SUBS.map((n) => [n, shareDe(n)]));
    fila.shareRig = +(med("extras") / totRig * 100).toFixed(2);
    console.log(`${caso.id}: apagada=${fila.apagadaMs} fases=${JSON.stringify(fila.fasesMs)} sharePhase=${JSON.stringify(fila.sharePhase)} shareRig=${fila.shareRig}% counts=${JSON.stringify(fila.probeCounts)} plan=${JSON.stringify(fila.conteos)}`);
  } else {
    console.log(`${caso.id}: apagada=${fila.apagadaMs} (sin sonda) plan=${JSON.stringify(fila.conteos)}`);
  }
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
