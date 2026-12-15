// Siluetas de accesorios: las piezas con malla 3D tienen icono (GLB propio o modelo por código); los módulos
// internos, que no tienen malla, se quedan con su punto de color en el banco.
import { describe, expect, it } from "vitest";
import { ACC_ICON_COLOR, hasAccIcon } from "../src/game/accicon";
import { ACCESSORIES } from "../src/weapons/accessories";
import { MODULES } from "../src/weapons/modules";

describe("siluetas de accesorios", () => {
  it("ópticas, bocas y luces por código tienen modelo", () => {
    expect(hasAccIcon("acc:reddot")).toBe(true);
    expect(hasAccIcon("acc:holo")).toBe(true);
    expect(hasAccIcon("acc:acog")).toBe(true);
    expect(hasAccIcon("acc:suppressor-l")).toBe(true);
    expect(hasAccIcon("acc:brake")).toBe(true);
    expect(hasAccIcon("pa-light-long")).toBe(true);
    expect(hasAccIcon("pa-combo")).toBe(true);
  });

  it("las piezas con GLB propio (77a) también", () => {
    expect(hasAccIcon("acc:bipod-fold")).toBe(true);
    expect(hasAccIcon("acc:choke-full")).toBe(true);
    expect(hasAccIcon("acc:ubgl_granada")).toBe(true);
  });

  it("los módulos internos y los ids desconocidos no tienen silueta", () => {
    for (const m of MODULES) expect(hasAccIcon(m.id)).toBe(false);
    expect(hasAccIcon("no-existe")).toBe(false);
    expect(hasAccIcon("k-att-flashlight-east")).toBe(false); // (pieza del kit: su malla propia no se dibuja aún)
  });

  it("todas las piezas del catálogo con ranura física saben si tienen icono sin lanzar", () => {
    for (const a of ACCESSORIES) expect(() => hasAccIcon(a.id)).not.toThrow();
    expect(ACC_ICON_COLOR).toMatch(/^#[0-9a-f]{6}$/i);
  });
});