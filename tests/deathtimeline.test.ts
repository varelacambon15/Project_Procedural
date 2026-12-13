import { describe, expect, it } from "vitest";
import { DEATH_DURATION, DISSOLVE_END, HAND_BOTTOM, HAND_TOP, PIXEL_LIFE, deathCut, deathRise } from "../src/game/deathtimeline";

describe("animación de muerte: tiempos", () => {
  it("el frente empieza por encima de los dedos y acaba por debajo del antebrazo", () => {
    expect(deathCut(0)).toBeGreaterThan(HAND_TOP);
    expect(deathCut(DISSOLVE_END)).toBeLessThan(HAND_BOTTOM);
  });
  it("el frente nunca retrocede", () => {
    for (let t = 0.05; t <= DEATH_DURATION; t += 0.05) expect(deathCut(t)).toBeLessThanOrEqual(deathCut(t - 0.05) + 1e-9);
  });
  it("ningún fragmento se corta al terminar", () => expect(DISSOLVE_END + PIXEL_LIFE).toBeLessThanOrEqual(DEATH_DURATION));
  it("la mano sube de 0 a 1", () => { expect(deathRise(0)).toBeCloseTo(0, 5); expect(deathRise(1)).toBeCloseTo(1, 5); });
});
