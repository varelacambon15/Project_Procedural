import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ACOUSTIC, RAIL, RANGE, RANGE_DIST, RANGE_LANES, rangePropsLayout } from "../src/game/rangeprops";
import { HALL_BOUNDS, HALL_BLOCKERS, fits, type FurnRect } from "../src/game/furnplace";
import { HALL_STATIONS } from "../src/game/hallcollide";

const range = rangePropsLayout();
const inside = (p: { x: number; y: number; z: number; w: number; h: number; d: number }, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number) =>
  p.x - p.w / 2 >= x0 && p.x + p.w / 2 <= x1 && p.y - p.h / 2 >= y0 && p.y + p.h / 2 <= y1 && p.z - p.d / 2 >= z0 && p.z + p.d / 2 <= z1;

describe("atrezo del campo de tiro (06)", () => {
  it("raíles en el techo: uno por calle, bajo el techo y de la línea de tiro al fondo", () => {
    const rails = range.filter((p) => p.kind === "rail");
    expect(rails.map((r) => r.x)).toEqual([...RANGE_LANES]);
    for (const r of rails) {
      expect(r.y + r.h / 2).toBeLessThanOrEqual(RANGE.H);
      expect(r.z - r.d / 2).toBeGreaterThan(RANGE.FRONT);
      expect(r.z + r.d / 2).toBeLessThan(RANGE.BACK_LOCAL);
    }
    const hangers = range.filter((p) => p.kind === "hanger");
    expect(hangers).toHaveLength(RANGE_LANES.length * 10);
    for (const h of hangers) {
      expect(h.y + h.h / 2).toBeLessThanOrEqual(RANGE.H + 1e-9);
      expect(h.y - h.h / 2).toBeLessThanOrEqual(RAIL.y + RAIL.h / 2 + 1e-9); // entra en el raíl
      expect(h.y - h.h / 2).toBeGreaterThanOrEqual(RAIL.y - RAIL.h / 2 - 1e-9); // sin atravesarlo
    }
  });

  it("un foco emisivo por calle y línea de distancia, despejado sobre los blancos", () => {
    const lenses = range.filter((p) => p.kind === "spotLens"), bodies = range.filter((p) => p.kind === "spotBody"), trolleys = range.filter((p) => p.kind === "trolley");
    const n = RANGE_LANES.length * RANGE_DIST.length;
    expect(lenses).toHaveLength(n); expect(bodies).toHaveLength(n); expect(trolleys).toHaveLength(n);
    for (const d of RANGE_DIST) for (const x of RANGE_LANES) {
      const lens = lenses.find((p) => p.x === x && p.z === -d);
      expect(lens).toBeDefined();
      expect(lens!.y - lens!.h / 2).toBeGreaterThanOrEqual(4.5); // libre por encima del jugador y de los muñecos
      expect(lens!.y + lens!.h / 2).toBeLessThanOrEqual(RANGE.H);
    }
    expect(Math.min(...range.filter((p) => p.kind === "spotBody" || p.kind === "trolley").map((p) => p.y - p.h / 2))).toBeGreaterThan(4.5);
  });

  it("paneles acústicos en ambas paredes laterales, dentro del muro y sin tapar los rótulos", () => {
    const panels = range.filter((p) => p.kind === "acoustic");
    expect(panels).toHaveLength(2);
    expect(panels.map((p) => p.x).sort((a, b) => a - b)).toEqual([-(RANGE.W / 2 - ACOUSTIC.t / 2), RANGE.W / 2 - ACOUSTIC.t / 2]);
    for (const p of panels) {
      expect(inside(p, -RANGE.W / 2, RANGE.W / 2, 0, RANGE.H, RANGE.FRONT, RANGE.BACK_LOCAL)).toBe(true);
      expect(p.y + p.h / 2).toBeLessThanOrEqual(ACOUSTIC.top); // los rótulos de distancia empiezan en y = 1,95
      expect(ACOUSTIC.top).toBeLessThan(2.4 - 0.45);
    }
    expect(range.every((p) => inside(p, -RANGE.W / 2, RANGE.W / 2, 0, RANGE.H, RANGE.FRONT, RANGE.BACK_LOCAL))).toBe(true);
  });

  it("world.ts y campo.ts usan la misma lista de calles, distancias y atrezo, y no añade luces", () => {
    const src = readFileSync(new URL("../src/game/world.ts", import.meta.url), "utf8");
    expect(src).toContain('from "./rangeprops"');
    const campo = readFileSync(new URL("../src/game/campo.ts", import.meta.url), "utf8");
    expect(campo).toContain("rangePropsLayout()");
    expect(src).toContain("construyeZonas("); // (recepción y resto del decorado: hallzonas.ts)
    expect(src).toContain("[...RANGE_LANES]");
    expect(campo).toContain("of RANGE_DIST"); expect(campo).not.toMatch(/new THREE\.\w*Light\(/);
    expect(src.match(/new THREE\.PointLight\(/g)?.length).toBe(3);
    expect(src).not.toMatch(/new THREE\.(SpotLight|RectAreaLight)\(/);
  });
});
