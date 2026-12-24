// Surtido de la tienda (`src/data/shop.json`) contra lo que el juego sabe montar:
// rarezas de RARITIES, manifiesto de armas (407) y accesorios del banco (ACCESSORIES).
// La medición completa con disco está en tools/surtido-tienda.mjs.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import data from "../src/data/shop.json";
import { CRATE_IDS, SHOWCASE } from "../src/game/shop";
import { ACCESSORIES } from "../src/weapons/accessories";
import { RARITIES } from "../src/weapons/generator";
import type { Manifest } from "../src/weapons/types";

const manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest;
const rarityIds = RARITIES.map((r) => r.id);
const WEAPON_TYPES = ["pistol", "revolver", "smg", "rifle", "bullpup", "shotgun", "sniper", "launcher", "flamethrower", "lmg", "accessory"] as const;

describe("surtido-tienda: shop.json contra las fuentes reales", () => {
  it("tiers: ids únicos, precio > 0, suelo válido y unlock creciente (machineLevel supone el orden)", () => {
    const ids = data.tiers.map((t) => t.id);
    expect(new Set(ids).size).toBe(ids.length);
    let prevU = -1;
    for (const t of data.tiers) {
      expect(t.price, t.id).toBeGreaterThan(0);
      expect(rarityIds, t.id).toContain(t.floor);
      expect(t.unlock, t.id).toBeGreaterThan(prevU);
      prevU = t.unlock;
    }
  });

  it("escaparate: 6 ranuras como afirma su _doc, sin legendaria y con precio > 0 en cada rareza de ranura", () => {
    expect(SHOWCASE.slots).toHaveLength(6);
    expect(data._doc).toContain("6 ranuras");
    expect(data._doc).toContain("cinco cajas");
    for (const pair of SHOWCASE.slots) for (const r of pair) {
      expect(rarityIds).toContain(r);
      expect(r).not.toBe("legendaria");
      expect(SHOWCASE.price[r], r).toBeGreaterThan(0);
    }
    expect(SHOWCASE.refreshMinutes).toBeGreaterThan(0);
  });

  it("cajas: claves = CRATE_IDS, precios enteros > 0, odds de armas suman 1 y parts sin rareza", () => {
    const keys = Object.keys(data.crates).filter((k) => !k.startsWith("_")).sort();
    expect(keys).toEqual([...CRATE_IDS].sort());
    const crates = data.crates as unknown as Record<string, { price: number; odds: Record<string, number>; count?: number }>;
    for (const id of CRATE_IDS) {
      expect(Number.isInteger(crates[id].price) && crates[id].price > 0, id).toBe(true);
      for (const [r, v] of Object.entries(crates[id].odds)) {
        expect(rarityIds, `${id}.${r}`).toContain(r);
        expect(v, `${id}.${r}`).toBeGreaterThanOrEqual(0);
      }
      if (id === "parts") { expect(crates[id].odds).toEqual({}); expect(crates[id].count).toBeGreaterThan(0); }
      else expect(Object.values(crates[id].odds).reduce((a, b) => a + b, 0), id).toBeCloseTo(1, 6);
    }
  });

  it("sell/scrap: las 5 rarezas con precio > 0 y ratio «unas 2,5» del _sell", () => {
    expect(Object.keys(data.sell).sort()).toEqual([...rarityIds].sort());
    expect(Object.keys(data.scrap).sort()).toEqual([...rarityIds].sort());
    for (const r of rarityIds) {
      expect(data.sell[r], r).toBeGreaterThan(0);
      expect(data.scrap[r], r).toBeGreaterThan(0);
      const ratio = data.sell[r] / data.scrap[r];
      expect(ratio >= 2 && ratio <= 3, r).toBe(true);
    }
  });

  it("manifiesto y accesorios: ids únicos, tipos válidos y ficheros del kit en disco", () => {
    for (const arr of [manifest.weapons, manifest.kit, manifest.iron]) {
      expect(new Set(arr.map((x) => x.id)).size).toBe(arr.length);
    }
    for (const w of manifest.weapons) expect(WEAPON_TYPES, w.id).toContain(w.type);
    for (const k of manifest.kit) expect(existsSync(new URL(`../assets/weapons/${k.file}`, import.meta.url)), k.id).toBe(true);
    const root = new URL("../assets/weapons/misc/acc/", import.meta.url);
    for (const a of ACCESSORIES) {
      expect(["muzzle", "optic", "device", "light"], a.id).toContain(a.kind);
      if (a.glb) expect(existsSync(new URL(a.glb, root)), a.id).toBe(true);
    }
    expect(new Set(ACCESSORIES.map((a) => a.id)).size).toBe(ACCESSORIES.length);
  });
});
