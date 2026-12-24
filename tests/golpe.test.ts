// Golpe con el arma: recorrido por clase (golpe.ts). Las tiras de fotogramas se miran a mano; aquí, lo que no puede romperse.
import { describe, expect, it } from "vitest";
import { STRIKE, STRIKE_CD, strikeOf, strikePose } from "../src/game/golpe";

const TYPES = ["pistol", "revolver", "smg", "rifle", "shotgun", "sniper", "bullpup", "lmg"];
describe("golpe con el arma", () => {
  it("contacto antes de 0,2 s, vuelta corta, y el daño, el alcance y la espera de la patada", () => {
    for (const t of TYPES) { const s = strikeOf(t); expect(s.hit).toBeLessThanOrEqual(0.19); expect(s.dur).toBeLessThan(STRIKE_CD); expect(s.free).toBeGreaterThan(s.hit); }
    expect(STRIKE).toEqual({ reach: 2.5, dmg: 55, push: 2.4 }); expect(STRIKE_CD).toBe(0.85);
  });
  it("sale de la pose del arma y vuelve a ella sin saltos", () => {
    for (const t of TYPES) {
      const s = strikeOf(t), zero = [0, 0, 0, 0, 0, 0]; expect(strikePose(s, 0)).toEqual(zero); strikePose(s, s.dur).forEach((v) => expect(v).toBeCloseTo(0, 9));
      // Continua: con pasos diez veces más finos, el mayor avance baja unas diez veces (un salto no bajaría)
      const most = (hz: number) => { let p = strikePose(s, 0), m = 0; for (let k = 1; k <= hz * s.dur; k++) { const q = strikePose(s, k / hz); m = Math.max(m, Math.hypot(...q.map((v, i) => v - p[i]))); p = q; } return m; };
      expect(most(2400) / most(240)).toBeLessThan(0.15);
    }
  });
  it("en el contacto el arma va hacia delante y no baja de donde estaba", () => {
    for (const t of TYPES) { const s = strikeOf(t), p = strikePose(s, s.hit); expect(p[2]).toBeLessThan(-0.1); expect(p[1]).toBeGreaterThan(0); }
  });
});
