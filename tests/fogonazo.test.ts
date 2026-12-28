import { describe, expect, it } from "vitest";
import { Fogonazo, FOGONAZO, MOTAS, brillo, fuerza } from "../src/game/fogonazo";
describe("fogonazo de boca", () => {
  it("sale en cada disparo, también en ráfaga, y se apaga solo", () => { const f = new Fogonazo(); for (let i = 0; i < 12; i++) { f.dispara("normal", 0.04, 1, false); expect(f.activo).toBe(true); for (let k = 0; k < 6; k++) f.update(1 / 60); expect(f.activo).toBe(false); } });
  it("se ve al menos dos fotogramas a 60", () => { const f = new Fogonazo(); f.dispara("normal", 0.04, 1, true); f.update(1 / 60); expect(f.activo).toBe(true); });
  it("con «Reducir destellos» sigue saliendo, más pequeño, más tenue y siempre igual", () => { const a = fuerza(true, "normal"), b = fuerza(false, "normal"); expect(a.k).toBeGreaterThan(0.2); expect(a.k).toBeLessThan(b.k / 2); expect(a.s).toBeLessThan(b.s); const tam = (n: number) => { const f = new Fogonazo(); f.dispara("normal", 0.04, 1, true, () => n); return f.group.children[0].children[0].scale.x; }; expect(tam(0.1)).toBe(tam(0.9)); });
  it("silenciada, casi nada; escopeta, la mayor", () => { expect(FOGONAZO.suppressed.r).toBeLessThan(FOGONAZO.normal.r / 3); expect(FOGONAZO.shotgun.r).toBeGreaterThan(FOGONAZO.normal.r); expect(brillo(0, 0.05)).toBe(1); expect(brillo(0.05, 0.05)).toBe(0); });
  it("las chispas y el humo no pasan del tope y se acaban", () => { const f = new Fogonazo(); for (let i = 0; i < 60; i++) { f.dispara("shotgun", 0.06, 1.3, false); f.update(1 / 60); expect(f.vivas).toBeLessThanOrEqual(MOTAS); } for (let i = 0; i < 120; i++) f.update(1 / 60); expect(f.vivas).toBe(0); });
});
