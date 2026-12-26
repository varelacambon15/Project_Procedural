// Bloque D (auditoría Hall/Intendencia): el inventario guarda al cerrar, clave hb.use.furniture ES+EN,
// miniaturas (la forja olvida la de la pieza y el uid del escaparate no colisiona por ronda) y bebidas del hall guardan.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import { hasKey, setLang, t } from "../src/i18n";
import { showcaseUid } from "../src/game/ui/shop";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");

describe("Bloque D: Intendencia (inventario) guarda al cerrar", () => {
  it("el hook close del inventario hace resume() y autosave(), igual que taller y tienda", () => {
    const line = main.split("\n").find((l) => l.includes("const invScreen = new InventoryScreen("));
    expect(line).toBeDefined();
    expect(line).toContain("close: () => { resume(); autosave(); }");
    const bench = main.split("\n").find((l) => l.includes("const bench = new WorkshopScreen("));
    const shop = main.match(/const shop = new ShopScreen\([\s\S]*?gen, thumbs\);/)?.[0];
    expect(bench).toContain("close: () => { resume(); autosave(); }");
    expect(shop).toContain("close: () => { resume(); autosave(); }");
  });

  it("todos los cierres del inventario pasan por close() -> hooks.close()", () => {
    const inv = readFileSync(join(ROOT, "src/game/ui/inventory.ts"), "utf8");
    expect(inv).toMatch(/close\(\) \{[^}]*this\.hooks\.close\(\); \}/);
    expect(inv).toContain("if (target.closest(\"[data-close]\")) return this.back();");
    expect(inv).toMatch(/back\(\) \{[\s\S]*?this\.close\(\);/);
  });
});

describe("Bloque D: clave hb.use.furniture para el terminal de Intendencia", () => {
  it("existe en ES y EN con texto traducido (t() no devuelve el literal)", () => {
    for (const [lang, dict] of [["en", MENUS_EN], ["es", MENUS_ES]] as const) {
      expect(hasKey(lang, "hb.use.furniture"), lang).toBe(true);
      expect(dict["hb.use.furniture"]?.trim(), lang).toBeTruthy();
      setLang(lang);
      expect(t("hb.use.furniture"), lang).toBe(dict["hb.use.furniture"]);
      expect(t("hb.use.furniture"), lang).not.toBe("hb.use.furniture");
    }
    setLang("en");
    expect(MENUS_EN["hb.use.furniture"]).not.toBe(MENUS_ES["hb.use.furniture"]);
  });
});

describe("Bloque D: miniaturas (forja y escaparate)", () => {
  it("la forja olvida la miniatura de la pieza antes de redibujarla (misma llamada que el taller)", () => {
    const forge = main.split("\n").filter((l) => /record\(shopState, \{ tier: "forge:(reforge|upgrade|level)"/.test(l));
    expect(forge).toHaveLength(3);
    for (const l of forge) {
      expect(l).toContain("thumbs.forget(it.uid);");
      expect(l.indexOf("thumbs.forget(it.uid);")).toBeLessThan(l.indexOf("inv.changed();"));
    }
    const ws = readFileSync(join(ROOT, "src/game/ui/workshop.ts"), "utf8");
    expect(ws).toContain("this.thumbs.forget(it.uid); this.hooks.changed(it);");
  });

  it("uid de caché del escaparate único por semilla/ronda/ranura (sin colisión a las 100 rondas)", () => {
    expect(showcaseUid(12345, 0, 0)).toBeLessThan(0);
    expect(showcaseUid(12345, 0, 0)).not.toBe(showcaseUid(12345, 1, 0));
    // antes `round % 100` hacía colisionar la ronda 0 con la 100 (misma clave: miniatura de otra pieza)
    expect(showcaseUid(12345, 0, 0)).not.toBe(showcaseUid(12345, 100, 0));
    const keys = new Set<number>();
    for (let r = 0; r < 1000; r++) for (let i = 0; i < 6; i++) keys.add(showcaseUid(424242, r, i));
    expect(keys.size).toBe(6000);
    const shop = readFileSync(join(ROOT, "src/game/ui/shop.ts"), "utf8");
    expect(shop).not.toContain("sc.round % 100");
    expect((shop.match(/showcaseUid\(sc\.seed, sc\.round, /g) ?? []).length).toBe(2);
  });
});

describe("Bloque D: bebidas del hall guardan el gasto", () => {
  it("el hook spend (máquina de bebidas y café) guarda tras anotar el gasto", () => {
    const m = main.match(/spend: \(n\) => \{[\s\S]*?\n    \},/);
    expect(m).not.toBeNull();
    if (!m) return;
    const body = m[0];
    expect(body).toContain("autosave();");
    expect(body.indexOf("autosave();")).toBeGreaterThan(body.indexOf("record(shopState"));
    expect(body.indexOf("autosave();")).toBeLessThan(body.indexOf("return true;"));
  });

  it("los únicos llamantes del hook spend son la máquina de bebidas y el café", () => {
    const hp = readFileSync(join(ROOT, "src/game/hallprops.ts"), "utf8");
    const calls = [...hp.matchAll(/this\.hooks\.spend\((\w+)\)/g)].map((x) => x[1]);
    expect(calls).toEqual(["DRINK_PRICE", "COFFEE_PRICE"]);
  });
});
