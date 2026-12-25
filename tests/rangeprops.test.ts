import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { ACOUSTIC, RAIL, RANGE, RANGE_DIST, RANGE_LANES, RECEPTION, rangePropsLayout, receptionLayout } from "../src/game/rangeprops";
import { HALL_BOUNDS, HALL_BLOCKERS, fits, type FurnRect } from "../src/game/furnplace";
import { HALL_STATIONS } from "../src/game/hallcollide";

const range = rangePropsLayout();
const hall = receptionLayout();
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
    expect(src).toContain("receptionLayout()");
    expect(src).toContain("[...RANGE_LANES]");
    expect(campo).toContain("of RANGE_DIST"); expect(campo).not.toMatch(/new THREE\.\w*Light\(/);
    expect(src.match(/new THREE\.PointLight\(/g)?.length).toBe(3);
    expect(src).not.toMatch(/new THREE\.(SpotLight|RectAreaLight)\(/);
  });
});

describe("mostrador de recepción del hall (06)", () => {
  const rect: FurnRect = { x: RECEPTION.x, z: RECEPTION.z, w: RECEPTION.w, d: RECEPTION.d, rot: 0 };
  const overlap = (a: FurnRect, b: FurnRect) => Math.abs(a.x - b.x) < (a.w + b.w) / 2 && Math.abs(a.z - b.z) < (a.d + b.d) / 2;

  it("está dentro del hall, fuera de la zona central y lejos de puertas y puestos", () => {
    const box = { x: RECEPTION.x, y: RECEPTION.h / 2, z: RECEPTION.z, w: RECEPTION.w, h: RECEPTION.h, d: RECEPTION.d };
    expect(inside(box, HALL_BOUNDS.minX, HALL_BOUNDS.maxX, 0, 7.5, HALL_BOUNDS.minZ, HALL_BOUNDS.maxZ)).toBe(true);
    expect(overlap(rect, { x: 0, z: 14, w: 32, d: 12, rot: 0 })).toBe(false); // zona central despejada [-16,16] × [8,20]
    // lejos de las dos puertas: derecha (x = 24, z ∈ [16,20]) y fondo (z = 28, x ∈ [-2,2])
    expect(RECEPTION.x + RECEPTION.w / 2).toBeLessThan(24 - 3);
    expect(RECEPTION.z + RECEPTION.d / 2).toBeLessThan(16 - 3);
    expect(RECEPTION.z + RECEPTION.d / 2).toBeLessThan(28 - 10);
    for (const s of HALL_STATIONS) expect(Math.hypot(s.x - RECEPTION.x, s.z - RECEPTION.z)).toBeGreaterThan(6);
  });

  it("figura en HALL_BLOCKERS sin solapar otros bloqueadores, y el mobiliario no puede colocarse encima", () => {
    const containing = HALL_BLOCKERS.find((b) => Math.abs(b.x - RECEPTION.x) < 1e-9 && overlap(b, rect));
    expect(containing).toBeDefined();
    for (const b of HALL_BLOCKERS) if (b !== containing) expect(overlap(b, containing!)).toBe(false);
    expect(fits("cooler", { x: RECEPTION.x, z: RECEPTION.z, rot: 0 }, [], HALL_BLOCKERS)).toBe(false);
    expect(fits("cooler", { x: RECEPTION.x - 1, z: RECEPTION.z + 0.5, rot: 0 }, [], HALL_BLOCKERS)).toBe(false);
    expect(fits("cooler", { x: RECEPTION.x, z: 10, rot: 0 }, [], HALL_BLOCKERS)).toBe(true); // el centro sigue libre
  });

  it("la geometría del mostrador es coherente: cuerpo con colisión, tablero encima y emisivos finos", () => {
    const body = hall.filter((p) => p.kind === "counter");
    expect(body).toHaveLength(1);
    expect(body[0].collide).toBe(true);
    expect(body[0]).toMatchObject({ w: RECEPTION.w, h: RECEPTION.h, d: RECEPTION.d, y: RECEPTION.h / 2 });
    expect(hall.filter((p) => p.kind === "counterTrim").length).toBeGreaterThanOrEqual(4);
    for (const p of hall) {
      expect(inside(p, HALL_BOUNDS.minX, HALL_BOUNDS.maxX, 0, 7.5, HALL_BOUNDS.minZ, HALL_BOUNDS.maxZ)).toBe(true);
      if (p.kind === "counterGlow" || p.kind === "counterScreen") expect(p.d).toBeLessThanOrEqual(0.02);
      if (p.kind === "counterTrim" && p.w === RECEPTION.w + 0.2) expect(p.y - p.h / 2).toBeCloseTo(RECEPTION.h, 5); // tablero apoyado en el cuerpo
    }
  });
});
