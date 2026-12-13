import { describe, expect, it } from "vitest";
import { corridorDecor, DECOR_DEPTH } from "../src/game/corridordecor";

describe("relieve de los pasillos", () => {
  const W = 5, H = 4.2;
  it("nada sobresale de la pared más de lo permitido (salvo las costillas del techo)", () => {
    for (const len of [3, 9, 22]) for (const b of corridorDecor(len, W, H)) {
      if (b.y > H - 0.3 && b.lv === W) continue;
      const inner = Math.abs(b.v) - b.lv / 2;
      expect(inner).toBeGreaterThanOrEqual(W / 2 - (b.y < 0.02 ? 0.56 : DECOR_DEPTH) - 1e-6);
    }
  });
  it("todo cabe dentro del tramo y de la altura", () => {
    for (const b of corridorDecor(12, W, H)) {
      expect(b.u - b.lu / 2).toBeGreaterThanOrEqual(-0.05);
      expect(b.u + b.lu / 2).toBeLessThanOrEqual(12.05);
      expect(b.y + b.h / 2).toBeLessThanOrEqual(H + 1e-6);
    }
  });
  it("un tramo ridículo no genera nada", () => expect(corridorDecor(1, W, H)).toHaveLength(0));
});
