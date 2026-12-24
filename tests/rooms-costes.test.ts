// Sonda de la fase de salas de buildMap (raid.ts roomsProbe): apagada por defecto y sin efecto;
// encendida acumula ms por bloque del bucle de salas y conteos. La medición vive en tools/rooms-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { roomsProbe } from "../src/game/raid";

const conteos = (r: ReturnType<typeof rig>) => {
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  return {
    salas: r.map.rooms.length,
    pasillos: r.map.corridors.length,
    colliders: r.colliders.length,
    mallas,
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
const snapshot = () => ({ rooms: roomsProbe.rooms, covers: roomsProbe.covers, doors: roomsProbe.doors, deco: roomsProbe.deco, props: roomsProbe.props });
const unaEncendida = () => {
  roomsProbe.reset(); roomsProbe.on = true; const c = una(); roomsProbe.on = false;
  return { c, snap: snapshot(), salasMs: roomsProbe.salasMs, suma: roomsProbe.setupMs + roomsProbe.surfMs + roomsProbe.lightMs + roomsProbe.wallsMs + roomsProbe.doorsMs + roomsProbe.coversMs + roomsProbe.decoKitMs + roomsProbe.propsMs };
};

describe("rooms-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(roomsProbe.on).toBe(false);
    roomsProbe.reset();
    const sinSonda = una();
    expect(roomsProbe.salasMs).toBe(0);
    expect(roomsProbe.rooms).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/covers/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap); // (salas/covers/puertas/deco/props idénticos entre pasadas)
    expect(e1.snap.rooms).toBe(e1.c.salas);
    expect(e1.snap.covers).toBe(e1.c.covers);
    expect(e1.snap.rooms).toBeGreaterThan(0);
    expect(e1.salasMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.salasMs)).toBeLessThanOrEqual(Math.max(5, e1.salasMs * 0.15));
    roomsProbe.reset();
  });
});
