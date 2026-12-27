import { Asiento } from "../src/game/asiento";
import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { ACCESSORIES, UBGL_TYPES, ubglDef } from "../src/weapons/accessories";
import { attach, canMount, detach, deviceHost, mountedAcc, newAcc } from "../src/weapons/accbank";
import { addUbglAmmo, fireUbgl, regenUbglReserve, reloadUbgl, shotgunPelletDamage, startUbglReload, tickUbglReload, ubglEmpty, ubglOf, ubglReloadDuration, ubglState, UBGL_PELLETS, UBGL_REGEN_SECONDS } from "../src/game/ubgl";
import { Gun } from "../src/game/gun";
import { parseSave, SAVE_VERSION } from "../src/game/save";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
// suite-rapida: plantilla por semilla generada una sola vez en el fichero y clonada al entregar
// (generate es determinista por semilla; los tests mutan la spec con attach/detach, de ahí el clon).
const specCache = new Map<number, WeaponSpec>();
const oneSpec = (seed: number): WeaponSpec => {
  let w = specCache.get(seed);
  if (!w) { w = gen.generate(seed); specCache.set(seed, w); }
  return structuredClone(w);
};
const many = (n: number) => Array.from({ length: n }, (_, s) => oneSpec(s * 41 + 3));
const ubglIds = ["acc:ubgl_granada", "acc:ubgl_escopeta", "acc:ubgl_plasma"];

describe("lanzadores bajo el cañón (93)", () => {
  it("son tres módulos legendarios con GLB, solo para armas largas con hueco bajo el cañón", () => {
    for (const id of ubglIds) {
      const def = ACCESSORIES.find((a) => a.id === id)!;
      expect(def.kind).toBe("light");
      expect(def.legendary).toBe(true);
      expect(def.glb).toBeTruthy();
      expect(def.ubgl).toBeTruthy();
      expect(def.for!.sort()).toEqual([...UBGL_TYPES].sort());
      expect(ubglDef(id)?.mag).toBeGreaterThan(0);
    }
    expect(ubglDef("acc:reddot")).toBeNull();
    let withSlot = 0, withoutSlot = 0;
    for (const w of many(400)) {
      const long = (UBGL_TYPES as string[]).includes(w.type), slot = deviceHost(gen, w);
      const fit = canMount(gen, w, { kind: "light", id: "acc:ubgl_granada" });
      expect(fit.ok).toBe(long && slot);
      if (long && slot) withSlot++;
      if (long && !slot) {
        withoutSlot++;
        expect(fit).toEqual({ ok: false, reason: "acc.noZone.device" });
      }
    }
    expect(withSlot).toBeGreaterThan(0);
    expect(withoutSlot).toBeGreaterThan(0);
  });

  it("el lanzador de orbes vale también para armas no futuristas con hueco bajo el cañón", () => {
    const ws = many(600);
    const plain = ws.find((x) => x.era !== "scifi" && (x.modLevel ?? 0) === 0 && (UBGL_TYPES as string[]).includes(x.type) && deviceHost(gen, x));
    expect(plain).toBeTruthy();
    expect(canMount(gen, plain!, { kind: "light", id: "acc:ubgl_plasma" }).ok).toBe(true);
    attach(gen, plain!, newAcc("light", "acc:ubgl_plasma"));
    expect(ubglOf(plain!)?.id).toBe("acc:ubgl_plasma");
    const noSlot = ws.find((x) => x.era !== "scifi" && (UBGL_TYPES as string[]).includes(x.type) && !deviceHost(gen, x));
    expect(noSlot).toBeTruthy();
    expect(canMount(gen, noSlot!, { kind: "light", id: "acc:ubgl_plasma" })).toEqual({ ok: false, reason: "acc.noZone.device" });
  });

  it("montarlo devuelve al banco la pieza de bajo el cañón y bloquea esa ranura hasta quitarlo", () => {
    const w = many(600).find((x) => x.type === "rifle" && canMount(gen, x, { kind: "device", id: "acc:bipod-fold" }).ok)!;
    attach(gen, w, newAcc("device", "acc:bipod-fold"));
    expect(mountedAcc(w, "device")).toBe("acc:bipod-fold");
    const displaced: ReturnType<typeof newAcc>[] = [];
    attach(gen, w, newAcc("light", "acc:ubgl_granada"), displaced);
    expect(mountedAcc(w, "light")).toBe("acc:ubgl_granada");
    expect(mountedAcc(w, "device")).toBeNull();
    expect(displaced.map((a) => a.id)).toEqual(["acc:bipod-fold"]);
    expect(canMount(gen, w, { kind: "device", id: "acc:bipod-fold" })).toEqual({ ok: false, reason: "acc.deviceBlocked" });
    const out = detach(gen, w, "light");
    expect(out?.id).toBe("acc:ubgl_granada");
    expect(mountedAcc(w, "light")).toBeNull();
    expect(canMount(gen, w, { kind: "device", id: "acc:bipod-fold" })).toEqual({ ok: true });
  });

  it("munición: disparar gasta la carga, recargar pasa de la reserva y la caja repone el 25 %", () => {
    const w = many(400).find((x) => x.type === "rifle" && deviceHost(gen, x))!;
    attach(gen, w, newAcc("light", "acc:ubgl_granada"));
    const u = ubglOf(w)!;
    expect(u.def).toEqual({ kind: "grenade", mag: 1, reserve: 6 });
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 1, reserve: 6 });
    expect(fireUbgl(w)).toBe(true);
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 0, reserve: 6 });
    expect(fireUbgl(w)).toBe(false);
    expect(reloadUbgl(w)).toBe(true);
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 1, reserve: 5 });
    expect(addUbglAmmo(w)).toBe(1); // solo cabe 1 hasta el máximo
    expect(ubglState(w)!.reserve).toBe(6);
    expect(addUbglAmmo(w)).toBe(0); // ya está al máximo
    w.ubglAmmo = { kind: "grenade", loaded: 0, reserve: 0 };
    expect(addUbglAmmo(w)).toBe(2); // 25 % de 6, redondeado
    w.ubglAmmo = { kind: "grenade", loaded: 0, reserve: 0 };
    expect(ubglEmpty(w)).toBe(true);
    expect(reloadUbgl(w)).toBe(false);
  });

  it("la escopeta auxiliar dispara 8 perdigones al 60 % de una escopeta común del mismo nivel", () => {
    expect(UBGL_PELLETS).toBe(8);
    expect(shotgunPelletDamage(8)).toBeCloseTo(15 * 0.6, 5);
    expect(shotgunPelletDamage(18) / shotgunPelletDamage(8)).toBeCloseTo((15 * 1.6) / 15, 5);
    // Escopeta auxiliar de 2 + 8 (solo 2 de capacidad)
    const w = many(400).find((x) => x.type === "rifle" && deviceHost(gen, x))!;
    attach(gen, w, newAcc("light", "acc:ubgl_escopeta"));
    expect(ubglState(w)).toEqual({ kind: "shotgun", loaded: 2, reserve: 8 });
    expect(addUbglAmmo(w)).toBe(0);
  });

  it("la reserva del lanzador se regenera sola, despacio", () => {
    expect(UBGL_REGEN_SECONDS).toBe(20);
    const w = many(400).find((x) => x.type === "rifle" && deviceHost(gen, x))!;
    attach(gen, w, newAcc("light", "acc:ubgl_granada"));
    w.ubglAmmo = { kind: "grenade", loaded: 1, reserve: 2 };
    // A mitad de intervalo no entra nada y el acumulador se conserva
    let r = regenUbglReserve(w, UBGL_REGEN_SECONDS - 1, 0);
    expect(r).toEqual({ added: 0, acc: UBGL_REGEN_SECONDS - 1 });
    expect(ubglState(w)!.reserve).toBe(2);
    // Un segundo más: +1 en la reserva
    r = regenUbglReserve(w, 1, r.acc);
    expect(r.added).toBe(1);
    expect(ubglState(w)!.reserve).toBe(3);
    // Mucho tiempo: se llena hasta el máximo y no pasa
    r = regenUbglReserve(w, UBGL_REGEN_SECONDS * 100, r.acc);
    expect(ubglState(w)!.reserve).toBe(6);
    expect(r.acc).toBe(0);
    expect(regenUbglReserve(w, UBGL_REGEN_SECONDS, r.acc)).toEqual({ added: 0, acc: 0 });
    // Sin lanzador no hay nada que regenerar
    const bare = many(400).find((x) => x.type === "rifle")!;
    expect(regenUbglReserve(bare, UBGL_REGEN_SECONDS, 0)).toEqual({ added: 0, acc: 0 });
  });

  it("regeneración configurable y solo fuera de combate: en combate se pausa sin perder lo acumulado", () => {
    const w = many(400).find((x) => x.type === "rifle" && deviceHost(gen, x))!;
    attach(gen, w, newAcc("light", "acc:ubgl_granada"));
    w.ubglAmmo = { kind: "grenade", loaded: 1, reserve: 1 };
    // Intervalo configurable (5 s): +1 al llegar y sin pasar del máximo
    let r = regenUbglReserve(w, 4, 0, { seconds: 5 });
    expect(r).toEqual({ added: 0, acc: 4 });
    r = regenUbglReserve(w, 1, r.acc, { seconds: 5 });
    expect(r).toEqual({ added: 1, acc: 0 });
    expect(ubglState(w)!.reserve).toBe(2);
    // En combate no avanza ni se pierde lo acumulado
    r = regenUbglReserve(w, 12, 0);
    expect(r).toEqual({ added: 0, acc: 12 });
    r = regenUbglReserve(w, 100, r.acc, { inCombat: true });
    expect(r).toEqual({ added: 0, acc: 12 });
    expect(ubglState(w)!.reserve).toBe(2);
    // Al salir del combate reanuda desde el acumulador conservado
    r = regenUbglReserve(w, 8, r.acc, { inCombat: false });
    expect(r).toEqual({ added: 1, acc: 0 });
    expect(ubglState(w)!.reserve).toBe(3);
    // Mucho tiempo fuera de combate: se llena hasta el máximo y no lo supera
    r = regenUbglReserve(w, UBGL_REGEN_SECONDS * 99, 0);
    expect(r).toEqual({ added: 3, acc: 0 });
    expect(ubglState(w)!.reserve).toBe(6);
    // En Gun: el hook inCombat detiene la regeneración y al terminar vuelve a correr
    let combat = true;
    const g = Object.create(Gun.prototype) as Record<string, any>;
    g.item = { uid: 1, spec: w, ammo: 1 };
    g.ubglOn = false; g.ubglReload = null; g.ubglRegenT = 0; g.ubglPivots = []; g.ubglShots = [];
    g.hooks = { dummies: () => [], inCombat: () => combat };
    w.ubglAmmo = { kind: "grenade", loaded: 1, reserve: 0 };
    g.updateUbgl(UBGL_REGEN_SECONDS * 3);
    expect(ubglState(w)!.reserve).toBe(0);
    combat = false;
    g.updateUbgl(UBGL_REGEN_SECONDS);
    expect(ubglState(w)!.reserve).toBe(1);
  });

  it("el estado de munición se sanea y sobrevive al guardado con el arma", () => {
    const w: WeaponSpec = many(400).find((x) => x.type === "rifle" && x.era === "scifi" && canMount(gen, x, newAcc("light", "acc:ubgl_plasma")).ok)!;
    attach(gen, w, newAcc("light", "acc:ubgl_plasma"));
    w.ubglAmmo = { kind: "plasma", loaded: 2, reserve: 5 };
    const save = (spec: WeaponSpec) => JSON.stringify({ version: SAVE_VERSION, savedAt: "", name: "", playSeconds: 0, credits: 0, weapons: [{ spec, ammo: 1, area: "equip", index: 0 }], active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 32 });
    const r = parseSave(save(w));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.weapons[0].spec.ubglAmmo).toEqual({ kind: "plasma", loaded: 2, reserve: 5 });
    // Fuera de rango o de otro lanzador: se sanea al cargar
    const bad = structuredClone(w); bad.ubglAmmo = { kind: "plasma", loaded: 99, reserve: -4 };
    const rb = parseSave(save(bad)); expect(rb.ok).toBe(true); if (!rb.ok) return;
    expect(rb.data.weapons[0].spec.ubglAmmo).toEqual({ kind: "plasma", loaded: 3, reserve: 0 });
    const wrong = structuredClone(w); wrong.ubglAmmo = { kind: "grenade", loaded: 0, reserve: 0 };
    const rw = parseSave(save(wrong)); expect(rw.ok).toBe(true); if (!rw.ok) return;
    expect(rw.data.weapons[0].spec.ubglAmmo).toEqual({ kind: "plasma", loaded: 3, reserve: 9 });
  });

  it("ciclo de recarga propia: duración por lanzador, progreso, completar y cancelar sin mover munición", () => {
    const w = many(400).find((x) => x.type === "rifle" && deviceHost(gen, x))!;
    attach(gen, w, newAcc("light", "acc:ubgl_granada"));
    const u = ubglOf(w)!;
    expect(ubglReloadDuration(u.def)).toBeCloseTo(1.15, 5);
    expect(ubglReloadDuration(u.def, 0.5)).toBeCloseTo(1.15 * 0.5, 5); // el perk tiene tope del 50 %
    expect(startUbglReload(w)).toBeNull(); // lleno: no procede
    fireUbgl(w);
    const r0 = startUbglReload(w)!;
    expect(r0.duration).toBeCloseTo(1.15, 5);
    const mid = tickUbglReload(w, r0, 0.5);
    expect(mid.completed).toBe(false);
    expect(mid.progress).toBeCloseTo(0.5 / 1.15, 5);
    expect(mid.state!.remaining).toBeCloseTo(0.65, 5);
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 0, reserve: 6 });
    // Cancelar (estado null) a mitad: no completa ni al avanzar mucho tiempo
    const cancelled = tickUbglReload(w, null, 10);
    expect(cancelled).toEqual({ state: null, progress: 0, completed: false });
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 0, reserve: 6 });
    // Ciclo completo: al terminar pasa 1 carga de la reserva
    const done = tickUbglReload(w, r0, 2);
    expect(done.completed).toBe(true);
    expect(done.state).toBeNull();
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 1, reserve: 5 });
    // La escopeta auxiliar tarda menos (0,85 s)
    attach(gen, w, newAcc("light", "acc:ubgl_escopeta"));
    fireUbgl(w); fireUbgl(w);
    expect(ubglReloadDuration(ubglOf(w)!.def)).toBeCloseTo(0.85, 5);
    expect(startUbglReload(w)).not.toBeNull();
    w.ubglAmmo = { kind: "shotgun", loaded: 2, reserve: 0 };
    expect(startUbglReload(w)).toBeNull(); // sin reserva: no procede
  });

  it("en Gun: recargar el lanzador es independiente del arma base y se cancela al alternar o cambiar de arma", async () => {
    const w = many(400).find((x) => x.type === "rifle" && deviceHost(gen, x))!;
    attach(gen, w, newAcc("light", "acc:ubgl_granada"));
    const makeGun = (spec: WeaponSpec, ammo = 17) => {
      const g = Object.create(Gun.prototype) as Record<string, any>;
      g.item = { uid: 1, spec, ammo };
      g.ubglOn = false; g.ubglReload = null; g.ubglRegenT = 0; g.ubglPivots = []; g.ubglShots = [];
      g.devFx = null; g.deviceOn = false; g.equipT = 0; g.holsterT = 0; g.pending = null; g.model = null; g.fx = null;
      // (E14: al guardar el arma, equip() pasa por digiEnd, que toca el ancla del arma y el plano de recorte)
      g.asiento = new Asiento(); // (peso del arma al recargar)
      g.anchor = { visible: true }; g.digiPlane = { constant: 1e6 };
      g.reloadT = 0; g.burstLeft = 0; g.inspectT = 0; g.perks = { reload: 0 };
      g.anim = { p: { holster: 0.3, reload: { phases: [["out", 0.4], ["in", 0.4], ["rack", 0.2]] } }, reloadOverride: null };
      g.hooks = { dummies: () => [] };
      g.sfx = () => {};
      return g;
    };
    const g = makeGun(w);
    expect(g.toggleDevice()).toBe(true);
    expect(g.ubglOn).toBe(true);
    expect(fireUbgl(w)).toBe(true);
    g.startReload();
    expect(g.ubglReloading).toBe(true);
    expect(g.reloadT).toBe(0); // no arranca la recarga del arma base
    expect(g.item.ammo).toBe(17); // ni toca su munición
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 0, reserve: 6 });
    g.updateUbgl(0.5);
    expect(g.ubglReloading).toBe(true);
    expect(ubglState(w)!.loaded).toBe(0);
    g.updateUbgl(1.0);
    expect(g.ubglReloading).toBe(false);
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 1, reserve: 5 });
    expect(g.item.ammo).toBe(17);
    expect(g.reloadT).toBe(0);
    // Cancelación con la acción de módulo (T): apaga el lanzador y no recarga nada
    expect(fireUbgl(w)).toBe(true);
    g.startReload();
    expect(g.ubglReloading).toBe(true);
    expect(g.toggleDevice()).toBe(false);
    expect(g.ubglReloading).toBe(false);
    g.updateUbgl(5);
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 0, reserve: 5 });
    expect(g.item.ammo).toBe(17);
    // Cancelación al cambiar de arma: se corta en el acto y no se completa durante el gesto de guardar
    expect(g.toggleDevice()).toBe(true);
    g.startReload();
    expect(g.ubglReloading).toBe(true);
    // con modelo en mano, equip() entra por el gesto de guardar (no hace falta cargar el modelo en el test);
    // se espera para que un fallo dentro de equip() haga fallar esta prueba y no quede como rechazo suelto
    g.model = {};
    await g.equip({ uid: 2, spec: w, ammo: 30 });
    expect(g.ubglReloading).toBe(false);
    expect(g.ubglOn).toBe(false);
    expect(g.holsterT).toBeGreaterThan(0);
    g.updateUbgl(5);
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 0, reserve: 5 });
    g.model = null;
    // Mientras el arma base recarga, el lanzador no arranca su recarga (sin solaparse)
    fireUbgl(w);
    const g2 = makeGun(w, 5);
    g2.ubglOn = true; g2.reloadT = 0.8; g2.startUbglReload();
    expect(g2.ubglReloading).toBe(false);
    expect(g2.reloadT).toBe(0.8);
    expect(g2.item.ammo).toBe(5);
    // La recarga del arma base sigue su curso normal y no toca la munición del lanzador
    g2.ubglOn = false; g2.reloadT = 0;
    g2.startReload();
    expect(g2.reloadT).toBeGreaterThan(0);
    expect(g2.ubglReloading).toBe(false);
    expect(ubglState(w)).toEqual({ kind: "grenade", loaded: 0, reserve: 5 });
  });
});
