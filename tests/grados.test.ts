// Los cuatro grados de los soldados: nombre, que cada uno sea más fuerte que el anterior y cuándo empiezan a salir.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import { kindName, KINDS } from "../src/game/dummies";
import { CON_GRADO, GRADOS, granadero, parteGrados, RepartoGrados, type Grado } from "../src/game/grados";
import { setLang } from "../src/i18n";

const G = [1, 2, 3, 4] as Grado[];
describe("grados de los soldados", () => {
  it("nombres: el base se mantiene y los otros tres llevan su grado, en los dos idiomas", () => {
    setLang("es"); expect(G.map((g) => kindName("cyberpistol", g))).toEqual(["Cibersoldado", "Cibersoldado avanzado", "Cibersoldado de élite", "Cibersoldado campeón"]);
    expect(kindName("cyberelite")).toBe("Cibercomando");
    setLang("en"); expect(new Set(G.map((g) => kindName("cyberpistol", g))).size).toBe(4); expect(kindName("cyberelite")).toBe("Cyber commando");
  });
  it("cada grado es más fuerte que el anterior en todo", () => {
    for (let i = 1; i < 4; i++) { const a = GRADOS[G[i - 1]], b = GRADOS[G[i]]; expect(b.vida).toBeGreaterThan(a.vida); expect(b.dano).toBeGreaterThan(a.dano); expect(b.dispersion).toBeLessThan(a.dispersion); expect(b.espera).toBeLessThan(a.espera); expect(b.velocidad).toBeGreaterThan(a.velocidad); }
  });
  it("los tipos con grado existen; recluta, androide y mandos no lo tienen", () => {
    for (const k of CON_GRADO) expect(KINDS[k], k).toBeTruthy();
    for (const k of ["cyberrecruit", "cyberlight", "cyberelite", "cybercaptain"]) expect(CON_GRADO.has(k)).toBe(false);
    expect(granadero("cyberpistol", 2)).toBe(false); expect(granadero("cyberpistol", 3)).toBe(true); expect(granadero("cyberblade", 4)).toBe(false);
  });
  it("reparto: al principio solo el base; al final hay de los cuatro y el base sigue siendo el más común", () => {
    const cuenta = (k: number) => { const r = new RepartoGrados(), n = [0, 0, 0, 0]; for (let i = 0; i < 400; i++) n[r.toca("cyberrifle", k) - 1]++; return n; };
    expect(cuenta(0)).toEqual([400, 0, 0, 0]);
    const f = cuenta(1), p = parteGrados(1); expect(p.reduce((a, b) => a + b)).toBeCloseTo(1); f.forEach((x, i) => expect(Math.abs(x / 400 - p[i])).toBeLessThan(0.02));
    expect(f[0]).toBeGreaterThan(f[1]); expect(f[1]).toBeGreaterThan(f[2]); expect(f[2]).toBeGreaterThan(f[3]);
    expect(new RepartoGrados().toca("cyberelite", 1)).toBe(1);
  });
});
