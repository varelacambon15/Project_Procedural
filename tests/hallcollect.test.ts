import { describe, expect, it } from "vitest";
import { COLLECTIBLES, COLLECTIBLE_IDS, collectState, nextStory } from "../src/game/hallcollect";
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

describe("historias de la vitrina: selector de rotación (historias-vitrina)", () => {
  const owned = new Set(["taza-horno", "disco-duro", "anilla-granada"]);

  it("salta los no poseídos en orden de catálogo y vuelve al principio", () => {
    expect(nextStory(owned, "taza-horno")).toBe("disco-duro");
    expect(nextStory(owned, "disco-duro")).toBe("anilla-granada");
    expect(nextStory(owned, "anilla-granada")).toBe("taza-horno");
  });

  it("sin actual (null) o con uno solo poseído, da el primero/él mismo", () => {
    expect(nextStory(owned, null)).toBe("taza-horno");
    expect(nextStory(new Set(["pez-neon"]), "pez-neon")).toBe("pez-neon");
    expect(nextStory(new Set(["pez-neon"]), null)).toBe("pez-neon");
  });

  it("ninguno poseído → null (placa vacía)", () => {
    expect(nextStory(new Set(), null)).toBeNull();
    expect(nextStory(new Set(), "taza-horno")).toBeNull();
  });

  it("actual desconocido o no poseído no rompe: cuenta su posición de catálogo", () => {
    expect(nextStory(owned, "no-existe")).toBe("taza-horno");
    const dos = new Set(["bidon-azul", "anilla-granada"]);
    expect(nextStory(dos, "taza-horno")).toBe("bidon-azul"); // no poseída, antes del primero poseído
    expect(nextStory(dos, "pez-neon")).toBe("anilla-granada"); // no poseída, entre ambos
  });

  it("los ids desconocidos del conjunto se ignoran", () => {
    expect(nextStory(new Set(["no-existe", "otro"]), null)).toBeNull();
    expect(nextStory(new Set(["no-existe", "taza-horno"]), null)).toBe("taza-horno");
    expect(nextStory(new Set(COLLECTIBLE_IDS), "casquillo-lab")).toBe("tarjeta-puerta");
    expect(nextStory(new Set(COLLECTIBLE_IDS), "anilla-granada")).toBe("taza-horno");
  });

  it("la pista de la placa vacía (hc.hint) existe en ES y EN", () => {
    expect(MENUS_ES["hc.hint"]).toBeTruthy();
    expect(MENUS_EN["hc.hint"]).toBeTruthy();
  });
});
