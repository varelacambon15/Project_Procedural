// Proyectores (etapa 3, nivel 5): qué suelos ponen y cuándo se cierran, sin pintar nada.
import { describe, expect, it } from "vitest";
import { apagado, suelosProyectados } from "../src/game/lugar/proyeccion";
import { E3N5 } from "../src/data/niveles/e3n5";
const l = E3N5.proyecciones!, B = 8.4;
describe("lo que enseña un proyector", () => {
  it("el puente cubre los 8 m del hundimiento sin huecos", () => { const s = l[0].suelos.slice().sort((a, b) => a.z0 - b.z0); expect(s[0].z0).toBe(38); expect(s[s.length - 1].z1).toBe(46); for (let i = 1; i < s.length; i++) expect(s[i].z0).toBe(s[i - 1].z1); expect(s.every((q) => q.y === B)).toBe(true); });
  it("la escalera sube de peldaño en peldaño hasta el altillo", () => { const y = [B, ...l[1].suelos.map((q) => q.y)]; for (let i = 1; i < y.length; i++) { expect(y[i] - y[i - 1]).toBeGreaterThan(0); expect(y[i] - y[i - 1]).toBeLessThan(0.42); } expect(y[y.length - 1]).toBeCloseTo(B + 2.6, 5); });
  it("apagado, por ahí no se pasa; encendido, sí", () => { expect(suelosProyectados(E3N5)).toHaveLength(11); expect(apagado(l, () => false, 24, B, 41)).toBe(true); expect(apagado(l, (m) => m === "p1", 24, B, 41)).toBe(false); expect(apagado(l, (m) => m === "p1", 24, 4.2, 41)).toBe(false); });
});
