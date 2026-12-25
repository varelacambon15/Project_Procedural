// «Reducir destellos» cubre todo lo que parpadea o llena la pantalla de golpe: cada uno de esos sitios mira el ajuste.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
const src = (f: string) => readFileSync(new URL(`../src/game/${f}`, import.meta.url), "utf8");
describe("reducir destellos", () => {
  it("la aparición y desaparición al azar de una malla (parpadeo) siempre depende del ajuste", () => {
    for (const f of ["dummies.ts", "shaftevents.ts", "gadgetfx.ts", "clonehunt.ts", "hallprops.ts", "pickups.ts", "world.ts", "campo.ts", "nightcity.ts"]) {
      const lines = src(f).split("\n").filter((l) => /(visible|flick|opacity)\s*=[^=].*(Math\.random\(\) [<>] 0\.0|Math\.sin\([^)]*\) > (0\.98|-0\.6|0))/.test(l));
      expect(lines.filter((l) => !l.includes("reduceFlash")).map((l) => l.trim()), f).toEqual([]);
    }
  });
  it("el aviso de que un arma del suelo caduca pasa a un pulso lento y los rótulos de la cacería no se apagan de golpe", () => {
    expect(src("pickups.ts")).toMatch(/p\.root\.visible = p\.mark\.group\.visible = left > 10 \|\| Math\.sin\(p\.t \* \(settings\.reduceFlash \? 3 :/);
    expect(src("clonehunt.ts")).toContain("const off = !settings.reduceFlash &&");
  });
  it("la inversión de colores al parar el tiempo no salta y las animaciones de golpe se apagan por CSS", () => {
    expect(src("main.ts")).toMatch(/"tsinv", stopped && tsInvT > 0 && !settings\.reduceFlash/);
    const css = src("game.css") + src("menus.css");
    for (const sel of ["#heat.over i", ".dmg.bump", "#phealth.gain .ptrack.hp::before", "#dmgflash.on", "#superflash.on", "#crhud.gain", ".capsule", "#savedot::before", "#inventory:not([hidden])"]) expect(css, sel).toContain(`body.reduce-flash ${sel}`);
  });
});
