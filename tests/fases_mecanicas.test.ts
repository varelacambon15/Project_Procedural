import { expect, it } from "vitest";
import { boltCurve, pumpCurve, CYCLE_TIME, golpeCurve } from "../src/game/anim";

it("el casquillo sale con el mecanismo abierto y el cierre termina en reposo", () => {
  expect(boltCurve(.38 / CYCLE_TIME.bolt).pull).toBe(1);
  expect(pumpCurve(.17 / CYCLE_TIME.pump).pull).toBeGreaterThan(.99);
  expect(golpeCurve(.03 / .09)).toBe(1);
  for (const curva of [pumpCurve, boltCurve]) {
    expect(curva(0).pull).toBe(0);
    expect(curva(1).pull).toBe(0);
    for (let frame = 0; frame <= 60; frame++) {
      const k = curva(frame / 60).pull;
      expect(k).toBeGreaterThanOrEqual(0);
      expect(k).toBeLessThanOrEqual(1);
    }
  }
});
