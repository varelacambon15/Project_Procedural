// Equipamiento nuevo (lista 19): cada tipo tiene efecto definido y estadísticas coherentes. Lógica pura.
import { describe, expect, it } from "vitest";
import { DEVICES, DEVICE_DUR, GADGET_KINDS, GADGET_RARITIES, GADGET_RARITY, gadgetEffect, makeGadget, refreshGadget, isRemote, DEVICE_MAX , GADGET_KIND_LIST, refreshGadget } from "../src/game/gadgets";

describe("equipamiento nuevo", () => {
  it("el dron de asalto está aparcado: no sale nunca y el guardado pasa a mini torreta de su rareza (28/12)", () => {
    expect(GADGET_KIND_LIST).not.toContain("drone"); for (let i = 0; i < 300; i++) expect(makeGadget(i).kind).not.toBe("drone");
    const g = makeGadget(5, "drone", "epica"), r = refreshGadget(g); expect([r.kind, r.rarity, r.uid]).toEqual(["turret", "epica", g.uid]);
  });
  it("efecto puro de cada tipo nuevo", () => {
    expect(gadgetEffect("drone")).toEqual({ type: "turret", suppress: false });
    expect(gadgetEffect("suppress")).toEqual({ type: "turret", suppress: true });
    expect(gadgetEffect("healgen")).toMatchObject({ type: "heal" });
    expect(gadgetEffect("dampener")).toMatchObject({ type: "guard" });
    expect(gadgetEffect("hook2")).toEqual({ type: "hook" });
    expect(gadgetEffect("barrier")).toEqual({ type: "barrier" });
    expect(gadgetEffect("turret")).toBeNull();
  });
  it("se generan con cargas, duración y radio válidos", () => {
    for (const k of ["drone", "healgen", "dampener", "hook2", "barrier", "suppress"] as const) {
      const g = makeGadget(11, k, "rara");
      expect(g.kind).toBe(k);
      expect(g.charges).toBe(GADGET_KINDS[k].charges + 0); // rara no añade carga
      expect(g.recharge).toBeGreaterThan(0);
      expect(Number.isFinite(g.power)).toBe(true);
    }
    // El amortiguador no escala su potencia fraccionaria con la rareza (siempre 0,5)
    expect(makeGadget(3, "dampener", "legendaria").power).toBe(GADGET_KINDS.dampener.power);
  });
  it("en torretas, drones y demás aparatos la rareza da duración y no cargas; en el resto, como siempre", () => {
    for (const k of DEVICES) {
      let last = 0; for (const ra of GADGET_RARITIES) { const g = makeGadget(5, k, ra); expect(g.charges, `${k} ${ra}`).toBe(GADGET_KINDS[k].charges); expect(g.duration).toBeGreaterThan(last); last = g.duration; }
      expect(last).toBeGreaterThan(GADGET_KINDS[k].duration * (isRemote(k) ? 1.55 : 2.1)); // (25/12: los de mando a distancia suben menos)
      for (let s = 1; s < 80; s++) expect(makeGadget(s, k, "legendaria").duration).toBeLessThanOrEqual(DEVICE_MAX);
    }
    expect(makeGadget(5, "mine", "legendaria").charges).toBe(GADGET_KINDS.mine.charges + 1);
  });
  it("los aparatos guardados con carga extra pasan a la duración nueva, una sola vez", () => {
    for (const k of DEVICES.filter((x) => x !== "drone") /* (28/12: aparcado) */) for (const ra of GADGET_RARITIES) for (let s = 1; s < 60; s++) {
      const now = makeGadget(s, k, ra); expect(refreshGadget(now)).toEqual(now); // (lo nuevo no se toca)
      if (ra === "comun" || isRemote(k)) continue; // (los de mando a distancia salieron ya con la duración por rareza)
      const viejo = { ...now, charges: GADGET_KINDS[k].charges + GADGET_RARITY[ra].charges, duration: +(now.duration / DEVICE_DUR[ra] * GADGET_RARITY[ra].dur).toFixed(1) }, x = refreshGadget(viejo);
      expect(x.charges).toBe(GADGET_KINDS[k].charges); expect(Math.abs(x.duration - now.duration)).toBeLessThan(0.2); expect(refreshGadget(x)).toEqual(x);
    }
    // Lo guardado el 24/12 (hasta 53 s) baja al máximo de hoy
    expect(refreshGadget({ ...makeGadget(3, "rturret", "legendaria"), duration: 50.6 }).duration).toBeLessThanOrEqual(DEVICE_MAX); expect(refreshGadget({ ...makeGadget(3, "rturret"), duration: 22 }).duration).toBeCloseTo(12.7, 1);
  });
});