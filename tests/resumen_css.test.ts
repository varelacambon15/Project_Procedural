// El resumen de partida no puede usar la clase `.reveal`: es la capa a pantalla completa de la apertura de capsulas
// y aplastaba las filas unas sobre otras (15/12).
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("resumen de partida", () => {
  it("sus filas, botin y experiencia no usan la clase de la capsula", () => {
    const main = readFileSync("src/game/main.ts", "utf8");
    expect(main).not.toMatch(/(sumrow|sumloot-title|sumxp) reveal/);
    expect(main).toMatch(/sumrow sumin/);
  });
});