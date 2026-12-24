// Sonda del bloque gear de surf (raid.ts gearProbe): apagada por defecto y sin efecto; encendida acumula
// ms por llamada (coverMeshes hung/parts, liftMat, decalMesh, colocación). La medición vive en tools/gear-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { gearProbe } from "../src/game/raid";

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
  gearProbe.reset(); gearProbe.on = true; const c = una(); gearProbe.on = false;
  return {
    c,
    snap: { rooms: gearProbe.rooms, hungPieces: gearProbe.hungPieces, hungMeshes: gearProbe.hungMeshes, partsPieces: gearProbe.partsPieces, partsMeshes: gearProbe.partsMeshes, decals: gearProbe.decals, decalMeshes: gearProbe.decalMeshes, placed: gearProbe.placed },
    gearMs: gearProbe.gearMs,
    suma: gearProbe.hungMs + gearProbe.liftMs + gearProbe.partsMs + gearProbe.decalMs + gearProbe.placeMs,
  };
};

describe("gear-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(gearProbe.on).toBe(false);
    gearProbe.reset();
    const sinSonda = una();
    expect(gearProbe.gearMs).toBe(0);
    expect(gearProbe.rooms).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/boxes/covers/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap); // (piezas/mallas/calcomanías/colocadas idénticos entre pasadas)
    expect(e1.snap.rooms).toBe(e1.c.salas);
    expect(e1.snap.placed).toBe(e1.snap.hungMeshes + e1.snap.partsMeshes + e1.snap.decalMeshes);
    expect(e1.snap.placed).toBeGreaterThan(0);
    expect(e1.gearMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.gearMs)).toBeLessThanOrEqual(Math.max(5, e1.gearMs * 0.15));
    gearProbe.reset();
  });
});
