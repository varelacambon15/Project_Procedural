import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { escalaMenus } from "../src/game/touch";
describe("menús en móvil", () => {
  it("los móviles apaisados dibujan los menús a escala; tabletas y vertical, tal cual", () => {
    expect(escalaMenus(800, 360)).toBeCloseTo(0.818, 2); expect(escalaMenus(915, 412)).toBeCloseTo(0.936, 2); expect(escalaMenus(768, 432)).toBeCloseTo(0.893, 2); expect(escalaMenus(568, 280)).toBe(0.7); expect(escalaMenus(1280, 800)).toBe(1); expect(escalaMenus(412, 915)).toBe(1);
  });
  it("la app de Android va a pantalla completa y no aplica la letra del sistema", () => {
    const j = readFileSync("tools/android/MainActivity.java", "utf8"); expect(j).toContain("setTextZoom(100)"); expect(j).toContain("IMMERSIVE_STICKY");
  });
});
