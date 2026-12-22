import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { EFFECT_DEFS, EffectRunner, SUNCORE, effectDef, effectsCost, legalWith } from "../src/weapons/effects";
import { hasKey } from "../src/i18n";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const many = (n: number) => Array.from({ length: n }, (_, s) => gen.generate(s * 13 + 7));
const EVENTS = ["onEquip", "onShot", "onHit", "onCrit", "onKill", "onReload", "onReloadEnd", "onADS", "onSprint", "passive"];

describe("efectos como módulos de datos", () => {
  it("cada efecto tiene nivel, familia, eventos válidos y un coste dentro de la banda de su nivel", () => {
    const band = { A: [5, 10], B: [12, 20], L: [20, 30] } as const;
    const ids = new Set<string>();
    for (const e of EFFECT_DEFS) {
      expect(ids.has(e.id)).toBe(false); ids.add(e.id);
      expect(["A", "B", "L"]).toContain(e.tier);
      expect(e.family.length).toBeGreaterThan(0);
      for (const ev of e.events) expect(EVENTS).toContain(ev);
      expect(e.cost).toBeGreaterThanOrEqual(band[e.tier][0]);
      expect(e.cost).toBeLessThanOrEqual(band[e.tier][1]);
      if (e.tier === "L") expect(e.name).toBeTruthy();
      if (e.element) expect(e.tier).not.toBe("A");
    }
    // Primer lote pedido: al menos 8 de nivel A, 6 de B (2 por elemento) y 4 de L
    expect(EFFECT_DEFS.filter((e) => e.tier === "A").length).toBeGreaterThanOrEqual(8);
    expect(EFFECT_DEFS.filter((e) => e.tier === "B").length).toBeGreaterThanOrEqual(6);
    for (const el of ["fuego", "electrico", "explosive"]) expect(EFFECT_DEFS.filter((e) => e.element === el).length).toBeGreaterThanOrEqual(2);
    expect(EFFECT_DEFS.filter((e) => e.tier === "L").length).toBeGreaterThanOrEqual(4);
  });

  it("combinaciones legales: familias distintas, máx. 1 de racha, 1 de multiplicar daño y 1 elemento", () => {
    for (const w of many(3000)) {
      const defs = w.effects.map((e) => effectDef(e.id)!);
      expect(new Set(defs.map((d) => d.family)).size).toBe(defs.length);
      for (const tag of ["streak", "multiply", "element"]) expect(defs.filter((d) => d.tags.includes(tag)).length).toBeLessThanOrEqual(1);
      for (const d of defs) if (d.only) expect(d.only).toContain(w.type);
    }
    // La regla rechaza una segunda racha
    const streak = EFFECT_DEFS.filter((e) => e.tags.includes("streak"));
    expect(legalWith([{ id: streak[0].id }], streak[1], "rifle")).toBe(false);
  });

  it("el coste de los efectos queda en la banda de poder de cada rareza", () => {
    const band: Record<string, [number, number]> = { comun: [0, 0], poco: [0, 0], rara: [5, 10], epica: [17, 30], legendaria: [37, 60] };
    for (const w of many(3000)) {
      const c = effectsCost(w.effects), [lo, hi] = band[w.rarity.id];
      expect(c).toBeGreaterThanOrEqual(lo); expect(c).toBeLessThanOrEqual(hi);
    }
  });

  const runner = (ids: string[], vals: Record<string, number> = {}) => {
    const spec = { effects: ids.map((id) => ({ id, tier: effectDef(id)!.tier, family: effectDef(id)!.family, element: effectDef(id)!.element, icon: "", color: "", value: vals[id] })) } as unknown as WeaponSpec;
    return new EffectRunner<string, number>(spec);
  };
  const shot = (r: EffectRunner<string, number>, o: Partial<Parameters<EffectRunner<string, number>["shot"]>[0]> = {}) => r.shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1, ...o });

  it("racha: sube con cada baja hasta el tope y se pierde al recargar", () => {
    const r = runner(["tally"]);
    for (let i = 0; i < 6; i++) r.kill({ target: "a", point: 0, baseDmg: 30, mag: 30 });
    expect(shot(r).dmg).toBeCloseTo(1.1);
    r.reloadMult();
    expect(shot(r).dmg).toBeCloseTo(1);
  });

  it("primer golpe y cazagigantes multiplican según el objetivo", () => {
    expect(runner(["instigator"]).hitMult({ full: true, big: false })).toBeCloseTo(1.2);
    expect(runner(["instigator"]).hitMult({ full: false, big: false })).toBe(1);
    expect(runner(["giantslayer"]).hitMult({ full: false, big: true })).toBeCloseTo(1.25);
  });

  it("descarga: recargar tras una baja hace que el siguiente impacto encadene un rayo", () => {
    const r = runner(["voltshot"]);
    r.kill({ target: "a", point: 0, baseDmg: 30, mag: 30 }); r.reloadMult(); r.reloadEnd();
    const acts = r.afterHit({ target: "b", point: 0, dmg: 30, crit: false, baseDmg: 30, now: 0 });
    expect(acts.some((a) => a.type === "chain" && a.n === 3)).toBe(true);
    expect(r.afterHit({ target: "b", point: 0, dmg: 30, crit: false, baseDmg: 30, now: 0 }).some((a) => a.type === "chain" && a.n === 3)).toBe(false);
  });

  it("dos mentes alterna fuego y eléctrico en cada cargador; sobrevelocidad sube la cadencia al mantener el gatillo", () => {
    const a = runner(["alternator"]);
    const e1 = a.element(); a.reloadEnd(); const e2 = a.element();
    expect(new Set([e1, e2])).toEqual(new Set(["fuego", "electrico"]));
    const s = runner(["spinup"]);
    for (let i = 0; i < 30; i++) s.tick(0.1, { aiming: false, firing: true, sprinting: false });
    expect(s.rateMult()).toBeCloseTo(1.8);
    for (let i = 0; i < 30; i++) s.tick(0.1, { aiming: false, firing: false, sprinting: false });
    expect(s.rateMult()).toBe(1);
  });

  it("pulso firme: tras 1,5 s apuntando sin disparar, el siguiente disparo hace más daño (solo uno)", () => {
    const r = runner(["breath"]);
    for (let i = 0; i < 16; i++) r.tick(0.1, { aiming: true, firing: false, sprinting: false });
    expect(shot(r).dmg).toBeCloseTo(1.15);
    expect(shot(r).dmg).toBe(1);
  });
});

describe("Núcleo de Plasma (legendaria de esferas, 03/12)", () => {
  const sun = () => new EffectRunner<string, number>({ effects: [{ id: "suncore", tier: "L", family: "sig", icon: "", color: "" }] } as unknown as WeaponSpec);
  it("dispara esferas, no gasta balas y se sobrecalienta al séptimo disparo seguido", () => {
    const r = sun();
    expect(r.orbs()).toBe(true); expect(r.ammoPerShot()).toBe(0);
    expect(r.overheatTime()).toBe(SUNCORE.overheat);
    let heat = 0, shots = 0; while (heat < 1) { heat = Math.min(1, heat + r.heatPerShot()); shots++; }
    expect(shots).toBe(7);
    expect(SUNCORE.direct * 1 + SUNCORE.splash).toBeGreaterThan(3); // golpe gordo: más del triple del daño base
  });
  it("solo sale en armas de un proyectil (no escopetas ni francotiradores) y no cambia a las demás", () => {
    const d = effectDef("suncore")!;
    expect(d.tier).toBe("L"); expect(d.name).toBe("Plasma Core");
    expect(legalWith([], d, "rifle")).toBe(true);
    expect(legalWith([], d, "shotgun")).toBe(false); expect(legalWith([], d, "sniper")).toBe(false);
    const other = new EffectRunner<string, number>({ effects: [{ id: "spinup", tier: "L", family: "sig", icon: "", color: "" }] } as unknown as WeaponSpec);
    expect(other.orbs()).toBe(false); expect(other.heatPerShot()).toBe(0); expect(other.overheatTime()).toBe(2.2);
  });
});

describe("tanda 1 de efectos (03/12)", () => {
  const R = (...ids: string[]) => new EffectRunner<string, number>({ effects: ids.map((id) => ({ id, tier: effectDef(id)!.tier, family: effectDef(id)!.family, icon: "", color: "" })) } as unknown as WeaponSpec);
  const shot = (r: EffectRunner<string, number>) => r.shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1 });
  const hit = (r: EffectRunner<string, number>, crit = false) => r.afterHit({ target: "a", point: 0, dmg: 50, crit, baseDmg: 40, now: 10 });
  it("calibre alto, ejecutor, disruptor y golpe pesado cambian el daño donde toca", () => {
    const hc = shot(R("highcal")); expect(hc.dmg).toBeCloseTo(1.12); expect(hc.recoil).toBeCloseTo(1.15);
    const ex = R("executioner"); expect(ex.hitMult({ full: false, big: false, frac: 0.2 })).toBeCloseTo(1.3); expect(ex.hitMult({ full: false, big: false, frac: 0.5 })).toBe(1);
    const di = R("disruptor"); expect(di.hitMult({ full: false, big: false, mech: true })).toBeCloseTo(1.25); expect(di.hitMult({ full: false, big: false, mech: false })).toBe(1);
    const hh = R("heavyhit"); expect(hh.hitMult({ full: false, big: false })).toBeCloseTo(1.08); expect(hit(hh).some((a) => a.type === "push")).toBe(true);
  });
  it("el rastreador marca al objetivo unos segundos; la fragmentaria solo salta con críticos", () => {
    const tr = R("tracker"); expect(tr.hitMult({ full: false, big: false, target: "a", now: 10 })).toBe(1);
    hit(tr); expect(tr.hitMult({ full: false, big: false, target: "a", now: 12 })).toBeCloseTo(1.15);
    expect(tr.hitMult({ full: false, big: false, target: "a", now: 15 })).toBe(1); expect(tr.hitMult({ full: false, big: false, target: "b", now: 12 })).toBe(1);
    const fr = R("fragment"); expect(hit(fr).some((a) => a.type === "shards")).toBe(false); expect(hit(fr, true).find((a) => a.type === "shards")).toMatchObject({ n: 3, dmg: 12 });
  });
  it("recarga táctica, recuperación y acaparador", () => {
    const ta = R("tactical"); expect(ta.reloadMult(0.4)).toBeCloseTo(0.75); expect(R("tactical").reloadMult(0)).toBe(1);
    const k = { target: "a", point: 0, baseDmg: 40, mag: 30 };
    expect(R("recovery").kill(k)).toContainEqual({ type: "heal", n: 6 });
    expect(R("hoarder").kill(k)).toContainEqual({ type: "overfill", n: 1, cap: 1.5 });
  });
  it("usar y tirar lanza el arma al recargar (más daño con más balas) y la sobrecarga se carga sin disparar", () => {
    const th = R("throwaway"); const a = th.reloadStart(0, 40)[0], b = th.reloadStart(10, 40)[0];
    expect(a.type).toBe("throwGun"); expect((b as { dmg: number }).dmg).toBeGreaterThan((a as { dmg: number }).dmg); expect(th.reloadMult(0)).toBeCloseTo(0.6);
    expect(R("highcal").reloadStart(5, 40)).toEqual([]);
    const oc = R("overcharge"); expect(shot(oc).dmg).toBe(1);
    for (let i = 0; i < 30; i++) oc.tick(0.1, { aiming: false, firing: false, sprinting: false });
    expect(oc.overcharged).toBe(true); const m = shot(oc); expect(m.dmg).toBeCloseTo(3); expect(m.pierce).toBe(3); expect(m.element).toBe("electrico");
    expect(oc.overcharged).toBe(false); expect(shot(oc).dmg).toBe(1);
  });
});

describe("tanda 2 de efectos (04/12)", () => {
  const R = (...ids: string[]) => new EffectRunner<string, number>({ effects: ids.map((id) => ({ id, tier: effectDef(id)!.tier, family: effectDef(id)!.family, icon: "", color: "" })) } as unknown as WeaponSpec);
  const shot = (r: EffectRunner<string, number>, sinceShot = 5) => r.shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1, sinceShot });
  const k = { target: "a", point: 0, baseDmg: 40, mag: 30 };
  it("culatazo rápido, cañón al rojo y doble gatillo", () => {
    expect(R("quickmelee").meleeMult()).toBeCloseTo(1.6); expect(R("highcal").meleeMult()).toBe(1);
    const hb = R("hotbarrel"); expect(shot(hb).dmg).toBe(1);
    let d = 1; for (let i = 0; i < 20; i++) d = shot(hb, 0.1).dmg; expect(d).toBeCloseTo(1.25);
    expect(shot(hb, 2).dmg).toBe(1);
    const dt = R("doubletap"); expect(shot(dt).dmg).toBeCloseTo(0.6);
    expect(dt.afterShot({ shotCount: 1, firstHit: null, echo: false, baseDmg: 40, hitAny: false })).toContainEqual({ type: "echo", delay: 0.07 });
    expect(dt.afterShot({ shotCount: 2, firstHit: null, echo: true, baseDmg: 40, hitAny: false })).toEqual([]);
    expect(legalWith([], effectDef("doubletap")!, "smg")).toBe(false);
  });
  it("escáner tras apuntar medio segundo, con enfriamiento; reconocimiento y botín extra al matar", () => {
    const sc = R("scanner"); expect(sc.scan(0.3, true)).toBeNull(); expect(sc.scan(0.3, true)).toEqual({ range: 30, seconds: 3 });
    const next = Array.from({ length: 8 }, () => sc.scan(1, true)).findIndex((x) => x != null); expect(next).toBe(5); // (3 s de revelado + 3 s de enfriamiento)
    expect(R("recon").kill(k)).toContainEqual({ type: "reveal", at: 0, radius: 20, seconds: 5 });
    let loot = 0; const bl = R("bonusloot"); for (let i = 0; i < 400; i++) if (bl.kill(k).some((a) => a.type === "loot")) loot++;
    expect(loot).toBeGreaterThan(30); expect(loot).toBeLessThan(100);
  });
  it("sabueso y racimo lanzan el arma con su modo", () => {
    expect(R("bloodhound").reloadStart(4, 40)).toEqual([{ type: "throwGun", dmg: 160, mode: "seek" }]);
    expect(R("scatterbrain").reloadStart(4, 40)[0]).toMatchObject({ type: "throwGun", mode: "cluster" });
    expect(R("scatterbrain").reloadMult(0)).toBeCloseTo(0.6);
  });
});

describe("tanda 3 de efectos (04/12)", () => {
  const R = (...ids: string[]) => new EffectRunner<string, number>({ effects: ids.map((id) => ({ id, tier: effectDef(id)!.tier, family: effectDef(id)!.family, icon: "", color: "" })) } as unknown as WeaponSpec);
  const shot = (r: EffectRunner<string, number>, crouched = false) => r.shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1, sinceShot: 5, crouched });
  const hit = (r: EffectRunner<string, number>, target = "a", now = 0) => r.afterHit({ target, point: 0, dmg: 40, crit: false, baseDmg: 40, now });
  const k = { target: "a", point: 0, baseDmg: 40, mag: 30 };
  it("recarga de oportunidad, reflejos y parapeto", () => {
    expect(R("emptyreload").reloadMult(0)).toBeCloseTo(0.8); expect(R("emptyreload").reloadMult(0.5)).toBe(1);
    const rf = R("reflexes"); expect(rf.rateMult()).toBe(1); rf.hurt(); expect(rf.rateMult()).toBeCloseTo(1.15);
    rf.tick(2.1, { aiming: false, firing: false, sprinting: false }); expect(rf.rateMult()).toBe(1);
    const bw = R("bulwark"); expect(shot(bw).dmg).toBe(1); const m = shot(bw, true); expect(m.dmg).toBeCloseTo(1.1); expect(m.recoil).toBeCloseTo(0.8);
  });
  it("residuo y cabeza fría al matar", () => {
    expect(R("residue").kill(k)).toContainEqual({ type: "super", n: 0.015 });
    expect(R("residue").kill({ ...k, head: true })).toContainEqual({ type: "super", n: 0.04 });
    expect(R("coldhead").kill(k).some((a) => a.type === "ammo")).toBe(false);
    expect(R("coldhead").kill({ ...k, head: true })).toContainEqual({ type: "ammo", n: 15 });
  });
  it("ruptura apila hasta 3 y caduca; la mina sale cada 8 impactos", () => {
    const ru = R("rupture"); expect(ru.hitMult({ full: false, big: false, target: "a", now: 0 })).toBe(1);
    for (let i = 0; i < 5; i++) hit(ru, "a", i * 0.1);
    expect(ru.hitMult({ full: false, big: false, target: "a", now: 0.5 })).toBeCloseTo(1.18);
    expect(ru.hitMult({ full: false, big: false, target: "b", now: 0.5 })).toBe(1);
    expect(ru.hitMult({ full: false, big: false, target: "a", now: 5 })).toBe(1);
    const bm = R("bulletmine"); const mines = Array.from({ length: 16 }, () => hit(bm).filter((a) => a.type === "mine").length);
    expect(mines.reduce((a, b) => a + b, 0)).toBe(2); expect(mines[7]).toBe(1);
    expect(hit(R("bulletmine")).length).toBe(0);
  });
  it("marca de presa: la primera víctima es la presa; abatirla recarga y da +30 % 8 s", () => {
    const q = R("quarry");
    expect(hit(q, "a", 0)).toContainEqual({ type: "mark", target: "a", seconds: 30 });
    expect(hit(q, "b", 1).some((a) => a.type === "mark")).toBe(false); // (solo una presa a la vez)
    expect(q.kill({ ...k, target: "b" }).some((a) => a.type === "refill")).toBe(false);
    expect(q.kill(k)).toContainEqual({ type: "refill" }); expect(q.quarryBonus).toBe(8);
    expect(shot(q).dmg).toBeCloseTo(1.3);
    q.tick(8.1, { aiming: false, firing: false, sprinting: false }); expect(shot(q).dmg).toBe(1);
    expect(hit(q, "c", 2)).toContainEqual({ type: "mark", target: "c", seconds: 30 }); // (nueva presa)
  });
  it("recarga detonante deja el arma flotando y recarga más rápido", () => {
    expect(R("partingshot").reloadStart(10, 40)).toEqual([{ type: "floatGun", shot: 24, blast: 120, seconds: 5, every: 0.2, range: 30 }]);
    expect(R("partingshot").reloadMult(0)).toBeCloseTo(0.6);
  });

});

describe("tanda 4 de efectos (17/12)", () => {
  const R = (...ids: string[]) => new EffectRunner<string, number>({ effects: ids.map((id) => ({ id, tier: effectDef(id)!.tier, family: effectDef(id)!.family, icon: "", color: "" })) } as unknown as WeaponSpec);
  const Rmag = (mag: number, ...ids: string[]) => new EffectRunner<string, number>({ effects: ids.map((id) => ({ id, tier: effectDef(id)!.tier, family: effectDef(id)!.family, icon: "", color: "" })), stats: { cargador: mag } } as unknown as WeaponSpec);
  const shot = (r: EffectRunner<string, number>, o: Partial<Parameters<EffectRunner<string, number>["shot"]>[0]> = {}) => r.shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1, ...o });
  const tick = (r: EffectRunner<string, number>, dt: number, grounded = true) => r.tick(dt, { aiming: false, firing: false, sprinting: false, grounded });
  const hit = (r: EffectRunner<string, number>, target = "a") => r.afterHit({ target, point: 0, dmg: 40, crit: false, baseDmg: 40, now: 0 });
  const k = { target: "a", point: 0, baseDmg: 40, mag: 30 };
  it("cazador de élites: +15 % solo contra blindados o con escudo", () => {
    const e = R("elitehunter");
    expect(e.hitMult({ full: false, big: false, armored: true })).toBeCloseTo(1.15);
    expect(e.hitMult({ full: false, big: false, armored: false })).toBe(1);
    expect(e.hitMult({ full: false, big: false })).toBe(1);
    expect(effectDef("elitehunter")!.tier).toBe("A");
  });
  it("doblete: dos bajas en menos de 2 s cargan la súper una vez", () => {
    const d = R("doublekill");
    expect(d.kill(k).some((a) => a.type === "super")).toBe(false);
    expect(d.kill(k)).toContainEqual({ type: "super", n: 0.06 });
    expect(d.kill(k).some((a) => a.type === "super")).toBe(false);
    tick(d, 2.1);
    expect(d.kill(k).some((a) => a.type === "super")).toBe(false);
    expect(d.kill(k)).toContainEqual({ type: "super", n: 0.06 });
  });
  it("pulso de salto: disparar en el aire da +10 % de precisión 1 s tras aterrizar", () => {
    const j = R("jumpulse");
    expect(shot(j).spread).toBe(1);
    shot(j, { airborne: true });
    tick(j, 0.1, false);
    expect(shot(j).spread).toBe(1); // (aún en el aire)
    tick(j, 0.1, true);
    expect(shot(j).spread).toBeCloseTo(0.9);
    tick(j, 1.05, true);
    expect(shot(j).spread).toBe(1);
    const n = R("jumpulse");
    tick(n, 0.1, false); tick(n, 0.1, true);
    expect(shot(n).spread).toBe(1); // (sin disparar en el aire no hay bonus)
  });
  it("rebote de cargador: solo los últimos 5 disparos rebotan una vez", () => {
    const m = R("magbounce");
    shot(m, { ammoLeft: 6 }); expect(hit(m).some((a) => a.type === "bounce")).toBe(false);
    shot(m, { ammoLeft: 5 }); expect(hit(m)).toContainEqual({ type: "bounce", from: "a", at: 0, dmg: 20 });
    shot(m, { ammoLeft: 1 }); expect(hit(m).some((a) => a.type === "bounce")).toBe(true);
    shot(m, { ammoLeft: 0 }); expect(hit(m).some((a) => a.type === "bounce")).toBe(false);
    expect(effectDef("magbounce")!.tier).toBe("B");
  });
  it("cargador creciente: +1 por disparo hasta +100 % y se reinicia al recargar", () => {
    const g = Rmag(10, "growingmag");
    expect(g.magSize(10)).toBe(10);
    expect(g.afterShot({ shotCount: 1, firstHit: null, echo: false, baseDmg: 30, hitAny: false })).toContainEqual({ type: "ammo", n: 1 });
    expect(g.magSize(10)).toBe(11);
    expect(g.afterShot({ shotCount: 2, firstHit: null, echo: true, baseDmg: 30, hitAny: false })).toEqual([]);
    expect(g.magSize(10)).toBe(11); // (el eco no cuenta)
    for (let i = 2; i <= 20; i++) g.afterShot({ shotCount: i, firstHit: null, echo: false, baseDmg: 30, hitAny: false });
    expect(g.magSize(10)).toBe(20); // (tope +100 %)
    g.reloadEnd(); expect(g.magSize(10)).toBe(10);
    expect(Rmag(10, "growingmag").magSize(10)).toBe(10);
  });
  it("textos en inglés y español para los cinco efectos", () => {
    for (const id of ["elitehunter", "doublekill", "jumpulse", "magbounce", "growingmag"]) {
      expect(effectDef(id)).toBeTruthy();
      for (const lang of ["en", "es"] as const) {
        expect(hasKey(lang, `fx.${id}`)).toBe(true);
        expect(hasKey(lang, `fx.${id}.d`)).toBe(true);
      }
    }
  });
});

describe("tanda 5 de efectos (17/12)", () => {
  const R = (...ids: string[]) => new EffectRunner<string, number>({ effects: ids.map((id) => ({ id, tier: effectDef(id)!.tier, family: effectDef(id)!.family, icon: "", color: "" })) } as unknown as WeaponSpec);
  const shot = (r: EffectRunner<string, number>, o: Partial<Parameters<EffectRunner<string, number>["shot"]>[0]> = {}) => r.shot({ fullMag: false, ammoFrac: 0.6, aiming: false, nearCount: 0, pellets: 1, ...o });
  const tick = (r: EffectRunner<string, number>, dt: number, firing = false) => r.tick(dt, { aiming: false, firing, sprinting: false });
  const k = { target: "a", point: 0, baseDmg: 40, mag: 30 };
  it("cierre rápido: el primer disparo tras recargar sale un 20 % más rápido y solo ese", () => {
    const q = R("quickclose");
    expect(q.rateMult()).toBe(1);
    expect(q.reloadEnd()).toEqual([]);
    expect(q.rateMult()).toBeCloseTo(1.2);
    shot(q);
    expect(q.rateMult()).toBe(1);
    expect(R("tactical").rateMult()).toBe(1);
  });
  it("gatillo templado: −10 % de retroceso", () => {
    expect(shot(R("tempered")).recoil).toBeCloseTo(0.9);
    expect(shot(R("highcal")).recoil).toBeCloseTo(1.15);
  });
  it("puntería creciente: la dispersión baja con disparos seguidos, topa y se enfría al soltar", () => {
    const g = R("growingaim");
    expect(shot(g, { sinceShot: 5 }).spread).toBe(1);
    expect(shot(g, { sinceShot: 0.1 }).spread).toBeCloseTo(0.92);
    expect(shot(g, { sinceShot: 0.1 }).spread).toBeCloseTo(0.84);
    for (let i = 0; i < 10; i++) shot(g, { sinceShot: 0.1 });
    expect(shot(g, { sinceShot: 0.1 }).spread).toBeCloseTo(0.6);
    expect(shot(g, { sinceShot: 1 }).spread).toBe(1); // (pausa larga: se pierde la racha)
    shot(g, { sinceShot: 0.1 });
    for (let i = 0; i < 10; i++) shot(g, { sinceShot: 0.1 });
    tick(g, 1, false); // (soltar el gatillo enfría la racha)
    expect(shot(g, { sinceShot: 0.1 }).spread).toBeCloseTo(0.92);
  });
  it("mano derecha: +12 % solo en el hueco principal y con otra arma equipada", () => {
    const rh = R("righthand");
    expect(shot(rh).dmg).toBe(1);
    rh.equip(false, true);
    expect(shot(rh).dmg).toBeCloseTo(1.12);
    const off = R("righthand");
    off.equip(false, false);
    expect(shot(off).dmg).toBe(1);
  });
  it("carga por cabeza y aéreo: súper al matar; aéreo además da +10 % de daño 2 s", () => {
    const hc = R("headcharge");
    expect(hc.kill(k).some((a) => a.type === "super")).toBe(false);
    expect(hc.kill({ ...k, head: true })).toContainEqual({ type: "super", n: 0.04 });
    const ae = R("aerial");
    expect(ae.kill(k).some((a) => a.type === "super")).toBe(false);
    expect(shot(ae).dmg).toBe(1);
    expect(ae.kill({ ...k, airborne: true })).toContainEqual({ type: "super", n: 0.04 });
    expect(shot(ae).dmg).toBeCloseTo(1.1);
    tick(ae, 2.1);
    expect(shot(ae).dmg).toBe(1);
  });
  it("eco de recarga: tras una baja, la siguiente recarga devuelve 1 bala extra y se consume", () => {
    const re = R("reloadecho");
    expect(re.reloadEnd()).toEqual([]);
    re.kill(k);
    expect(re.reloadEnd()).toContainEqual({ type: "ammo", n: 1 });
    expect(re.reloadEnd()).toEqual([]);
    re.kill(k);
    re.reloadEnd();
    expect(re.reloadEnd()).toEqual([]);
  });
  it("textos en inglés y español para los siete efectos", () => {
    for (const id of ["quickclose", "tempered", "growingaim", "righthand", "headcharge", "aerial", "reloadecho"]) {
      expect(effectDef(id)!.tier).toBe("A");
      for (const lang of ["en", "es"] as const) {
        expect(hasKey(lang, `fx.${id}`)).toBe(true);
        expect(hasKey(lang, `fx.${id}.d`)).toBe(true);
      }
    }
  });
});
