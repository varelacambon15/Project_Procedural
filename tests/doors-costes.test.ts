// Sonda del bloque doors (raid.ts doorsProbe): apagada por defecto y sin efecto; encendida acumula ms por
// subbloque (umbrales/marcos/compuertas/dress) y conteos. La medición vive en tools/doors-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { doorsProbe } from "../src/game/raid";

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
    gatesPorSala: [...(r.raid as unknown as { gates: Map<number, unknown[]> }).gates.values()].map((g) => g.length),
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
  doorsProbe.reset(); doorsProbe.on = true; const c = una(); doorsProbe.on = false;
  return {
    c,
    snap: { rooms: doorsProbe.rooms, doorsTotal: doorsProbe.doorsTotal, frameKit: doorsProbe.frameKit, frameFallback: doorsProbe.frameFallback, gates: doorsProbe.gates, gateChildren: doorsProbe.gateChildren },
    doorsMs: doorsProbe.doorsMs,
    suma: doorsProbe.threshMs + doorsProbe.frameMs + doorsProbe.gateMs + doorsProbe.dressMs,
  };
};

describe("doors-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(doorsProbe.on).toBe(false);
    doorsProbe.reset();
    const sinSonda = una();
    expect(doorsProbe.doorsMs).toBe(0);
    expect(doorsProbe.rooms).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda);
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap);
    expect(e1.snap.rooms).toBe(e1.c.salas);
    expect(e1.snap.gates).toBe(e1.snap.doorsTotal);
    expect(e1.snap.gates).toBe(e1.c.gatesPorSala.reduce((a, n) => a + n, 0));
    expect(e1.snap.frameKit + e1.snap.frameFallback).toBe(e1.snap.doorsTotal);
    expect(e1.snap.gateChildren).toBeGreaterThan(0);
    expect(e1.doorsMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.doorsMs)).toBeLessThanOrEqual(Math.max(5, e1.doorsMs * 0.15));
    doorsProbe.reset();
  });
});
