// Sonda del bloque walls (raid.ts wallsProbe): apagada por defecto y sin efecto; encendida acumula ms por
// lado (setup/segmentos/franja/relieve/barrido) y conteos. La medición vive en tools/walls-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { wallsProbe } from "../src/game/raid";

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
  wallsProbe.reset(); wallsProbe.on = true; const c = una(); wallsProbe.on = false;
  return {
    c,
    snap: { rooms: wallsProbe.rooms, sides: wallsProbe.sides, segments: wallsProbe.segments, stripes: wallsProbe.stripes, reliefMeshes: wallsProbe.reliefMeshes, sweepCalls: wallsProbe.sweepCalls, sweepMeshes: wallsProbe.sweepMeshes, doorSides: wallsProbe.doorSides },
    wallsMs: wallsProbe.wallsMs,
    suma: wallsProbe.setupMs + wallsProbe.segMs + wallsProbe.stripeMs + wallsProbe.reliefMs + wallsProbe.sweepMs,
  };
};

describe("walls-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(wallsProbe.on).toBe(false);
    wallsProbe.reset();
    const sinSonda = una();
    expect(wallsProbe.wallsMs).toBe(0);
    expect(wallsProbe.rooms).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/boxes/covers/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap); // (segmentos/franjas/relieves/barridos idénticos entre pasadas)
    expect(e1.snap.rooms).toBe(e1.c.salas);
    expect(e1.snap.sides).toBe(e1.c.salas * 4);
    expect(e1.snap.segments).toBeGreaterThan(0);
    expect(e1.wallsMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.wallsMs)).toBeLessThanOrEqual(Math.max(5, e1.wallsMs * 0.15));
    wallsProbe.reset();
  });
});
