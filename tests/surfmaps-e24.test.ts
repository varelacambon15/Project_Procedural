// E24 paso 3: UV de cilindros por arco (sin costura comprimida) y lienzo procedural de mayor resolución.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { projectUV } from "../src/game/surfmaps";

describe("projectUV en cilindros (E24 paso 3)", () => {
  for (const seg of [12, 15, 16]) {
    it(`ningún triángulo lateral estira la textura (radialSegments=${seg})`, () => {
      const r = 0.5, geo = projectUV(new THREE.CylinderGeometry(r, r, 2, seg, 1, false), 1);
      const uv = geo.attributes.uv, nor = geo.attributes.normal, idx = geo.index!;
      const maxDu = (2 * Math.PI * r) / seg + 1e-6;
      for (let t = 0; t < idx.count; t += 3) {
        const v = [idx.getX(t), idx.getX(t + 1), idx.getX(t + 2)];
        if (v.some((i) => Math.abs(nor.getY(i)) >= 0.7)) continue; // tapas
        const us = v.map((i) => uv.getX(i));
        expect(Math.max(...us) - Math.min(...us)).toBeLessThanOrEqual(maxDu);
      }
    });
  }
  it("la vuelta completa mide 2πr en metros", () => {
    const geo = projectUV(new THREE.CylinderGeometry(1, 1, 1, 16), 1), uv = geo.attributes.uv, nor = geo.attributes.normal;
    let lo = Infinity, hi = -Infinity;
    for (let i = 0; i < uv.count; i++) if (Math.abs(nor.getY(i)) < 0.7) { lo = Math.min(lo, uv.getX(i)); hi = Math.max(hi, uv.getX(i)); }
    expect(lo).toBeCloseTo(0, 5);
    expect(hi).toBeCloseTo(2 * Math.PI, 5);
  });
});
