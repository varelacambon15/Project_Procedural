// Sonda de coste de buildMap (raid.ts buildMapProbe): apagada por defecto y sin efecto en el resultado;
// encendida solo anota tiempos por subfase. La medición con shares vive en tools/buildmap-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { buildMapProbe } from "../src/game/raid";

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

describe("buildmap-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no hay marcas y el resultado es idéntico que encendida", () => {
    expect(buildMapProbe.on).toBe(false);
    buildMapProbe.marks.length = 0;
    const sinSonda = una();
    expect(buildMapProbe.marks).toEqual([]); // (apagada no anota nada)
    buildMapProbe.on = true;
    const conSonda = una();
    buildMapProbe.on = false;
    expect(conSonda).toEqual(sinSonda); // (mismos conteos de salas/pasillos/colliders/mallas/estados)
    expect(buildMapProbe.marks.map((m) => m.phase)).toEqual(["materiales", "salas", "pasillos", "extras", "vestido", "merge", "total"]);
    for (let i = 1; i < buildMapProbe.marks.length; i++)
      expect(buildMapProbe.marks[i].ms).toBeGreaterThanOrEqual(buildMapProbe.marks[i - 1].ms);
    buildMapProbe.marks.length = 0;
  });
});
