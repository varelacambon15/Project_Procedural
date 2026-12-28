// Franjas tachadas (etapa 3, nivel 8): por dónde van y qué tapan, sin pintar nada.
import { describe, expect, it } from "vitest";
import { corta, Paso } from "../src/game/lugar/franja";
import { E3N8 } from "../src/data/niveles/e3n8";
const r = { x0: 0, x1: 4, z0: 0, z1: 4 };
describe("franjas tachadas", () => {
  it("tapan de dentro a fuera y de lado a lado, pero no entre dos de dentro", () => { expect(corta(r, 2, 2, 10, 2)).toBe(true); expect(corta(r, 10, 2, 2, 2)).toBe(true); expect(corta(r, -3, 2, 8, 2)).toBe(true); expect(corta(r, 1, 1, 3, 3)).toBe(false); expect(corta(r, -3, 6, 8, 6)).toBe(false); expect(corta(r, -3, 2, -1, 2)).toBe(false); });
  it("van de una punta a otra, paran y vuelven", () => { const k = new Paso({ id: "a", zona: "x", w: 2, d: 2, alto: 3, de: [0, 0], a: [10, 0], v: 2, para: 1 }), x = (t: number) => { k.t = t; const q = k.rect(); return (q.x0 + q.x1) / 2; }; expect(x(0)).toBe(0); expect(x(2.5)).toBe(5); expect(x(5.5)).toBe(10); expect(x(8.5)).toBe(5); expect(x(11.5)).toBe(0); expect(x(14.5)).toBe(5); });
  it("ninguna se sale de su sala y la última encoge sin desaparecer", () => { for (const f of E3N8.franjas!) { const k = new Paso(f); for (let i = 0; i < 1200; i++) { k.tick(1 / 20, true); const q = k.rect(); expect(q.x0).toBeGreaterThanOrEqual(8); expect(q.x1).toBeLessThanOrEqual(44); expect(q.x1 - q.x0).toBeGreaterThanOrEqual(4); } } });
});
