// Sonda del bloque covers (raid.ts coversProbe): apagada por defecto y sin efecto; encendida acumula
// ms de dress/lightCols y por tipo de cobertura. La medición vive en tools/covers-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { coversProbe } from "../src/game/raid";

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
const unaEncendida = () => {
  coversProbe.reset(); coversProbe.on = true; const c = una(); coversProbe.on = false;
  return {
    c, counts: { ...coversProbe.kindCounts },
    coversMs: coversProbe.coversMs,
    suma: coversProbe.dressMs + coversProbe.lightColsMs + coversProbe.loopMs,
    kindSuma: Object.values(coversProbe.kindMs).reduce((a, b) => a + b, 0),
    loopMs: coversProbe.loopMs,
  };
};

describe("covers-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(coversProbe.on).toBe(false);
    coversProbe.reset();
    const sinSonda = una();
    expect(coversProbe.coversMs).toBe(0);
    expect(coversProbe.kindCounts).toEqual({});
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/covers/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.counts).toEqual(e2.counts); // (piezas por tipo idénticas entre pasadas)
    expect(Object.values(e1.counts).reduce((a, b) => a + b, 0)).toBe(e1.c.covers);
    expect(e1.coversMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.coversMs)).toBeLessThanOrEqual(Math.max(5, e1.coversMs * 0.15));
    expect(Math.abs(e1.kindSuma - e1.loopMs)).toBeLessThanOrEqual(Math.max(5, e1.loopMs * 0.15));
    coversProbe.reset();
  });
});
