// Zonas de tensión (encargo 82): pérdida por muerte, recompensas mejoradas y qué objetos se pierden.
import { describe, expect, it } from "vitest";
import { hasKey } from "../src/i18n";
import type { Item } from "../src/game/inventory";
import {
  TENSION_MODES, deathCreditLoss, isBossLegendary, isTensionMode, markBossLegendary,
  tensionCredits, tensionLootRarity, tensionLoss, tensionRisk,
} from "../src/game/tension";
import type { RarityId } from "../src/weapons/types";

const item = (uid: number, rarity: RarityId = "comun"): Item =>
  ({ uid, spec: { rarity: { id: rarity } } as unknown as Item["spec"], ammo: 0 });

describe("zonas de tensión", () => {
  it("solo son tensión Incursión y Ascensor; ni hack, ni campaña, ni supervivencia, ni defensa", () => {
    expect(TENSION_MODES).toEqual(["raid", "elevator"]);
    for (const m of TENSION_MODES) expect(isTensionMode(m)).toBe(true);
    for (const m of ["hack", "campaign", "survival", "defense", "hall", "incursion", "", null, undefined])
      expect(isTensionMode(m)).toBe(false);
  });

  it("morir cuesta el 15 %, mínimo 50 y máximo 5.000, sin bajar nunca de 0", () => {
    expect(deathCreditLoss(0)).toBe(0);
    expect(deathCreditLoss(-20)).toBe(0);
    expect(deathCreditLoss(20)).toBe(20); // con menos de 50 se pierde lo que hay: el saldo no pasa a negativo
    expect(deathCreditLoss(50)).toBe(50);
    expect(deathCreditLoss(1000)).toBe(150);
    expect(deathCreditLoss(10000)).toBe(1500);
    expect(deathCreditLoss(30000)).toBe(4500);
    expect(deathCreditLoss(40000)).toBe(5000);
    expect(deathCreditLoss(100000)).toBe(5000);
    expect(deathCreditLoss(Number.NaN)).toBe(0);
  });

  it("recompensas de tensión: +50 % créditos y +1 rareza en el 25 % del botín", () => {
    expect(tensionCredits(200, "raid")).toBe(300);
    expect(tensionCredits(101, "elevator")).toBe(152);
    for (const m of ["hack", "campaign", "survival", "defense", "hall"]) expect(tensionCredits(200, m)).toBe(200);
    expect(tensionLootRarity("epica", 0.1, "raid")).toBe("legendaria");
    expect(tensionLootRarity("epica", 0.2499, "elevator")).toBe("legendaria");
    expect(tensionLootRarity("epica", 0.25, "raid")).toBe("epica");
    expect(tensionLootRarity("comun", 0, "raid")).toBe("poco");
    expect(tensionLootRarity("legendaria", 0, "raid")).toBe("legendaria");
    expect(tensionLootRarity("epica", 0, "hack")).toBe("epica");
    expect(tensionLootRarity("epica", 0, "campaign")).toBe("epica");
  });

  it("al morir en tensión solo se pierde la mochila: se conservan ranuras, almacén y legendaria de jefe", () => {
    const boss = markBossLegendary(item(1, "legendaria"));
    const equipped = item(2, "epica"), stored = item(3, "rara"), backpack = item(4), backpack2 = item(5, "poco");
    const inv = { equip: [equipped, null], pack: [backpack, boss, null, backpack2], storage: [stored] };
    const before = inv.pack.slice();
    const loss = tensionLoss(inv);

    expect(loss.lost.map((s) => s.index)).toEqual([0, 3]);
    expect(loss.lost.map((s) => s.item.uid)).toEqual([4, 5]);
    expect(loss.kept.map((s) => s.item.uid)).toEqual([1]);
    expect(tensionRisk(inv)).toBe(2);
    expect(inv.pack).toEqual(before); // la función es pura: quien llama decide borrar
  });

  it("la legendaria garantizada de jefe viaja marcada en la spec (sobrevive al guardado como dato)", () => {
    const boss = item(9, "legendaria"), normal = item(10, "legendaria");
    expect(markBossLegendary(boss)).toBe(boss);
    expect(isBossLegendary(boss)).toBe(true);
    expect(isBossLegendary(normal)).toBe(false);
    expect(isBossLegendary(markBossLegendary(item(11, "epica")))).toBe(false);
    const loaded = JSON.parse(JSON.stringify(boss)) as Item;
    expect(isBossLegendary(loaded)).toBe(true);
    expect(tensionLoss({ equip: [], pack: [boss, normal], storage: [] }).lost.map((s) => s.item.uid)).toEqual([10]);
  });

  it("los textos del aviso y del resumen existen en inglés y en español", () => {
    for (const key of ["tension.tag", "tension.title", "tension.warning", "tension.risk", "tension.modeNote", "tension.lostCredits", "tension.lostItems", "tension.deathNotice"])
      for (const lang of ["en", "es"] as const) expect(hasKey(lang, key), `${lang}: ${key}`).toBe(true);
  });
});
