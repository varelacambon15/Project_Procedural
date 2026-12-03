import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { effectDef, legalWith } from "../src/weapons/effects";
import type { Manifest, WeaponSpec } from "../src/weapons/types";
import { CRAFTABLE, FORGE, canPay, canReforge, craftCost, hackDataGain, reforge, reforgeCost, upgradeCost, upgradeRarity, upgradeTarget } from "../src/game/forge";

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

  it("fabricar: sin piezas legendarias, con coste por clase; pagos y datos de la ProcNet", () => {
    expect(CRAFTABLE.length).toBeGreaterThan(10);
    expect(CRAFTABLE.some((c) => c.id.includes("ubgl"))).toBe(false);
    expect(CRAFTABLE.some((c) => c.cls === "module")).toBe(true);
    for (const c of CRAFTABLE) { const k = craftCost(c); expect(k.cr).toBeGreaterThan(0); expect(k.dt).toBeGreaterThan(0); }
    expect(canPay({ credits: 100, data: 5 }, { cr: 100, dt: 5 })).toBe(true);
    expect(canPay({ credits: 100, data: 4 }, { cr: 100, dt: 5 })).toBe(false);
    expect(hackDataGain(500)).toBe(100); expect(hackDataGain(0)).toBe(0);
  });
});
