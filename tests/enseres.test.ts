import { describe, expect, it } from "vitest";
import { NIVELES } from "../src/data/niveles";
import { enser } from "../src/game/lugar/rotos";

describe.each(NIVELES.map((n) => [n.id, n] as const))("enseres que se rompen en %s", (_id, n) => {
  const l = n.muebles.filter((m) => enser(n, m));
  it("hay de sobra, y nunca lo que pone o quita el guion", () => { expect(l.length).toBeGreaterThan(8); expect(l.some((m) => m.con || m.hasta)).toBe(false); });
  it("lo que puede servir para subir a un conducto o a una pasarela aguanta", () => {
    const bocas = n.muebles.filter((m) => m.id === "boca"); expect(l.filter((m) => bocas.some((b) => Math.hypot(b.x - m.x, b.z - m.z) < 2.4))).toEqual([]);
  });
});
it("en conjunto se rompe buena parte del mobiliario", () => { const t = NIVELES.flatMap((n) => n.muebles.filter((m) => enser(n, m))).length; console.log("enseres", t, "de", NIVELES.reduce((s, n) => s + n.muebles.length, 0)); expect(t).toBeGreaterThan(200); });
