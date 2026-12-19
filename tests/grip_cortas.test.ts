import { describe, it, expect } from "vitest";
import { firstGripSection, normSupport } from "../src/game/gun";

// (fp-cortas) Revólveres rsuper/rmagnum/rheavy: la malla de empuñadura más cercana al ancla era un remate pequeño cuya
// rodaja salía vacía; sin sección, la mano del gatillo cogía la sección del apoyo y envolvía el arma por encima.
describe("firstGripSection: sección de empuñadura por mallas candidatas", () => {
  it("si la malla más cercana no da sección, usa la siguiente", () => {
    const tried: string[] = [];
    const r = firstGripSection([{ id: "cuerpo", d: 0.009 }, { id: "remate", d: 0.0046 }], (c) => { tried.push(c.id); return c.id === "cuerpo" ? "ok" : null; });
    expect(r).toBe("ok");
    expect(tried).toEqual(["remate", "cuerpo"]);
  });
  it("si la más cercana mide, no prueba las demás (las armas que ya iban bien no cambian)", () => {
    const tried: string[] = [];
    expect(firstGripSection([{ id: "a", d: 0.001 }, { id: "b", d: 0.002 }], (c) => { tried.push(c.id); return c.id; })).toBe("a");
    expect(tried).toEqual(["a"]);
  });
  it("no prueba mallas a más de 2 cm por encima de la más cercana", () => {
    expect(firstGripSection([{ id: "a", d: 0.001 }, { id: "lejos", d: 0.05 }], (c) => (c.id === "lejos" ? "x" : null))).toBeNull();
    expect(firstGripSection([], () => "x")).toBeNull();
  });
});

describe("normSupport: perfil de apoyo efectivo (P6)", () => {
  it("pistola o revólver con perfil «mag»: las dos manos juntas («grip»)", () => {
    expect(normSupport("mag", true, false)).toBe("grip");
  });
  it("armas largas conservan el cargador y la empuñadura vertical alcanzable", () => {
    expect(normSupport("mag", false, false)).toBe("mag");
    expect(normSupport("vgrip", false, false)).toBe("vgrip");
    expect(normSupport("vgrip", false, true)).toBe("front");
    expect(normSupport("front", true, false)).toBe("front");
  });
});
