import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator, type BaseType } from "../src/weapons/generator";
import { MODULES, moduleReloadMult } from "../src/weapons/modules";
import { accZones, attach, canMount, detach, inBand, mountedAcc, newAcc } from "../src/weapons/accbank";
import { isLight } from "../src/weapons/lights";
import { EffectRunner } from "../src/weapons/effects";
import { SAVE_VERSION, SaveManager, type SaveData } from "../src/game/save";
import { MemoryStorage } from "../src/game/storage";
import { hasKey } from "../src/i18n";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const types: BaseType[] = [...gen.types, ...(gen.byType.has("launcher") ? ["launcher" as const] : [])];
const weapon = (type: BaseType, seed: number) => gen.generate(seed, type, "comun");
const noRail = (): WeaponSpec => {
  for (const type of types) for (let i = 0; i < 20; i++) {
    const w = weapon(type, 700 + i * 37);
    if (!w.tweaks.lightZone) return w;
  }
  throw new Error("No se encontró un arma sin raíl lateral");
};

describe("módulos internos", () => {
  it("todas las armas de cada tipo tienen ranura Módulo, tengan o no raíl lateral", () => {
    for (const type of types) for (let i = 0; i < 3; i++) {
      const w = weapon(type, 100 + i * 43);
      expect(accZones(gen, w)).toContain("light");
    }
  });

  it("una linterna sin raíl lateral no encaja y lo explica; un módulo interno sí, sin crear un raíl al desmontarlo", () => {
    const w = noRail();
    expect(canMount(gen, w, { kind: "light", id: "pa-light-long" })).toEqual({ ok: false, reason: "acc.noRail" });
    expect(isLight("mod-stabilizer")).toBe(false);
    attach(gen, w, newAcc("light", "mod-stabilizer", "comun"));
    expect(mountedAcc(w, "light")).toBe("mod-stabilizer");
    expect(detach(gen, w, "light")?.id).toBe("mod-stabilizer");
    expect(w.tweaks.lightZone).toBeFalsy();
    expect(canMount(gen, w, { kind: "light", id: "pa-light-long" })).toEqual({ ok: false, reason: "acc.noRail" });
  });

  it("cada módulo se puede montar en cualquier tipo y deja el arma dentro de su banda de poder", () => {
    for (const [ti, type] of types.entries()) {
      const w = gen.generate(1200 + ti * 59, type); // también rarezas con presupuesto y efectos
      for (const m of MODULES) {
        const c = structuredClone(w);
        expect(canMount(gen, c, { kind: "light", id: m.id })).toEqual({ ok: true });
        attach(gen, c, newAcc("light", m.id, "comun"));
        expect(mountedAcc(c, "light")).toBe(m.id);
        expect(inBand(gen, c)).toBe(true);
      }
    }
  });

  it("aplica sus deltas de estadísticas y de duración de recarga de forma determinista", () => {
    const base = weapon("rifle", 77);
    const changed = (id: string) => { const w = structuredClone(base); attach(gen, w, newAcc("light", id, "comun")); return w; };
    const ext = changed("mod-mag-ext"), fast = changed("mod-mag-fast"), stab = changed("mod-stabilizer"), range = changed("mod-rangefinder");
    expect(ext.stats.cargador).toBeGreaterThan(base.stats.cargador);
    expect(ext.stats.manejo).toBeLessThan(base.stats.manejo);
    expect(fast.stats.cargador).toBeLessThan(base.stats.cargador);
    expect(stab.stats.precision).toBeGreaterThan(base.stats.precision);
    expect(stab.stats.manejo).toBeLessThan(base.stats.manejo);
    expect(range.stats.alcance).toBeGreaterThan(base.stats.alcance);
    expect(range.stats.cadencia).toBeLessThan(base.stats.cadencia);
    const reload = (w: WeaponSpec) => new EffectRunner<string, number>(w).reloadMult();
    expect(reload(ext)).toBeCloseTo(reload(base) * moduleReloadMult("mod-mag-ext"));
    expect(reload(fast)).toBeCloseTo(reload(base) * moduleReloadMult("mod-mag-fast"));
    expect(moduleReloadMult(null)).toBe(1);
  });

  it("guardar y cargar conserva un módulo montado y otro en el banco sin cambiar el formato", async () => {
    const w = noRail(); attach(gen, w, newAcc("light", "mod-stabilizer", "comun"));
    const data: SaveData = {
      version: SAVE_VERSION, savedAt: "", name: "Módulos", playSeconds: 0, credits: 0,
      weapons: [{ spec: w, ammo: w.stats.cargador, area: "equip", index: 0 }], active: 0,
      bank: [newAcc("light", "mod-mag-fast", "rara")], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
    };
    const saves = new SaveManager(new MemoryStorage()); await saves.save("slot1", data);
    const r = await saves.load("slot1"); expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(r.data.weapons[0].spec.tweaks.light?.id).toBe("mod-stabilizer");
    expect(r.data.weapons[0].spec.tweaks.lightZone).toBeFalsy();
    expect(r.data.bank).toEqual(data.bank);
    expect(gen.refresh(structuredClone(r.data.weapons[0].spec)).stats).toEqual(w.stats);
  });

  it("tiene nombre y descripción en español e inglés", () => {
    for (const lang of ["es", "en"] as const) for (const m of MODULES) {
      expect(hasKey(lang, `acc.${m.id}`)).toBe(true);
      expect(hasKey(lang, `acc.${m.id}.d`)).toBe(true);
    }
    expect(hasKey("es", "acc.noRail")).toBe(true);
    expect(hasKey("en", "acc.noRail")).toBe(true);
  });
});
