// Coste del interior del subbloque muslo al construir piernas (invocacion por
// pierna dentro de build, dummies.ts:1015 en la base: add(cap(0.09,0.5), skin,
// -0.33), x2 por creacion): geometria Capsule via cap() (:1001) y resto dentro
// del helper add (:1014: Mesh, posicion, sombra, enganche a cadera y hitbox).
// Entre invocaciones corre el resto de legs (ajeno en la sonda).
// ANTES: solo cronometraje externo de la creacion completa (tipos humanoides
// basic/cyberrifle/guardian; roller no corre legs: va por buildRobot).
// DESPUES (si existe thighProbe): geo/resto por invocacion y por creacion.
// Frio vs caliente: pasada 1 = primera creacion de cada tipo en este proceso
// (orden basic, cyberrifle, guardian; basic paga el frio compartido tras
// importar: material skin de modulo ya creado, CapsuleGeometry nueva en cada
// invocacion sin cache) y pasada 2 = repetido en caliente (24x).
import "../tests/salabot";
import * as THREE from "three";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import * as dummiesMod from "../src/game/dummies";

interface ThighProbe {
  on: boolean;
  geoMs: number; restoMs: number; ajenoMs: number;
  totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { thighProbe?: ThighProbe }).thighProbe;

let semilla = 555123;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return (semilla >>> 0) / 4294967296; };
Math.random = aleatorio;
const mediana = (xs: number[]) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.floor(s.length / 2)] : 0; };
const us = (ms: number) => Math.round(ms * 1000);
const overlay = { appendChild: () => {} } as unknown as HTMLElement;
Dummy.weaponProvider = null;
const POS = new THREE.Vector3(0, 0, 0);
const TIPOS = ["basic", "cyberrifle", "guardian"] as const;
type Tipo = (typeof TIPOS)[number];

function crear(kind: Tipo) {
  return new Dummy({ ...KINDS[kind] }, `wave-${kind}-test`, POS, overlay, () => {}, randomLook());
}
function conteos(d: Dummy) {
  let mallas = 0, grupos = 0, mallasPiernas = 0, muslos = 0;
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown>; legs?: THREE.Object3D[]; knees?: THREE.Object3D[] };
  for (const pierna of x.legs ?? []) pierna.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      mallasPiernas++;
      const g = m.geometry as THREE.CapsuleGeometry;
      if (g.type === "CapsuleGeometry" && Math.abs((g.parameters?.radius ?? -1) - 0.09) < 1e-9) muslos++;
    }
  });
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    piernas: x.legs?.length ?? -1, rodillas: x.knees?.length ?? -1, mallasPiernas, muslos,
    desdeGlb: !!(d as unknown as { model?: { fromGlb?: boolean } }).model?.fromGlb,
  };
}
function leerProbe(n: number) {
  if (!probe) return undefined;
  const propia = probe.geoMs + probe.restoMs;
  const por = (v: number) => us(v / n);
  return {
    musloUs: por(propia), ajenoUs: por(probe.ajenoMs), difUs: us(Math.abs(propia - (probe.totalMs - probe.ajenoMs)) / n), calls: probe.calls,
    geoUs: por(probe.geoMs), restoUs: por(probe.restoMs),
    musloPorInvocacionUs: us(propia / (2 * n)), geoPorInvocacionUs: us(probe.geoMs / (2 * n)), restoPorInvocacionUs: us(probe.restoMs / (2 * n)),
  };
}

// ---- Pasada 1: FRIO (primera creacion de cada tipo en este proceso) ----
const frio: Record<string, unknown> = {};
for (const tipo of TIPOS) {
  if (probe) { probe.reset(); probe.on = true; }
  const t0 = performance.now();
  const d = crear(tipo);
  const extMs = performance.now() - t0;
  if (probe) probe.on = false;
  frio[tipo] = { extUs: us(extMs), sondaMuslo: probe ? leerProbe(1) : undefined, conteos: conteos(d) };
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
  let sonda: ReturnType<typeof leerProbe>;
  let extApagadaUs: number | undefined;
  if (probe) {
    sonda = leerProbe(24);
    probe.on = false;
    const ts: number[] = [];
    for (let i = 0; i < 12; i++) { const t0 = performance.now(); crear(tipo); ts.push(performance.now() - t0); }
    extApagadaUs = us(mediana(ts));
  }
  caliente[tipo] = { extUs: us(mediana(tiempos)), sondaMuslo: sonda, extApagadaUs, conteos: primero ? conteos(primero) : undefined };
  console.log(`caliente ${tipo} extUs=${us(mediana(tiempos))} ${JSON.stringify(caliente[tipo])}`);
}

const salida = { sonda: !!probe, ordenFrio: [...TIPOS], frio, caliente };
console.log(JSON.stringify(salida, null, 1));
