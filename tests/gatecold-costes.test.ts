// Conteos de hojas por ancho sin procesos hijo (la medición en proceso fresco vive en
// tools/gatecold-costes.ts + gatecold-child.ts): dos Gate del mismo ancho crean las mismas
// mallas de hoja y prepare() repetido no añade ninguna (idempotencia por guarda, gates.ts:128).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { Gate } from "../src/game/gates";

const mallasDe = (g: THREE.Group) => { let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
interface GateLike { width: number; prepare(): void }
const hojas = (g: Gate) => { const antes = mallasDe(g.group); g.prepare(); return mallasDe(g.group) - antes; };

describe("gatecold-costes: conteos por ancho estables sin sonda", () => {
  it("dos Gate del mismo ancho: mismas mallas de hoja; repetir prepare no añade", () => {
    for (const w of [5, 9]) {
      const a = new Gate(w), b = new Gate(w);
      const ha = hojas(a), hb = hojas(b);
      expect(ha).toBeGreaterThan(0);
      expect(hb).toBe(ha);
      const tras = mallasDe(a.group);
      a.prepare(); a.prepare();
      expect(mallasDe(a.group)).toBe(tras);
    }
  });

  it("rig: forzar prepare dos veces deja los mismos conteos que una", () => {
    const una = (veces: number) => {
      const r = rig({ raid: { rooms: 4, difficulty: 0, theme: "arena" } }, 7);
      const gs = [...(r.raid as unknown as { gates: Map<number, GateLike[]> }).gates.values()].flat();
      for (let i = 0; i < veces; i++) for (const g of gs) g.prepare();
      let mallas = 0;
      (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
      const c = { compuertas: gs.length, colliders: r.colliders.length, mallas };
      r.raid.end();
      return c;
    };
    expect(una(2)).toEqual(una(1));
  });
});
