// Herrajes de los pasillos: salen en todas las formas, no estrechan el paso y no atraviesan jambas ni techo.
import { describe, expect, it } from "vitest";
import { generateRaid } from "../src/game/raidgen";
import { planCorridors } from "../src/game/corridorplan";
import { legGear, pieceGear } from "../src/game/corridorgear";

describe("herrajes de los pasillos", () => {
  const TOP = 4;
  it("sobresalen 6 cm como mucho de su pieza y no pasan del techo", () => {
    let n = 0;
    for (let s = 1; s <= 60; s++) for (const legs of planCorridors(generateRaid(s, { rooms: 7 }))) for (const l of legs) for (const [i, p] of l.pieces.entries()) for (const g of pieceGear(p, TOP, false, i)) {
      n++; expect(Math.abs(g.u - p.u) + g.lu / 2).toBeLessThanOrEqual(p.lu / 2 + 0.0601); expect(Math.abs(g.v - p.v) + g.lv / 2).toBeLessThanOrEqual(p.lv / 2 + 0.0601);
      expect(g.y + g.h / 2).toBeLessThanOrEqual(TOP + 1e-6);
    }
    expect(n).toBeGreaterThan(2000);
  });
  it("la bandeja de cables va por encima de la cabeza y se corta en las jambas", () => {
    for (let s = 1; s <= 40; s++) { const m = generateRaid(s, { rooms: 7 }); planCorridors(m).forEach((legs, ci) => legs.forEach((l) => {
      const solo = legGear({ ...l, pieces: [] }, 6, TOP, false, true, Math.min(l.u0, l.u1), Math.max(l.u0, l.u1), ci), all = legGear(l, 6, TOP, false, true, Math.min(l.u0, l.u1), Math.max(l.u0, l.u1), ci);
      for (const g of solo) expect(g.y - g.h / 2).toBeGreaterThan(3);
      const own = l.pieces.reduce((a, p, i) => a + pieceGear(p, TOP, false, i + ci).length, 0);
      for (const g of all.slice(own)) for (const p of l.pieces) if (p.h === 0) expect(Math.min(g.u + g.lu / 2, p.u + p.lu / 2) - Math.max(g.u - g.lu / 2, p.u - p.lu / 2) > 0 && Math.min(g.v + g.lv / 2, p.v + p.lv / 2) - Math.max(g.v - g.lv / 2, p.v - p.lv / 2) > 0).toBe(false);
    })); }
  });
});
