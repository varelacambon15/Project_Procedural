// Diagnóstico 17/12/2026 (lista, punto 6): SPAS-12, GB3, 3KB, Basilisk y K79-RB.
// w-spas12 sigue en el manifiesto como arma entera (solo body, sin modular ni pozo de cargador): se puede cargar
// en partidas guardadas, pero no sale en el sorteo por la regla «ninguna arma entera». GB3, 3KB, Basilisk y K79-RB
// no son ids ni etiquetas del manifiesto: son designaciones técnicas generadas por hash (nombre cosmético).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import type { Manifest } from "../src/weapons/types";

const manifest: Manifest = JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8"));
const gen = new WeaponGenerator(manifest);

describe("armas de la lista de la sesión 1", () => {
  it("w-spas12 sigue en el manifiesto como arma entera, pero no entra en el sorteo", () => {
    const spas = manifest.weapons.find((w) => w.id === "w-spas12")!;
    expect(spas.parts.map((p) => p.role)).toEqual(["body"]);
    expect(spas.modular).toBeFalsy();
    expect(spas.sockets.magazine).toBeUndefined();
    expect(gen.byId.get("w-spas12")).toBe(spas); // (legible en partidas guardadas)
    for (let s = 0; s < 25; s++) {
      const w = gen.generate(s, "shotgun");
      expect(w.parts[0].from).not.toBe("w-spas12");
      expect(w.layout).not.toBe("body");
    }
  }, 30000);

  it("ninguna arma generada sale como modelo entero (layout body)", () => {
    for (const t of gen.types) expect(gen.generate(0, t).layout).not.toBe("body");
  }, 30000);

  it("GB3, 3KB, Basilisk y K79-RB no son ids ni etiquetas del manifiesto (son nombres generados)", () => {
    const names = new Set(manifest.weapons.flatMap((w) => [w.id, w.label ?? ""]));
    for (const n of ["GB3", "3KB", "Basilisk", "K79-RB"]) expect(names.has(n)).toBe(false);
  });
});
