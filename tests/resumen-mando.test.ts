// Cerrar el resumen con el mando (Ⓑ → back() → closeRaidMenu) dejaba vivo el keydown del resumen en
// captura: después Esc no abría pausa y Espacio/Enter pulsaban el botón oculto (carga y toHall).
// Aserción de fuente (main.ts no es montable): closeRaidMenu debe retirar sumCleanup como el botón.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");

describe("el resumen no deja captura viva al cerrarse por mando", () => {
  it("closeRaidMenu retira sumCleanup antes de ocultar el menú (como el botón «Aceptar»)", () => {
    const fn = main.match(/function closeRaidMenu\(\) \{.*\}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect(fn[0]).toContain("sumCleanup?.()");
    expect(fn[0]).toContain("sumCleanup = null");
    const limpieza = fn[0].indexOf("sumCleanup?.()");
    const oculta = fn[0].indexOf('$("raidmenu").hidden = true');
    expect(oculta).toBeGreaterThan(-1);
    expect(limpieza).toBeLessThan(oculta); // mismo orden que el handler de data-sumok
  });
});
