// Sonda de mergeStatic (merge.ts mergeProbe, armada solo en la llamada principal de raid.ts): apagada por
// defecto y sin efecto en el resultado; encendida solo acumula ms/conteos por fase. Medición en tools/merge-costes.ts.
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
const sumaFases = () => mergeProbe.matrixMs + mergeProbe.walkMs + mergeProbe.prepMs + mergeProbe.mergeMs + mergeProbe.meshMs;

describe("merge-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula y el resultado es idéntico que encendida", () => {
    expect(mergeProbe.on).toBe(false);
    expect(mergeProbe.armed).toBe(false);
    mergeProbe.reset();
    const sinSonda = una();
    expect(mergeProbe.totalMs).toBe(0);
    expect(mergeProbe.calls).toBe(0);
    mergeProbe.on = true;
    const conSonda = una();
    mergeProbe.on = false;
    expect(conSonda).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/estados)
    expect(mergeProbe.calls).toBe(1); // (solo la llamada principal de raid.ts va armada)
    expect(mergeProbe.groups).toBeGreaterThan(0);
    expect(mergeProbe.mergedMeshes).toBeGreaterThan(0);
    expect(mergeProbe.removed).toBeGreaterThan(0);
    expect(mergeProbe.totalMs).toBeGreaterThan(0);
    for (const ms of [mergeProbe.matrixMs, mergeProbe.walkMs, mergeProbe.prepMs, mergeProbe.mergeMs, mergeProbe.meshMs])
      expect(ms).toBeGreaterThanOrEqual(0);
    expect(Math.abs(sumaFases() - mergeProbe.totalMs)).toBeLessThanOrEqual(Math.max(5, mergeProbe.totalMs * 0.15));
    mergeProbe.reset();
  });
});
