import { describe, expect, it } from "vitest";
import { bossBarLayout } from "../src/game/bossbar";

describe("barras de jefe: como mucho 2 a la vista y el resto en «+N»", () => {
  it("sin jefes que quieran verse: ninguna barra y sin «+N»", () => {
    expect(bossBarLayout([])).toEqual({ shown: [], extra: 0 });
    expect(bossBarLayout([false, false])).toEqual({ shown: [false, false], extra: 0 });
  });

  it("con 1 o 2 en combate: se ven esas y no sobra ninguna", () => {
    expect(bossBarLayout([true])).toEqual({ shown: [true], extra: 0 });
    expect(bossBarLayout([false, true, true])).toEqual({ shown: [false, true, true], extra: 0 });
  });

  it("con 5 en combate: solo las 2 primeras y extra = 3 (la línea «+3»)", () => {
    expect(bossBarLayout([true, true, true, true, true])).toEqual({ shown: [true, true, false, false, false], extra: 3 });
  });

  it("los huecos los ocupan los siguientes en combate, en orden", () => {
    expect(bossBarLayout([true, false, true, true])).toEqual({ shown: [true, false, true, false], extra: 1 });
  });
});
