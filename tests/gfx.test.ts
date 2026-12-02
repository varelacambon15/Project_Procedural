// Calidad gráfica (02/12): cada nivel cuesta más y se ve mejor que el anterior.
import { describe, expect, it } from "vitest";
import { GFX, gfxPlan, pixelRatioFor, shadowFrame } from "../src/game/gfx";
import { postPlan } from "../src/game/post";
import { QUALITIES } from "../src/game/settings";
import { finishQuality } from "../src/weapons/finish-data";

describe("presets gráficos", () => {
  it("cuatro niveles en orden", () => expect(QUALITIES).toEqual(["low", "medium", "high", "ultra"]));

  it("la resolución no baja al subir de nivel, en pantallas normales y densas", () => {
    for (const dpr of [1, 1.25, 2, 3]) {
      const pr = QUALITIES.map((q) => pixelRatioFor(q, dpr));
      for (let i = 1; i < pr.length; i++) expect(pr[i]).toBeGreaterThanOrEqual(pr[i - 1]);
      expect(pr[0]).toBeLessThan(pr[3]);
    }
    expect(pixelRatioFor("low", 1)).toBeLessThan(1); // (Bajo renderiza a menos que nativo)
    expect(pixelRatioFor("ultra", 1)).toBeGreaterThan(1); // (Ultra supermuestrea incluso a 1×)
    expect(pixelRatioFor("medium", 1, 0.5)).toBe(0.5); // (la escala de render del ajuste se aplica encima)
  });

  it("sombras: ninguna en Bajo; más finas, suaves y frecuentes al subir", () => {
    expect(GFX.low.shadows).toBe(false);
    for (const q of ["medium", "high", "ultra"] as const) expect(GFX[q].shadows).toBe(true);
    expect(GFX.ultra.shadowSize).toBeGreaterThan(GFX.high.shadowSize);
    expect(GFX.medium.softShadows).toBe(false); expect(GFX.high.softShadows).toBe(true);
    expect(GFX.medium.shadowEvery).toBeGreaterThan(GFX.high.shadowEvery);
    expect(GFX.high.shadowEvery).toBeGreaterThan(GFX.ultra.shadowEvery);
    expect([0, 1, 2, 3, 4, 5].filter((f) => shadowFrame(GFX.medium, f))).toEqual([0, 3]);
    expect([0, 1, 2].filter((f) => shadowFrame(GFX.ultra, f))).toEqual([0, 1, 2]);
    expect(shadowFrame(GFX.low, 0)).toBe(false);
  });

  it("antialiasing, filtrado, postprocesado y acabado de armas de Ultra ≥ Alto", () => {
    expect(GFX.ultra.msaa).toBeGreaterThan(0);
    for (let i = 1; i < QUALITIES.length; i++) expect(GFX[QUALITIES[i]].aniso).toBeGreaterThan(GFX[QUALITIES[i - 1]].aniso);
    expect(postPlan("ultra")).toEqual(postPlan("high"));
    expect(finishQuality("ultra")).toBe("high");
    expect(QUALITIES.filter((q) => GFX[q].twoSidedAlpha)).toEqual(["ultra"]);
  });

  it("una calidad desconocida (ajustes viejos o corruptos) cae a Medio", () => {
    expect(gfxPlan("x")).toBe(GFX.medium);
    expect(gfxPlan(undefined)).toBe(GFX.medium);
  });
});
