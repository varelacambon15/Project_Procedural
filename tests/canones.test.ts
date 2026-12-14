// Encargo cañones: cañones de boca que cambian el arma (pesado, largo, corto) y calibres nuevos de revólver.
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { ACCESSORIES, accessory, accMods, buildMuzzle } from "../src/weapons/accessories";
import { attach, canMount, mountedAcc, newAcc } from "../src/weapons/accbank";
import { CAL_EFFECT, PISTOL_ARCHES, REVOLVER_CAL } from "../src/weapons/pistolgen";
import type { Manifest } from "../src/weapons/types";

const manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest;
const gen = new WeaponGenerator(manifest);
const many = (n: number) => Array.from({ length: n }, (_, s) => gen.generate(s * 53 + 7));

describe("cañones de boca", () => {
  it("pesado, largo y corto están dados de alta como boca y cambian el arma visualmente", () => {
    for (const id of ["acc:barrel-heavy", "acc:barrel-long", "acc:barrel-short"]) {
      const def = accessory(id)!;
      expect(def.kind).toBe("muzzle");
      expect(def.barrel!.len).toBeGreaterThan(0);
      expect(def.for).toContain("rifle");
    }
    // Largo y pesado alargan el cañón; corto lo recorta
    const d = 0.014;
    const heavy = buildMuzzle("acc:barrel-heavy", d, 0.9);
    const long = buildMuzzle("acc:barrel-long", d, 0.9);
    const short = buildMuzzle("acc:barrel-short", d, 0.9);
    expect(long.length).toBeGreaterThan(short.length * 3);
    expect(heavy.length).toBeGreaterThan(short.length);
    expect(accessory("acc:barrel-short")!.barrel!.trim).toBeGreaterThan(0);
    expect(accessory("acc:barrel-heavy")!.barrel!.thick).toBeGreaterThan(1);
  });

  it("los modificadores van en la dirección pedida (pesado: daño; largo: alcance; corto: manejo)", () => {
    const heavy = accMods("acc:barrel-heavy")!, long = accMods("acc:barrel-long")!, short = accMods("acc:barrel-short")!;
    expect(heavy.dano).toBeGreaterThan(0);
    expect(long.alcance).toBeGreaterThan(0);
    expect(long.dano ?? 0).toBe(0);
    expect(short.alcance).toBeLessThan(0);
    expect(short.manejo).toBeGreaterThan(0);
    expect(short.cadencia).toBeGreaterThan(0);
  });

  it("se ofrecen y se pueden montar en armas largas sin salirse de la banda", () => {
    let mounts = 0;
    for (const w of many(60)) {
      if (w.type === "pistol" || w.type === "revolver") continue;
      if (!canMount(gen, w, { kind: "muzzle", id: "acc:barrel-long" }).ok) continue;
      const c = structuredClone(w);
      attach(gen, c, newAcc("muzzle", "acc:barrel-long", "rara"));
      expect(mountedAcc(c, "muzzle")).toBe("acc:barrel-long");
      mounts++;
    }
    expect(mounts).toBeGreaterThan(10);
  });
});

describe("calibres de revólver", () => {
  it("hay dos calibres nuevos, uno pequeño y ligero y otro grande y potente", () => {
    expect(REVOLVER_CAL.micro.r).toBeLessThan(REVOLVER_CAL.light.r);
    expect(REVOLVER_CAL.super.r).toBeGreaterThan(REVOLVER_CAL.magnum.r);
    expect(CAL_EFFECT.micro.mods.cadencia!).toBeGreaterThan(1);
    expect(CAL_EFFECT.micro.mods.dano!).toBeLessThan(1);
    expect(CAL_EFFECT.super.mods.dano!).toBeGreaterThan(1);
    expect(CAL_EFFECT.super.recoil).toBeGreaterThan(CAL_EFFECT.magnum.recoil);
    // Arquetipos propios: existen y son revólveres
    expect(PISTOL_ARCHES.find((a) => a.id === "rmicro")?.family).toBe("revolver");
    expect(PISTOL_ARCHES.find((a) => a.id === "rsuper")?.family).toBe("revolver");
  });

  it("el generador produce revólveres de los calibres nuevos con sus medidas", () => {
    const cals = new Set(many(240).filter((w) => w.type === "revolver" && w.tweaks.pistol?.cyl).map((w) => w.tweaks.pistol!.cyl!.cal));
    expect(cals.has("micro")).toBe(true);
    expect(cals.has("super")).toBe(true);
    // La lista de opciones de boca del revólver no incluye cañones sustitutivos (arma corta)
    const rev = many(80).find((w) => w.type === "revolver")!;
    expect(gen.muzzleOptions(rev)).not.toContain("acc:barrel-short");
    expect(ACCESSORIES.filter((a) => a.kind === "muzzle" && a.barrel).length).toBe(3);
  });
});