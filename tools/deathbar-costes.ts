// Coste interior del bloque final de Dummy.update (dummies.ts:2223-2316 en esta base):
// pose de muerte / bucle mats / body+knock / stepFeet / scan / barra vida / barra proyeccion.
// Tal cual lo invoca main.ts:3511-3513 (una vez por Dummy y frame, dt escalado en partida;
// aqui dt fijo 1/60). ANTES: cronometraje externo de update completo por tipo/estado tras
// 60 ticks de calentamiento (excluidos de las medianas). DESPUES (si existe deathProbe): el
// mismo bucle con la sonda subdividiendo solo el bloque final (su total es el bloque, no update).
// Estados reproducibles: sano (recien calentado), danado (ultima capa al 40 % + engagedT=2),
// muerto (danio letal con damage(100000); ventana 0-4 s tras morir, incluye SoftFall.make).
// La barra se mide con el DOM falso del harness (querySelector crea elemento nuevo): cota del
// harness, no de partida real. Muestra de A x2. Uso: npx vite-node tools/deathbar-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "../tests/glb1612";
import * as dummiesMod from "../src/game/dummies";

{
  const grad = { addColorStop: () => {} };
  const ctx = new Proxy({}, { get: (_t, k) => k === "createRadialGradient" || k === "createLinearGradient" ? () => grad : () => ({ data: new Uint8ClampedArray(4) }), set: () => true });
  const element = (): any => ({
    width: 0, height: 0, style: {}, dataset: {}, children: [] as unknown[], classList: { add() {}, remove() {}, toggle() {} },
    appendChild(c: any) { this.children.push(c); c.parentElement = this; return c; },
    remove() {}, removeChild() {}, addEventListener() {}, setAttribute() {},
    querySelector() { return element(); }, querySelectorAll() { return []; },
    getContext() { return ctx; }, innerHTML: "", textContent: "", className: "",
  });
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => element(), createElementNS: () => element(), getElementById: () => element(),
    documentElement: element(), querySelectorAll: () => [], body: { classList: { contains: () => false } },
  };
}

interface DeathProbe {
  on: boolean;
  deathPoseMs: number; matsMs: number; bodyKnockMs: number; stepFeetMs: number;
  scanMs: number; barLifeMs: number; barProjMs: number; totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { deathProbe?: DeathProbe }).deathProbe;
const forced = (first: number) => (m: RaidMap) => { m.rooms.filter((x) => x.kind === "fight").forEach((f, k) => { f.goal = TASK_KINDS[(first + k) % TASK_KINDS.length]; f.limit = 0; }); };
type Caso = { id: string; seed: number; opts: Parameters<typeof rig>[0] };
const CASOS: Caso[] = [
  { id: "objetivos-t0", seed: 3, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[0].id }, prep: forced(0) } },
  { id: "objetivos-t5", seed: 503, opts: { raid: { rooms: 8, difficulty: 0, theme: RAID_THEMES[5].id }, prep: forced(5) } },
  { id: "secretas-con", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } } },
  { id: "secretas-sin", seed: 7, opts: { raid: { rooms: 6, difficulty: 0, theme: "arena" } } },
];
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const us = (ms: number) => Math.round(ms * 1000);
const DT = 1 / 60;

const poblacion: Record<string, Record<string, number>> = {};
for (const caso of CASOS) {
  const r = rig(caso.opts, caso.seed);
  const cuenta: Record<string, number> = {};
  for (const room of r.map.rooms) for (const e of room.enemies) {
    const k = typeof e === "string" ? e : (e as { key?: string })?.key ?? String(e);
    cuenta[k] = (cuenta[k] ?? 0) + 1;
  }
  poblacion[caso.id] = cuenta;
  console.log(`${caso.id}: dummies=${Object.values(cuenta).reduce((a, b) => a + b, 0)} ${JSON.stringify(cuenta)}`);
  r.raid.end();
}

const cam = new THREE.PerspectiveCamera();
Dummy.weaponProvider = null;
function dummyDe(key: string) {
  const d = new Dummy({ ...KINDS[key] }, `death-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
  const shape = HUMANOID_FOR_KIND[key];
  if (shape) {
    const m = buildHumanoid(shape);
    humanoidBasePose(m.root, m.rig);
    m.root.updateMatrixWorld(true);
    for (const n of ["izq", "der"]) {
      const th = m.rig.get("mov_muslo_" + n)!, sh = m.rig.get("mov_espinilla_" + n)!;
      if (sh.parent !== th) th.attach(sh);
    }
    for (const o of m.rig.values()) o.userData.rest ??= { p: o.position.clone(), r: o.rotation.clone() };
    (d as unknown as { useModel(m: EnemyModel, l: boolean): void }).useModel({ root: m.root, rig: m.rig, humanoid: true, fromGlb: false } as EnemyModel, false);
  }
  const foe = new THREE.Vector3(0, 0, 30);
  d.needsLos = false; d.seesPlayer = true;
  d.chase = { target: () => foe, speed: 2, range: 50, interval: 99, damage: 1, cd: 99, onAttack: () => {} };
  (d as unknown as { strafeDir: number }).strafeDir = 0;
  for (let i = 0; i < 60; i++) d.update(DT, cam, 800, 600);
  return d;
}
type Estado = "sano" | "danado" | "muerto";
function preparar(d: Dummy, estado: Estado) {
  if (estado === "danado") {
    const hp = d.layers[d.layers.length - 1]; hp.value = hp.max * 0.4;
    (d as unknown as { engagedT: number }).engagedT = 2;
  } else if (estado === "muerto") {
    d.damage(100000, null, false, d.center);
  }
}
function medirExterno(d: Dummy, llamadas: number) {
  const tiempos: number[] = [];
  for (let i = 0; i < llamadas; i++) { const s = performance.now(); d.update(DT, cam, 800, 600); tiempos.push(performance.now() - s); }
  return us(mediana(tiempos));
}
function medirSonda(d: Dummy, llamadas: number) {
  if (!probe) return undefined;
  probe.reset(); probe.on = true;
  for (let i = 0; i < llamadas; i++) d.update(DT, cam, 800, 600);
  probe.on = false;
  const n = Math.max(1, probe.calls);
  const suma = probe.deathPoseMs + probe.matsMs + probe.bodyKnockMs + probe.stepFeetMs + probe.scanMs + probe.barLifeMs + probe.barProjMs;
  return {
    calls: probe.calls, totalUs: us(probe.totalMs / n),
    deathPoseUs: us(probe.deathPoseMs / n), matsUs: us(probe.matsMs / n),
    bodyKnockUs: us(probe.bodyKnockMs / n), stepFeetUs: us(probe.stepFeetMs / n),
    scanUs: us(probe.scanMs / n), barLifeUs: us(probe.barLifeMs / n), barProjUs: us(probe.barProjMs / n),
    difSumaUs: us((suma - probe.totalMs) / n),
  };
}

const tipos = [...new Set(Object.values(poblacion).flatMap((c) => Object.keys(c)))].sort();
const SUB = ["cyberrifle", "guardian", "drone", "spider"];
const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, sano: {}, danado: {}, muerto: {} };
for (const key of tipos) {
  const d = dummyDe(key);
  const fila = { externaUs: medirExterno(d, 300), sonda: medirSonda(d, 3000) };
  (salida.sano as Record<string, unknown>)[key] = fila;
  console.log(`${key}/sano ext=${fila.externaUs}us${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)}` : ""}`);
}
for (const key of SUB) {
  const dd = dummyDe(key); preparar(dd, "danado");
  const filaD = { externaUs: medirExterno(dd, 300), sonda: medirSonda(dd, 3000) };
  (salida.danado as Record<string, unknown>)[key] = filaD;
  console.log(`${key}/danado ext=${filaD.externaUs}us${filaD.sonda ? ` sonda=${JSON.stringify(filaD.sonda)}` : ""} vivo=${dd.alive}`);
  const dm = dummyDe(key); preparar(dm, "muerto");
  const filaM = { externaUs: medirExterno(dm, 60), sonda: medirSonda(dm, 180) };
  (salida.muerto as Record<string, unknown>)[key] = filaM;
  console.log(`${key}/muerto ext=${filaM.externaUs}us${filaM.sonda ? ` sonda=${JSON.stringify(filaM.sonda)}` : ""} vivo=${dm.alive} deadT=${Math.round((dm as unknown as { deadT: number }).deadT * 10) / 10}`);
}
console.log(JSON.stringify(salida, null, 1));
