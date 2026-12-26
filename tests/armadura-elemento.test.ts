// Ventajas de elemento (fuego/descarga) y peligros del SHAFT: comprobación del cableado en las fuentes
// (main.ts es demasiado grande para montar su DOM; mismo patrón que cebo-cupula.test.ts).
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
const ROOT = fileURLToPath(new URL("..", import.meta.url));
const src = (f: string) => readFileSync(join(ROOT, "src/game", f), "utf8");

describe("ventajas de elemento y peligros del ascensor", () => {
  it("hurtPlayer recibe el elemento al final y lo pasa a damageTaken sin tocar la categoría", () => {
    const main = src("main.ts");
    expect(main).toMatch(/function hurtPlayer\(dmg: number, kind: "melee" \| "orb" \| "explosive" = "melee", from\?: THREE\.Vector3, origen: "enemigo" \| "otro" = "enemigo", element\?: DamageElement\)/);
    expect(main).toContain("damageTaken(armorT, kind, false, element)");
    // Las oleadas y las incursiones reenvían el elemento hasta hurtPlayer.
    expect(main).toContain("hurtPlayer(dmg, kind, from, undefined, element);");
    expect(main).toContain('hurtPlayer(dmg * (torre.active ? torre.danoEnemigo : 1), kind, undefined, "enemigo", element);');
  });
  it("fuego/láser/gas del ascensor actualizan lastHurtT (lastHurtT antes solo miraba kind !== melee)", () => {
    const main = src("main.ts");
    expect(main).toContain('if (kind !== "melee" || origen === "otro" || element) lastHurtT = lastFightT;');
    expect(main).toContain('hurt: (dmg, element) => hurtPlayer(dmg, "melee", undefined, "otro", element),');
  });
  it("hurtPlayer pasa el elemento a ArmorFx (Disipador con fuego)", () => {
    expect(src("main.ts")).toContain("afx.hurt(dmg, kind, php.value / php.max, php.max, Math.random(), element)");
    expect(src("armorfx.ts")).toContain('if ((kind === "explosive" || element === "fire") && this.has("heatsink")) r.nadeCharge = this.fire("heatsink", true);');
  });
  it("SHAFT pasa fuego en las franjas ardiendo y no inventa elemento para el láser", () => {
    const se = src("shaftevents.ts");
    expect(se).toContain('H.hurt(SHAFT_EV.fireDps * dt, "fire")');
    expect(se).toContain("H.hurt(SHAFT_EV.laserDmg)");
    expect(se).not.toContain('H.hurt(SHAFT_EV.laserDmg, "shock")');
  });
  it("disparadores con elemento: foso de incursión (fuego, categoría orb), zapdrone (shock), orbe enemigo sin elemento", () => {
    expect(src("raid.ts")).toContain('this.hooks.mobs.hitPlayer(4 + this.opt.difficulty, "orb", undefined, "fire");');
    expect(src("waves.ts")).toContain('hitP(x, "melee", "shock")');
    expect(src("waves.ts")).toContain('else if (hit) this.ev.onPlayerHit(o.dmg, "orb");'); // (Orb no guarda elemento: no se toca)
    expect(src("waves.ts")).toContain("hitPlayer(dmg: number, kind: \"melee\" | \"orb\" | \"explosive\" = \"orb\", from?: THREE.Vector3, element?: DamageElement)");
  });
});
