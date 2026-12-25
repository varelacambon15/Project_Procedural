// 25/12 · El HUD se atenúa solo y vuelve en cuanto cambia algo.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Calma, VISTA } from "../src/game/hudcalma";
const pasa = (c: Calma, firma: string, s: number, fijo = false) => { let r = false; for (let t = 0; t < s; t += 0.1) r = c.mira("vida", firma, 0.1, fijo); return r; };
describe("HUD que se aparta", () => {
  it("se atenúa a los pocos segundos sin cambios y vuelve entero al cambiar", () => { const c = new Calma(); expect(pasa(c, "100", VISTA.vida - 1)).toBe(false); expect(pasa(c, "100", 2)).toBe(true); expect(c.mira("vida", "82", 0.1)).toBe(false); });
  it("con la vida tocada no se atenúa nunca", () => { expect(pasa(new Calma(), "40", 30, true)).toBe(false); });
  it("al volver de un menú se ve entero, salvo la ayuda de teclas ya vista", () => { const c = new Calma(); pasa(c, "100", 10); for (let i = 0; i < 300; i++) c.mira("ayuda", "kbm", 0.1); c.despierta(); expect(c.mira("vida", "100", 0.1)).toBe(false); expect(c.mira("ayuda", "kbm", 0.1)).toBe(true); });
  it("la hoja del HUD va la última y no tiene bucles ni parpadeos", () => { const h = readFileSync("index.html", "utf8"), css = readFileSync("src/game/hud.css", "utf8"); expect(h.indexOf("hud.css")).toBeGreaterThan(h.indexOf("menus.css")); expect(css).not.toMatch(/animation|infinite/); });
});
