// Precarga de hojas de compuerta (gates.ts preloadGateLeaves, llamada al final de build() en
// raid.ts): tras construir, el primer prepare() de cada ancho debe crear las mismas hojas que
// sin precargar, y precargar de nuevo no duplica nada. La medición vive en tools/gatepreload-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { Gate, preloadGateLeaves } from "../src/game/gates";

const mallasDe = (g: THREE.Group) => { let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
interface GateLike { width: number; group: THREE.Group; prepare(): void }
const hojasDe = (g: GateLike) => { const antes = mallasDe(g.group); g.prepare(); return mallasDe(g.group) - antes; };

describe("gatepreload-costes: misma creación de hojas, antes o después", () => {
  it("Gate directa: precargar el ancho no cambia las hojas del primer prepare ni duplica al repetir", () => {
    const referencia = hojasDe(new Gate(6));
    expect(referencia).toBeGreaterThan(0);
    preloadGateLeaves([6]);
    preloadGateLeaves([6, 6]);
    const trasPrecarga = hojasDe(new Gate(6));
    expect(trasPrecarga).toBe(referencia);
    const g = new Gate(6);
    g.prepare();
    const tras = mallasDe(g.group);
    g.prepare();
    expect(mallasDe(g.group)).toBe(tras);
  });

  it("rig: tras la precarga de build(), cada ancho crea sus hojas una vez; conteos estables x2", () => {
    const una = () => {
      const r = rig({ raid: { rooms: 4, difficulty: 0, theme: "arena" } }, 7);
      const gs = [...(r.raid as unknown as { gates: Map<number, GateLike[]> }).gates.values()].flat();
      const porAncho: Record<number, number> = {};
      for (const w of [...new Set(gs.map((g) => g.width))]) porAncho[w] = hojasDe(gs.find((g) => g.width === w)!);
      let mallas = 0;
      (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
      const c = { compuertas: gs.length, colliders: r.colliders.length, mallas, porAncho };
      r.raid.end();
      return c;
    };
    const a = una(), b = una();
    expect(b).toEqual(a);
    for (const w of Object.keys(a.porAncho)) expect(a.porAncho[Number(w)]).toBe(20);
  });
});
