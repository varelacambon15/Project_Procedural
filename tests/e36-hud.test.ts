// E36: arreglos del HUD (estructura y reglas leídas del código; el aspecto se revisó con capturas en puente/capturas/e36).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const html = readFileSync(join(ROOT, "index.html"), "utf8");
const css = readFileSync(join(ROOT, "src/game/game.css"), "utf8");
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");

describe("E36-3: cifra del escudo junto a la vida", () => {
  it("#pshnum está dentro de #phealth, en la columna de cifras y encima de la vida", () => {
    const ph = html.match(/<div class="hud[^"]*" id="phealth"[^\n]*/)![0];
    expect(ph).toMatch(/<span class="pnums"><b id="pshnum" hidden><\/b><b id="phpnum"><\/b><\/span>/);
    expect(css).toMatch(/#phealth #pshnum \{[^}]*color: #9fdcff/); /* mismo azul que la barra del escudo */
    expect(css).toMatch(/#phealth #pshnum\[hidden\] \{ display: none; \}/);
  });
  it("sale del escudo real (pshield) y se oculta sin escudo, como su barra", () => {
    expect(main).toMatch(/shn\.hidden = shMax <= 0; if \(shMax > 0\) shn\.textContent = `\$\{Math\.ceil\(pshield\.value\)\}`;/);
  });
});
