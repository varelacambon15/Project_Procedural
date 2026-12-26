import { describe, expect, it } from "vitest";
import { ARMOR_PERKS, ARMOR_RARITIES, ARMOR_SLOTS, ARMOR_VARIANTS, MAX_REDUCTION, PERK_VALUE, SHIELD, SHIELD_BASE, SHIELD_RAR, SHIELD_VAR, armorTotals, damageTaken, ensureShieldMax, makeArmor, shieldMaxFor, type ArmorPerk, type ArmorSpec, type ArmorTotals } from "../src/game/armor";

describe("armaduras", () => {
  it("cada pieza tiene ranura, reducción y ventajas de su ranura; más rareza, más protección", () => {
    for (const slot of ARMOR_SLOTS) {
      const reds = ARMOR_RARITIES.map((r) => makeArmor(42, slot, r, "standard").reduction);
      for (let i = 1; i < reds.length; i++) expect(reds[i]).toBeGreaterThan(reds[i - 1]);
      const a = makeArmor(7, slot, "legendaria");
      expect(a.perks.length).toBe(2); for (const p of a.perks) expect(ARMOR_PERKS[slot]).toContain(p.id);
    }
  });
  it("la pesada protege más que la ligera y frena un poco", () => {
    const l = makeArmor(3, "torso", "rara", "light"), h = makeArmor(3, "torso", "rara", "heavy");
    expect(h.reduction).toBeGreaterThan(l.reduction); expect(h.slow).toBeGreaterThan(0); expect(l.slow).toBe(0);
  });
  it("las tres piezas se suman con tope y nunca dejan al jugador invulnerable", () => {
    const set = ARMOR_SLOTS.map((s) => makeArmor(9, s, "legendaria", "heavy"));
    const t = armorTotals(set);
    expect(t.reduction).toBeLessThanOrEqual(MAX_REDUCTION);
    for (const k of ["melee", "orb", "explosive", "fire", "shock"] as const) expect(damageTaken(t, k, true)).toBeGreaterThanOrEqual(0.25);
    expect(damageTaken(armorTotals([]))).toBe(1);
  });

  // Escudo de armadura (espec 16-12): puntos 1, 2, 3, 6 y 9 de las pruebas obligatorias.
  describe("escudo por pieza (16-12)", () => {
    it("1) rango: con 1.000 semillas el shieldMax cae en la banda de la tirada y nunca baja de 1", () => {
      for (let seed = 1; seed <= 1000; seed++) {
        for (const slot of ARMOR_SLOTS) for (const variant of ARMOR_VARIANTS) for (const rarity of ARMOR_RARITIES) {
          const a = makeArmor(seed, slot, rarity, variant);
          if (a.epic === "shieldCap") continue; // el épico añade su +20 % aparte (test 6)
          const base = SHIELD_BASE[slot] * SHIELD_VAR[variant] * SHIELD_RAR[rarity];
          const lo = Math.max(1, Math.round(base * SHIELD.rollMin)), hi = Math.round(base * (SHIELD.rollMin + SHIELD.rollSpan));
          expect(a.shieldMax).toBeGreaterThanOrEqual(lo);
          expect(a.shieldMax).toBeLessThanOrEqual(hi);
          expect(a.shieldMax).toBeGreaterThanOrEqual(1);
        }
      }
    });
    it("2) aleatoriedad: 100 semillas distintas dan ≥10 valores de shieldMax en una combinación", () => {
      const vals = new Set<number>();
      for (let seed = 1; seed <= 100; seed++) vals.add(makeArmor(seed, "torso", "legendaria", "heavy").shieldMax);
      expect(vals.size).toBeGreaterThanOrEqual(10);
    });
    it("3) suma: ArmorTotals.shieldCap = suma de las piezas puestas; 0 sin armadura", () => {
      expect(armorTotals([]).shieldCap).toBe(0);
      expect(armorTotals([null, null, null]).shieldCap).toBe(0);
      const h = makeArmor(11, "head", "rara", "standard"), t = makeArmor(12, "torso", "epica", "heavy"), l = makeArmor(13, "legs", "poco", "light");
      expect(armorTotals([h, t, l]).shieldCap).toBe(h.shieldMax + t.shieldMax + l.shieldMax);
      expect(armorTotals([h, null, l]).shieldCap).toBe(h.shieldMax + l.shieldMax);
    });
    it("6) shieldCap: sube el shieldMax de esa pieza un 20 % redondeado (22 → round(26,4) = 26)", () => {
      // Caso de redondeo claro: torso estándar común sin semilla (tirada 1,0) → 22 de base.
      expect(shieldMaxFor({ slot: "torso", variant: "standard", rarity: "comun" })).toBe(22);
      expect(shieldMaxFor({ slot: "torso", variant: "standard", rarity: "comun", epic: "shieldCap" })).toBe(26);
      // Y por la vía real de generación: una épica que saque shieldCap lleva el bonus ya en shieldMax.
      let found: ArmorSpec | null = null;
      for (let s = 1; s <= 400 && !found; s++) { const c = makeArmor(s, "torso", "epica", "standard"); if (c.epic === "shieldCap") found = c; }
      expect(found).not.toBeNull();
      const p = found as unknown as ArmorSpec;
      const sin = shieldMaxFor({ slot: p.slot, variant: p.variant, rarity: p.rarity, seed: p.seed });
      expect(p.shieldMax).toBe(Math.round(sin * 1.2));
      expect(armorTotals([p, null, null]).shieldCap).toBe(p.shieldMax);
    });
    it("9) compatibilidad: guardado sin shieldMax se recalcula desde la semilla sin NaN ni negativos", () => {
      const fresh = makeArmor(4, "torso", "epica", "standard");
      const { shieldMax, ...rest } = fresh;
      const old = rest as ArmorSpec; delete (old as { shieldMax?: number }).shieldMax;
      expect(shieldMax).toBeGreaterThan(0);
      const t = armorTotals([old, null, null]); // sin normalizar: los totales no se rompen
      expect(Number.isFinite(t.shieldCap)).toBe(true);
      expect(t.shieldCap).toBe(shieldMax);
      ensureShieldMax(old); // normalizado al cargar el guardado: el campo queda persistido e idéntico
      expect(old.shieldMax).toBe(shieldMax);
      // Pieza sin semilla guardada: tirada 1,0 (torso estándar común → 22), nunca NaN.
      const bare = { uid: 1, slot: "head", variant: "heavy", rarity: "poco", reduction: 0.05, perks: [], slow: 0.03 } as unknown as ArmorSpec;
      ensureShieldMax(bare);
      expect(bare.shieldMax).toBe(Math.round(6 * 1.35 * 1.2));
      expect(Number.isFinite(armorTotals([bare, null, null]).shieldCap)).toBe(true);
    });
    it("estándar común con tirada 1,0: 6 + 22 + 12 = 40 de tope (tabla de referencia)", () => {
      const mk = (slot: "head" | "torso" | "legs") => shieldMaxFor({ slot, variant: "standard", rarity: "comun" });
      expect([mk("head"), mk("torso"), mk("legs")]).toEqual([6, 22, 12]);
      expect(mk("head") + mk("torso") + mk("legs")).toBe(40);
      // Extremos de la tabla: tres pesadas legendarias con tirada alta rondan 140 y no lo superan.
      const top = (["head", "torso", "legs"] as const).map((s) => {
        let best = 0;
        for (let seed = 1; seed <= 2000; seed++) best = Math.max(best, makeArmor(seed, s, "legendaria", "heavy").shieldMax);
        return best;
      });
      expect(top.reduce((a, b) => a + b, 0)).toBeGreaterThanOrEqual(125); // cerca del máximo teórico (20 + 72 + 39)
      expect(top.reduce((a, b) => a + b, 0)).toBeLessThanOrEqual(142); // sin pasarse del ~140 de la tabla (cabe el +20 % de shieldCap en casco)
    });
  });

  // Ventajas de elemento (fireGuard/shockGuard): el elemento va aparte de la categoría del golpe.
  describe("resistencia por elemento (fireGuard/shockGuard)", () => {
    const totals = (perk: Partial<Record<ArmorPerk, number>>): ArmorTotals => ({
      reduction: 0, slow: 0, perk: { ...Object.fromEntries(Object.keys(PERK_VALUE).map((k) => [k, 0])), ...perk } as Record<ArmorPerk, number>,
      epics: [], legendaries: [], set: null, shieldCap: 0, shieldDelay: SHIELD.delayMin, shieldRate: SHIELD.rate,
    });
    const FIRE = 0.2, SHOCK = 0.15, ORB = 0.1, MELEE = 0.08;
    it("fuego: reduce con fireGuard y no con shockGuard; sin elemento el número es el de siempre", () => {
      const t = totals({ fireGuard: FIRE, shockGuard: SHOCK, orbGuard: ORB, meleeGuard: MELEE });
      expect(damageTaken(t, "orb", false, "fire")).toBeCloseTo((1 - ORB) * (1 - FIRE), 10);
      expect(damageTaken(t, "melee", false, "fire")).toBeCloseTo((1 - MELEE) * (1 - FIRE), 10);
      expect(damageTaken(t, "orb")).toBeCloseTo(1 - ORB, 10); // (undefined = igual que hoy)
      expect(damageTaken(t, "melee")).toBeCloseTo(1 - MELEE, 10);
      expect(damageTaken(t, "explosive", false, "fire")).toBeCloseTo(1 - FIRE, 10);
      expect(damageTaken(totals({ shockGuard: SHOCK }), "orb", false, "fire")).toBe(1); // (fuego no toca shockGuard)
      expect(damageTaken(totals({ fireGuard: FIRE }), "orb", false, "shock")).toBe(1); // (shock no toca fireGuard)
    });
    it("orbe de fuego: conserva orbGuard además de fireGuard", () => {
      const t = totals({ orbGuard: ORB, fireGuard: FIRE });
      const sinElemento = damageTaken(t, "orb"), conFuego = damageTaken(t, "orb", false, "fire");
      expect(conFuego).toBeLessThan(sinElemento);
      expect(conFuego).toBeCloseTo(sinElemento * (1 - FIRE), 10);
    });
    it("shock: reduce con shockGuard, conserva la guardia de categoría y no aplica fireGuard", () => {
      const t = totals({ shockGuard: SHOCK, fireGuard: FIRE, meleeGuard: MELEE, orbGuard: ORB });
      expect(damageTaken(t, "melee", false, "shock")).toBeCloseTo((1 - MELEE) * (1 - SHOCK), 10);
      expect(damageTaken(t, "orb", false, "shock")).toBeCloseTo((1 - ORB) * (1 - SHOCK), 10);
      expect(damageTaken(t, "explosive", false, "shock")).toBeCloseTo(1 - SHOCK, 10);
      expect(damageTaken(totals({ fireGuard: FIRE }), "melee", false, "shock")).toBe(1);
    });
    it("las categorías fire/shock de siempre y el resto no cambian sin elemento", () => {
      const t = totals({ fireGuard: FIRE, shockGuard: SHOCK });
      expect(damageTaken(t, "fire")).toBeCloseTo(1 - FIRE, 10);
      expect(damageTaken(t, "shock")).toBeCloseTo(1 - SHOCK, 10);
      expect(damageTaken(t, "explosive")).toBe(1);
      expect(damageTaken(totals({}), "melee")).toBe(1);
    });
  });
});
