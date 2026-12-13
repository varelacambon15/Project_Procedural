import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { longArchDesign } from "../src/weapons/longgen";
import { archDesign } from "../src/weapons/pistolgen";
import type { Manifest, WeaponSpec, RarityId } from "../src/weapons/types";

// Accesorio bajo el cañón: solo épicas y legendarias, y aun así pocas veces (encargo «bajocanon»).
// El manifest real, 120 armas largas por rareza; se cuentan solo los accesorios añadidos por la generación,
// nunca las piezas que ya forman parte del modelo base.
const manifest: Manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8"));
const gen = new WeaponGenerator(manifest);
const TYPES = ["rifle", "smg", "shotgun", "sniper", "lmg", "bullpup"] as const;

function underbarrel(w: WeaponSpec): boolean {
  if (w.parts.some((p) => p.role === "device")) return true;
  if (w.tweaks.device?.id) return true;
  if (w.tweaks.bipod) return true;
  if (w.tweaks.adds?.some((a) => a.kind === "bipod")) return true;
  if (w.tweaks.long) {
    const base = longArchDesign(w.tweaks.long.arch, w.tweaks.long.era);
    if ((w.tweaks.long.extras.bipod && !base.extras.bipod) || (w.tweaks.long.extras.vgrip && !base.extras.vgrip)) return true;
  }
  if (w.tweaks.pistol) {
    const base = archDesign(w.tweaks.pistol.arch, w.tweaks.pistol.era);
    const v = w.tweaks.pistol.frame.vgrip;
    if (v && v !== "none" && (!base.frame.vgrip || base.frame.vgrip === "none")) return true;
  }
  return false;
}

function lot(rarity: RarityId, n = 120): WeaponSpec[] {
  const out: WeaponSpec[] = [];
  for (let seed = 700000; out.length < n; seed++) {
    const w = gen.generate(seed, TYPES[out.length % TYPES.length], rarity);
    if (w.rarity.id === rarity) out.push(w);
  }
  return out;
}
const cache = new Map<RarityId, WeaponSpec[]>();
const lotOf = (id: RarityId) => { if (!cache.has(id)) cache.set(id, lot(id)); return cache.get(id)!; };

describe("accesorio bajo el cañón por rareza", () => {
  it("común, poco común y rara no lo traen nunca", () => {
    for (const id of ["comun", "poco", "rara"] as const) {
      const n = lotOf(id).filter(underbarrel).length;
      expect(`${id}:${n}`).toBe(`${id}:0`);
    }
  });

  it("épica y legendaria lo traen pocas veces (no se dispara)", () => {
    for (const id of ["epica", "legendaria"] as const) {
      const ws = lotOf(id);
      const rate = ws.filter(underbarrel).length / ws.length;
      // La puerta se abre el 15 % / 30 % de las veces; como no toda arma genera uno, la tasa real queda por debajo.
      expect(rate).toBeGreaterThan(0);
      expect(rate).toBeLessThanOrEqual(id === "epica" ? 0.15 : 0.3);
    }
  });
});