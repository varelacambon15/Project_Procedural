// Desguace justo: vender o desguazar nunca paga más de lo que costó comprar.
// Canales deterministas (escaparate, equipo a precio/3): venta ≤ compra siempre.
// Canales con sorteo (tiers, cajas): el valor esperado de venta/desguace < precio
// y la garantía (pity) cuesta mucho más que la legendaria que asegura.
// La medición completa (con la tabla duplicada de workshop.ts) está en tools/desguace-justo.mjs.
import { describe, expect, it } from "vitest";
import data from "../src/data/shop.json";
import { ARMOR_RARITY } from "../src/game/armor";
import { GADGET_RARITY } from "../src/game/gadgets";
import { GRENADE_RARITY } from "../src/game/grenades";
import type { Inventory } from "../src/game/inventory";
import { sellables } from "../src/game/sellbulk";
import { CRATES, TIERS, crateOdds, odds, sellPrice, showcasePrice } from "../src/game/shop";
import { ACC_SCRAP } from "../src/weapons/accbank";
import type { RarityId, WeaponSpec } from "../src/weapons/types";
import { scrap } from "../src/weapons/workshop";

const ORDER: RarityId[] = ["comun", "poco", "rara", "epica", "legendaria"];
const fakeSpec = (id: RarityId): WeaponSpec =>
  ({ rarity: { id }, parts: [], optic: undefined, muzzle: undefined }) as unknown as WeaponSpec;
const ev = (o: Record<RarityId, number>, val: (r: RarityId) => number) =>
  ORDER.reduce((a, r) => a + o[r] * val(r), 0);

describe("desguace justo: sin arbitraje comprar→vender/desguazar", () => {
  it("escaparate (determinista): venta y desguace ≤ precio incluso al nivel 1, el más barato", () => {
    for (const r of Object.keys(data.showcase.price) as RarityId[]) {
      const buy = showcasePrice(r, 1);
      expect(sellPrice(fakeSpec(r)), r).toBeLessThanOrEqual(buy);
      expect(scrap(fakeSpec(r)).scrap, r).toBeLessThanOrEqual(buy);
    }
  });

  it("tiers y cajas de armas (con sorteo): EV de venta y de desguace < precio", () => {
    for (const t of TIERS) {
      const o = odds(t.floor);
      expect(ev(o, (r) => sellPrice(fakeSpec(r))), t.id).toBeLessThan(t.price);
      expect(ev(o, (r) => scrap(fakeSpec(r)).scrap), t.id).toBeLessThan(t.price);
    }
    for (const id of ["common", "advanced", "elite"] as const) {
      const o = crateOdds(id);
      expect(ev(o, (r) => sellPrice(fakeSpec(r))), id).toBeLessThan(CRATES[id].price);
      expect(ev(o, (r) => scrap(fakeSpec(r)).scrap), id).toBeLessThan(CRATES[id].price);
    }
  });

  it("garantía de legendaria (pity): cuesta mucho más que vender la legendaria asegurada", () => {
    const leg = sellPrice(fakeSpec("legendaria"));
    expect((CRATES.advanced.pity ?? 0) * CRATES.advanced.price).toBeGreaterThan(leg);
    expect((CRATES.elite.pity ?? 0) * CRATES.elite.price).toBeGreaterThan(leg);
  });

  it("equipo: la venta real (sellables) es un tercio del precio y ni la mejor pieza cubre la caja gear", () => {
    const inv = {
      carried: [], equip: [], pack: [], grenade: null, gadget: null, worn: {},
      grenades: ORDER.map((rarity, i) => ({ uid: 100 + i, rarity })),
      armors: ORDER.map((rarity, i) => ({ uid: 200 + i, rarity })),
      gadgets: ORDER.map((rarity, i) => ({ uid: 300 + i, rarity })),
    } as unknown as Inventory;
    const byKind = { grenade: GRENADE_RARITY, gadget: GADGET_RARITY, armor: ARMOR_RARITY } as const;
    for (const s of sellables(inv)) {
      const price = byKind[s.kind][s.rarity].price;
      expect(s.price, `${s.kind}:${s.rarity}`).toBe(Math.round(price / 3));
      expect(s.price, `${s.kind}:${s.rarity}`).toBeLessThan(price);
      expect(s.price, `${s.kind}:${s.rarity}`).toBeLessThan(CRATES.gear.price);
    }
    expect(sellables(inv)).toHaveLength(15);
  });

  it("desguace coherente: el taller (workshop) paga lo mismo que la tabla de shop.json y menos que la venta", () => {
    for (const r of ORDER) {
      expect(scrap(fakeSpec(r)).scrap, r).toBe(data.scrap[r]);
      expect(data.scrap[r], r).toBeLessThan(data.sell[r]);
      const ratio = data.sell[r] / data.scrap[r];
      expect(ratio >= 2 && ratio <= 3, r).toBe(true); // «unas 2,5 veces el desguace» (_sell en shop.json)
    }
  });

  it("cápsula de piezas: desguazar todo lo dado no cubre su precio (3 × ACC_SCRAP < precio)", () => {
    expect(ACC_SCRAP).toBeGreaterThan(0);
    expect(ACC_SCRAP * (CRATES.parts.count ?? 0)).toBeLessThan(CRATES.parts.price);
  });

  it("monotonicidad por rareza: venta, desguace y precios de escaparate/equipo crecen", () => {
    const tables: Record<string, number>[] = [data.sell, data.scrap, data.showcase.price, GRENADE_RARITY, GADGET_RARITY, ARMOR_RARITY];
    // Las tablas de equipo guardan objetos {price}; se normalizan abajo.
    const priceOf = (t: Record<string, number>, r: RarityId) => (typeof t[r] === "number" ? t[r] : (t[r] as unknown as { price: number }).price);
    for (const t of tables) for (let i = 1; i < ORDER.length; i++) {
      if (!(ORDER[i] in t)) continue;
      expect(priceOf(t, ORDER[i]), ORDER[i]).toBeGreaterThan(priceOf(t, ORDER[i - 1]));
    }
  });
});
