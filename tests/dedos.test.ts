import { describe, it, expect } from "vitest";
import { supportThumbBias } from "../src/game/arms";

// (fp-dedos) El pulgar de la mano de apoyo bajo el guardamanos salía hacia arriba como un cuerno: su punta paga por
// cada milímetro que sube por encima del tope (1 cm bajo el lomo medido del guardamanos).
describe("supportThumbBias", () => {
  it("no cuesta nada bajo el tope y 2,2 por mm por encima", () => {
    const b = supportThumbBias(0.05);
    expect(b(0, 0.04, 0)).toBe(0);
    expect(b(0, 0.05, 0)).toBe(0);
    expect(b(0, 0.06, 0)).toBeCloseTo(22, 5);
  });
});
