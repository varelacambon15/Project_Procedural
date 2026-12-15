import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { WeaponGenerator } from "../src/weapons/generator";
import { ACCESSORIES, UBGL_TYPES, ubglDef } from "../src/weapons/accessories";
import { attach, canMount, detach, deviceHost, mountedAcc, newAcc } from "../src/weapons/accbank";
import { addUbglAmmo, fireUbgl, regenUbglReserve, reloadUbgl, shotgunPelletDamage, UBGL_PELLETS, UBGL_REGEN_SECONDS, ubglEmpty, ubglOf, ubglState } from "../src/game/ubgl";
import { parseSave, SAVE_VERSION } from "../src/game/save";
import type { Manifest, WeaponSpec } from "../src/weapons/types";

const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
const many = (n: number) => Array.from({ length: n }, (_, s) => gen.generate(s * 41 + 3));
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
});
