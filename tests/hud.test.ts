// HUD de combate: comprueba la estructura mínima del marcado y los estilos (vida segmentada,
// munición con icono, equipo con contador y tecla, objetivo en una línea).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const css = readFileSync(join(ROOT, "src/game/game.css"), "utf8");
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
describe("HUD de combate", () => {
  it("vida y escudo en barras segmentadas con cifra", () => {
    expect(html).toContain('id="phealth"');
    expect(html).toContain('class="ptrack hp"');
    expect(html).toContain('id="pshield"');
    expect(html).toContain('id="phpnum"');
    expect(css).toMatch(/#phealth \.ptrack::after/);
    expect(css).toContain("repeating-linear-gradient");
  });
  it("munición con icono del arma y sin la línea wtype", () => {
    expect(html).toContain('id="wicon"');
    expect(html).toContain('id="ammo"');
    expect(html).not.toContain('id="wtype"');
    expect(main).toContain("WEAPON_ICONS");
    expect(main).not.toContain('$("wtype")');
  });
  it("equipo como iconos con contador y tecla", () => {
    expect(html).toContain('id="eqdock"');
    expect(main).toContain("eqIcon(");
    expect(main).toContain("eqcount");
    expect(main).toContain("eqkey");
    expect(main).toContain("eqKey(");
  });
  it("objetivo y estado del modo en una línea arriba", () => {
    expect(html).toContain('id="cpobj"');
    expect(html).toContain('id="modestatus"');
    expect(css).toMatch(/#cpobj \{[^}]*display: flex/);
    expect(css).toMatch(/#modestatus \{[^}]*left: 50%/);
  });
});
