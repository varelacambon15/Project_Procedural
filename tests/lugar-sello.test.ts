// Sellos (etapa 3, nivel 9): la cuenta atrás, y que en cada ala haya algo que devolver.
import { describe, expect, it } from "vitest";
import { Cuenta } from "../src/game/lugar/sello";
import { E3N9 } from "../src/data/niveles/e3n9";
describe("sellos", () => {
  it("avisa, cuenta los últimos segundos y restaura cada tantos", () => { const k = new Cuenta(20), f: string[] = []; for (let i = 0; i < 60 * 41; i++) { const r = k.tick(1 / 60, true); if (r) f.push(r); } expect(f.filter((q) => q === "restaura")).toHaveLength(2); expect(f.filter((q) => q === "avisa")).toHaveLength(2); expect(f.filter((q) => q === "tic").length).toBeGreaterThanOrEqual(6); });
  it("sin nadie cerca no corre, y al llegar nunca suena de golpe", () => { const k = new Cuenta(20, 1); for (let i = 0; i < 600; i++) expect(k.tick(1 / 60, false)).toBeNull(); let t = 0; while (k.tick(1 / 60, true) !== "restaura" && t < 3000) t++; expect(t / 60).toBeGreaterThan(5); });
  it("cada uno devuelve a gente de su propia sala", () => { for (const l of E3N9.sellos!) for (const id of l.encuentros) expect(E3N9.encuentros.find((e) => e.id === id)?.zona).toBe(l.zona); });
});
