// 4e (04/12): lo que entra por primera vez en el inventario es «nuevo» y guarda cuándo llegó (orden «reciente»);
// lo que ya traía fecha (partida cargada, arma movida) no vuelve a marcarse.
import { describe, expect, it } from "vitest";
import { Inventory, makeItem } from "../src/game/inventory";
import type { WeaponSpec } from "../src/weapons/types";

const spec = (o: Partial<WeaponSpec> = {}) => ({ stats: { cargador: 10 }, ...o }) as unknown as WeaponSpec;

describe("inventario 4e", () => {
  it("marca como nueva y fecha lo que llega por primera vez", () => {
    const inv = new Inventory(), it1 = makeItem(spec());
    expect(inv.add(it1)).toBe(true);
    expect(it1.fresh).toBe(true);
    expect(typeof it1.spec.got).toBe("number");
  });
  it("no marca lo que ya tenía fecha", () => {
    const inv = new Inventory(), it1 = makeItem(spec({ got: 123 }));
    inv.add(it1);
    expect(it1.fresh).toBeFalsy();
    expect(it1.spec.got).toBe(123);
  });
  it("la favorita se guarda en la especificación (persiste con la partida)", () => {
    const it1 = makeItem(spec()); it1.spec.fav = true;
    expect(JSON.parse(JSON.stringify(it1.spec)).fav).toBe(true);
  });
});
