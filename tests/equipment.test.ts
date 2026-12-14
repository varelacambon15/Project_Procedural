// Equipamiento nuevo (lista 19): cada tipo tiene efecto definido y estadísticas coherentes. Lógica pura.
import { describe, expect, it } from "vitest";
import { GADGET_KINDS, gadgetEffect, makeGadget } from "../src/game/gadgets";

describe("equipamiento nuevo", () => {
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
});