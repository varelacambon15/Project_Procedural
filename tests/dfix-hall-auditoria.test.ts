// Bloque D (auditoría Hall/Intendencia): el inventario guarda al cerrar, clave hb.use.furniture ES+EN,
// miniaturas (la forja olvida la de la pieza y el uid del escaparate no colisiona por ronda) y bebidas del hall guardan.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";
import { hasKey, setLang, t } from "../src/i18n";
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
