import { describe, expect, it } from "vitest";
import { ARMOR_EPICS, ARMOR_LEGENDARIES, ARMOR_SET_FX, armorTotals, makeArmor, type ArmorRarity, type ArmorSpec } from "../src/game/armor";
/** Las 12 primeras piezas de común a rara con semillas 1, 2…, tal como salían antes del 22c (sin `uid`). */
const BEFORE_22C = [{"slot":"head","variant":"standard","rarity":"poco","seed":1,"reduction":0.047,"perks":[{"id":"shockGuard","value":0.131}],"slow":0},{"slot":"head","variant":"standard","rarity":"comun","seed":2,"reduction":0.038,"perks":[{"id":"shockGuard","value":0.125}],"slow":0},{"slot":"head","variant":"standard","rarity":"poco","seed":4,"reduction":0.049,"perks":[{"id":"orbGuard","value":0.087}],"slow":0},{"slot":"head","variant":"heavy","rarity":"comun","seed":5,"reduction":0.057,"perks":[{"id":"orbGuard","value":0.067}],"slow":0.03},{"slot":"head","variant":"heavy","rarity":"poco","seed":7,"reduction":0.074,"perks":[{"id":"orbGuard","value":0.07}],"slow":0.03},{"slot":"head","variant":"light","rarity":"comun","seed":8,"reduction":0.028,"perks":[{"id":"orbGuard","value":0.108}],"slow":0},{"slot":"head","variant":"light","rarity":"rara","seed":10,"reduction":0.038,"perks":[{"id":"headshotGuard","value":0.137}],"slow":0},{"slot":"head","variant":"light","rarity":"comun","seed":11,"reduction":0.03,"perks":[{"id":"headshotGuard","value":0.108}],"slow":0},{"slot":"head","variant":"standard","rarity":"comun","seed":12,"reduction":0.041,"perks":[{"id":"headshotGuard","value":0.078}],"slow":0},{"slot":"head","variant":"standard","rarity":"rara","seed":13,"reduction":0.057,"perks":[{"id":"headshotGuard","value":0.106}],"slow":0},{"slot":"head","variant":"standard","rarity":"poco","seed":14,"reduction":0.045,"perks":[{"id":"headshotGuard","value":0.1}],"slow":0},{"slot":"head","variant":"standard","rarity":"comun","seed":15,"reduction":0.042,"perks":[{"id":"superGain","value":0.059}],"slow":0}];

const strip = ({ uid, shieldMax, ...rest }: ArmorSpec) => rest;

describe("armaduras 22b: efectos épicos, legendarios y de conjunto", () => {
  it("las épicas siempre tienen un efecto de su ranura", () => {
    for (let s = 1; s < 300; s++) {
      const a = makeArmor(s, undefined, "epica");
      expect(ARMOR_EPICS[a.slot]).toContain(a.epic);
      expect(a.legendary).toBeUndefined();
    }
  });

  it("las legendarias sin variante dada llevan la legendaria de su ranura y su línea", () => {
    for (let s = 1; s < 300; s++) {
      const a = makeArmor(s, undefined, "legendaria");
      expect(a.legendary).toBeDefined();
      expect(ARMOR_LEGENDARIES[a.legendary!]).toEqual({ slot: a.slot, variant: a.variant });
    }
    // Variante pedida sin legendaria en esa ranura (casco pesado): lleva un épico.
    const b = makeArmor(5, "head", "legendaria", "heavy");
    expect(b.legendary).toBeUndefined();
    expect(ARMOR_EPICS.head).toContain(b.epic);
  });

  it("las piezas de común a rara salen idénticas a antes con la misma semilla", () => {
    for (const before of BEFORE_22C) expect(strip(makeArmor(before.seed))).toEqual(before);
  });

  it("conjunto con 2 y 3 piezas de la misma línea; el ligero suma velocidad", () => {
    const h = makeArmor(1, "head", "epica", "light"), t = makeArmor(2, "torso", "epica", "light"), l = makeArmor(3, "legs", "epica", "light");
    const base = armorTotals([h, null, null]);
    expect(base.set).toBeNull();
    const two = armorTotals([h, t, null]);
    expect(two.set).toEqual({ line: "light", count: 2 });
    expect(two.perk.speed).toBeCloseTo(base.perk.speed + ARMOR_SET_FX.light.two.speed, 6);
    expect(armorTotals([h, t, l]).set).toEqual({ line: "light", count: 3 });
    // Las raras no cuentan para el conjunto.
    expect(armorTotals([h, makeArmor(2, "torso", "rara", "light"), null]).set).toBeNull();
    // 2+1: gana la de 2.
    expect(armorTotals([h, t, makeArmor(3, "legs", "epica", "heavy")]).set).toEqual({ line: "light", count: 2 });
  });

  it("Pistones Titán anulan la lentitud de la pesada", () => {
    const titan = makeArmor(9, "legs", "legendaria", "heavy"), plain = makeArmor(9, "legs", "epica", "heavy");
    expect(titan.legendary).toBe("titanPistons");
    expect(titan.slow).toBeGreaterThan(0);
    expect(armorTotals([null, null, titan]).slow).toBe(0);
    expect(armorTotals([null, null, plain]).slow).toBe(plain.slow);
    expect(armorTotals([null, null, titan]).legendaries).toEqual(["titanPistons"]);
  });

  it("una pieza de un guardado viejo (sin efectos) no rompe los totales", () => {
    const { epic, legendary, ...old } = makeArmor(4, "torso", "epica", "standard");
    const tot = armorTotals([old as ArmorSpec, null, null]);
    expect(tot.epics).toEqual([]);
    expect(tot.legendaries).toEqual([]);
    expect(tot.reduction).toBeGreaterThan(0);
  });
});
