// Sonda de la fase de pasillos (raid.ts corridorsProbe): apagada por defecto y sin efecto; encendida acumula ms
// por bloque (plan/prep/segmentos/decoración/zona ancha/herrajes/luces/piezas). La medición vive en tools/corridors-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { corridorsProbe } from "../src/game/raid";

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
  corridorsProbe.reset(); corridorsProbe.on = true; const c = una(); corridorsProbe.on = false;
  return {
    c,
    snap: { corridors: corridorsProbe.corridors, legs: corridorsProbe.legs, segs: corridorsProbe.segs, chicLegs: corridorsProbe.chicLegs, bendLegs: corridorsProbe.bendLegs, decorMeshes: corridorsProbe.decorMeshes, gearMeshes: corridorsProbe.gearMeshes, formPieces: corridorsProbe.formPieces, lightCalls: corridorsProbe.lightCalls },
    corridorsMs: corridorsProbe.corridorsMs,
    suma: corridorsProbe.planMs + corridorsProbe.prepMs + corridorsProbe.segMs + corridorsProbe.decorMs + corridorsProbe.chicMs + corridorsProbe.gearMs + corridorsProbe.lightMs + corridorsProbe.piecesMs,
  };
};

describe("corridors-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(corridorsProbe.on).toBe(false);
    corridorsProbe.reset();
    const sinSonda = una();
    expect(corridorsProbe.corridorsMs).toBe(0);
    expect(corridorsProbe.corridors).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda);
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap);
    expect(e1.snap.corridors).toBe(e1.c.pasillos);
    expect(e1.snap.legs).toBeGreaterThan(0);
    expect(e1.snap.lightCalls).toBe(e1.snap.legs);
    expect(e1.snap.gearMeshes).toBeGreaterThan(0);
    expect(e1.corridorsMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.corridorsMs)).toBeLessThanOrEqual(Math.max(5, e1.corridorsMs * 0.15));
    corridorsProbe.reset();
  });
});
