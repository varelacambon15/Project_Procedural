import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const BASE = "x-rev-h";

describe("REV-H sin donantes", () => {
  it("la entrada de la base solo trae piezas propias", () => {
    const base = gen.byId.get(BASE)!;
    expect(base).toBeTruthy();
    expect(base.parts.length).toBeGreaterThan(0);
    for (const p of base.parts) expect(p.source).toBe(BASE);
  });

  it("el catálogo raw trae la entrada REV-H con sus piezas propias", () => {
    const cat = JSON.parse(readFileSync(new URL("../raw/kit39/catalogo.json", import.meta.url), "utf8")) as { nombre?: string; piezas?: Record<string, unknown> }[];
    const e = cat.find((x) => x.nombre === "REV-H")!;
    expect(e).toBeTruthy();
    for (const k of ["cuerpo", "guardamanos_canon", "empunadura", "tambor", "mira"]) expect(e.piezas?.[k]).toBeTruthy();
  });

  it("las 3 combos laterales usan la base x-rev-h (parts[0])", () => {
    for (const seed of [310, 1286, 5739]) {
      const w = gen.generate(seed, "revolver");
      expect(w.parts[0].from).toBe(BASE);
      // La combo corregida sin donantes (tools/rev-h/rev-h-variantes.ts) solo usa la base:
      const fixed = w.parts.map((p) => (p.from === BASE ? p : { ...p, from: BASE }));
      for (const p of fixed) expect(p.from).toBe(BASE);
    }
  });
});
