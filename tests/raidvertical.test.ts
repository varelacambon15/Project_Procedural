import { describe, expect, it } from "vitest";
import { CELL, DECK_TOP, VERTICAL_STYLES, doorWidth, doorsOf, generateRaid, isSurface, topOf } from "../src/game/raidgen";

// Salas de recorrido de la ProcNet 10×5 (04/12): atrios, plazas y fosos con varias alturas
const THEMES = ["archive", "reactor", "skyline", "nexus", "citadel"];
// (noRoomsets: mide las salas de recorrido clásicas; las temáticas van en roomsets.test.ts)
const maps = THEMES.flatMap((theme) => Array.from({ length: 30 }, (_, s) => generateRaid(1000 + s * 7, { rooms: 6, difficulty: 2, theme, noRoomsets: true })));

describe("incursión: salas de recorrido (varias alturas)", () => {
  it("los temas nuevos sacan sobre todo salas de recorrido, y caben en su celda", () => {
    const fights = maps.flatMap((m) => m.rooms.filter((r) => r.kind === "fight"));
    const vertical = fights.filter((r) => VERTICAL_STYLES.includes(r.style));
    expect(vertical.length / fights.length).toBeGreaterThan(0.45);
    for (const st of VERTICAL_STYLES) expect(vertical.some((r) => r.style === st)).toBe(true);
    for (const r of vertical) { expect(r.w).toBeLessThan(CELL - 4); expect(r.d).toBeLessThan(CELL - 4); expect(r.h).toBeGreaterThanOrEqual(8); }
  });
  it("cada sala de recorrido tiene alturas a las que se llega (escalera o impulsor) y nada tapa las puertas", () => {
    for (const m of maps) for (const r of m.rooms.filter((x) => VERTICAL_STYLES.includes(x.style))) {
      const high = r.covers.filter((c) => isSurface(c) && c.kind !== "step" && topOf(c) >= 2);
      if (r.style !== "pit") expect(high.length).toBeGreaterThan(0);
      for (const c of r.covers.filter((x) => x.kind === "deck")) { expect(topOf(c)).toBeCloseTo(DECK_TOP); expect(c.y).toBeGreaterThan(1.8); } // (por debajo se pasa de pie)
      const pads = r.covers.filter((c) => c.kind === "pad"), steps = r.covers.filter((c) => c.kind === "step");
      if (high.length) expect(pads.length + steps.length).toBeGreaterThan(0);
      for (const p of pads) expect(Math.hypot(...p.aim!)).toBeCloseTo(1);
      // (los escalones suben de 0,4 en 0,4: se suben andando)
      for (const s of steps) expect(Math.round(s.h / 0.4) * 0.4).toBeCloseTo(s.h);
      // Bocas de las puertas: ningún edificio, caja ni impulsor en los 9 m de delante de una puerta
      for (const sd of doorsOf(m, r)) {
        const half = doorWidth(m, r, sd) / 2, inLane = (x: number, z: number, w: number, d: number) => sd === "n" || sd === "s"
          ? Math.abs(x - r.cx) < half + w / 2 && Math.abs(z - (r.cz + (sd === "n" ? 1 : -1) * (r.d / 2 - 2))) < 2 + d / 2
          : Math.abs(z - r.cz) < half + d / 2 && Math.abs(x - (r.cx + (sd === "e" ? 1 : -1) * (r.w / 2 - 2))) < 2 + w / 2;
        for (const c of r.covers) if ((c.kind === "block" || c.kind === "crate" || c.kind === "pad" || c.kind === "barrier") && (c.y ?? 0) === 0) expect(inLane(c.x, c.z, c.w, c.d)).toBe(false);
      }
    }
  });
  it("el foso quema solo el centro: alrededor queda un anillo libre y lo cruzan un puente y pasos", () => {
    const pits = maps.flatMap((m) => m.rooms.filter((r) => r.style === "pit"));
    expect(pits.length).toBeGreaterThan(5);
    for (const r of pits) {
      const hz = r.covers.find((c) => c.kind === "hazard")!; expect(hz).toBeTruthy();
      expect(hz.w).toBeLessThan(r.w - 8); expect(hz.d).toBeLessThan(r.d - 8);
      expect(r.covers.some((c) => c.kind === "block" && ((c.d > hz.d && c.w < 4) || (c.w > hz.w && c.d < 4)))).toBe(true); // (puente de lado a lado)
    }
  });
});
