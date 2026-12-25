// HUD de tensión y mapa: el aviso «N en riesgo» se re-pinta al entrar en Defensa (no es zona de tensión) y
// la cuenta atrás del contrarreloj sigue visible con el mapa grande abierto. Aserciones de fuente con el
// mismo patrón de lectura de main.ts que usa hud.test.ts (main.ts es demasiado grande para montar su DOM).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");

describe("HUD de tensión y mapa", () => {
  it("startDefense: creditsHud se llama después de activar dmode (el aviso de la incursión se re-pinta)", () => {
    const fn = main.match(/function startDefense\(\) \{[\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    const activa = fn[0].indexOf("dmode, { active: true"); // el modo Defensa deja de ser zona de tensión
    const repinta = fn[0].indexOf("creditsHud()"); // re-evalúa tensionModeNow() y oculta #tensionrisk
    expect(activa).toBeGreaterThan(-1);
    expect(repinta).toBeGreaterThan(-1);
    expect(repinta).toBeGreaterThan(activa); /* el refresco va DESPUÉS de activar el modo: si no, pinta el estado viejo */
  });
  it("mapa grande: el chip del contrarreloj se crea una vez y solo se ve con mapa abierto y timeLeft activo", () => {
    const radar = main.match(/function radarHud\(dt: number\) \{[\s\S]*?\n  \}/);
    expect(radar).not.toBeNull(); /* el refresco vive en el bucle de fotograma (radarHud), no en un evento */
    if (!radar) return;
    expect((main.match(/const bmTime/g) ?? []).length).toBe(1); /* un solo chip, sin duplicados */
    expect((main.match(/bigEl\.after\(bmTime\)/g) ?? []).length).toBe(1);
    expect(radar[0]).toContain("const tl = bigMap && show ? raid.timeLeft : null;"); /* condición: mapa abierto y en juego */
    expect(radar[0]).toContain("bmTime.hidden = tl === null;"); /* sin cuenta atrás, oculto */
    expect(radar[0]).toContain("bmTime.textContent = `⏱ ${Math.ceil(tl)} s`"); /* mismo formato «⏱ N s» que el HUD */
    expect(main).toMatch(/⏱ \$\{Math\.ceil\(raid\.timeLeft\)\} s/); /* el formato original de #cpobj/#modestatus sigue ahí */
  });
});