import { describe, expect, it } from "vitest";
import { nivelDe } from "../src/data/niveles";
import { deslumbra, Turnos, type FaseHorno } from "../src/game/lugar/hornos";

const h = nivelDe("e2-l2")!.hornos!, DT = 1 / 60, [AVISO, FUNDE, CALMA] = h.ritmo;
const corre = (k: Turnos, m: Set<string>, s: number) => { const f: [FaseHorno, number][] = []; for (let t = 0; t < s; t += DT) { const p = k.tick(DT, (q) => m.has(q)); if (p) f.push([p, k.i]); } return f; };

describe("hornos por turnos", () => {
  it("uno detrás de otro, y siempre avisando antes", () => {
    const f = corre(new Turnos(h), new Set(), (AVISO + FUNDE + CALMA) * 3 + 0.5); expect(f.map(([p]) => p)).toEqual(["aviso", "funde", "calma", "aviso", "funde", "calma", "aviso", "funde", "calma"].slice(0, f.length)); expect(f.filter(([p]) => p === "funde").map(([, i]) => i)).toEqual([0, 1, 2]);
  });
  it("el parado se salta, se corta en el acto si estaba fundiendo, y con los tres parados no vuelve a haber turno", () => {
    const k = new Turnos(h), m = new Set<string>(); corre(k, m, CALMA + AVISO + 3); expect([k.fase, k.i]).toEqual(["funde", 0]); m.add("para1"); k.tick(DT, (q) => m.has(q)); expect(k.fase).toBe("calma");
    expect(corre(k, m, (AVISO + FUNDE + CALMA) * 3).filter(([p]) => p === "funde").map(([, i]) => i)).not.toContain(0); m.add("para2"); m.add("para3"); corre(k, m, 5); expect(k.k).toBe(0); expect(corre(k, m, 60)).toEqual([]);
  });
  it("ciega a quien lo mira, no a quien le da la espalda ni de muy lejos", () => {
    const q = h.lista[1], x = q.x, z = q.z + 12; expect(deslumbra(q, 1, x, z, 0, -1)).toBeGreaterThan(0.9); expect(deslumbra(q, 1, x, z, 0, 1)).toBe(0); expect(deslumbra(q, 1, x, z, 1, 0)).toBe(0); expect(deslumbra(q, 0, x, z, 0, -1)).toBe(0); expect(deslumbra(q, 1, x, z + 30, 0, -1)).toBe(0);
  });
});
