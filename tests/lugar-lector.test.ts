// Brazo que lee los pasillos (etapa 3, nivel 6): la cuenta, sin pintar nada.
import { describe, expect, it } from "vitest";
import { LECTOR, Lectura } from "../src/game/lugar/lector";
const corre = (k: Lectura, s: number, yo: () => number | null, otro: number | null = null, apaga = false) => { const out: string[] = []; for (let i = 0; i < s * 60; i++) { const r = k.tick(1 / 60, yo(), otro, apaga); if (r) out.push(r); } return out; };
describe("brazo lector", () => {
  it("va y viene sin salirse del pasillo", () => { const k = new Lectura(20, 4); let max = 0; for (let i = 0; i < 1200; i++) { k.tick(1 / 60, null, null); max = Math.max(max, k.s); expect(k.s).toBeGreaterThanOrEqual(0); expect(k.s).toBeLessThanOrEqual(20); } expect(max).toBe(20); });
  it("lee a quien se queda, y no antes de su tiempo", () => { const k = new Lectura(20, 4); let t = 0, en = 0; for (; t < 600 && k.fase !== "alarma"; t++) { k.tick(1 / 60, 10, null); if (k.fase === "te" && !en) en = t; } expect((t - en) / 60).toBeGreaterThan(LECTOR.te - 0.05); expect(k.fase).toBe("alarma"); });
  it("corriendo por el pasillo no se escapa; metiéndose en un nicho, sí", () => { const huye = (nicho: boolean) => { const k = new Lectura(40, 4); let x = 6; return corre(k, 4, () => { if (k.fase === "te") x += 6 / 60; return nicho && x > 9 ? null : x; }); }; expect(huye(false)).toContain("leido"); expect(huye(true)).toEqual(["te lee", "escapa"]); });
  it("con otro cuerpo delante pierde el tiempo con él y a ti no te lee", () => { const k = new Lectura(20, 4); expect(corre(k, 4, () => 10.2, 10)).toEqual(["otro"]); });
  it("sin cintas se para", () => { const k = new Lectura(20, 4); expect(corre(k, 5, () => 10, null, true)).toEqual([]); expect(k.fase).toBe("apagado"); });
});
