import { describe, expect, it } from "vitest";
import { CintaMoldes, LINGOTES, RADIO } from "../src/game/lugar/cadena";
import type { Cadena } from "../src/data/niveles/tipos";
const uno: Cadena = { id: "a", zona: "z", x0: 10, x1: 50, z0: 0, z1: 5, y: 4, hacia: "e", v: 1.5, patron: "CCCfff" };
const anda = (k: CintaMoldes, s: number, m: string[] = []) => { const r: string[] = []; for (let t = 0; t < s; t += 1 / 60) { const q = k.tick(1 / 60, (x) => m.includes(x)); if (q) r.push(q); } return r; };
describe("cadenas de moldes", () => {
  it("lleva a quien la pisa y solo a su altura", () => { const k = new CintaMoldes(uno); anda(k, 3); expect(k.arrastra(30, 4, 2)![0]).toBeCloseTo(1.5); expect(k.arrastra(30, 5, 2)).not.toBeNull(); expect(k.arrastra(30, 1, 2)).toBeNull(); expect(k.arrastra(30, 4, 9)).toBeNull(); });
  it("el molde que se pisa avanza con quien va encima: no cambia bajo los pies", () => { const k = new CintaMoldes(uno); anda(k, 3); let x = 15; const i = k.molde(x, 4, 2); for (let t = 0; t < 600; t++) { k.tick(1 / 60, () => false); x += k.v / 60; expect(k.molde(x, 4, 2)).toBe(i); } });
  it("el caldo quema al principio, los vacíos nunca, y al final ya se ha enfriado", () => {
    const k = new CintaMoldes(uno); let q = 0, libre = 0; for (let t = 0; t < 1200; t++) { k.tick(1 / 60, () => false); const i = k.molde(15, 4, 2); if (k.quema(15, 4, 2)) { q++; expect(k.lleva(i)).toBe("C"); } else libre++; expect(k.quema(48, 4, 2)).toBe(false); } expect(q / (q + libre)).toBeGreaterThan(0.35); expect(q / (q + libre)).toBeLessThan(0.65);
  });
  it("da la vuelta entera: arriba, por la punta y de vuelta boca abajo", () => { const k = new CintaMoldes(uno), y = Array.from({ length: k.n }, (_, i) => k.sitio(i).y); expect(Math.max(...y)).toBe(0); expect(Math.min(...y)).toBeCloseTo(-2 * RADIO); expect(k.n * k.paso).toBeCloseTo(k.total); });
  it("la parada avisa antes de arrancar, y lo que tenía encima se enfría", () => {
    const k = new CintaMoldes({ ...uno, con: "corriente", antes: "C", patron: "lfff" }); expect(anda(k, 5)).toEqual([]); expect(k.v).toBe(0); expect(k.quema(30, 4, 2)).toBe(true); expect(k.bloques()).toHaveLength(0);
    expect(anda(k, 2, ["corriente"])).toEqual(["aviso"]); expect(k.v).toBe(0); expect(anda(k, 3, ["corriente"])).toEqual(["arranca"]); expect(k.quema(30, 4, 2)).toBe(false); expect(k.bloques().length).toBeGreaterThan(2); expect(LINGOTES.h).toBeGreaterThan(0.9);
  });
});
