import { describe, expect, it } from "vitest";
import { CHAIN_RANGE, EffectRunner, chainHops, effectDef, EFFECTS_B, isThrownGun, pickEffect } from "../src/weapons/effects";
import { BOOMERANG, boomerangAt, legsHeading, orbitVelocity } from "../src/game/thrownguns";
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

describe("E40 · tanda 7", () => {
  it("doble recarga: solo con el cargador vacío", () => {
    const r = mk("doublereload");
    r.reloadStart(0, 40); expect(r.reloadEnd()).toEqual([{ type: "reloadOther" }]); expect(r.reloadEnd()).toEqual([]);
    r.reloadStart(5, 40); expect(r.reloadEnd()).toEqual([]);
    r.reloadStart(0, 40); r.reloadStart(1, 40); expect(r.reloadEnd()).toEqual([]); // (la vacía se canceló)
  });
  it("ventana de oportunidad: +25 % al deslizarse y 3 s después", () => {
    const r = mk("opportunity"); expect(shot(r).dmg).toBe(1);
    tick(r, 0.1, { sliding: true }); expect(shot(r).dmg).toBeCloseTo(1.25);
    tick(r, 2.9); expect(shot(r).dmg).toBeCloseTo(1.25);
    tick(r, 0.2); expect(shot(r).dmg).toBe(1);
  });
  it("lluvia ácida: 4 + 5 % del daño por segundo y pila, hasta 3 pilas de 4 s", () => {
    const r = mk("acidrain"), dps = (now: number, t = "a") => (hit(r, t, now)[0] as { dps: number }).dps;
    expect(hit(r, "z")).toEqual([{ type: "dot", target: "z", dps: 6, seconds: 4 }]);
    expect([dps(0), dps(1), dps(2), dps(3)]).toEqual([6, 12, 18, 18]);
    expect(dps(3, "b")).toBe(6); expect(dps(7.1)).toBe(6);
  });
  it("modo de ruptura: 10 impactos dan 6 s de automático con −35 % de retroceso", () => {
    const r = mk("breakmode", "semi");
    for (let i = 0; i < 9; i++) hit(r);
    expect(r.fireMode("semi")).toBe("semi"); expect(shot(r).recoil).toBe(1);
    hit(r); expect(r.fireMode("semi")).toBe("auto"); expect(shot(r).recoil).toBeCloseTo(0.65);
    for (let i = 0; i < 10; i++) hit(r); // (no se acumula mientras dura)
    tick(r, 6.1); expect(r.fireMode("semi")).toBe("semi"); expect(r.ammoPerShot()).toBe(1);
  });
  it("modo por apuntado: ráfaga de 3 en cadera; al apuntar, tiro suelto con +45 %", () => {
    const r = mk("aimmode");
    expect(r.fireMode("auto")).toBe("burst"); expect(r.burstSize()).toBe(3); expect(shot(r).dmg).toBe(1);
    tick(r, 0.1, { aiming: true });
    expect(r.fireMode("auto", true)).toBe("burst"); expect(shot(r, { aiming: true }).dmg).toBe(1); // (ráfaga ya empezada)
    expect(r.fireMode("auto")).toBe("semi"); expect(shot(r, { aiming: true }).dmg).toBeCloseTo(1.45);
    expect(mk("thermal").fireMode("auto")).toBe("auto"); expect(mk("thermal").burstSize()).toBeNull();
  });
  it("textos en español y en inglés", () => texts("doublereload", "opportunity", "acidrain", "breakmode", "aimmode"));
});

describe("E40 · tanda 8 (legendarias)", () => {
  it("cañón fantasma: réplica de ×2,5 cada 7 disparos; en escopetas cuenta todos los perdigones", () => {
    const r = mk("ghostcannon"), after = (n: number, echo = false) => r.afterShot({ shotCount: n, firstHit: null, echo, baseDmg: 40, hitAny: false });
    shot(r); for (let n = 1; n < 7; n++) expect(after(n)).toEqual([]);
    expect(after(7)).toEqual([{ type: "ghost", dmg: 100, range: 120 }]); expect(after(7, true)).toEqual([]);
    shot(r, { pellets: 8 }); expect(after(14)).toEqual([{ type: "ghost", dmg: 800, range: 120 }]);
  });
  it("familia de armas lanzables: explosión proporcional a las balas que quedaban y recarga un 40 % más rápida", () => {
    const base = 40 * (2 + 0.5 * 10); // (la de Usar y tirar)
    expect(mk("throwaway").reloadStart(10, 40)).toEqual([{ type: "throwGun", dmg: base }]);
    expect(mk("legs").reloadStart(10, 40)).toEqual([{ type: "throwGun", mode: "legs", dmg: base * 0.5, aux: { shot: 18, every: 0.25, seconds: 5, range: 25, speed: 3.5 } }]);
    expect(mk("boomerang").reloadStart(10, 40)).toEqual([{ type: "throwGun", mode: "boomerang", dmg: base * 0.6, aux: { shot: 14, every: 0.2, range: 10, targets: 3 } }]);
    expect(mk("orbit").reloadStart(10, 40)).toEqual([{ type: "throwGun", mode: "orbit", dmg: base, aux: { seconds: 6, range: 30, speed: 8 } }]);
    for (const id of ["throwaway", "bloodhound", "scatterbrain", "legs", "boomerang", "orbit"]) { expect(isThrownGun(id)).toBe(true); expect(mk(id).reloadMult(0)).toBeCloseTo(0.6); }
    expect(isThrownGun("partingshot")).toBe(false); expect(isThrownGun(null)).toBe(false);
  });
  it("bumerán: sale de la mano, llega a 9 m, abre 3 m a cada lado y explota de vuelta a unos 3 m", () => {
    expect(boomerangAt(0)).toEqual({ fwd: 0, side: 0 });
    expect(boomerangAt(0.5).fwd).toBeCloseTo(9); expect(boomerangAt(0.25).side).toBeCloseTo(3); expect(boomerangAt(0.75).side).toBeCloseTo(-3);
    expect(boomerangAt(BOOMERANG.boomAt).fwd).toBeGreaterThan(2.5); expect(boomerangAt(BOOMERANG.boomAt).fwd).toBeLessThan(3.5);
  });
  it("patas: recto si hay sitio, al lado despejado si hay pared y media vuelta en un callejón", () => {
    const free = (f: number, l: number, r: number) => (y: number) => (Math.abs(y) < 0.1 ? f : y > 0 ? l : r);
    expect(legsHeading(0, free(3, 3, 3))).toBe(0);
    expect(legsHeading(0, free(0.3, 1, 3))).toBeCloseTo(-Math.PI / 2); expect(legsHeading(0, free(0.3, 3, 1))).toBeCloseTo(Math.PI / 2);
    expect(legsHeading(0, free(0.3, 0.3, 0.3))).toBeCloseTo(Math.PI);
  });
  it("órbita: alcanza al objetivo sin pasar de su velocidad y se frena si no hay ninguno", () => {
    let v = { x: 0, y: 0, z: 6 }; const p = { x: 0, y: 0, z: 0 }, target = { x: 10, y: 1, z: 0 }; let min = 99;
    for (let i = 0; i < 180; i++) { v = orbitVelocity(v, p, target, 8, 1 / 60); expect(Math.hypot(v.x, v.y, v.z)).toBeLessThanOrEqual(8.001); p.x += v.x / 60; p.y += v.y / 60; p.z += v.z / 60; min = Math.min(min, Math.hypot(target.x - p.x, target.y - p.y, target.z - p.z)); }
    expect(min).toBeLessThan(0.9);
    for (let i = 0; i < 90; i++) v = orbitVelocity(v, p, null, 8, 1 / 60);
    expect(Math.hypot(v.x, v.y, v.z)).toBeLessThan(0.01);
  });
  it("son firmas legendarias con nombre propio y textos en español y en inglés", () => {
    const ids = ["ghostcannon", "legs", "boomerang", "orbit"]; texts(...ids);
    for (const id of ids) { expect(effectDef(id)!.tier).toBe("L"); expect(effectDef(id)!.name).toBeTruthy(); }
  });
});

describe("E40 · rayos encadenados", () => {
  const line = (...x: number[]) => x.map((v, i) => ({ id: i, x: v })), dist = (a: { x: number }, b: { x: number }) => Math.abs(a.x - b.x);
  const hops = (xs: number[], n: number, range = CHAIN_RANGE) => { const all = line(...xs); return chainHops(all[0], all, dist, n, range).map((e) => e.id); };
  it("`n` son objetivos y el alcance son 5 m por salto, no `n` metros", () => {
    expect(CHAIN_RANGE).toBe(5);
    expect(hops([0, 4, 8, 12, 16], 2)).toEqual([1, 2]); expect(hops([0, 4, 8, 12, 16], 3)).toEqual([1, 2, 3]);
  });
  it("se corta si no hay nadie a tiro, va al más cercano y no repite ni vuelve al primero", () => {
    expect(hops([0, 6], 3)).toEqual([]); expect(hops([0, 3, 9], 3)).toEqual([1]);
    expect(hops([0, 5.5, -1], 3)).toEqual([2]); expect(hops([0, 9], 3, 12)).toEqual([1]);
  });
});

describe("E40 · ancla de gravedad", () => {
  const fire = (r: R, n: number) => { let out: unknown[] = []; for (let i = 0; i < n; i++) { shot(r); out = out.concat(r.afterShot({ shotCount: i, firstHit: 5, echo: false, baseDmg: 40, hitAny: true, firstTarget: "a" })); } return out; };
  it("cada 10 disparos, pozo de 6 m y 2 s que acaba en un estallido de ×1,5; no se repite antes de 6 s", () => {
    const r = mk("rc-l-anchor");
    expect(fire(r, 9)).toEqual([]);
    expect(fire(r, 1)).toEqual([{ type: "pull", at: 5, radius: 6, seconds: 2, then: 60 }]);
    tick(r, 5.9); expect(fire(r, 10)).toEqual([]);
    tick(r, 0.2); expect(fire(r, 10)).toHaveLength(1);
  });
  it("Event Horizon conserva su tope de 1,2 s", () => expect(hit(mk("rc-l-horizon"))).toEqual([{ type: "pull", at: 0, radius: 8, seconds: 1.2, then: 60 }]));
});

describe("tanda 8 (28/12): menos explosivos y diez efectos nuevos", () => {
  const crit = (r: R, now = 0) => r.afterHit({ target: "a", point: 0, dmg: 80, crit: true, baseDmg: 40, now });
  it("hemorragia, diezmo de sangre y casquillo de vuelta: solo con críticos", () => {
    const h = mk("hemorrhage"); expect(hit(h)).toEqual([]); expect(crit(h)[0]).toMatchObject({ type: "dot", dps: 10, seconds: 4 });
    const b = mk("bloodtithe"); expect(crit(b)).toEqual([{ type: "heal", n: 4 }]); expect(crit(b)).toEqual([]); tick(b, 0.7); expect(crit(b)).toHaveLength(1);
    const c = mk("critammo"); shot(c); expect(crit(c)).toEqual([{ type: "ammo", n: 1 }]); expect(crit(c)).toEqual([]); shot(c); expect(crit(c)).toHaveLength(1);
  });
  it("bala heredera y bala espectral", () => {
    expect(kill(mk("heirbullet"))).toMatchObject([{ type: "bounce", from: "a" }]);
    const r = mk("spectral"); shot(r); const after = (n: number) => r.afterShot({ shotCount: n, firstHit: null, echo: false, baseDmg: 40, hitAny: false }); expect(after(8)).toEqual([]); expect(after(9)).toEqual([{ type: "ghost", dmg: 48, range: 70 }]);
  });
  it("última palabra, metrónomo, cara a cara, en marcha y largo recorrido", () => {
    const f = mk("finalround"); expect(shot(f, { ammoLeft: 2 }).dmg).toBe(1); expect(shot(f, { ammoLeft: 1 }).dmg).toBeCloseTo(2.2);
    const m = mk("metronome"); expect(Array.from({ length: 10 }, () => shot(m).forceCrit)).toEqual([false, false, false, false, true, false, false, false, false, true]);
    const c = mk("faceoff"); expect([0, 1, 2].map((nearCount) => +shot(c, { nearCount }).dmg.toFixed(2))).toEqual([1, 1.28, 1]);
    const g = mk("runngun"); expect(shot(g).spread).toBe(1); expect(shot(g, { moving: 1 }).spread).toBeCloseTo(0.6);
    const l = mk("longhaul"), at = (dist: number) => l.hitMult({ full: false, big: false, dist }); expect(at(8)).toBe(1); expect(at(20)).toBeCloseTo(1.15); expect(at(90)).toBeCloseTo(1.3);
  });
 it("vida, granada, funda, cuerpo a cuerpo y equipo", () => {
    const c = mk("cornered"); expect([1, 0.9, 0.55, 0.2, 0.05].map((hp) => +shot(c, { hp }).dmg.toFixed(3))).toEqual([1, 1, 1.225, 1.45, 1.45]);
    const p = mk("prime"); expect(shot(p, { hp: 1 }).dmg).toBeCloseTo(1.22); expect(shot(p, { hp: 0.8 }).dmg).toBe(1);
    expect(kill(mk("demolition"))).toEqual([{ type: "nade", k: 0.2 }]); expect(kill(mk("subsistence"))).toEqual([{ type: "ammo", n: 6 }]);
    const h = mk("holsterload"); expect(h.holsterLoads(2.9)).toBe(false); expect(h.holsterLoads(3)).toBe(true); expect(mk("prime").holsterLoads(9)).toBe(false);
    const b = mk("brawler"); b.meleeKill(); expect(shot(b).dmg).toBeCloseTo(1.35); tick(b, 6.1); expect(shot(b).dmg).toBe(1);
    const a = mk("anointed"); a.gearUsed(); expect(shot(a).dmg).toBeCloseTo(1.25); tick(a, 6.1); expect(shot(a).dmg).toBe(1);
  });
  it("buscacabezas, tridente y juramento de sangre", () => {
    const s = mk("headseeker"), m = () => s.hitMult({ full: false, big: false, crit: true }); expect(m()).toBe(1); hit(s); expect(m()).toBeCloseTo(1.25); crit(s); expect(m()).toBe(1);
    const t = mk("trident"); shot(t); t.hitMult({ full: false, big: false, dist: 8 }); expect(hit(t)).toEqual([]); t.hitMult({ full: false, big: false, dist: 20 }); expect(hit(t)).toEqual([{ type: "shards", at: 0, n: 2, dmg: 14 }]); expect(hit(t)).toEqual([]);
    expect(kill(mk("bloodoath"))).toEqual([{ type: "heal", n: 15 }]); expect(mk("bloodoath").kill({ target: "a", point: 0, baseDmg: 40, mag: 30, head: true })).toHaveLength(2);
  });
  it("lo explosivo sale poco: menos del 6 % de los sorteos de nivel B", () => {
    let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); let x = 0; for (let i = 0; i < 4000; i++) if (pickEffect(r, EFFECTS_B).element === "explosive") x++;
    expect(x / 4000).toBeGreaterThan(0.01); expect(x / 4000).toBeLessThan(0.06);
  });
  it("textos en español y en inglés", () => texts("hemorrhage", "heirbullet", "finalround", "metronome", "spectral", "bloodtithe", "longhaul", "faceoff", "critammo", "runngun", "cornered", "prime", "demolition", "holsterload", "brawler", "anointed", "headseeker", "subsistence", "trident", "bloodoath"));
});
