// E08 · pulido del HUD: latido solo en el arma, mapa de sala y barra de vida.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { infoModHudLayer } from "../src/game/ui/modulehud";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const css = readFileSync(join(ROOT, "src/game/game.css"), "utf8");
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
const moduleHud = readFileSync(join(ROOT, "src/game/ui/modulehud.ts"), "utf8");
const start = readFileSync(join(ROOT, "src/game/ui/start.ts"), "utf8");
const shop = readFileSync(join(ROOT, "src/game/ui/shop.ts"), "utf8");
const menusCss = readFileSync(join(ROOT, "src/game/menus.css"), "utf8");

describe("E08 · heartbeat", () => {
  it("el sensor de latidos no tiene icono en el HUD de la izquierda (solo en la pantalla del arma)", () => {
    expect(infoModHudLayer("mod-heartbeat")).toBeNull();
    expect(infoModHudLayer("mod-targetmark")).toBe("mark");
    expect(infoModHudLayer("mod-ammogauge")).toBe("ammo");
    expect(infoModHudLayer("mod-flankalert")).toBe("flank");
    expect(infoModHudLayer(null)).toBeNull();
    expect(moduleHud).not.toContain("drawHeart");
    expect(moduleHud).not.toContain("mod-heart");
    expect(main).not.toMatch(/modHud\.drawHeart/);
    expect(main).toMatch(/gun\.drawInfoHeart\(blips, ph\)/);
    expect(css).not.toMatch(/#modulehud \.mod-heart/);
  });
});

describe("E08 · mapa de sala y vuelta al radar", () => {
  it("conserva el radar y añade el lienzo del mapa en #radarhud", () => {
    expect(html).toMatch(/id="radarhud"[^>]*>.*class="rtape".*class="rdisc".*class="rmap"/);
    expect(main).toContain("radarHud(");
    expect(main).toContain("floorPlanNow(");
    expect(css).toMatch(/#radarhud\.map \.rdisc/);
    expect(css).toMatch(/#radarhud \.rmap/);
  });
  it("el ajuste minimap existe, tiene interruptor en Ajustes y textos en los dos idiomas", async () => {
    expect(start).toMatch(/toggle\("minimap"\)/);
    expect(main).toMatch(/settings\.minimap/);
    const { hasKey } = await import("../src/i18n");
    expect(hasKey("en", "set.minimap")).toBe(true);
    expect(hasKey("es", "set.minimap")).toBe(true);
  });
});

describe("E08 · barra de vida", () => {
  it("conserva las anclas y añade un marco fino coherente con el escudo sin tocar la parte del escudo", () => {
    expect(css).toMatch(/#phealth \.ptrack\.hp \{ height: 16px; \}/);
    expect(css).toMatch(/#phealth \.ptrack\.hp \{[^}]*box-shadow:[^}]*var\(--hud-hp\)/);
    expect(css).toMatch(/#phealth\.hp-v2 \.ptrack\.hp i \{[^}]*box-shadow: inset 0 1px 0/);
    expect(css).toMatch(/#phealth \.ptrack\.shield \{ height: 7px; \}/);
    expect(css).toMatch(/#phealth \.ptrack\.shield::after/);
    expect(css).toMatch(/#phealth #phpnum \{[^}]*color-mix[^}]*text-shadow[^}]*\}/);
    expect(css).not.toMatch(/#phealth #phpnum \{[^}]*background/);
  });
});

describe("E08 · icono del arma una sola vez en la cápsula de tienda", () => {
  it("la cápsula abierta no repite la foto: el icono solo va en la ficha (.revealimg)", () => {
    // Antes había dos <img> con la misma miniatura: data-capsule-thumb (cápsula) y data-reveal-thumb (ficha).
    expect(shop).not.toContain("data-capsule-thumb");
    expect(shop.match(/data-reveal-thumb/g)).toHaveLength(2); // markup + selector que rellena la foto
    expect(shop).toMatch(/<div class="capsule open"><i><\/i><\/div><div class="result"><div class="revealimg"><img data-reveal-thumb alt=""><\/div>/);
    expect(menusCss).not.toMatch(/\.capsule img\b/);
    expect(menusCss).toMatch(/\.revealimg img\b/);
  });
});
