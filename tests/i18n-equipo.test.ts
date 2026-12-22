// E36: nombres del equipamiento en los dos idiomas. El rastreo de i18n.test.ts solo ve claves literales (`t("x")`);
// aquí se recorren las familias que el código pide con plantilla: `gd.${kind}`/`gd.d.${kind}` (equipamiento, también
// los que vienen de una granada-equipamiento como el orbe), `gr.${kind}`/`gr.desc.${kind}` (granadas), `paint.${id}`
// (pinturas), `type.${type}` (armas) y `rarity.${id}`. Antes faltaban `gd.orb` y otras: el juego enseñaba la clave.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { hasKey } from "../src/i18n";
import { GADGET_KINDS, GADGET_RARITIES } from "../src/game/gadgets";
import { GRENADE_KINDS, GRENADE_RARITIES } from "../src/game/grenades";
import { paints } from "../src/weapons/workshop";
import { RARITIES } from "../src/weapons/generator";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const faltan = (keys: string[]) => (["en", "es"] as const).flatMap((l) => keys.filter((k) => !hasKey(l, k)).map((k) => `${l}:${k}`));
// Tipos de arma: la unión `WeaponType` de types.ts (sin «accessory», que no es un arma que se muestre)
const TYPES = [...readFileSync(`${ROOT}src/weapons/types.ts`, "utf8").match(/export type WeaponType =([^;]+);/)![1].matchAll(/"([a-z]+)"/g)].map((m) => m[1]).filter((x) => x !== "accessory");

describe("E36: textos de equipamiento, pinturas y armas en inglés y en español", () => {
  it("equipamiento: nombre y descripción de cada tipo", () => {
    const ks = Object.keys(GADGET_KINDS);
    expect(faltan(ks.flatMap((k) => [`gd.${k}`, `gd.d.${k}`]))).toEqual([]);
  });
  it("granadas: nombre y descripción de cada tipo", () => {
    const ks = Object.keys(GRENADE_KINDS);
    expect(faltan(ks.flatMap((k) => [`gr.${k}`, `gr.desc.${k}`]))).toEqual([]);
  });
  it("pinturas: nombre de cada acabado", () => {
    expect(faltan(paints().map((p) => `paint.${p.id}`))).toEqual([]);
  });
  it("armas: nombre de cada tipo y de cada rareza", () => {
    expect(TYPES.length).toBeGreaterThan(8);
    const rar = new Set([...RARITIES.map((r) => r.id), ...GADGET_RARITIES, ...GRENADE_RARITIES]);
    expect(faltan([...TYPES.map((x) => `type.${x}`), ...[...rar].map((r) => `rarity.${r}`)])).toEqual([]);
  });
});
