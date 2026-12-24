// Forja materiales (carril D): el catálogo FORGE (forge.ts:21-32) declara cada clase/destino una
// vez, con coste positivo, y el cálculo (craftCost/reforgeCost/upgradeCost/levelUpCost) lee esa
// tabla; los nombres pintados (fg.cls.*, rarity.*) existen ES+EN. Heredado sin recontar:
// forja-sin-bucle (sin conversión en bucle ni costes decrecientes por uso).
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { CRAFTABLE, FORGE, craftCost, levelUpCost, reforgeCost, upgradeCost, type Craftable } from "../src/game/forge";
import { ACCESSORIES } from "../src/weapons/accessories";
import { ACC_KINDS } from "../src/weapons/accbank";
import { RARITIES } from "../src/weapons/generator";
import type { WeaponSpec } from "../src/weapons/types";
import { getLang, hasKey, setLang, t } from "../src/i18n";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const read = (p: string) => readFileSync(join(ROOT, p), "utf8");
const spec = (p: Record<string, unknown>) => p as unknown as WeaponSpec;

describe("forja materiales: catálogo FORGE ↔ cálculo", () => {
  it("fabricar: las 5 clases (AccKind + module) tienen coste positivo y craftCost devuelve el declarado", () => {
    expect(Object.keys(FORGE.craft).sort()).toEqual([...ACC_KINDS, "module"].sort());
    for (const cls of [...ACC_KINDS, "module"] as const) {
      const c = FORGE.craft[cls];
      expect(c.cr, cls).toBeGreaterThan(0);
      expect(c.dt, cls).toBeGreaterThan(0);
      expect(craftCost({ kind: "light", id: "x", cls } as Craftable)).toBe(c); // forge.ts:117 lee la tabla
      expect(hasKey("en", `fg.cls.${cls}`), `fg.cls.${cls} EN`).toBe(true);
      expect(hasKey("es", `fg.cls.${cls}`), `fg.cls.${cls} ES`).toBe(true);
    }
    // Todo lo fabricable resuelve a un coste declarado. `light` queda fuera a propósito: sus
    // accesorios son legendarios UBGL (accessories.ts:52-55) y CRAFTABLE los excluye (forge.ts:114);
    // la clase sigue declarada porque el tipo Record<AccKind|"module"> la exige (forge.ts:29).
    expect(new Set(CRAFTABLE.map((c) => c.cls))).toEqual(new Set(["muzzle", "device", "optic", "module"]));
    for (const a of ACCESSORIES.filter((a) => a.kind === "light")) expect(a.legendary || a.ubgl, a.id).toBeTruthy();
    for (const c of CRAFTABLE) expect(craftCost(c), c.id).toBe(FORGE.craft[c.cls]);
  });

  it("subir de rareza: destinos poco/rara/epica tras la común, crecientes en CR y DT, con texto rarity.*", () => {
    expect(RARITIES.map((r) => r.id)).toEqual(["comun", "poco", "rara", "epica", "legendaria"]); // generator.ts:119-125
    expect(Object.keys(FORGE.upgrade)).toEqual(["poco", "rara", "epica"]);
    let prev = { cr: 0, dt: 0 };
    for (const id of ["poco", "rara", "epica"] as const) {
      const c = FORGE.upgrade[id]!;
      expect(c.cr, id).toBeGreaterThan(prev.cr);
      expect(c.dt, id).toBeGreaterThan(prev.dt);
      prev = c;
      expect(hasKey("en", `rarity.${id}`), `rarity.${id} EN`).toBe(true);
      expect(hasKey("es", `rarity.${id}`), `rarity.${id} ES`).toBe(true);
    }
    // upgradeCost lee FORGE.upgrade (forge.ts:87): común → poco
    expect(upgradeCost(spec({ rarity: { id: "comun" }, forge: {} }))).toBe(FORGE.upgrade.poco);
    expect(upgradeCost(spec({ rarity: { id: "epica" }, forge: {} }))).toBeNull(); // legendaria nunca por forja (:6,85)
  });

  it("reforjar y nivel: escalares declarados son los que usan las fórmulas, con crecimiento declarado", () => {
    expect(FORGE.reforgeGrowth).toBeGreaterThan(1); // forge.ts:22-23 «crecen con cada intento»
    expect(reforgeCost(spec({ forge: { reforges: 0 } }))).toEqual({ cr: FORGE.reforgeCr, dt: FORGE.reforgeDt });
    expect(reforgeCost(spec({ forge: { reforges: 1 } }))).toEqual({ cr: Math.round(FORGE.reforgeCr * FORGE.reforgeGrowth), dt: Math.round(FORGE.reforgeDt * FORGE.reforgeGrowth) });
    expect(reforgeCost(spec({ forge: { reforges: 2 } })).cr).toBeGreaterThan(reforgeCost(spec({ forge: { reforges: 1 } })).cr);
    // levelUpCost (forge.ts:44-47): destino = nivel+1
    expect(levelUpCost(spec({ level: 0 }))).toEqual({ cr: FORGE.levelUpCr + FORGE.levelUpCrPer * 1, dt: Math.round(FORGE.levelUpDt + FORGE.levelUpDtPer * 1) });
    expect(levelUpCost(spec({ level: 9 })).cr).toBeGreaterThan(levelUpCost(spec({ level: 0 })).cr);
    for (const v of [FORGE.levelUpCr, FORGE.levelUpCrPer, FORGE.levelUpDt, FORGE.levelUpDtPer, FORGE.hackShare, FORGE.campaignPerLevel]) expect(v).toBeGreaterThan(0);
  });
});

describe("forja materiales: textos fg.*", () => {
  it("fg.cls.* son exactamente las 5 clases, ES+EN sin huecos; el resto de fg.* empareja huecos", () => {
    const i18n = read("src/i18n.ts");
    const block = (from: string, to: string) => i18n.slice(i18n.indexOf(from), to ? i18n.indexOf(to, i18n.indexOf(from)) : undefined);
    const clsKeys = (b: string) => [...b.matchAll(/"fg\.cls\.(\w+)": "([^"]*)"/g)].map((x) => x[1]).sort();
    const en = block("const en: Dict", "const es: Dict"), es = block("const es: Dict", "Object.assign(en, MENUS_EN)");
    expect(clsKeys(en)).toEqual([...ACC_KINDS, "module"].sort());
    expect(clsKeys(es)).toEqual(clsKeys(en));
    const ph = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((x) => x[1]).sort().join(",");
    const dict = (b: string) => new Map([...b.matchAll(/"(fg\.[\w.]+|rarity\.[\w.]+)": "([^"]*)"/g)].map((x) => [x[1], x[2]]));
    const EN = dict(en), ES = dict(es);
    for (const k of new Set([...EN.keys(), ...ES.keys()])) {
      expect(EN.has(k), `${k} EN`).toBe(true);
      expect(ES.has(k), `${k} ES`).toBe(true);
      expect(EN.get(k)!.trim(), k).toBeTruthy();
      expect(ph(EN.get(k)!), k).toBe(ph(ES.get(k)!));
    }
  });

  it("t() resuelve fg.cls.* y rarity.* en ambos idiomas, y fg.upgrade con {r} de la rareza", () => {
    const prev = getLang();
    for (const lang of ["en", "es"] as const) {
      setLang(lang);
      for (const cls of [...ACC_KINDS, "module"]) expect(t(`fg.cls.${cls}`), `${cls} ${lang}`).not.toBe(`fg.cls.${cls}`);
      for (const r of RARITIES) expect(t(`rarity.${r.id}`), `${r.id} ${lang}`).not.toBe(`rarity.${r.id}`);
      for (const id of ["poco", "rara", "epica"]) expect(t("fg.upgrade", { r: t(`rarity.${id}`) })).toContain(t(`rarity.${id}`));
    }
    setLang(prev);
  });

  it("consumidores citados en main.ts (solo lectura): botones con los 4 costes y patrón fg.cls dinámico", () => {
    const main = read("src/game/main.ts");
    for (const needle of ["craftCost(c)", "upgradeCost(w)", "reforgeCost(w)", "levelUpCost(w)", "fg.cls.module", "fg.cls.${c.kind}", "rarity.${to}"]) expect(main, needle).toContain(needle);
  });
});
