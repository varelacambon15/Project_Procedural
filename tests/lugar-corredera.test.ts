import { describe, expect, it } from "vitest";
import { nivelDe } from "../src/data/niveles";
import type { Corredizo } from "../src/data/niveles/tipos";
import { Corre } from "../src/game/lugar/corredera";

const DT = 1 / 60, c: Corredizo = { id: "c", zona: "z", piezas: [], w: 2, h: 2.8, d: 6, v: 1.5, aplasta: true, sitios: [{ en: [5, 0, 5] }, { con: "a", en: [8, 0, 5] }, { con: "b", en: [5, 0, 5] }] };
const corre = (k: Corre, m: Set<string>, s: number, traba = false) => { const f: string[] = []; for (let t = 0; t < s; t += DT) { const e = k.tick(DT, (q) => m.has(q), traba); if (e) f.push(e); } return f; };

describe("muebles sobre raíles", () => {
  it("avisa, corre hasta su sitio justo y se para", () => { const k = new Corre(c), m = new Set<string>(); expect(corre(k, m, 2)).toEqual([]); m.add("a"); expect(corre(k, m, 5)).toEqual(["aviso", "va", "quieta"]); expect(k.p).toEqual([8, 0, 5]); });
  it("si pilla a quien juega se para, y sigue cuando sale", () => { const k = new Corre(c), m = new Set(["a"]); corre(k, m, 1.6); const x = k.p[0]; expect(x).toBeGreaterThan(5.2); corre(k, m, 2, true); expect(k.p[0]).toBeCloseTo(x, 5); corre(k, m, 5); expect(k.p[0]).toBe(8); });
  it("a medio camino da la vuelta si se le manda", () => { const k = new Corre(c), m = new Set(["a"]); corre(k, m, 1.8); m.add("b"); expect(corre(k, m, 5)).toEqual(["quieta"]); expect(k.p[0]).toBe(5); });
  it("cierra el suelo que ocupa y no lo de encima", () => { const k = new Corre(c); expect(k.cierra(5.5, 0, 6)).toBe(true); expect(k.cierra(7, 0, 5)).toBe(false); expect(k.cierra(5, 2.8, 5)).toBe(false); });
  it("3-2: cada cajón sale de su cuerpo hacia la calle, y los de subir quedan a un salto uno de otro", () => {
    const l = nivelDe("e3-l2")!.corredizos!; for (const q of l) { const [a, b] = q.sitios.map((s) => s.en); expect(Math.abs(a[0] - b[0])).toBeGreaterThan(0.7); expect(a[2]).toBe(b[2]); }
    const y = ["esc1", "esc2", "esc3"].map((id) => { const q = l.find((c) => c.sitios[1].con === id)!; return [q.sitios[1].en[1] + q.h - 8.4, q.sitios[1].en[2]]; }); expect(y[0][0]).toBeLessThan(0.78); for (let i = 1; i < 3; i++) { expect(y[i][0] - y[i - 1][0]).toBeLessThan(0.78); expect(Math.abs(y[i][1] - y[i - 1][1])).toBeLessThan(1.4); } expect(2.6 - y[2][0]).toBeLessThan(0.78);
  });
});
