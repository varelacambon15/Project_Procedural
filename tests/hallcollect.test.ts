import { describe, expect, it } from "vitest";
import { COLLECTIBLES, COLLECTIBLE_IDS, collectState } from "../src/game/hallcollect";
import { MENUS_EN, MENUS_ES } from "../src/i18n-menus";

describe("coleccionables del hall (★3)", () => {
  it("hay 12, con ids únicos y pieza referenciada", () => {
    expect(COLLECTIBLES).toHaveLength(12);
    expect(new Set(COLLECTIBLE_IDS).size).toBe(12);
    for (const c of COLLECTIBLES) {
      expect(c.piece).toMatch(/hallprops\.ts:\d+|world\.ts:\d+/);
      expect(c.theme).toBeTruthy();
      expect(c.room).toBeTruthy();
    }
  });

  it("cada nombre e historia existe en ES y EN", () => {
    for (const id of COLLECTIBLE_IDS) {
      expect(MENUS_ES[`hc.${id}.name`], id).toBeTruthy();
      expect(MENUS_EN[`hc.${id}.name`], id).toBeTruthy();
      expect(MENUS_ES[`hc.${id}.story`], id).toBeTruthy();
      expect(MENUS_EN[`hc.${id}.story`], id).toBeTruthy();
    }
    expect(MENUS_ES["hc.title"]).toBeTruthy();
    expect(MENUS_EN["hc.title"]).toBeTruthy();
  });

  it("el estado marca poseído/no poseído en orden de catálogo (12 huecos)", () => {
    const st = collectState(new Set(["taza-horno", "no-existe"]));
    expect(st).toHaveLength(12);
    expect(st[0]).toEqual({ id: "taza-horno", owned: true });
    expect(st.slice(1).every((s) => !s.owned)).toBe(true);
    expect(collectState(new Set()).every((s) => !s.owned)).toBe(true);
    expect(collectState(new Set(COLLECTIBLE_IDS)).every((s) => s.owned)).toBe(true);
  });
});
