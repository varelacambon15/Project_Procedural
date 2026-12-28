// Cargas colgadas (etapa 3, nivel 7): la cuenta, y que lo que se suelta en el pozo caiga donde dice.
import { describe, expect, it } from "vitest";
import { batacazo, Plomo } from "../src/game/lugar/caida";
import { E3N7 } from "../src/data/niveles/e3n7";
describe("cargas colgadas", () => {
  it("no cae sola; suelta, llega al suelo y se queda", () => { const k = new Plomo(20, 0); for (let i = 0; i < 300; i++) expect(k.tick(1 / 60, false)).toBeNull(); const f: string[] = []; for (let i = 0; i < 300; i++) { const r = k.tick(1 / 60, true); if (r) f.push(r); } expect(f).toEqual(["suelta", "golpe"]); expect(k.y).toBe(0); });
  it("bajar una planta no duele, y tirarse del todo casi mata", () => { expect(batacazo(4.2)).toBe(0); expect(batacazo(8.4)).toBeGreaterThan(0); expect(batacazo(16.8)).toBeGreaterThan(60); });
  it("ninguna atraviesa un puente al caer, y siempre quedan coberturas abajo", () => { const l = E3N7.caidas!; expect(l.filter((c) => c.suelo === 0).length).toBeGreaterThanOrEqual(4); for (const c of l) for (const p of E3N7.pasarelas) if (c.x > p.x0 && c.x < p.x1 && c.z > p.z0 && c.z < p.z1) expect(p.y <= c.suelo || p.y > c.y, `${c.id} con la de ${p.y}`).toBe(true); });
});
