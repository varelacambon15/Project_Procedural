// Coste del interior del subbloque base de las piernas al crear un Dummy
// (tramo inline por pierna dentro de build, dummies.ts:1010-1016 en la base,
// x2 piernas): esqueleto cadera/rodilla, muslo (Capsule skin), espinilla
// (Capsule skin) y pie (Box skinDark). Entre pierna y pierna se intercalan
// armor+vein del tramo legs: la sonda las acumula aparte como ajeno y el total
// base es skel+muslo+espinilla+pie.
// ANTES: solo cronometraje externo de la creacion completa (tipos humanoides
// basic/cyberrifle/guardian; roller no corre legs: va por buildRobot).
// DESPUES (si existe baseProbe): subbloques por creacion y por invocacion
// (2 invocaciones por creacion: una por pierna).
// Frio vs caliente: pasada 1 = primera creacion de cada tipo en este proceso
// (orden basic, cyberrifle, guardian; basic paga el frio compartido tras
// importar: materiales de modulo ya creados, geometrias Capsule/Box nuevas por
// pieza en cada creacion, sin cache por tipo) y pasada 2 = repetido en caliente
// en el mismo proceso (24x).
import "../tests/salabot";
import * as THREE from "three";
import { Dummy, KINDS, randomLook } from "../src/game/dummies";
import * as dummiesMod from "../src/game/dummies";

interface BaseProbe {
  on: boolean;
  skelMs: number; musloMs: number; espinillaMs: number; pieMs: number; ajenoMs: number;
  totalMs: number; calls: number;
  reset(): void;
}
const probe = (dummiesMod as unknown as { baseProbe?: BaseProbe }).baseProbe;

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
  let mallas = 0, grupos = 0, mallasPiernas = 0;
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown>; legs?: THREE.Object3D[]; knees?: THREE.Object3D[] };
  for (const pierna of x.legs ?? []) pierna.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallasPiernas++; });
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    piernas: x.legs?.length ?? -1, rodillas: x.knees?.length ?? -1, mallasPiernas,
    desdeGlb: !!(d as unknown as { model?: { fromGlb?: boolean } }).model?.fromGlb,
  };
}
function leerProbe(n: number) {
  if (!probe) return undefined;
  const propia = probe.skelMs + probe.musloMs + probe.espinillaMs + probe.pieMs;
  const por = (v: number) => us(v / n);
  return {
    baseUs: por(propia), ajenoUs: por(probe.ajenoMs), difUs: us(Math.abs(propia - (probe.totalMs - probe.ajenoMs)) / n), calls: probe.calls,
    skelUs: por(probe.skelMs), musloUs: por(probe.musloMs), espinillaUs: por(probe.espinillaMs), pieUs: por(probe.pieMs),
    basePorPiernaUs: por(propia / 2),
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
  frio[tipo] = { extUs: us(extMs), sondaBase: probe ? leerProbe(1) : undefined, conteos: conteos(d) };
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
  caliente[tipo] = { extUs: us(mediana(tiempos)), sondaBase: sonda, extApagadaUs, conteos: primero ? conteos(primero) : undefined };
  console.log(`caliente ${tipo} extUs=${us(mediana(tiempos))} ${JSON.stringify(caliente[tipo])}`);
}

const salida = { sonda: !!probe, ordenFrio: [...TIPOS], frio, caliente };
console.log(JSON.stringify(salida, null, 1));
