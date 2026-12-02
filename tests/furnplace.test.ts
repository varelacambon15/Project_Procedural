import { describe, expect, it } from "vitest";
import { fits, HALL_BOUNDS, pickAt, sanitizePlaced, snap, type FurnRect, type PlacedFurniture } from "../src/game/furnplace";
import { parseSave, SAVE_VERSION } from "../src/game/save";

const none: PlacedFurniture[] = [];
const block = (x: number, z: number, w = 2, d = 2, rot = 0): FurnRect => ({ x, z, w, d, rot });

describe("colocación de mobiliario", () => {
  it("ajusta posición a 0,25 m y giro a 15°, normalizando el ángulo", () => {
    expect(snap(1.12, -0.13, 7)).toEqual({ x: 1, z: -0.25, rot: 0 });
    expect(snap(1.13, 2.37, 8)).toEqual({ x: 1.25, z: 2.25, rot: 15 });
    expect(snap(0, 0, -7)).toEqual({ x: 0, z: 0, rot: 0 });
    expect(snap(0, 0, -8)).toEqual({ x: 0, z: 0, rot: 345 });
    expect(snap(0, 0, 368)).toEqual({ x: 0, z: 0, rot: 15 });
  });

  it("acepta una huella libre y rechaza solapes, también al girar", () => {
    const placed: PlacedFurniture[] = [{ id: "vending", x: 4, z: 8, rot: 0 }];
    expect(fits("cooler", { x: 6, z: 8, rot: 0 }, placed, [])).toBe(true);
    expect(fits("cooler", { x: 4, z: 8, rot: 0 }, placed, [])).toBe(false);
    // Las esquinas de una alfombra girada sobresalen más que sin girar.
    expect(fits("rug", { x: 0, z: 10, rot: 45 }, none, [])).toBe(true);
    expect(fits("cooler", { x: 4, z: 9, rot: 0 }, [{ id: "rug", x: 0, z: 10, rot: 0 }], [])).toBe(true);
    expect(fits("cooler", { x: 4, z: 9, rot: 0 }, [{ id: "rug", x: 0, z: 10, rot: 45 }], [])).toBe(false);
  });

  it("rechaza blockers fijos y salir de los límites con el margen de pared", () => {
    expect(fits("radio", { x: 0, z: 10, rot: 0 }, none, [block(0, 10)])).toBe(false);
    expect(fits("radio", { x: 3, z: 10, rot: 0 }, none, [block(0, 10)])).toBe(true);
    expect(fits("vending", { x: 23.5, z: 10, rot: 0 }, none, [])).toBe(false);
    expect(fits("rug", { x: 0, z: 1, rot: 0 }, none, [])).toBe(false);
    expect(fits("cooler", { x: HALL_BOUNDS.minX + WALL_MARGIN_FOR_TEST, z: 10, rot: 0 }, none, [])).toBe(true);
  });

  it("pickAt tiene en cuenta el giro y devuelve el mueble de encima", () => {
    const placed: PlacedFurniture[] = [
      { id: "rug", x: 0, z: 10, rot: 90 },
      { id: "cooler", x: 0, z: 11, rot: 0 },
    ];
    expect(pickAt(0, 12.5, placed)?.id).toBe("rug"); // la alfombra es estrecha en X y larga en Z al girar 90°
    expect(pickAt(2.5, 10, placed)).toBeNull();
    expect(pickAt(0, 11, placed)?.id).toBe("cooler");
    expect(pickAt(20, 20, placed)).toBeNull();
  });

  it("el guardado conserva placed y sanea ids, NaN, duplicados y posiciones inválidas", () => {
    const src = {
      version: SAVE_VERSION, weapons: [], furniture: ["radio", "cooler", "posters"],
      placed: [
        { id: "radio", x: 5.13, z: 7.37, rot: 22 },
        { id: "desconocido", x: 4, z: 4, rot: 0 },
        { id: "posters", x: 4, z: 4, rot: 0 },
        { id: "cooler", x: Number.NaN, z: 4, rot: 0 },
        { id: "cooler", x: 100, z: 4, rot: 0 },
        { id: "radio", x: 8, z: 8, rot: 0 },
      ],
    };
    // JSON convierte NaN en null, como en un guardado real escrito en disco.
    const r = parseSave(JSON.stringify(src)); expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.placed).toEqual([{ id: "radio", x: 5.25, z: 7.25, rot: 15 }]);
    const again = parseSave(JSON.stringify(r.data));
    expect(again.ok && again.data.placed).toEqual(r.data.placed);
    expect(sanitizePlaced([{ id: "cooler", x: Infinity, z: 2, rot: 0 }])).toEqual([]);
    const old = parseSave(JSON.stringify({ version: SAVE_VERSION, weapons: [], furniture: ["radio"] }));
    expect(old.ok && old.data.placed).toBeUndefined(); // sin migración: el mueble queda en el almacén
  });
});

const WALL_MARGIN_FOR_TEST = 0.7; // centro de una fuente de 0,8 m: 0,3 de pared + 0,4 de media huella
