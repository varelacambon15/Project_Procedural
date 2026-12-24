// Sonda del interior de prep/fuse (merge.ts mergeProbe, armada solo en la llamada principal de raid.ts):
// apagada por defecto y sin efecto; encendida acumula ms/conteos por subfase. Medición en tools/merge-prep-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { mergeProbe } from "../src/game/merge";

const conteos = (r: ReturnType<typeof rig>) => {
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  return {
    salas: r.map.rooms.length,
    pasillos: r.map.corridors.length,
    colliders: r.colliders.length,
    mallas,
    estados: (r.raid as unknown as { states: unknown[] }).states.length,
  };
};
const una = () => {
  const r = rig({ raid: { rooms: 4, difficulty: 0, theme: "arena" } }, 7);
  const c = conteos(r);
  r.raid.end();
  return c;
};
const counts = () => ({ calls: mergeProbe.calls, groups: mergeProbe.groups, pieces: mergeProbe.pieces, verts: mergeProbe.verts, deindexed: mergeProbe.deindexed, normals: mergeProbe.normals });
const unaEncendida = () => { mergeProbe.reset(); mergeProbe.on = true; const c = una(); mergeProbe.on = false; return { c, counts: counts(), prepMs: mergeProbe.prepMs, suma: mergeProbe.headerMs + mergeProbe.cloneMs + mergeProbe.attrsMs + mergeProbe.applyMs }; };

describe("merge-prep-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(mergeProbe.on).toBe(false);
    expect(mergeProbe.armed).toBe(false);
    mergeProbe.reset();
    const sinSonda = una();
    expect(mergeProbe.prepMs).toBe(0);
    expect(mergeProbe.pieces).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/estados)
    expect(e2.c).toEqual(sinSonda);
    expect(e1.counts).toEqual(e2.counts); // (grupos/piezas/vértices idénticos entre pasadas encendidas)
    expect(e1.counts.calls).toBe(1); // (solo la llamada principal de raid.ts va armada)
    expect(e1.counts.groups).toBeGreaterThan(0);
    expect(e1.counts.pieces).toBeGreaterThan(0);
    expect(e1.counts.verts).toBeGreaterThan(0);
    expect(e1.prepMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.prepMs)).toBeLessThanOrEqual(Math.max(5, e1.prepMs * 0.15));
    mergeProbe.reset();
  });
});
