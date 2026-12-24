// Coste de crear un Dummy subdividido por bloques reales del constructor
// (dummies.ts:876-920), por el camino de spawn (waves.ts:207-213 spawnAt ->
// new Dummy). ANTES: solo cronometraje externo de la creacion (directa con los
// mismos args que spawnAt:207-213, y via Waves.spawnAt real). DESPUES (si
// existe dummyCreateProbe): bloques setup/build/clip/fuse/async/scan/bar por
// creacion; suma = total del constructor.
// Frio vs caliente: pasada 1 = primera creacion de cada tipo en este proceso
// (orden declarado; el primero, basic, paga el frio compartido de caches del
// modulo ya importado) y pasada 2 = repetido en caliente en el mismo proceso.
// Muestra: 3 humanoides primitivos (basic, cyberrifle con arma, guardian con
// escudo) y 3 robots primitivos (roller, drone, turret). Fuera: shapes con
// modelo GLB sincrono de enemymodels (hound/repairer/sentinel/gunroller/
// bomber/swarmling/mech, MODEL_SHAPES) y humanoides con GLB ya en cache.
import "../tests/salabot";
import * as THREE from "three";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { Waves } from "../src/game/waves";
import * as dummiesMod from "../src/game/dummies";
import { TASK_KINDS } from "../src/game/roomtask";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { rig } from "../tests/salabot";
import wavesJson from "../src/data/waves.json";

interface CreateProbe {
  on: boolean;
  setupMs: number; buildMs: number; clipMs: number; fuseMs: number; asyncMs: number; scanMs: number; barMs: number;
  totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { dummyCreateProbe?: CreateProbe }).dummyCreateProbe;

let semilla = 987654321;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return (semilla >>> 0) / 4294967296; };
Math.random = aleatorio;
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const us = (ms: number) => Math.round(ms * 1000);
const overlay = { appendChild: () => {} } as unknown as HTMLElement;
Dummy.weaponProvider = null;
const POS = new THREE.Vector3(0, 0, 0);
const TIPOS = ["basic", "cyberrifle", "guardian", "roller", "drone", "turret"] as const;
type Tipo = (typeof TIPOS)[number];

function crear(kind: Tipo) {
  const k = KINDS[kind];
  return new Dummy({ ...k }, `wave-${kind}-test`, POS, overlay, () => {}, randomLook());
}
function conteos(d: Dummy) {
  let mallas = 0, grupos = 0;
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown> };
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    desdeGlb: !!(d as unknown as { model?: { fromGlb?: boolean } }).model?.fromGlb,
  };
}
function bloquesDe(ms: Record<string, number>, n: number) {
  const por = (v: number) => us(v / n);
  return { setupUs: por(ms.setupMs), buildUs: por(ms.buildMs), clipUs: por(ms.clipMs), fuseUs: por(ms.fuseMs), asyncUs: por(ms.asyncMs), scanUs: por(ms.scanMs), barUs: por(ms.barMs) };
}
function leerProbe(n: number) {
  if (!probe) return undefined;
  const suma = probe.setupMs + probe.buildMs + probe.clipMs + probe.fuseMs + probe.asyncMs + probe.scanMs + probe.barMs;
  return { calls: probe.calls, totalUs: us(probe.totalMs / n), ...bloquesDe(probe as unknown as Record<string, number>, n), difUs: us(Math.abs(suma - probe.totalMs) / n) };
}

// ---- Pasada 1: FRIO (primera creacion de cada tipo en este proceso) ----
const frio: Record<string, unknown> = {};
for (const tipo of TIPOS) {
  if (probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const d = crear(tipo);
  const extMs = performance.now() - t0;
  if (probe) probe.on = false;
  frio[tipo] = { extUs: us(extMs), sonda: probe ? leerProbe(1) : undefined, conteos: conteos(d) };
  console.log(`frio ${tipo} extUs=${us(extMs)} ${JSON.stringify(frio[tipo])}`);
}

// ---- Pasada 2: CALIENTE (repetido en el mismo proceso) ----
const caliente: Record<string, unknown> = {};
for (const tipo of TIPOS) {
  const tiempos: number[] = [];
  let primero: Dummy | null = null;
  if (probe) { probe.reset(); probe.on = true; }
  for (let i = 0; i < 24; i++) {
    const t0 = performance.now();
    const d = crear(tipo);
    tiempos.push(performance.now() - t0);
    if (!primero) primero = d;
  }
  const extApagadaMs = (() => { if (!probe) return 0; probe.on = false; const ts: number[] = []; for (let i = 0; i < 12; i++) { const t0 = performance.now(); crear(tipo); ts.push(performance.now() - t0); } return mediana(ts); })();
  caliente[tipo] = { extUs: us(mediana(tiempos)), sonda: probe ? leerProbe(24) : undefined, extApagadaUs: probe ? us(extApagadaMs) : undefined, conteos: primero ? conteos(primero) : undefined };
  console.log(`caliente ${tipo} extUs=${us(mediana(tiempos))} ${JSON.stringify(caliente[tipo])}`);
}

// ---- Camino real de spawn: Waves.spawnAt (waves.ts:207), en caliente ----
const spawnAtRes: Record<string, unknown> = {};
{
  const scene = new THREE.Scene();
  const waves = new Waves(scene, [], overlay, () => new THREE.Vector3(10, 0, 6), () => {}, { onWaveEnd: () => {}, onAllDone: () => {}, onPlayerHit: () => {} });
  for (const tipo of TIPOS) {
    const tiempos: number[] = [];
    if (probe) { probe.reset(); probe.on = true; }
    for (let i = 0; i < 8; i++) {
      const t0 = performance.now();
      waves.spawnAt(tipo, POS.clone());
      tiempos.push(performance.now() - t0);
    }
    if (probe) probe.on = false;
    spawnAtRes[tipo] = { extUs: us(mediana(tiempos)), sondaConstructor: probe ? leerProbe(8) : undefined };
    console.log(`spawnAt ${tipo} extUs=${us(mediana(tiempos))} ${JSON.stringify(spawnAtRes[tipo])}`);
  }
}

// ---- Frecuencia de la muestra: oleadas de diseno + mapas de incursivo (rig) ----
const frecDiseno: Record<string, number> = {};
for (const w of wavesJson.waves as Record<string, number>[]) for (const [k, n] of Object.entries(w)) if ((TIPOS as readonly string[]).includes(k)) frecDiseno[k] = (frecDiseno[k] ?? 0) + n;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
const frecRig: Record<string, number> = {};
for (const caso of [
  { seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
]) {
  const r = rig(caso.opts as Parameters<typeof rig>[0], caso.seed);
  for (const room of r.map.rooms) for (const e of room.enemies) {
    const k = typeof e === "string" ? e : (e as { key?: string })?.key ?? String(e);
    if ((TIPOS as readonly string[]).includes(k)) frecRig[k] = (frecRig[k] ?? 0) + 1;
  }
  r.raid.end();
}

const salida = { sonda: !!probe, ordenFrio: [...TIPOS], frio, caliente, spawnAt: spawnAtRes, frecDiseno, frecRig };
console.log(JSON.stringify(salida, null, 1));
