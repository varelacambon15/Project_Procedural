// Bloque D (auditoría Hall/Intendencia): el inventario guarda al cerrar, prompt de Intendencia por fs.use (sin clave muerta hb.use.furniture),
// miniaturas (la forja olvida la de la pieza y el uid del escaparate no colisiona por ronda ni con el espacio de revelado) y bebidas del hall guardan.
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

describe("Bloque D: prompt del terminal de Intendencia por fs.use (sin clave muerta)", () => {
  it("fs.use existe ES+EN con su texto específico y no queda hb.use.furniture", () => {
    const esperado = { en: "Quartermaster: gear and fun for the hall", es: "Intendencia: equipa el hall y diviértete" } as const;
    for (const [lang, dict] of [["en", MENUS_EN], ["es", MENUS_ES]] as const) {
      expect(hasKey(lang, "fs.use"), lang).toBe(true);
      expect(hasKey(lang, "hb.use.furniture"), lang).toBe(false);
      expect("hb.use.furniture" in dict, lang).toBe(false);
      setLang(lang);
      expect(t("fs.use"), lang).toBe(esperado[lang]);
      expect(t("fs.use"), lang).not.toBe("fs.use");
    }
    setLang("en");
    expect(MENUS_EN["fs.use"]).not.toBe(MENUS_ES["fs.use"]);
  });

  it("main intercepta furniture con fs.use antes de la rama HALL_PROP/hallProps.prompt (hb.use.*)", () => {
    const promptFs = main.indexOf('near.id === "furniture") $("prompt").innerHTML = `${key}${t("fs.use")}`');
    const promptHall = main.indexOf('HALL_PROP.has(near.id)) $("prompt").innerHTML = `${key}${hallProps.prompt(');
    expect(promptFs).toBeGreaterThanOrEqual(0);
    expect(promptHall).toBeGreaterThan(promptFs);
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

  it("uid del escaparate nunca cae en [-1e9,-1] (espacio del revelado, shop.ts:567) en los bordes y sigue única", () => {
    for (const seedMod of [0, 62, 63]) {
      for (const slot of [0, 5]) {
        const uid = showcaseUid(seedMod, 0, slot);
        expect(uid, `seed%1e6=${seedMod} slot=${slot}`).toBeLessThan(-1e9);
        expect(uid, `seed%1e6=${seedMod} slot=${slot}`).toBeLessThan(0);
      }
      // también con un millón más de semilla (entra por seed % 1e6)
      expect(showcaseUid(seedMod + 1_000_000, 0, 0)).toBeLessThan(-1e9);
    }
    const keys = new Set<number>();
    for (const seed of [0, 62, 63, 999_999, 54321, 12345]) for (const round of [0, 1, 100, 999_999]) for (let slot = 0; slot <= 5; slot++) keys.add(showcaseUid(seed, round, slot));
    expect(keys.size).toBe(6 * 4 * 6);
    for (const uid of keys) expect(uid).toBeLessThan(-1e9);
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
