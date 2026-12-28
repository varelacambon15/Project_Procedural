import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { kitPlacements, KIT_ROLE, LENS_Y_FIX, realOptics } from "../src/weapons/kit";
import { fits, newPart, slotsOf, swap } from "../src/weapons/workshop";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const muestras = new Map<string, ReturnType<typeof gen.generate>[]>();
const armas = (type: Parameters<typeof gen.generate>[1], n: number) => {
  const clave = type ?? "*";
  const lote = muestras.get(clave) ?? [];
  for (let s = lote.length; s < n; s++) lote.push(gen.generate(s, type));
  muestras.set(clave, lote);
  return lote.slice(0, n);
};
const kitGuns = (type: "rifle" | "pistol" | "shotgun", n = 300) =>
  armas(type, n).filter(w => w.layout === "kit").map(w => structuredClone(w));

describe("kit modular por sockets", () => {
  it("sale en fusiles, pistolas y escopetas, y todas sus piezas se colocan", () => {
    for (const type of ["rifle", "pistol", "shotgun"] as const) {
      const guns = kitGuns(type);
      expect(guns.length).toBeGreaterThan(type === "pistol" ? 8 : 40); // (pistolas del kit: cuota baja a propósito, todas llevan culata y las pistolas con culata son ~15 %)
      for (const w of guns) {
        const { placements, muzzle } = kitPlacements(gen.kit, w);
        for (const p of w.parts) if (!(p.role === "stock" && w.tweaks.nostock)) expect(placements.some((pl) => pl.part.id === p.from)).toBe(true);
        // Mismo calibre o universal
        const cal = gen.kit.caliberOf(w);
        for (const pl of placements) expect([cal, "any"]).toContain(pl.part.caliber);
        expect(muzzle).not.toBeNull();
        if (!w.optic && type !== "pistol") expect(placements.some((pl) => pl.role === "sight")).toBe(true);
        if (w.optic) expect(placements.some((pl) => pl.role === "sight")).toBe(false);
      }
    }
  });

  it("muchas combinaciones distintas", () => {
    const guns = kitGuns("rifle", 600);
    const keys = new Set(guns.map((w) => w.parts.map((p) => p.from).join("|") + w.barrelLength.toFixed(2)));
    expect(keys.size).toBeGreaterThan(guns.length * 0.8);
    for (const w of guns) expect(w.lineage!.swaps.filter((p) => !gen.kit.byId.get(p.from)?.id.includes("device")).length).toBeLessThanOrEqual(2);
  });

  it("el alza delantera queda por delante del guardamanos", () => {
    for (const w of kitGuns("rifle")) {
      const { placements } = kitPlacements(gen.kit, w);
      const hg = placements.find((p) => p.role === "front")!;
      const fs = placements.find((p) => p.role === "sight" && p.part.id.includes("front"));
      if (fs) expect(fs.pos[0]).toBeGreaterThan(hg.pos[0] + hg.part.bounds.max[0] * hg.stretch);
    }
  });

  it("en el banco solo encajan piezas del mismo calibre", () => {
    const w = kitGuns("rifle")[0];
    expect(slotsOf(gen, w)).toEqual(expect.arrayContaining(["barrel", "stock", "grip", "magazine"]));
    expect(fits(gen, w, "magazine", newPart("magazine", "k-magazine-9-01"))).toBe(false);
    const other = ["k-magazine-556-01", "k-magazine-556-02"].find((m) => !w.parts.some((p) => p.from === m))!;
    const old = swap(gen, w, "magazine", newPart("magazine", other));
    expect(old?.from.startsWith("k-magazine-556")).toBe(true);
    expect(w.stats.cargador).toBeGreaterThan(5);
    expect(Object.values(KIT_ROLE)).toContain("magazine");
  });
});

describe("miras del kit alineadas (02/12)", () => {
  it("la altura de puntería corregida va al centro de la abertura", () => {
    for (const [id, [y]] of Object.entries(LENS_Y_FIX)) expect(gen.kit.byId.get(id)?.lens?.[1]).toBe(y);
    expect(gen.kit.byId.get("k-att-holographic-east")!.lens![1]).toBeGreaterThan(0.03); // (antes 13 mm: sobre la carcasa)
  });
  it("la mira torcida de la MG338 no sale al generar", () => {
    for (const t of ["rifle", "shotgun", "smg", "sniper", "lmg", "pistol"] as const) expect(realOptics(gen.kit, t)).not.toContain("k-att-reddot-lp5prmg338");
    const all = (["rifle", "shotgun", "smg", "sniper", "lmg"] as const).flatMap((t) => armas(t, 150).map(w => w.optic));
    expect(all).not.toContain("k-att-reddot-lp5prmg338");
  });
});
