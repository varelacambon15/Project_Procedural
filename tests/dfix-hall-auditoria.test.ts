// Bloque D (auditoría Hall/Intendencia): el inventario guarda al cerrar, clave hb.use.furniture ES+EN,
// miniaturas (la forja olvida la de la pieza y el uid del escaparate no colisiona por ronda) y bebidas del hall guardan.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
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
