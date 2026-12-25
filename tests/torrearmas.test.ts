// 25/12 · SHAFT//: armas inestables y corruptas. Lógica pura.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ARMA_POZO, cambiaInestable, marcaArma } from "../src/game/torrearmas";
import { WeaponGenerator } from "../src/weapons/generator";
import type { Manifest } from "../src/weapons/types";
import { mulberry32 } from "../src/weapons/rng";
import { legalWith, EFFECTS_A, EFFECTS_B } from "../src/weapons/effects";
const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest), armas = [...Array(24).keys()].map((i) => gen.generate(900 + i * 13, (["rifle", "smg", "pistol"] as const)[i % 3], i % 2 ? "epica" : "rara"));
describe("armas del pozo con truco", () => {
  it("inestables solo desde el estrato 2; corruptas solo con la Codicia alta", () => {
    const n = (floor: number, cod: number) => { const r = mulberry32(5), c: Record<string, number> = {}; for (let i = 0; i < 3000; i++) { const m = marcaArma(armas[i % armas.length], floor, cod, r) ?? "no"; c[m] = (c[m] ?? 0) + 1; } return c; };
    expect(Object.keys(n(3, 1))).toEqual(["no"]); const a = n(8, 1); expect(a.corrupta).toBeUndefined(); expect(a.inestable / 3000).toBeCloseTo(ARMA_POZO.inestable, 1); expect(n(2, 2).corrupta / 3000).toBeCloseTo(ARMA_POZO.corrupta, 1);
  });
  it("al bajar, la inestable cambia un efecto por otro distinto, del mismo nivel y compatible; una normal no", () => {
    let hechos = 0; for (const w0 of armas) { const w = structuredClone(w0); expect(cambiaInestable(w, 1)).toBeNull(); w.pozo = "inestable"; for (let p = 0; p < 5; p++) { const n = w.effects.length, c = cambiaInestable(w, 77 + p); if (!c) continue; hechos++; expect(c.ahora.id).not.toBe(c.antes.id); expect(c.ahora.tier).toBe(c.antes.tier); expect(w.effects).toHaveLength(n); const d = [...EFFECTS_A, ...EFFECTS_B].find((q) => q.id === c.ahora.id)!; expect(legalWith(w.effects.filter((e) => e !== c.ahora), d, w.type, w.rarity.id)).toBe(true); } } expect(hechos).toBeGreaterThan(40);
  });
});
