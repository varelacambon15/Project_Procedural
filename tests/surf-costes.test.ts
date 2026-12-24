// Sonda del bloque surf (raid.ts surfProbe): apagada por defecto y sin efecto; encendida acumula ms de
// plan/floor/gear/ceil y conteos de paños/piezas. La medición vive en tools/surf-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { surfProbe } from "../src/game/raid";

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
  surfProbe.reset(); surfProbe.on = true; const c = una(); surfProbe.on = false;
  return {
    c,
    snap: { rooms: surfProbe.rooms, floorPatches: surfProbe.floorPatches, ceilPatches: surfProbe.ceilPatches, parts: surfProbe.parts, hung: surfProbe.hung, decals: surfProbe.decals, floorMeshes: surfProbe.floorMeshes, ceilRooms: surfProbe.ceilRooms, gearMeshes: surfProbe.gearMeshes },
    surfMs: surfProbe.surfMs,
    suma: surfProbe.planMs + surfProbe.floorMs + surfProbe.gearMs + surfProbe.ceilMs,
  };
};

describe("surf-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(surfProbe.on).toBe(false);
    surfProbe.reset();
    const sinSonda = una();
    expect(surfProbe.surfMs).toBe(0);
    expect(surfProbe.rooms).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/boxes/covers/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap); // (paños/piezas/decals/mallas de surf idénticos entre pasadas)
    expect(e1.snap.rooms).toBe(e1.c.salas);
    expect(e1.snap.floorMeshes).toBeGreaterThan(0);
    expect(e1.snap.gearMeshes).toBeGreaterThan(0);
    expect(e1.surfMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.surfMs)).toBeLessThanOrEqual(Math.max(5, e1.surfMs * 0.15));
    surfProbe.reset();
  });
});
