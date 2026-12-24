// Sonda del bloque decoKit (raid.ts decoProbe): apagada por defecto y sin efecto; encendida acumula ms por
// llamada (deco propia, shell, emblem, signature, sweep). La medición vive en tools/decokit-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { decoProbe } from "../src/game/raid";

const conteos = (r: ReturnType<typeof rig>) => {
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  return {
    salas: r.map.rooms.length,
    pasillos: r.map.corridors.length,
    colliders: r.colliders.length,
    mallas,
    boxes: (r.raid as unknown as { boxes: unknown[] }).boxes.length,
    covers: r.map.rooms.reduce((a, x) => a + x.covers.length, 0),
    estados: (r.raid as unknown as { states: unknown[] }).states.length,
  };
};
const una = () => {
  const r = rig({ raid: { rooms: 4, difficulty: 0, theme: "arena" } }, 7);
  const c = conteos(r);
  r.raid.end();
  return c;
};
const unaEncendida = () => {
  decoProbe.reset(); decoProbe.on = true; const c = una(); decoProbe.on = false;
  return {
    c,
    snap: { rooms: decoProbe.rooms, decoPieces: decoProbe.decoPieces, shellCalls: decoProbe.shellCalls, shellMeshes: decoProbe.shellMeshes, emblemCalls: decoProbe.emblemCalls, emblemMeshes: decoProbe.emblemMeshes, signatureCalls: decoProbe.signatureCalls, signatureMeshes: decoProbe.signatureMeshes, sweepCalls: decoProbe.sweepCalls, sweepMeshes: decoProbe.sweepMeshes },
    decoKitMs: decoProbe.decoKitMs,
    suma: decoProbe.decoPrepMs + decoProbe.decoBuildMs + decoProbe.shellMs + decoProbe.emblemMs + decoProbe.signatureMs + decoProbe.sweepMs,
  };
};

describe("decokit-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(decoProbe.on).toBe(false);
    decoProbe.reset();
    const sinSonda = una();
    expect(decoProbe.decoKitMs).toBe(0);
    expect(decoProbe.rooms).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/boxes/covers/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap); // (piezas/llamadas/mallas de kit y barrido idénticos entre pasadas)
    expect(e1.snap.rooms).toBe(e1.c.salas);
    expect(e1.snap.shellCalls).toBeGreaterThan(0);
    expect(e1.decoKitMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.decoKitMs)).toBeLessThanOrEqual(Math.max(5, e1.decoKitMs * 0.15));
    decoProbe.reset();
  });
});
