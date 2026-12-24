// Sonda del lote kit.cover+solidCover (raid.ts solidProbe): apagada por defecto y sin efecto;
// encendida separa la llamada al tema de solidCover (escaneo vs caja de rescate). La medición vive en tools/solidcover-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { solidProbe } from "../src/game/raid";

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
  solidProbe.reset(); solidProbe.on = true; const c = una(); solidProbe.on = false;
  return {
    c,
    snap: { calls: solidProbe.calls, boxesKit: solidProbe.boxesKit, fallback: solidProbe.fallback, covered: solidProbe.covered, skipped: solidProbe.skipped },
    lotMs: solidProbe.lotMs,
    sumaLot: solidProbe.kitCallMs + solidProbe.solidMs,
    sumaSolid: solidProbe.scanMs + solidProbe.createMs,
    solidMs: solidProbe.solidMs,
  };
};

describe("solidcover-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(solidProbe.on).toBe(false);
    solidProbe.reset();
    const sinSonda = una();
    expect(solidProbe.lotMs).toBe(0);
    expect(solidProbe.calls).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/boxes/covers/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap); // (llamadas/boxes de kit/rescate/cubiertas/omitidas idénticos)
    expect(e1.snap.calls).toBeGreaterThan(0);
    expect(e1.snap.calls + e1.snap.fallback + e1.snap.covered + e1.snap.skipped).toBeGreaterThan(0);
    expect(e1.lotMs).toBeGreaterThan(0);
    expect(Math.abs(e1.sumaLot - e1.lotMs)).toBeLessThanOrEqual(Math.max(5, e1.lotMs * 0.15));
    expect(Math.abs(e1.sumaSolid - e1.solidMs)).toBeLessThanOrEqual(Math.max(5, e1.solidMs * 0.5));
    solidProbe.reset();
  });
});
