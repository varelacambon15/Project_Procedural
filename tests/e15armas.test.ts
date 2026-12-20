// E15 (armas rotas): pistolas ametralladoras pp-machine sin visor integrado y con ópticas solo punto rojo/reflex;
// escopetas y ametralladoras procedurales sin visor integrado (caja+cilindro) ni asa de transporte.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { canMount } from "../src/weapons/accbank";
import { longArchDesign, longArchesFor, longPolys } from "../src/weapons/longgen";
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

  it("escopetas procedurales: sin optica integrada (top=optic) ni rol scope", () => {
    const bad: string[] = [];
    let n = 0;
    const eras = ["classic", "modern", "rustic", "scifi"] as const;
    for (const arch of longArchesFor("shotgun")) {
      for (const e of eras) {
        const base = longArchDesign(arch.id, e);
        if (base.top === "optic") bad.push(`arch:${arch.id}/${e}:${base.top}`);
      }
      for (const e of arch.eras) {
        for (let s = 1; s <= 40; s++) {
          const w = gen.generateLongAt(s, arch.id, e, null);
          const d = w.tweaks.long!;
          n++;
          if (d.top === "optic") bad.push(`gen:${arch.id}/${e}/${s}:${d.top}`);
          const entry = gen.byId.get(w.parts[0].from);
          if (entry?.parts.some((p) => p.role === "scope")) bad.push(`entry:${arch.id}/${e}/${s}:scope`);
        }
      }
    }
    expect(n).toBeGreaterThan(300);
    expect(bad).toEqual([]);
  }, 240000);

  it("escopetas y ametralladoras: sin asa de transporte (top=handle, carry ni addon handle)", () => {
    const bad: string[] = [];
    let n = 0;
    for (const family of ["shotgun", "lmg"] as const) {
      for (const arch of longArchesFor(family)) {
        for (const e of arch.eras) {
          for (let s = 1; s <= 40; s++) {
            const w = gen.generateLongAt(s, arch.id, e, null);
            const d = w.tweaks.long!;
            n++;
            if (d.top === "handle") bad.push(`top:${arch.id}/${e}/${s}`);
            if (d.extras.carry) bad.push(`carry:${arch.id}/${e}/${s}`);
            if (longPolys(d).some((p) => p.role === "carry")) bad.push(`poly:${arch.id}/${e}/${s}`);
          }
        }
      }
    }
    for (const type of ["lmg", "shotgun"] as const) {
      for (let s = 1; s <= 12; s++) {
        const w = gen.generate(s, type, "comun");
        n++;
        if ((w.tweaks?.adds ?? []).some((a) => a.kind === "handle")) bad.push(`add:${type}/${s}`);
      }
    }
    expect(n).toBeGreaterThan(600);
    expect(bad).toEqual([]);
  }, 240000);

  it("escopetas procedurales: todas con empunadura (rol grip; la doble ya no se queda sin ella)", () => {
    const bad: string[] = [];
    let n = 0;
    for (const arch of longArchesFor("shotgun")) {
      for (const e of arch.eras) {
        for (let s = 1; s <= 15; s++) {
          const w = gen.generateLongAt(s, arch.id, e, null);
          const d = w.tweaks.long!;
          n++;
          if (d.grip.kind !== "pistol") bad.push(`kind:${arch.id}/${e}/${s}:${d.grip.kind}`);
          if (!longPolys(d).some((p) => p.role === "grip")) bad.push(`poly:${arch.id}/${e}/${s}`);
        }
      }
    }
    expect(n).toBeGreaterThan(200);
    expect(bad).toEqual([]);
  }, 240000);
});
