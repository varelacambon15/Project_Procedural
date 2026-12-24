// Muebles bien: las reglas declaradas de colocación (furnplace.ts) se cumplen en puro.
// Caso límite de la herramienta (tools/muebles-bien.ts, semilla 1): sanitizePlaced aceptaba
// 285/2000 muebles solapando bloqueadores fijos porque pasaba [] como blockers; corregido.
import { describe, expect, it } from "vitest";
import { fits, FOOTPRINT, HALL_BLOCKERS, HALL_BOUNDS, WALL_FURNITURE, WALL_MARGIN, isFloorFurniture, isWallFurniture, pickAt, sanitizePlaced, snap, type PlacedFurniture } from "../src/game/furnplace";

const FLOOR = Object.keys(FOOTPRINT);

describe("muebles bien: reglas declaradas de colocación", () => {
  it("snap deja el centro en la rejilla de 0,25 y el giro múltiplo de 15° en [0,360)", () => {
    for (const [x, z, r] of [[1.12, -0.13, 7], [-23.9, 27.9, 359], [0.01, 0.01, -181], [12.34, 5.67, 722]] as const) {
      const p = snap(x, z, r);
      expect(p.x / 0.25, `${x}`).toBe(Math.round(p.x / 0.25));
      expect(p.z / 0.25, `${z}`).toBe(Math.round(p.z / 0.25));
      expect(p.rot >= 0 && p.rot < 360 && p.rot % 15 === 0, `${r}`).toBe(true);
    }
  });

  it("el catálogo de suelo son 21 huellas y pared/fijos no son colocables", () => {
    expect(FLOOR).toHaveLength(21);
    for (const id of FLOOR) { expect(isFloorFurniture(id), id).toBe(true); expect(FOOTPRINT[id as keyof typeof FOOTPRINT].w).toBeGreaterThan(0); expect(FOOTPRINT[id as keyof typeof FOOTPRINT].d).toBeGreaterThan(0); }
    for (const id of [...WALL_FURNITURE, "rack", "shop", "mezzanine", "no-existe"]) {
      expect(isFloorFurniture(id), id).toBe(false);
      expect(fits(id, { x: 0, z: 14, rot: 0 }, [], HALL_BLOCKERS), id).toBe(false);
    }
    for (const id of WALL_FURNITURE) expect(isWallFurniture(id), id).toBe(true);
    expect(isWallFurniture("cooler")).toBe(false);
  });

  it("cada mueble de suelo cabe en algún sitio del hall (también a 45°) y la secuencia no solapa", () => {
    for (const id of FLOOR) {
      let found45 = false;
      for (let x = -23.5; x <= 23.5 && !found45; x += 0.5) for (let z = 0.75; z <= 27.25 && !found45; z += 0.5)
        found45 = fits(id, snap(x, z, 45), [], HALL_BLOCKERS);
      expect(found45, `${id} a 45°`).toBe(true);
    }
    const placed: PlacedFurniture[] = [];
    for (const id of FLOOR) {
      let found: PlacedFurniture | null = null;
      outer: for (const rot of [0, 45, 90]) for (let x = -23.5; x <= 23.5 && !found; x += 0.5) for (let z = 0.75; z <= 27.25; z += 0.5) {
        const pose = snap(x, z, rot);
        if (fits(id, pose, placed, HALL_BLOCKERS)) { found = { id, ...pose }; break outer; }
      }
      expect(found, id).not.toBeNull();
      placed.push(found!);
      // tras cada paso válido: cada colocado sigue cabiendo contra todos los demás (sin solapes)
      for (const p of placed)
        expect(fits(p.id, p, placed.filter((q) => q !== p), HALL_BLOCKERS), p.id).toBe(true);
    }
    expect(placed).toHaveLength(21);
  });

  it("borde exacto: la esquina a WALL_MARGIN de la pared cabe; medio paso más, no", () => {
    const half = FOOTPRINT.cooler.w / 2; // 0,4
    expect(fits("cooler", { x: HALL_BOUNDS.minX + WALL_MARGIN + half, z: 2, rot: 0 }, [], HALL_BLOCKERS)).toBe(true);
    expect(fits("cooler", { x: HALL_BOUNDS.minX + WALL_MARGIN + half - 0.25, z: 2, rot: 0 }, [], HALL_BLOCKERS)).toBe(false);
  });

  it("sanitizePlaced rechaza el solape con bloqueadores fijos (caso límite de la herramienta)", () => {
    // roomba girada en (18.75, 14.5) pisa el bloqueador de operaciones (20.25, 13.2, 4.6×2.1)
    expect(sanitizePlaced([{ id: "roomba", x: 18.75, z: 14.5, rot: 315 }])).toEqual([]);
    // bag en (-10, 26.75) gira 135° y pisa la entreplanta (-12.5, 26, 15×4)
    expect(sanitizePlaced([{ id: "bag", x: -10, z: 26.75, rot: 135 }])).toEqual([]);
    // control positivo: pose libre se conserva, ajustada a la rejilla
    expect(sanitizePlaced([{ id: "radio", x: 5.13, z: 7.37, rot: 22 }])).toEqual([{ id: "radio", x: 5.25, z: 7.25, rot: 15 }]);
  });

  it("sanitizePlaced sanea duplicados, no-suelo, NaN y solapes entre muebles", () => {
    const out = sanitizePlaced([
      { id: "cooler", x: 0, z: 14, rot: 0 },
      { id: "cooler", x: 10, z: 14, rot: 0 },
      { id: "posters", x: 12, z: 14, rot: 0 },
      { id: "bag", x: Number.NaN, z: 14, rot: 0 },
      { id: "vending", x: 0.4, z: 14, rot: 0 },
      { id: "arcade", x: 12, z: 14, rot: 0 },
    ]);
    expect(out.map((p) => p.id)).toEqual(["cooler", "arcade"]);
  });

  it("pickAt respeta el giro y devuelve el último colocado que contiene el punto", () => {
    const placed: PlacedFurniture[] = [{ id: "rug", x: 0, z: 14, rot: 90 }, { id: "cooler", x: 0, z: 14, rot: 0 }];
    expect(pickAt(0, 14, placed)?.id).toBe("cooler");
    expect(pickAt(0, 17.5, placed)?.id).toBe("rug"); // la alfombra girada es larga en Z
    expect(pickAt(3.5, 14, placed)).toBeNull(); // y estrecha en X
    expect(pickAt(Number.NaN, 14, placed)).toBeNull();
  });
});
