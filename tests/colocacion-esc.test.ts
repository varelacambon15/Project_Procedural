// Salir de la colocación con Esc no debe abrir la pausa encima: la transición a «play» limpia la
// entrada (input.flush()), como hacen las demás transiciones. main.ts es demasiado grande para montar
// su DOM: aserción de fuente con el patrón de hud.test.ts / hud-tension.test.ts.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");

describe("salir de colocación (Esc) vuelve a jugar sin pausa fantasma", () => {
  it("stopPlacing llama input.flush() antes de lock (mismo orden que resume)", () => {
    const fn = main.match(/function stopPlacing\(\) \{[\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect(fn[0]).toContain("input.flush()"); // el Esc de la colocación no puede quedar en `pressed`
    const flush = fn[0].indexOf("input.flush()");
    const lock = fn[0].indexOf("input.lock()");
    expect(lock).toBeGreaterThan(-1);
    expect(flush).toBeLessThan(lock); // resume() hace flush y después lock
  });
});
