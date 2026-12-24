// Sonda de la fase de materiales (raid.ts materialesProbe): apagada por defecto y sin efecto; encendida acumula ms
// por segmento y creaciones bajo demanda de las cachés. La medición vive en tools/materiales-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { materialesProbe } from "../src/game/raid";

const conteos = (r: ReturnType<typeof rig>) => {
  let mallas = 0;
  const mats = new Set<unknown>();
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) {
      mallas++;
      const m = (o as THREE.Mesh).material;
      if (Array.isArray(m)) m.forEach((x) => mats.add(x)); else mats.add(m);
    }
  });
  return {
    salas: r.map.rooms.length,
    pasillos: r.map.corridors.length,
    colliders: r.colliders.length,
    mallas,
    materialesDistintos: mats.size,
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
  materialesProbe.reset(); materialesProbe.on = true; const c = una(); materialesProbe.on = false;
  return {
    c,
    snap: { accentCreated: materialesProbe.accentCreated, glowCreated: materialesProbe.glowCreated, bodyCreated: materialesProbe.bodyCreated, ceilAdjusted: materialesProbe.ceilAdjusted },
    materialesMs: materialesProbe.materialesMs,
    suma: materialesProbe.kitMs + materialesProbe.wallCeilMs + materialesProbe.fixedMs + materialesProbe.helpersMs + materialesProbe.batchMs,
  };
};

describe("materiales-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(materialesProbe.on).toBe(false);
    materialesProbe.reset();
    const sinSonda = una();
    expect(materialesProbe.materialesMs).toBe(0);
    expect(materialesProbe.glowCreated).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda);
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap);
    expect(e1.c.materialesDistintos).toBeGreaterThan(0);
    expect(e1.snap.glowCreated + e1.snap.bodyCreated).toBeGreaterThan(0);
    expect(e1.materialesMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.materialesMs)).toBeLessThanOrEqual(Math.max(5, e1.materialesMs * 0.15));
    materialesProbe.reset();
  });
});
