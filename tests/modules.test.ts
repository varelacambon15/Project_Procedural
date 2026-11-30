import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator, type BaseType } from "../src/weapons/generator";
import { MODULES, canSwitchMode, effectiveBurst, effectiveFireMode, moduleAdsMult, moduleDef, moduleEquipMult, moduleFit, moduleReloadMult, moduleShotMults } from "../src/weapons/modules";
import { accZones, attach, canMount, detach, inBand, mountedAcc, newAcc } from "../src/weapons/accbank";
import { isLight } from "../src/weapons/lights";
import { EffectRunner } from "../src/weapons/effects";
import { SAVE_VERSION, SaveManager, type SaveData } from "../src/game/save";
import { MemoryStorage } from "../src/game/storage";
import { hasKey } from "../src/i18n";
import type { FireMode, Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const types: BaseType[] = [...gen.types, ...(gen.byType.has("launcher") ? ["launcher" as const] : [])];
const weapon = (type: BaseType, seed: number) => gen.generate(seed, type, "comun");
const noRail = (): WeaponSpec => {
  for (const type of types) for (let i = 0; i < 20; i++) {
    const w = weapon(type, 700 + i * 37);
    if (!w.tweaks.lightZone) return w;
  }
  throw new Error("No se encontró un arma sin raíl lateral");
};
/** Primera arma de un tipo con un modo de disparo (semilla fija, sin modo raro: rareza común). */
const withMode = (type: BaseType, mode: FireMode): WeaponSpec => {
  for (let i = 0; i < 500; i++) { const w = weapon(type, 9000 + i * 13); if (w.fireMode === mode) return w; }
  throw new Error(`No hay ${type} en modo ${mode}`);
};
/** Primera arma de un tipo y variante concreta. */
const withArch = (type: BaseType, arch: string): WeaponSpec => {
  for (let i = 0; i < 500; i++) { const w = weapon(type, 9100 + i * 11); if (w.archetype === arch) return w; }
  throw new Error(`No hay ${type} con variante ${arch}`);
};
const mounted = (w: WeaponSpec, id: string) => { attach(gen, w, newAcc("light", id, "comun")); return w; };

describe("módulos internos", () => {
  it("todas las armas de cada tipo tienen ranura Módulo, tengan o no raíl lateral", () => {
    for (const type of types) for (let i = 0; i < 3; i++) {
      const w = weapon(type, 100 + i * 43);
      expect(accZones(gen, w)).toContain("light");
    }
  });

  it("una linterna sin raíl lateral no encaja y lo explica; un módulo interno sí, sin crear un raíl al desmontarlo", () => {
    const w = noRail();
    expect(canMount(gen, w, { kind: "light", id: "pa-light-long" })).toEqual({ ok: false, reason: "acc.noRail" });
    expect(isLight("mod-stabilizer")).toBe(false);
    attach(gen, w, newAcc("light", "mod-stabilizer", "comun"));
    expect(mountedAcc(w, "light")).toBe("mod-stabilizer");
    expect(detach(gen, w, "light")?.id).toBe("mod-stabilizer");
    expect(w.tweaks.lightZone).toBeFalsy();
    expect(canMount(gen, w, { kind: "light", id: "pa-light-long" })).toEqual({ ok: false, reason: "acc.noRail" });
  });

  it("cada módulo se monta donde lo admiten y deja el arma dentro de su banda de poder", () => {
    for (const [ti, type] of types.entries()) {
      const w = gen.generate(1200 + ti * 59, type); // también rarezas con presupuesto y efectos
      for (const m of MODULES) {
        const c = structuredClone(w);
        const fit = canMount(gen, c, { kind: "light", id: m.id });
        // Los selectores y piezas con modo solo se ofrecen en las armas compatibles (83b).
        if (moduleFit(w, m.id)) { expect(fit.ok).toBe(false); continue; }
        expect(fit, `${type} · ${m.id}`).toEqual({ ok: true });
        attach(gen, c, newAcc("light", m.id, "comun"));
        expect(mountedAcc(c, "light")).toBe(m.id);
        // Las piezas antiguas y las de control siguen dentro de la banda; los selectores no pasan por ella (83b).
        if (!m.mode) expect(inBand(gen, c)).toBe(true);
      }
    }
  });

  it("aplica sus deltas de estadísticas y de duración de recarga de forma determinista", () => {
    const base = weapon("rifle", 77);
    const changed = (id: string) => { const w = structuredClone(base); attach(gen, w, newAcc("light", id, "comun")); return w; };
    const ext = changed("mod-mag-ext"), fast = changed("mod-mag-fast"), stab = changed("mod-stabilizer"), range = changed("mod-rangefinder");
    expect(ext.stats.cargador).toBeGreaterThan(base.stats.cargador);
    expect(ext.stats.manejo).toBeLessThan(base.stats.manejo);
    // Cargador rápido (83d-A): solo recarga, el cargador no cambia.
    expect(fast.stats.cargador).toBe(base.stats.cargador);
    expect(stab.stats.precision).toBeGreaterThan(base.stats.precision);
    expect(stab.stats.manejo).toBeLessThan(base.stats.manejo);
    expect(range.stats.alcance).toBeGreaterThan(base.stats.alcance);
    expect(range.stats.cadencia).toBeLessThan(base.stats.cadencia);
    const reload = (w: WeaponSpec) => new EffectRunner<string, number>(w).reloadMult();
    expect(reload(ext)).toBeCloseTo(reload(base) * moduleReloadMult("mod-mag-ext"));
    expect(reload(fast)).toBeCloseTo(reload(base) * moduleReloadMult("mod-mag-fast"));
    expect(moduleReloadMult(null)).toBe(1);
  });

  it("guardar y cargar conserva un módulo montado y otro en el banco sin cambiar el formato", async () => {
    const w = noRail(); attach(gen, w, newAcc("light", "mod-stabilizer", "comun"));
    const data: SaveData = {
      version: SAVE_VERSION, savedAt: "", name: "Módulos", playSeconds: 0, credits: 0,
      weapons: [{ spec: w, ammo: w.stats.cargador, area: "equip", index: 0 }], active: 0,
      bank: [newAcc("light", "mod-mag-fast", "rara")], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64,
    };
    const saves = new SaveManager(new MemoryStorage()); await saves.save("slot1", data);
    const r = await saves.load("slot1"); expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.version).toBe(SAVE_VERSION);
    expect(r.data.weapons[0].spec.tweaks.light?.id).toBe("mod-stabilizer");
    expect(r.data.weapons[0].spec.tweaks.lightZone).toBeFalsy();
    expect(r.data.bank).toEqual(data.bank);
    expect(gen.refresh(structuredClone(r.data.weapons[0].spec)).stats).toEqual(w.stats);
  });

  it("tiene nombre y descripción en español e inglés", () => {
    for (const lang of ["es", "en"] as const) for (const m of MODULES) {
      expect(hasKey(lang, `acc.${m.id}`)).toBe(true);
      expect(hasKey(lang, `acc.${m.id}.d`)).toBe(true);
    }
    expect(hasKey("es", "acc.noRail")).toBe(true);
    expect(hasKey("en", "acc.noRail")).toBe(true);
  });
});

describe("selectores de disparo (83b)", () => {
  it("cambian el modo efectivo y lo revierten al quitarlos", () => {
    const cases: [BaseType, FireMode, string, FireMode][] = [
      ["rifle", "auto", "mod-select-semi", "semi"],
      ["rifle", "semi", "mod-select-auto", "auto"],
      ["rifle", "auto", "mod-select-burst", "burst"],
    ];
    for (const [type, base, id, mode] of cases) {
      const w = withMode(type, base);
      expect(effectiveFireMode(w)).toBe(base);
      attach(gen, w, newAcc("light", id, "comun"));
      expect(mountedAcc(w, "light")).toBe(id);
      expect(effectiveFireMode(w)).toBe(mode);
      if (mode === "burst") expect(effectiveBurst(w)).toBe(3);
      expect(detach(gen, w, "light")?.id).toBe(id);
      expect(effectiveFireMode(w)).toBe(base);
    }
  });

  it("no se ofrecen en cerrojo, bombeo, basculante, revólver ni armas de un disparo", () => {
    const hosts: WeaponSpec[] = [
      withMode("sniper", "bolt"), withMode("shotgun", "pump"), withArch("shotgun", "double"),
      weapon("revolver", 30), ...(gen.byType.has("launcher") ? [weapon("launcher", 31)] : []),
    ];
    for (const w of hosts) {
      expect(canSwitchMode(w)).toBe(false);
      for (const id of ["mod-select-auto", "mod-select-semi", "mod-select-burst", "mod-bolt-light", "mod-hair-trigger"]) {
        expect(canMount(gen, w, { kind: "light", id })).toEqual({ ok: false, reason: "acc.modeNoFit" });
      }
    }
  });

  it("solo se ofrecen si cambian algo: el selector del mismo modo sobra", () => {
    expect(canMount(gen, withMode("rifle", "auto"), { kind: "light", id: "mod-select-auto" })).toEqual({ ok: false, reason: "acc.modeSame" });
    expect(canMount(gen, withMode("rifle", "semi"), { kind: "light", id: "mod-select-semi" })).toEqual({ ok: false, reason: "acc.modeSame" });
    expect(canMount(gen, withMode("rifle", "burst"), { kind: "light", id: "mod-select-burst" })).toEqual({ ok: false, reason: "acc.modeSame" });
  });

  it("cada selector aplica su equilibrio (retroceso, daño, dispersión y cadencia de ráfaga)", () => {
    expect(moduleShotMults("mod-select-auto").recoil).toBeCloseTo(1.15);
    expect(moduleDef("mod-select-auto")!.mods.dano ?? NaN).toBeCloseTo(-8);
    expect(moduleShotMults("mod-select-semi").recoil).toBeCloseTo(0.85);
    expect(moduleDef("mod-select-semi")!.mods.dano ?? NaN).toBeCloseTo(10);
    expect(moduleShotMults("mod-select-burst").spread).toBeCloseTo(0.9);
    expect(moduleDef("mod-select-burst")!.burstRate).toBeCloseTo(1.08);
    expect(moduleDef("mod-select-burst")!.burst).toBe(3);
  });
});

describe("piezas internas de control (83b)", () => {
  it("cerrojo ligero: +cadencia y +retroceso, solo en automáticas y semiautomáticas", () => {
    const auto = withMode("rifle", "auto");
    const c = mounted(structuredClone(auto), "mod-bolt-light");
    expect(c.stats.cadencia).toBeGreaterThan(auto.stats.cadencia);
    expect(moduleShotMults("mod-bolt-light").recoil).toBeGreaterThan(1);
    expect(canMount(gen, withMode("rifle", "burst"), { kind: "light", id: "mod-bolt-light" })).toEqual({ ok: false, reason: "acc.modeNoFit" });
  });

  it("amortiguador de retroceso: −12 % vertical y −4 % de daño, sin pega de apuntado", () => {
    const base = weapon("smg", 12), w = mounted(structuredClone(base), "mod-recoil-damp");
    expect(moduleShotMults("mod-recoil-damp").recoilV).toBeCloseTo(0.88);
    const ref = new EffectRunner<string, number>(base), fx = new EffectRunner<string, number>(w);
    const c = { fullMag: true, ammoFrac: 1, aiming: false, nearCount: 0, pellets: 1 };
    expect(fx.shot(c).recoilV).toBeCloseTo(0.88);
    expect(fx.shot(c).recoil).toBeCloseTo(ref.shot(c).recoil); // el horizontal no cambia
    expect(fx.shot(c).dmg).toBeCloseTo(ref.shot(c).dmg * 0.96);
    expect(moduleAdsMult("mod-recoil-damp")).toBeCloseTo(1);
    expect(fx.adsMult()).toBeCloseTo(ref.adsMult()); // el apuntado no cambia (83d-A)
  });

  it("gatillo de pelo: el primer disparo tras 0,6 s sin disparar lleva −35 % de dispersión; auto, semi y ráfaga", () => {
    const c = { fullMag: true, ammoFrac: 1, aiming: false, nearCount: 0, pellets: 1 };
    const ref = new EffectRunner<string, number>(withMode("rifle", "semi"));
    const fx = new EffectRunner<string, number>(mounted(structuredClone(withMode("rifle", "semi")), "mod-hair-trigger"));
    expect(fx.shot({ ...c, sinceShot: 0.7 }).spread).toBeCloseTo(ref.shot(c).spread * 0.65);
    expect(fx.shot({ ...c, sinceShot: 0.5 }).spread).toBeCloseTo(ref.shot(c).spread); // aún caliente: sin bonus
    expect(moduleShotMults("mod-hair-trigger", 0.6).spread).toBeCloseTo(0.65);
    expect(moduleShotMults("mod-hair-trigger", 0.59).spread).toBe(1);
    expect(moduleShotMults("mod-hair-trigger").spread).toBe(1); // sin dato de tiempo no hay bonus
    expect(moduleShotMults("mod-hair-trigger", 0.6).dmg).toBeCloseTo(1);
    expect(canMount(gen, withMode("rifle", "auto"), { kind: "light", id: "mod-hair-trigger" })).toEqual({ ok: true });
    expect(canMount(gen, withMode("rifle", "burst"), { kind: "light", id: "mod-hair-trigger" })).toEqual({ ok: true });
  });

  it("asa de desenfunde: +40 % al sacar y guardar, +20 % al apuntar, −4 de estabilidad", () => {
    const base = weapon("rifle", 21), w = mounted(structuredClone(base), "mod-quickdraw");
    expect(w.stats.manejo).toBeLessThan(base.stats.manejo);
    expect(moduleEquipMult("mod-quickdraw")).toBeCloseTo(1 / 1.4);
    expect(new EffectRunner<string, number>(w).equipMult()).toBeCloseTo(1 / 1.4);
    expect(moduleAdsMult("mod-quickdraw")).toBeCloseTo(1.2);
    expect(new EffectRunner<string, number>(w).adsMult()).toBeCloseTo(new EffectRunner<string, number>(base).adsMult() * 1.2);
  });

  it("una sola ranura: montar otro módulo devuelve el anterior y restaura el modo del arma", () => {
    const w = withMode("rifle", "auto");
    attach(gen, w, newAcc("light", "mod-select-semi", "comun")); // (la linterna de serie, si la hubiera, se devuelve)
    const back = attach(gen, w, newAcc("light", "mod-recoil-damp", "comun"));
    expect(back?.id).toBe("mod-select-semi");
    expect(mountedAcc(w, "light")).toBe("mod-recoil-damp");
    expect(effectiveFireMode(w)).toBe("auto");
  });

  it("los siete módulos nuevos tienen nombre y descripción en español e inglés", () => {
    const ids = ["mod-select-auto", "mod-select-semi", "mod-select-burst", "mod-bolt-light", "mod-recoil-damp", "mod-hair-trigger", "mod-quickdraw"];
    for (const lang of ["es", "en"] as const) {
      for (const id of ids) expect(hasKey(lang, `acc.${id}`) && hasKey(lang, `acc.${id}.d`)).toBe(true);
      for (const k of ["acc.modeNoFit", "acc.modeSame", "stat.short.recoil", "stat.short.spread", "stat.short.ads", "stat.short.draw"]) expect(hasKey(lang, k)).toBe(true);
    }
  });
});
