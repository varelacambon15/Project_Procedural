// Sonda del bloque light (raid.ts lightProbe): apagada por defecto y sin efecto; encendida acumula ms de
// preparación del RoomSite y de la llamada lightRoom, y conteos. La medición vive en tools/light-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { lightProbe } from "../src/game/raid";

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
  lightProbe.reset(); lightProbe.on = true; const c = una(); lightProbe.on = false;
  return {
    c,
    snap: { rooms: lightProbe.rooms, luminaires: lightProbe.luminaires, doorsEntries: lightProbe.doorsEntries, topsEntries: lightProbe.topsEntries, sealedRooms: lightProbe.sealedRooms },
    lightMs: lightProbe.lightMs,
    suma: lightProbe.prepMs + lightProbe.callMs,
  };
};

describe("light-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(lightProbe.on).toBe(false);
    lightProbe.reset();
    const sinSonda = una();
    expect(lightProbe.lightMs).toBe(0);
    expect(lightProbe.rooms).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/boxes/covers/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap); // (luminarias/puertas/tops/selladas idénticos entre pasadas)
    expect(e1.snap.rooms).toBe(e1.c.salas);
    expect(e1.snap.luminaires).toBeGreaterThan(0);
    expect(e1.lightMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.lightMs)).toBeLessThanOrEqual(Math.max(5, e1.lightMs * 0.15));
    lightProbe.reset();
  });
});
