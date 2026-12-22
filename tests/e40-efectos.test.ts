import { describe, expect, it } from "vitest";
import { EffectRunner, effectDef } from "../src/weapons/effects";
import { hasKey } from "../src/i18n";
import type { FireMode, WeaponSpec } from "../src/weapons/types";

type R = EffectRunner<string, number>;
const mk = (id: string, fireMode: FireMode = "auto"): R => new EffectRunner<string, number>({
  effects: [{ id, tier: effectDef(id)!.tier, family: effectDef(id)!.family, icon: "", color: "" }], fireMode, stats: { cargador: 30, precision: 60 },
} as unknown as WeaponSpec);
const shot = (r: R, o: Partial<Parameters<R["shot"]>[0]> = {}) => r.shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1, ...o });
const tick = (r: R, dt: number, o: Partial<Parameters<R["tick"]>[1]> = {}) => r.tick(dt, { aiming: false, firing: false, sprinting: false, ...o });
const hit = (r: R, target = "a", now = 0) => r.afterHit({ target, point: 0, dmg: 40, crit: false, baseDmg: 40, now });
const mult = (r: R, target = "a", now = 0) => r.hitMult({ full: false, big: false, target, now });
const kill = (r: R, target = "a") => r.kill({ target, point: 0, baseDmg: 40, mag: 30 });
const texts = (...ids: string[]) => { for (const id of ids) for (const l of ["en", "es"] as const) { expect(hasKey(l, `fx.${id}`), id).toBe(true); expect(hasKey(l, `fx.${id}.d`), id).toBe(true); } };

describe("E40 · tanda 6", () => {
  it("aliento de combate: +6 % de cadencia a los 10 s; se pierde con daño o tras 4 s sin impactos", () => {
    const r = mk("battlebreath");
    const fight = (s: number) => { for (let i = 0; i < s; i++) { hit(r); tick(r, 1); } };
    fight(9); expect(r.rateMult()).toBe(1);
    fight(1); expect(r.rateMult()).toBeCloseTo(1.06);
    r.hurt(); expect(r.rateMult()).toBe(1);
    fight(10); expect(r.rateMult()).toBeCloseTo(1.06);
    tick(r, 4.1); expect(r.rateMult()).toBe(1);
  });
  it("térmica: +35 % en disparos alternos, por objetivo y durante 2 s", () => {
    const r = mk("thermal"), m: number[] = [];
    for (let i = 0; i < 4; i++) { shot(r); m.push(mult(r, "a", i * 0.1)); hit(r, "a", i * 0.1); }
    expect(m.map((x) => +x.toFixed(2))).toEqual([1, 1.35, 1, 1.35]);
    shot(r); hit(r, "a", 1); shot(r);
    expect(mult(r, "b", 1.1)).toBe(1);
    expect(mult(r, "a", 3.1)).toBe(1);
  });
  it("térmica: los perdigones de un mismo disparo no se aprovechan de su propia marca", () => {
    const r = mk("thermal");
    shot(r); for (let p = 0; p < 3; p++) { expect(mult(r)).toBe(1); hit(r); }
    shot(r); for (let p = 0; p < 3; p++) { expect(mult(r)).toBeCloseTo(1.35); hit(r); }
    shot(r); expect(mult(r)).toBe(1);
  });
  it("cadena de bajas: 3 bajas con menos de 3 s entre ellas cargan un solo rayo a 3 enemigos", () => {
    const r = mk("killchain"), bolt = { type: "chain", from: "z", dmg: 48, n: 3, range: 12 };
    kill(r); tick(r, 2.9); kill(r); expect(hit(r, "z")).toEqual([]);
    tick(r, 2.9); kill(r);
    expect(hit(r, "z")).toEqual([bolt]); expect(hit(r, "z")).toEqual([]);
    kill(r); kill(r); tick(r, 3.1); kill(r); expect(hit(r, "z")).toEqual([]);
  });
  it("conversión elemental: rota al recargar, con la penalización de cada elemento", () => {
    const r = mk("elemcycle"), seen: unknown[] = [];
    for (let i = 0; i < 4; i++) { const s = shot(r); seen.push([s.element, +s.dmg.toFixed(2), +r.rateMult().toFixed(2)]); r.reloadEnd(); }
    expect(seen).toEqual([["fuego", 1, 1], ["electrico", 0.9, 1], ["explosive", 0.85, 0.7], ["fuego", 1, 1]]);
    const semi = mk("elemcycle", "semi"); semi.reloadEnd(); semi.reloadEnd(); expect(semi.rateMult()).toBe(1);
  });
  it("textos en español y en inglés", () => texts("battlebreath", "thermal", "killchain", "elemcycle"));
});
