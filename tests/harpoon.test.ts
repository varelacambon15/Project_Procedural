// Encargo cañones: lanza arpones completo (arma por código, un tiro, cerrojo y una sola pieza por cargador).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator, TYPE_INFO } from "../src/weapons/generator";
import { LONG_ARCHES } from "../src/weapons/longgen";
import type { Manifest } from "../src/weapons/types";

const manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest;
const gen = new WeaponGenerator(manifest);

describe("lanza arpones", () => {
  it("está dado de alta como tipo propio y sale por código", () => {
    expect(TYPE_INFO.harpoon.base.cargador).toBe(1);
    expect(TYPE_INFO.harpoon.archetypes[0].mode).toBe("bolt");
    expect(LONG_ARCHES.find((a) => a.family === "harpoon")?.id).toBe("spear");
    const w = gen.generate(424242, "harpoon");
    expect(w.type).toBe("harpoon");
    expect(w.layout).toBe("proc-long");
    expect(w.fireMode).toBe("bolt");
    expect(w.stats.cargador).toBe(1);
    expect(w.parts[0].from).toMatch(/^pl-spear-/);
  });

  it("se puede generar varias veces con eras distintas y no lleva piezas de boca", () => {
    const eras = new Set<string>();
    for (let s = 0; s < 200; s++) {
      const w = gen.generate(s * 9151 + 3, "harpoon");
      expect(w.type).toBe("harpoon");
      expect(w.layout).toBe("proc-long");
      eras.add(w.era ?? "");
      expect(gen.muzzleOptions(w)).toEqual([]);
    }
    expect(eras.size).toBeGreaterThan(1);
  });
});