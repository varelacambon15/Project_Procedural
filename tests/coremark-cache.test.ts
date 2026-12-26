// Rendimiento (menor, mismo patrón que 37c82605 en las etiquetas): el marcador del núcleo de Defensa
// reconstruía coreMark.innerHTML cada fotograma (solo cambia la distancia redondeada) y proyectaba con
// pos.clone().setY().project() cada fotograma. Aserciones de fuente con el patrón hud-tension (main.ts es
// demasiado grande para montar su DOM) sobre la función coreMarkHud y sus dos ocultaciones.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");

describe("marcador del núcleo de Defensa (coreMarkHud)", () => {
  const fn = main.match(/function coreMarkHud\(\) \{[\s\S]*?\n  \}/);

  it("proyecta sobre un temporal reutilizado, no con .clone() por fotograma", () => {
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect(fn[0]).not.toContain(".clone()"); // antes: defense.core.pos.clone().setY(2.2).project(camera)
    expect(fn[0]).toContain("project(camera)"); // la proyección por fotograma se mantiene (depende de la cámara)
  });

  it("solo reescribe innerHTML si el texto (distancia ya redondeada) cambia", () => {
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect((main.match(/let coreMarkSig/g) ?? []).length).toBe(1); // una sola caché del último texto escrito
    const cmp = fn[0].indexOf("!== coreMarkSig");
    const set = fn[0].indexOf("coreMark.innerHTML =");
    expect(cmp).toBeGreaterThan(-1); // compara con el último texto antes de escribir
    expect(set).toBeGreaterThan(-1);
    expect(cmp).toBeLessThan(set); // la comparación guarda la escritura
    expect(fn[0]).toContain("${dist} m"); // el texto mostrado no cambia (distancia redondeada como hoy)
  });

  it("ocultar (fuera de juego y defenseEnd) solo pone display:none: el HTML cacheado sigue siendo válido", () => {
    const hides = (main.match(/coreMark\.style\.display = "none"/g) ?? []).length;
    expect(hides).toBe(2); // coreMarkHud fuera de play y defenseEnd
    for (const line of main.split("\n")) {
      if (!line.includes('coreMark.style.display = "none"')) continue;
      expect(line).not.toContain("innerHTML"); // ocultar no vacía el HTML del elemento
      expect(line).not.toContain("coreMarkSig"); // ni invalida la caché: al reaparecer, mismo texto = sin reescritura
    }
  });
});