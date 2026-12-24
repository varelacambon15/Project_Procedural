// Forja sin bucle: forjar y luego vender/desguazar nunca rinde neto positivo.
// Venta y desguace dependen solo de la rareza (sellPrice shop.ts:54, scrap workshop.ts:118):
// reforjar o subir de nivel no mueven el precio. Subir de rareza sí, pero su coste supera
// toda la venta de destino. Fabricar cuesta más que el duplicado a desguace (8 CR).
// DT (datos) no tiene conversión declarada a créditos y vender/desguazar no da DT:
// el bucle se mide por moneda. Medición con disco: tools/forja-sin-bucle.mjs.
import { describe, expect, it } from "vitest";
import { CRAFTABLE, FORGE, craftCost, levelUpCost, reforgeCost, upgradeCost, upgradeTarget } from "../src/game/forge";
import { sellPrice } from "../src/game/shop";
import { ACC_SCRAP } from "../src/weapons/accbank";
import type { RarityId, WeaponSpec } from "../src/weapons/types";
import { scrap } from "../src/weapons/workshop";

const ORDER: RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];
const fake = (p: Record<string, unknown>): WeaponSpec => p as unknown as WeaponSpec;
const sellOf = (r: RarityId) => sellPrice(fake({ rarity: { id: r } }));
const scrapOf = (r: RarityId) => scrap(fake({ rarity: { id: r }, parts: [], optic: undefined, muzzle: undefined })).scrap;

describe("forja sin bucle: coste siempre > rendimiento, en créditos y en DT", () => {
  it("reforjar y subir de nivel: coste > 0 y no decreciente; no cambian venta ni desguace", () => {
    let prev = { cr: -1, dt: -1 };
    for (let n = 0; n < 25; n++) {
      const c = reforgeCost(fake({ forge: { reforges: n } }));
      expect(c.cr, `reforja ${n}`).toBeGreaterThan(0);
      expect(c.dt, `reforja ${n}`).toBeGreaterThan(0);
      expect(c.cr, `reforja ${n}`).toBeGreaterThanOrEqual(prev.cr);
      expect(c.dt, `reforja ${n}`).toBeGreaterThanOrEqual(prev.dt);
      prev = c;
    }
    prev = { cr: -1, dt: -1 };
    for (let level = 0; level < 100; level++) {
      const c = levelUpCost(fake({ level }));
      expect(c.cr, `nivel ${level}`).toBeGreaterThan(0);
      expect(c.dt, `nivel ${level}`).toBeGreaterThan(0);
      expect(c.cr, `nivel ${level}`).toBeGreaterThanOrEqual(prev.cr);
      expect(c.dt, `nivel ${level}`).toBeGreaterThanOrEqual(prev.dt);
      prev = c;
    }
    // El precio de venta/desguace no depende de nivel ni de reforjas (solo de la rareza).
    const base = fake({ rarity: { id: "rara" }, level: 1, forge: { reforges: 0 }, parts: [], optic: undefined, muzzle: undefined });
    const forged = fake({ rarity: { id: "rara" }, level: 100, forge: { reforges: 9 }, parts: [], optic: undefined, muzzle: undefined });
    expect(sellPrice(forged)).toBe(sellPrice(base));
    expect(scrap(forged).scrap).toBe(scrap(base).scrap);
  });

  it("subir de rareza: el coste supera la venta y el desguace de destino (aun con el arma gratis)", () => {
    expect(Object.keys(FORGE.upgrade).sort()).toEqual(["epica", "poco", "rara"]);
    for (let i = 1; i <= 3; i++) {
      const src = ORDER[i - 1], dst = ORDER[i], c = FORGE.upgrade[dst]!;
      expect(c.cr, dst).toBeGreaterThan(sellOf(dst));
      expect(c.cr, dst).toBeGreaterThan(scrapOf(dst));
      expect(c.cr, dst).toBeGreaterThan(sellOf(dst) - sellOf(src));
      expect(c.dt, dst).toBeGreaterThan(0);
      expect(upgradeCost(fake({ rarity: { id: src }, forge: {} })), dst).toEqual(c);
    }
    expect(upgradeTarget(fake({ rarity: { id: "epica" }, forge: {} }))).toBeNull();
    expect(upgradeTarget(fake({ rarity: { id: "legendaria" }, forge: {} }))).toBeNull();
    expect(upgradeTarget(fake({ rarity: { id: "comun" }, forge: { upgraded: true } }))).toBeNull();
  });

  it("fabricar: cada clase cuesta más en créditos que el duplicado a desguace (8 CR) y > 0 en DT", () => {
    for (const [cls, c] of Object.entries(FORGE.craft)) {
      expect(c.cr, cls).toBeGreaterThan(ACC_SCRAP);
      expect(c.dt, cls).toBeGreaterThan(0);
    }
    expect(CRAFTABLE.length).toBeGreaterThan(0);
    for (const item of CRAFTABLE) expect(craftCost(item).cr).toBeGreaterThan(ACC_SCRAP);
  });
});
