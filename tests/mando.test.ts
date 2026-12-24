// Mando completo: cobertura del Frame (input.ts) y cruceta de la colocación (furnmode.ts).
// Sin mando físico: la equivalencia se verifica sobre los bindings y la función pura de botones.
import { describe, expect, it } from "vitest";
import { DEFAULT_BINDS, DEFAULT_PAD } from "../src/game/input";
import { furnPadActions } from "../src/game/furnmode";

const edges = (...on: number[]) => on.reduce<boolean[]>((a, b) => ((a[b] = true), a), []);

describe("mando completo: acciones del Frame", () => {
  it("toda acción de teclado tiene botón de mando o equivalente declarado", () => {
    // Sin entrada en DEFAULT_PAD solo quedan: movimiento (sticks), inventario (View, cableado en
    // input.read), slot1/slot2 (Ⓨ alterna ambas armas) y super (LB+RB a la vez). reload/use comparten useReload (Ⓧ).
    const sinBind = Object.keys(DEFAULT_BINDS).filter((a) => DEFAULT_PAD[a] == null && a !== "reload" && a !== "use").sort();
    expect(sinBind).toEqual(["back", "forward", "inventory", "left", "right", "slot1", "slot2", "super"]);
    expect(DEFAULT_PAD.useReload).toBe(2);
    expect(DEFAULT_PAD.swap).toBe(3);
  });
  it("ningún botón de mando se repite entre acciones (pisarse rompería una equivalencia)", () => {
    const v = Object.values(DEFAULT_PAD);
    expect(new Set(v).size).toBe(v.length);
  });
});

describe("colocación con mando: cruceta", () => {
  it("sin botones no hay acción; con ellos, elegir y rejilla como el teclado", () => {
    expect(furnPadActions([])).toEqual([]);
    expect(furnPadActions(edges(14))).toEqual(["prev"]);
    expect(furnPadActions(edges(15))).toEqual(["next"]);
    expect(furnPadActions(edges(12))).toEqual(["grid"]);
  });
  it("si llegan varios a la vez, orden estable prev/next/grid", () => {
    expect(furnPadActions(edges(12, 14, 15))).toEqual(["prev", "next", "grid"]);
  });
});
