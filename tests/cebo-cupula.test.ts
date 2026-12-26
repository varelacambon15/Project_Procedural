// Cebo de Permuta y cúpula de contención, según el texto visible de cada súper:
// - sp.d.swap: «los suyos le disparan a él durante {a} s» → solo el daño ENEMIGO va al cebo
//   (tu Carga inestable y los peligros del ascensor te llegan a ti, como sin cebo).
// - sp.d.dome: «no entran disparos ni esferas de FUERA» → quien ya entró en la cúpula sí puede dañar al jugador.
// Aserciones de fuente con el patrón hud-tension (main.ts es demasiado grande para montar su DOM).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");

describe("Cebo de Permuta: solo el daño enemigo va al cebo", () => {
  it("hurtPlayer recibe el origen y el cebo solo traga daño enemigo", () => {
    const fn = main.match(/function hurtPlayer\([\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect(fn[0]).toMatch(/origen: "enemigo" \| "otro" = "enemigo"/); // discriminador de fuente en la firma
    expect(fn[0]).toContain('if (sfx.decoyPos && origen === "enemigo") { sfx.cobraCebo(dmg); return; }');
  });
  it("el auto-daño del arma y los peligros del ascensor NO van al cebo", () => {
    expect(main).toContain('hurt(dmg) { hurtPlayer(dmg, "melee", undefined, "otro"); },'); // gun.ts selfBlast (Carga inestable)
    expect(main).toContain('hurt: (dmg) => hurtPlayer(dmg, "melee", undefined, "otro"),'); // shaftevents: fuego/gas/láser
  });
  it("el daño enemigo sigue yendo al cebo (llamantes con origen por defecto)", () => {
    expect(main).toContain("hurtPlayer(dmg, kind, from);"); // oleadas (waves.onPlayerHit)
    expect(main).toMatch(/hurt: \(dmg, from\) => hurtPlayer\(dmg, "orb", from\),/); // cacería del clon
    expect(main).toMatch(/hiere: \(dmg, de\) => \{ hurtPlayer\(dmg, "orb", de\);/); // torre
    expect(main).toMatch(/explota\(at, radio, dano\) \{[^]*?hurtPlayer\(dano \* \(1 - 0\.5 \* d \/ radio\), "orb", at\);/); // autodestrucción enemiga (torre)
  });
});

describe("Cúpula: para lo de fuera, no lo que ya está dentro", () => {
  it("el escudo solo anula el daño de origen fuera (o de origen desconocido)", () => {
    expect(main).toContain("if (sfx.shieldsPlayer(player.pos) && !(from && sfx.shieldsPlayer(from))) return;");
  });
  it("quien dispara desde dentro no queda protegido por la cúpula del jugador", () => {
    const fn = main.match(/function hurtPlayer\([\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect(fn[0]).not.toContain("if (sfx.shieldsPlayer(player.pos)) return;"); // el bloqueo total antiguo no puede quedar
  });
});