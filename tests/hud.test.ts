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
  it("minirradar circular arriba a la derecha con regla de brújula", () => {
    expect(html).toContain('id="radarhud"');
    expect(css).toMatch(/#radarhud \.rdisc \{[^}]*border-radius: 50%/);
    expect(css).toMatch(/#radarhud \.rtape/);
    expect(main).toContain("radarHud(");
    expect(css).toMatch(/body\.touch #radarhud \{ display: none/);
  });
  it("ámbar de munición por estado (no por posición), cifra de vida con contraste y equipo centrado abajo", () => {
    expect(main).toContain('class="ld"');
    expect(css).not.toMatch(/#ammo \.ld \{ color/); /* el último dígito no lleva ámbar fijo */
    expect(css).toMatch(/#ammo\.low \.ld \{ color: var\(--hud-warn\)/); /* solo ámbar dentro del estado low */
    expect(css).toMatch(/#ammo\.low \{ color: var\(--hud-crit\)/);
    expect(main).toMatch(/lowAmmo[^;]*cargador \* 0\.25/); /* el umbral de low decide, no la posición */
    expect(css).toMatch(/#phealth #phpnum \{[^}]*color-mix[^}]*text-shadow[^}]*\}/); /* cifra clareada + halo */
    expect(css).not.toMatch(/#phealth #phpnum \{[^}]*background/); /* sin fondo opaco */
    expect(css).toMatch(/#eqdock \{[^}]*left: 50%/);
  });
  it("variables del HUD en un único bloque y curación sin parpadeo", () => {
    expect(css).toMatch(/:root \{[^}]*--hud-line[^}]*--hud-accent[^}]*--hud-warn[^}]*--hud-crit/);
    expect(css).toMatch(/#phealth\.gain \.ptrack\.hp::before \{ animation: hpgain/);
    expect(css).toMatch(/body\.reduce-flash #phealth\.gain \.ptrack\.hp::before \{ animation: none/);
  });
});
