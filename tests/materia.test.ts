import { expect, it } from "vitest";
import { RECETA, pinta } from "../src/game/materia";
const azar = () => { let s = 5; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32); };
it("los materiales suenan limpios: sin saltos raros, cortos y sin saturar", () => {
  for (const k of Object.keys(RECETA) as (keyof typeof RECETA)[]) { const d = pinta(RECETA[k], 48000, azar()); let p = 0; for (const v of d) { expect(Number.isFinite(v)).toBe(true); p = Math.max(p, Math.abs(v)); } expect(p, k).toBeGreaterThan(0.1); expect(p, k).toBeLessThanOrEqual(1); expect(d.length / 48000, k).toBeLessThan(k.startsWith("botin") ? 5 : 3); expect(Math.abs(d[d.length - 1]), k).toBeLessThan(0.02); }
});
