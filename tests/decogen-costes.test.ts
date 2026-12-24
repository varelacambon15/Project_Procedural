// Sonda de la generación de room.deco (roomsets.ts decogenProbe): apagada por defecto y sin efecto;
// encendida acumula ms de empujes deco* y de buildRoomSet, y conteos por forma.
// La medición vive en tools/decogen-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { decogenProbe } from "../src/game/roomsets";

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
    decoPorSala: r.map.rooms.map((x) => x.deco?.length ?? 0),
    decoPiezas: r.map.rooms.reduce((a, x) => a + (x.deco?.length ?? 0), 0),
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
  decogenProbe.reset(); decogenProbe.on = true; const c = una(); decogenProbe.on = false;
  return {
    c,
    snap: { pieces: decogenProbe.pieces, themedRooms: decogenProbe.themedRooms, decoRooms: decogenProbe.decoRooms, box: decogenProbe.box, cyl: decogenProbe.cyl, torus: decogenProbe.torus, plane: decogenProbe.plane },
    pushMs: decogenProbe.pushMs,
    themedMs: decogenProbe.themedMs,
  };
};

describe("decogen-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da las mismas piezas por sala y el mismo rig", () => {
    expect(decogenProbe.on).toBe(false);
    decogenProbe.reset();
    const sinSonda = una();
    expect(decogenProbe.pieces).toBe(0);
    expect(decogenProbe.themedMs).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda);
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap);
    expect(e1.snap.pieces).toBe(e1.c.decoPiezas);
    expect(e1.snap.decoRooms).toBe(e1.c.decoPorSala.filter((n) => n > 0).length);
    expect(e1.snap.box + e1.snap.cyl + e1.snap.torus + e1.snap.plane).toBe(e1.snap.pieces);
    expect(e1.snap.pieces).toBeGreaterThan(0);
    expect(e1.pushMs).toBeLessThanOrEqual(e1.themedMs + 5);
    decogenProbe.reset();
  });
});
