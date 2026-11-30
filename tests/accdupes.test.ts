// Desguazar duplicados del banco de accesorios: se conserva uno de cada pieza y el resto se paga a 8 créditos fijos (83c).
import { describe, expect, it } from "vitest";
import { ACC_SCRAP, newAcc, scrapDuplicates } from "../src/weapons/accbank";

describe("desguazar duplicados", () => {
  it("conserva uno de cada pieza (sin rareza) y paga 8 por cada sobrante", () => {
    const bank = [
      newAcc("optic", "acc:reddot"), newAcc("optic", "acc:reddot"), newAcc("optic", "acc:reddot"),
      newAcc("muzzle", "acc:brake"), newAcc("muzzle", "acc:brake"),
    ];
    const r = scrapDuplicates(bank);
    expect(r.removed).toBe(3);
    expect(r.credits).toBe(3 * ACC_SCRAP);
    expect(r.bank.map((a) => a.id).sort()).toEqual(["acc:brake", "acc:reddot"]);
  });

  it("conserva la pieza más antigua y el orden del banco", () => {
    const a = newAcc("optic", "acc:holo"), b = newAcc("optic", "acc:acog"), c = newAcc("optic", "acc:holo");
    const r = scrapDuplicates([c, b, a]); // c es más nuevo que a
    expect(r.bank.map((x) => x.uid)).toEqual([b.uid, a.uid]);
  });

  it("sin duplicados no cambia nada ni paga", () => {
    const bank = [newAcc("optic", "acc:holo"), newAcc("muzzle", "acc:brake")];
    const r = scrapDuplicates(bank);
    expect(r.removed).toBe(0); expect(r.credits).toBe(0); expect(r.bank).toEqual(bank);
  });

  it("paga poco: los 8 créditos fijos no llegan a la venta del arma más barata (común, 12 CR)", () => {
    expect(ACC_SCRAP).toBe(8);
    expect(ACC_SCRAP).toBeLessThan(12); // (antes el tope era por rareza; ahora es un único valor, encargo 83c)
  });
});
