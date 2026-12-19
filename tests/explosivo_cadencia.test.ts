import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { EXPLOSIVE_AUTO_RATE, EffectRunner, explosiveAuto } from "../src/weapons/effects";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

// (19-12) Explosivo en automáticas: la cadencia baja un 30 %; el resto de armas y efectos, igual.
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const conEfecto = (w: WeaponSpec, id: string | null): WeaponSpec => ({ ...w, effects: id ? [{ id, tier: "B", value: 0 } as WeaponSpec["effects"][number]] : [] });
const primera = (pred: (w: WeaponSpec) => boolean) => { for (let s = 1; s < 4000; s++) { const w = gen.generate(s); if (pred(w)) return w; } throw new Error("sin arma"); };

describe("explosivo en armas automáticas", () => {
  const auto = primera((w) => w.fireMode === "auto");
  const semi = primera((w) => w.fireMode === "semi");
  it("baja la cadencia a ×0,70 con «explosive» y «timedpayload» en automáticas", () => {
    for (const id of ["explosive", "timedpayload"]) {
      const w = conEfecto(auto, id);
      expect(explosiveAuto(w)).toBe(true);
      expect(new EffectRunner(w).rateMult()).toBeCloseTo(EXPLOSIVE_AUTO_RATE, 6);
    }
  });
  it("no toca semiautomáticas, ni automáticas sin explosivo, ni «unstable»", () => {
    expect(new EffectRunner(conEfecto(semi, "explosive")).rateMult()).toBe(1);
    expect(new EffectRunner(conEfecto(auto, null)).rateMult()).toBe(1);
    expect(new EffectRunner(conEfecto(auto, "unstable")).rateMult()).toBe(1);
  });
});
