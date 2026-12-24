// Coste por llamada de Dummy.update(dt, camera, viewW, viewH) (dummies.ts:1968 en esta base),
// tal cual lo invoca main.ts:3511-3513 (una vez por Dummy y frame, dt escalado en partida; aqui
// dt fijo 1/60). ANTES: cronometraje externo por tipo sobre Dummy reales tras 60 ticks de
// calentamiento caminando (excluidos de las medianas). DESPUES (si existe tickProbe): el mismo
// bucle con bloques reales (upkeep/combate/anim/misc/muerte-barra). El bloque de animacion
// incluye animHumanoid, ya medido en anim-costes (turno 53, citado sin recontar).
// Muestra de A x2. Uso: npx vite-node tools/dummytick-costes.ts
import * as THREE from "three";
import { rig } from "../tests/salabot";
import { RAID_THEMES, type RaidMap } from "../src/game/raidgen";
import { TASK_KINDS } from "../src/game/roomtask";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import { HUMANOID_FOR_KIND, humanoidBasePose, type EnemyModel } from "../src/game/enemymodels";
import { buildHumanoid } from "../tests/glb1612";
import * as dummiesMod from "../src/game/dummies";

// document combinado: fakedom (via salabot) cubre canvas/gradientes y cortesdom los divs.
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

interface TickProbe {
  on: boolean;
  upkeepMs: number; combatMs: number; animMs: number; miscMs: number; deathMs: number; totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { tickProbe?: TickProbe }).tickProbe;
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

// Poblacion por caso (todos los Dummy de las salas del rig).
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
  const d = new Dummy({ ...KINDS[key] }, `tick-${key}`, new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}, randomLook());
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
  (d as unknown as { strafeDir: number; dodge: unknown }).strafeDir = 0;
  for (let i = 0; i < 60; i++) d.update(DT, cam, 800, 600); // calentamiento (excluido de las medianas)
  return d;
}

const tipos = [...new Set(Object.values(poblacion).flatMap((c) => Object.keys(c)))].sort();
const porTipo: Record<string, { medianaUs: number; loteUs: number; sonda?: Record<string, number> }> = {};
for (const key of tipos) {
  const d = dummyDe(key);
  const tiempos: number[] = [];
  for (let i = 0; i < 300; i++) { const s = performance.now(); d.update(DT, cam, 800, 600); tiempos.push(performance.now() - s); }
  const tLote = performance.now();
  for (let i = 0; i < 3000; i++) d.update(DT, cam, 800, 600);
  const fila: { medianaUs: number; loteUs: number; sonda?: Record<string, number> } = { medianaUs: us(mediana(tiempos)), loteUs: us((performance.now() - tLote) / 3000) };
  if (probe) {
    probe.reset(); probe.on = true;
    for (let i = 0; i < 3000; i++) d.update(DT, cam, 800, 600);
    probe.on = false;
    const n = Math.max(1, probe.calls);
    fila.sonda = {
      calls: probe.calls, totalUs: us(probe.totalMs / n),
      upkeepUs: us(probe.upkeepMs / n), combatUs: us(probe.combatMs / n), animUs: us(probe.animMs / n),
      miscUs: us(probe.miscMs / n), deathUs: us(probe.deathMs / n),
      difSumaUs: us((probe.upkeepMs + probe.combatMs + probe.animMs + probe.miscMs + probe.deathMs - probe.totalMs) / n),
    };
  }
  porTipo[key] = fila;
  console.log(`${key}: mediana=${fila.medianaUs}us lote=${fila.loteUs}us${fila.sonda ? ` sonda=${JSON.stringify(fila.sonda)}` : ""} vivo=${d.alive}`);
}

const salida: Record<string, unknown> = { sonda: !!probe, dt: DT, poblacion, porTipo, casos: {} };
for (const caso of CASOS) {
  let tickUs = 0, tickSondaUs = 0;
  for (const [k, n] of Object.entries(poblacion[caso.id])) {
    tickUs += n * (porTipo[k]?.medianaUs ?? 0);
    tickSondaUs += n * (porTipo[k]?.sonda?.totalUs ?? 0);
  }
  const fila = { tickCompletoUs: Math.round(tickUs), ...(probe ? { tickSondaUs: Math.round(tickSondaUs) } : {}) };
  console.log(`${caso.id}: tick-completo=${JSON.stringify(fila)}`);
  (salida.casos as Record<string, unknown>)[caso.id] = fila;
}
console.log(JSON.stringify(salida, null, 1));
