// Sonda del llenado de cachés (raid.ts matcoldProbe): apagada por defecto y sin efecto; encendida cuenta
// las creaciones por caché. Las cachés son locales a cada buildMap, así que dos construcciones seguidas
// del mismo caso crean lo mismo. La medición en proceso fresco vive en tools/matcold-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { matcoldProbe } from "../src/game/raid";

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
  matcoldProbe.reset(); matcoldProbe.on = true; const c = una(); matcoldProbe.on = false;
  return { c, snap: { glowN: matcoldProbe.glowN, bodyN: matcoldProbe.bodyN, accentN: matcoldProbe.accentN } };
};

describe("matcold-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces crea lo mismo por caché y el rig no cambia", () => {
    expect(matcoldProbe.on).toBe(false);
    matcoldProbe.reset();
    const sinSonda = una();
    expect(matcoldProbe.glowN).toBe(0);
    expect(matcoldProbe.bodyN).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda);
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap);
    expect(e1.snap.glowN + e1.snap.bodyN).toBeGreaterThan(0);
    expect(e1.snap.accentN).toBe(0);
    matcoldProbe.reset();
  });
});
