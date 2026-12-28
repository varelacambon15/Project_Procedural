import { describe, expect, it } from "vitest";
import { E2N6 } from "../src/data/niveles/e2n6";
import { Labor } from "../src/game/lugar/torno";

const DT = 0.1, corre = (l: Labor, s: number, m: Set<string>) => { const r: string[] = []; for (let i = 0; i < Math.round(s / DT); i++) for (const e of l.tick(DT, (q) => m.has(q)).al) r.push(e.hacer === "encuentro" || e.hacer === "paso" || e.hacer === "marca" ? e.id : e.hacer); return r; };
describe("torno del taller", () => {
  const d = E2N6.tornos![0];
  it("labra en el orden en que se le mete y el asalto llega con la última, sea cual sea", () => {
    for (const orden of [[0, 1, 2], [2, 0, 1], [1, 2, 0]]) {
      const l = new Labor(d), m = new Set<string>(); expect(l.anda).toBe(false); const pasa: string[] = [];
      for (const k of orden) { m.add(d.trabajos[k]); pasa.push(...corre(l, 1, m)); expect(l.cola).toContain(k); }
      expect(l.cola).toEqual(orden); pasa.push(...corre(l, d.dura * 2 - 1, m)); expect(l.ultima).toBe(true); expect(pasa).toContain("ruido"); expect(pasa).toContain("asalto"); expect(pasa).not.toContain("torneado");
      pasa.push(...corre(l, d.ultima + 1, m)); expect(l.anda).toBe(false); expect(pasa.filter((q) => q === "torneado").length).toBe(1); expect(pasa.indexOf("ruido")).toBeLessThan(pasa.indexOf("asalto"));
    }
  });
});
