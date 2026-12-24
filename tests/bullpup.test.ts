import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { WeaponGenerator } from "../src/weapons/generator";
import { claseDe, esBullpup } from "../src/weapons/clase";
import { className } from "../src/weapons/labels";
import { accessory } from "../src/weapons/accessories";
import type { BullpupClase, Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync("assets/weapons/manifest.json", "utf8")) as Manifest);
const CLASES: BullpupClase[] = ["smg", "rifle", "shotgun", "sniper"];
const lote = (n: number, f: (s: number) => WeaponSpec) => Array.from({ length: n }, (_, i) => f(i + 1));

describe("bullpup: disposición, no categoría", () => {
  it("hay subfusiles, fusiles, escopetas y armas de precisión bullpup, y se nombran por su clase", () => {
    for (const c of CLASES) for (const w of lote(12, (s) => gen.generate(s, "bullpup", "comun", c))) {
      expect(w.type).toBe("bullpup"); expect(claseDe(w)).toBe(c); expect(esBullpup(w)).toBe(true); expect(className(w)).toMatch(/bullpup/i);
      expect(w.fireMode === "pump" || w.fireMode === "bolt", `${w.name}: se recarga con cargador`).toBe(false);
    }
  });
  it("cada clase conserva su carácter en las estadísticas", () => {
    const media = (c: BullpupClase, k: "dano" | "cadencia" | "alcance") => lote(20, (s) => gen.generate(s, "bullpup", "comun", c)).reduce((a, w) => a + w.stats[k], 0) / 20;
    expect(media("smg", "cadencia")).toBeGreaterThan(media("rifle", "cadencia"));
    expect(media("sniper", "dano")).toBeGreaterThan(media("rifle", "dano") * 2.5);
    expect(media("shotgun", "alcance")).toBeLessThan(media("smg", "alcance"));
  });
  it("salen al azar de las cuatro clases y nunca aparece «bullpup» como categoría", () => {
    const v = new Set<string>(); for (let s = 1; s <= 300; s++) { const w = gen.generate(s); if (w.type === "bullpup") v.add(claseDe(w)); expect(claseDe(w)).not.toBe("bullpup"); }
    expect([...v].sort()).toEqual([...CLASES].sort());
  });
  it("los accesorios de boca son los de su clase", () => {
    for (const c of ["smg", "shotgun", "sniper"] as const) for (const w of lote(8, (s) => gen.generate(s, "bullpup", "rara", c))) for (const id of gen.muzzleOptions(w)) { const a = accessory(id); if (a?.for) expect(a.for, `${w.name} ${id}`).toContain(c); }
  });
  it("un guardado antiguo sin clase sigue siendo un fusil", () => { const w = gen.generate(3, "bullpup", "comun", "rifle"); delete w.clase; expect(claseDe(w)).toBe("rifle"); });
});
