import { describe, expect, it } from "vitest";
import { huecoLuz } from "../src/weapons/assembler";
const perfil = (T: [number, number][]) => { const P: [number, number][] = []; let x = 0.1; for (const [largo, y] of T) for (let k = 0; k < Math.round(largo / 0.005); k++) { P.push([x, y]); x -= 0.005; } return P; };
describe("hueco de la luz en las pistolas", () => {
  it("raíl y guardamonte: se cuelga del raíl", () => { const q = huecoLuz(perfil([[0.04, 0], [0.05, -0.025], [0.04, -0.09]]))!; expect(q[2]).toBe(0); expect(q[1]).toBeCloseTo(0.1); expect(q[0]).toBeGreaterThan(0.06); });
  it("con la corredera volando por delante, no se cuelga de ella", () => expect(huecoLuz(perfil([[0.03, 0.02], [0.04, 0], [0.05, -0.02], [0.04, -0.09]]))![2]).toBe(0));
  it("sin sitio delante del guardamonte no hay hueco", () => expect(huecoLuz(perfil([[0.01, 0], [0.05, -0.025], [0.04, -0.09]]))).toBeNull());
});
