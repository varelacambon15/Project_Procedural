// E15 (armas rotas): pistolas ametralladoras pp-machine sin visor integrado y con ópticas solo punto rojo/reflex;
// escopetas y ametralladoras procedurales sin visor integrado (caja+cilindro) ni asa de transporte.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { canMount } from "../src/weapons/accbank";
import type { Manifest } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const ERAS = ["modern", "scifi", "rustic"] as const;

describe("E15 armas rotas", () => {
  it("pp-machine: 500 semillas sin visor integrado y solo ópticas punto rojo/reflex", () => {
    const badTop: string[] = [], badOptic: string[] = [], badScope: string[] = [];
    let conRail = 0;
    for (let s = 1; s <= 500; s++) {
      const era = ERAS[s % ERAS.length];
      const w = gen.generatePistolAt(s, "machine", era, null);
      const d = w.tweaks.pistol!;
      if (d.slide.top === "optic") badTop.push(`${s}/${era}`);
      const body = gen.byId.get(w.parts[0].from)!;
      if (body.parts.some((p) => p.role === "scope")) badScope.push(`${s}/${era}`);
      if (d.slide.top === "rail") conRail++;
      for (const o of gen.opticOptions(w)) if (!/reddot|reflex/.test(o)) badOptic.push(`${s}/${era}:${o}`);
      if (w.optic && !/reddot|reflex/.test(w.optic)) badOptic.push(`${s}/${era}:mount=${w.optic}`);
      if (canMount(gen, w, { kind: "optic", id: "acc:acog" }).ok) badOptic.push(`${s}/${era}:acog`);
      if (canMount(gen, w, { kind: "optic", id: "k-att-magnified-east" }).ok) badOptic.push(`${s}/${era}:magnified`);
    }
    expect(badTop).toEqual([]);
    expect(badScope).toEqual([]);
    expect(badOptic).toEqual([]);
    expect(conRail).toBeGreaterThan(5);
  }, 240000);
});
