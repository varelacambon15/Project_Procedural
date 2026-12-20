// E05 (19/12): habilidad «perdigonada» — revólveres morados (épica) o legendarios que disparan como una escopeta:
// 6 perdigones en cono de ~6°, daño total ×1,1 repartido entre todos. Revise antes: ya existían `doble` (×2 proyectiles,
// misma familia «proj», no se combinan) y la receta de proyectiles «rc-l-hailstorm» (legendaria de otra arma).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { EffectRunner, EFFECTS_B, PERDIGONADA_ID, effectDef, hipSpread, legalWith } from "../src/weapons/effects";
import { damageText } from "../src/weapons/labels";
import { hasKey } from "../src/i18n";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const def = effectDef(PERDIGONADA_ID)!;
const fx = (w: WeaponSpec) => new EffectRunner<string, number>({ ...w, stats: { dano: 100, cadencia: 120, precision: 60, alcance: 30, manejo: 60, cargador: 6 }, effects: [{ id: PERDIGONADA_ID, tier: "B", family: def.family, icon: "", color: "" }] } as unknown as WeaponSpec);
const shot = (r: EffectRunner<string, number>) => r.shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1 });

describe("perdigonada (E05)", () => {
  it("es un efecto mayor, solo de revólver, de rareza épica o superior, con coste en la banda B y textos en ambos idiomas", () => {
    expect(def.tier).toBe("B"); expect(def.only).toEqual(["revolver"]); expect(def.minRarity).toBe("epica");
    expect(def.cost).toBeGreaterThanOrEqual(12); expect(def.cost).toBeLessThanOrEqual(20);
    expect(def.icon.length).toBeGreaterThan(0);
    for (const lang of ["en", "es"] as const) { expect(hasKey(lang, `fx.${PERDIGONADA_ID}`)).toBe(true); expect(hasKey(lang, `fx.${PERDIGONADA_ID}.d`)).toBe(true); }
  });
  it("no se combina con otra arma ni con rarezas bajas, ni con «doble» (misma familia de proyectiles)", () => {
    expect(legalWith([], def, "revolver", "epica")).toBe(true);
    expect(legalWith([], def, "revolver", "legendaria")).toBe(true);
    for (const r of ["comun", "poco", "rara"]) expect(legalWith([], def, "revolver", r), r).toBe(false);
    for (const t of ["pistol", "shotgun", "rifle", "smg", "sniper"]) expect(legalWith([], def, t, "legendaria"), t).toBe(false);
    expect(legalWith([{ id: "doble" }], def, "revolver", "epica")).toBe(false);
  });
  it("el generador la reparte solo por revólveres morados o legendarios", () => {
    let moradas = 0, con = 0;
    for (let s = 0; s < 250; s++) {
      const w = gen.generate(s * 11 + 3, "revolver", s % 4 === 0 ? "legendaria" : "epica"); moradas++;
      if (w.effects.some((e) => e.id === PERDIGONADA_ID)) con++;
    }
    // Sale con la misma suerte que cualquier otro efecto mayor (uno de los ~35 legales, sin peso extra)
    expect(EFFECTS_B.filter((d) => legalWith([], d, "revolver", "epica")).map((d) => d.id)).toContain(PERDIGONADA_ID);
    expect(EFFECTS_B.filter((d) => legalWith([], d, "revolver", "rara")).map((d) => d.id)).not.toContain(PERDIGONADA_ID);
    expect(con).toBeGreaterThan(0);
    for (let s = 0; s < 250; s++) for (const type of ["revolver", "pistol", "shotgun", "rifle"] as const)
      expect(gen.generate(s * 13 + 1, type, s % 2 ? "rara" : "comun").effects.some((e) => e.id === PERDIGONADA_ID), `${type} ${s}`).toBe(false);
  });
  it("cada disparo sale con 6 perdigones en cono de 6° y el daño total es ×1,1 (lo mismo por perdigón ×1,1 ÷ 6)", () => {
    const m = shot(fx(gen.generate(1, "revolver", "comun")));
    expect(m.pellets).toBe(6);
    expect(m.dmg * m.pellets).toBeCloseTo(1.1, 6);
    // gun.ts: dispersión = dispersión del arma × mods.spread → en cadera dan 6° exactos
    expect(hipSpread(60) * m.spread).toBeCloseTo(6, 6);
    const normal = new EffectRunner<string, number>({ effects: [] } as unknown as WeaponSpec).shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1 });
    expect(normal.pellets).toBe(1); expect(normal.dmg).toBe(1); expect(normal.spread).toBe(1);
  });
  it("la ficha muestra el daño de cada perdigón y cuántos salen", () => {
    const base = gen.generate(5, "revolver", "comun");
    const w = { ...base, effects: [{ id: PERDIGONADA_ID, tier: "B", family: def.family, icon: "", color: "" }] } as WeaponSpec;
    expect(damageText(w)).toBe(`${Math.round(w.stats.dano * 1.1 / 6)}<small> ×6</small>`);
    expect(damageText(base)).toBe(`${Math.round(base.stats.dano)}`);
  });
});
