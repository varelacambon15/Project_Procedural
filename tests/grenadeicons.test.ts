// Iconos de granada del HUD (estilo Half-Life): una silueta plana monocroma y propia por cada tipo.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { GRENADE_KIND_LIST, type GrenadeKind } from "../src/game/grenades";
import { GRENADE_GLYPH, GRENADE_GLYPH_LIST, grenadeIcon } from "../src/game/grenadeicons";

describe("iconos de granada del HUD", () => {
  it("hay exactamente un icono por cada tipo de granada y todos son distintos", () => {
    expect(GRENADE_GLYPH_LIST.sort()).toEqual([...GRENADE_KIND_LIST].sort());
    expect(new Set(GRENADE_KIND_LIST.map((k) => GRENADE_GLYPH[k])).size).toBe(GRENADE_KIND_LIST.length);
    for (const k of GRENADE_KIND_LIST) expect(GRENADE_GLYPH[k].length).toBeGreaterThan(10);
  });

  it("siluetas planas monocromas (currentColor, sin colores propios) en viewBox 24×24", () => {
    for (const k of GRENADE_KIND_LIST) {
      const g = GRENADE_GLYPH[k];
      expect(g).toMatch(/<(path|circle|rect)/);
      expect(g).not.toMatch(/(fill|stroke)="#|style=|opacity=/i); // sin color ni estilos propios: todo hereda currentColor
      expect(g).not.toMatch(/<svg|<g\b/); // solo formas interiores
    }
    const html = grenadeIcon("frag");
    expect(html).toContain('class="eqicon nadeicon"');
    expect(html).toContain('viewBox="0 0 24 24"');
    expect(html).toContain('fill="currentColor"');
    expect(html).toContain('data-nade-icon="frag"');
    expect(grenadeIcon("shock")).not.toBe(html);
  });

  it("el HUD usa el icono del tipo equipado junto al contador", () => {
    const main = readFileSync("src/game/main.ts", "utf8");
    expect(main).toMatch(/const nadeHud = \(\) => \{[\s\S]*?grenadeIcon\(g\.kind\)/);
    expect(main).toMatch(/grenadeIcon\(g\.kind\)\}\$\{cuenta\(pouch, g\)\}/); expect(main).toMatch(/eqcount">\$\{p\.charges\}<small>\/\$\{g\.charges\}/); // (28/12: cargas o medidor)
  });
});
