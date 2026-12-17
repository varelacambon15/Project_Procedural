import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { effectDef, legalWith } from "../src/weapons/effects";
import type { Manifest, WeaponSpec } from "../src/weapons/types";
import { CRAFTABLE, FORGE, canPay, canReforge, craftCost, hackDataGain, levelCap, levelUp, levelUpCost, levelUpTarget, reforge, reforgeCost, upgradeCost, upgradeRarity, upgradeTarget } from "../src/game/forge";
import { SAVE_VERSION, parseSave } from "../src/game/save";

const manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest;
const gen = new WeaponGenerator(manifest);
const make = (seed: number, rar: "comun" | "poco" | "rara" | "epica" | "legendaria", type: "rifle" | "smg" | "pistol" = "rifle") => gen.generate(seed, type, rar);
const legal = (w: WeaponSpec) => w.effects.every((e, i) => legalWith(w.effects.filter((_, j) => j !== i), effectDef(e.id)!, w.type));

describe("forja digital", () => {
  it("reforjar cambia solo el efecto elegido, dentro de su nivel y con reglas legales; el coste sube", () => {
    for (let seed = 1; seed <= 12; seed++) {
      const w = make(seed, "epica"), before = w.effects.map((e) => e.id);
      const c0 = reforgeCost(w);
      const i = w.effects.findIndex((_, k) => canReforge(w, k)); if (i < 0) continue;
      const e = reforge(w, i)!;
      expect(e.id).not.toBe(before[i]);
      expect(e.tier).toBe(effectDef(before[i])!.tier);
      expect(w.effects.filter((_, k) => k !== i).map((x) => x.id)).toEqual(before.filter((_, k) => k !== i));
      expect(legal(w)).toBe(true);
      const c1 = reforgeCost(w); expect(c1.cr).toBeGreaterThan(c0.cr); expect(c1.dt).toBeGreaterThan(c0.dt);
      gen.refresh(w);
    }
  });

  it("la firma de una legendaria no se reforja", () => {
    const w = make(5, "legendaria"), i = w.effects.findIndex((e) => e.tier === "L");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(canReforge(w, i)).toBe(false); expect(reforge(w, i)).toBeNull();
  });

  it("subir de rareza: una vez, hasta épica, con los niveles de efecto que faltan", () => {
    const steps: [Parameters<typeof make>[1], string, number][] = [["comun", "poco", 0], ["poco", "rara", 1], ["rara", "epica", 2]];
    for (const [from, to, nfx] of steps) for (let seed = 20; seed < 26; seed++) {
      const w = make(seed, from), parts = JSON.stringify(w.parts), paint = w.paint.id;
      expect(upgradeTarget(w)).toBe(to); expect(upgradeCost(w)).toEqual(FORGE.upgrade[to as "poco"]);
      expect(upgradeRarity(w)).toBe(true); gen.refresh(w);
      expect(w.rarity.id).toBe(to); expect(w.effects.length).toBe(nfx); expect(legal(w)).toBe(true);
      expect(Object.keys(w.bonus).length).toBeGreaterThan(0);
      expect(JSON.stringify(w.parts)).toBe(parts); expect(w.paint.id).toBe(paint);
      expect(upgradeTarget(w)).toBeNull(); expect(upgradeRarity(w)).toBe(false);   // una sola vez
    }
    expect(upgradeTarget(make(3, "epica"))).toBeNull(); expect(upgradeTarget(make(3, "legendaria"))).toBeNull();
  });

  it("subir el nivel del arma: coste creciente y tope en el nivel del jugador", () => {
    const w = make(31, "rara"); w.level = 5;
    const c1 = levelUpCost(w); expect(c1).toEqual({ cr: FORGE.levelUpCr + FORGE.levelUpCrPer * 6, dt: Math.round(FORGE.levelUpDt + FORGE.levelUpDtPer * 6) });
    expect(levelUpTarget(w, 8)).toBe(6);
    expect(levelCap(8)).toBe(8);
    expect(levelUp(w, 8)).toBe(true); expect(w.level).toBe(6);
    const c2 = levelUpCost(w); expect(c2.cr).toBeGreaterThan(c1.cr); expect(c2.dt).toBeGreaterThan(c1.dt);
    expect(levelUp(w, 6)).toBe(false);                    // ya en el tope del jugador
    expect(levelUp(w, 7)).toBe(true); expect(w.level).toBe(7);
    expect(levelUp(w, 7)).toBe(false);
    expect(levelUpTarget(w, 100)).toBe(8);
    expect(levelCap(1000)).toBe(100);                     // tope absoluto
    w.level = 100; expect(levelUpTarget(w, 100)).toBeNull(); expect(levelUp(w, 100)).toBe(false);
  });

  it("fabricar: sin piezas legendarias, con coste por clase; pagos y datos de la ProcNet", () => {
    expect(CRAFTABLE.length).toBeGreaterThan(10);
    expect(CRAFTABLE.some((c) => c.id.includes("ubgl"))).toBe(false);
    expect(CRAFTABLE.some((c) => c.cls === "module")).toBe(true);
    for (const c of CRAFTABLE) { const k = craftCost(c); expect(k.cr).toBeGreaterThan(0); expect(k.dt).toBeGreaterThan(0); }
    expect(canPay({ credits: 100, data: 5 }, { cr: 100, dt: 5 })).toBe(true);
    expect(canPay({ credits: 100, data: 4 }, { cr: 100, dt: 5 })).toBe(false);
    expect(hackDataGain(500)).toBe(100); expect(hackDataGain(0)).toBe(0);
  });

  it("persistencia: el nivel y la forja del arma y los datos sobreviven a guardar/cargar; sin forja sigue cargando", () => {
    const w = make(31, "rara"); w.level = 5;
    expect(levelUp(w, 8)).toBe(true);
    const i = w.effects.findIndex((_, k) => canReforge(w, k)); if (i >= 0) reforge(w, i);
    expect(upgradeRarity(w)).toBe(true);
    gen.refresh(w);
    const saved = {
      version: SAVE_VERSION, savedAt: "", name: "Forja", playSeconds: 1, credits: 321, data: 47,
      weapons: [{ spec: w, ammo: 3, area: "equip", index: 0 }], active: 0, bank: [], shop: { spent: 0, history: [] },
      settings: {}, lang: "es", pixelLevel: 64, progress: { level: 9, xp: 0, skills: {} },
    };
    const r = parseSave(JSON.stringify(saved));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.data).toBe(47);
    const spec = r.data.weapons[0].spec;
    expect(spec.level).toBe(6);
    expect(spec.forge).toEqual(w.forge);
    expect(spec.effects).toEqual(w.effects);
    gen.refresh(spec);
    expect(spec.stats).toEqual(w.stats);
    // Guardado anterior a la forja (sin data ni forge): carga sin perder el arma y con datos a 0.
    const oldSpec = make(7, "comun");
    const old = parseSave(JSON.stringify({ version: SAVE_VERSION, savedAt: "", name: "Antigua", playSeconds: 0, credits: 5,
      weapons: [{ spec: oldSpec, ammo: 1, area: "equip", index: 0 }], active: 0, bank: [], shop: { spent: 0, history: [] },
      settings: {}, lang: "es", pixelLevel: 64 }));
    expect(old.ok).toBe(true); if (!old.ok) return;
    expect(old.data.data).toBe(0);
    expect(old.data.weapons[0].spec.level).toBe(oldSpec.level);
    expect(old.data.weapons[0].spec.forge).toBeUndefined();
  });
});
