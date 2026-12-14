import { describe, expect, it } from "vitest";
import { LONG_ARCHES, longArchDesign, longPolys, type LPoly } from "../src/weapons/longgen";

// (nota del usuario «el cargador atraviesa el handgrip del gatillo», t≈224; y «el arma peor montada que he visto»,
//  t2≈197): el cargador no puede ocupar el volumen del guardamonte ni de la empuñadura.
interface B { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number }
const box = (p: LPoly): B => {
  const xs = p.poly.map((q) => q[0]), ys = p.poly.map((q) => q[1]);
  return { x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys), z0: -p.depth / 2, z1: p.depth / 2 };
};
const overlap = (a: B, b: B) => ({
  x: Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0),
  y: Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0),
  z: Math.min(a.z1, b.z1) - Math.max(a.z0, b.z0),
});

describe("montaje de armas largas", () => {
  it("el cargador no atraviesa el guardamonte ni la empuñadura", () => {
    const bad: string[] = [];
    for (const a of LONG_ARCHES) for (const era of a.eras) {
      const polys = longPolys(longArchDesign(a.id, era));
      const mags = polys.filter((p) => p.role === "mag" || p.role === "tube");
      const solids = polys.filter((p) => p.role === "guard" || p.role === "grip");
      for (const m of mags) for (const g of solids) {
        const o = overlap(box(m), box(g));
        // Se tolera 5 mm de solape (es la unión de la pieza, no un atravesado visible)
        if (o.x > 0.005 && o.y > 0.005 && o.z > 0.005) bad.push(`${a.id}/${era}: ${m.role} × ${g.role}`);
      }
    }
    expect(bad).toEqual([]);
  });
});
