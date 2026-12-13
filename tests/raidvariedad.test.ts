import { describe, expect, it } from "vitest";
import { RAID_THEMES, STEP_H, doorWidth, doorsOf, generateRaid, isSurface, topOf } from "../src/game/raidgen";

// Variedad de plantas (encargo «que no parezca todo el mismo pasillo», 13/12): formas nuevas (nave, pasarela, foso),
// rutas alternativas y salas de todos los tamaños — sin romper la jugabilidad (salas alcanzables, puertas libres).
const MAPS = RAID_THEMES.flatMap((t) => Array.from({ length: 12 }, (_, s) => generateRaid(2000 + s * 37, { rooms: 6, difficulty: 2, theme: t.id })));
const fightRooms = MAPS.flatMap((m) => m.rooms.filter((r) => r.kind === "fight" || r.kind === "boss"));

describe("incursión: variedad de plantas", () => {
  it("salen todas las formas (box, L, T, U, cruz, nave, pasarela y foso)", () => {
    const shapes = new Set(fightRooms.map((r) => r.shape));
    for (const s of ["box", "L", "T", "U", "cross", "nave", "pasarela", "foso"] as const) expect(shapes.has(s)).toBe(true);
    expect(fightRooms.filter((r) => r.shape === "nave").length).toBeGreaterThan(5);
    expect(fightRooms.filter((r) => r.shape === "pasarela").length).toBeGreaterThan(3);
    expect(fightRooms.filter((r) => r.shape === "foso").length).toBeGreaterThan(5);
  });
  it("hay salas pequeñas y grandes, y todas las salas siguen siendo alcanzables por pasillos", () => {
    const sizes = fightRooms.map((r) => Math.min(r.w, r.d));
    expect(Math.min(...sizes)).toBeLessThanOrEqual(20); expect(Math.max(...sizes)).toBeGreaterThanOrEqual(35);
    for (const m of MAPS) {
      // (un solo componente conexo: desde la entrada se llega a todas las salas y al jefe)
      const adj = new Map<number, number[]>(m.rooms.map((r) => [r.i, []]));
      for (const c of m.corridors) { adj.get(c.a)!.push(c.b); adj.get(c.b)!.push(c.a); }
      const seen = new Set<number>([0]), queue = [0];
      while (queue.length) for (const n of adj.get(queue.shift()!)!) if (!seen.has(n)) { seen.add(n); queue.push(n); }
      expect(seen.size).toBe(m.rooms.length);
      // (ningún pasillo repetido: la ruta alternativa une salas distintas)
      const pairs = new Set(m.corridors.map((c) => `${Math.min(c.a, c.b)}-${Math.max(c.a, c.b)}`));
      expect(pairs.size).toBe(m.corridors.length);
    }
  });
  it("nave: dos columnatas de pilares y, si la lleva, tarima de 0,4 m que se sube andando", () => {
    for (const r of fightRooms.filter((x) => x.shape === "nave")) {
      const pillars = r.covers.filter((c) => c.kind === "pillar" && c.h === r.h); // (las columnas de la nave, de suelo a techo)
      expect(pillars.length).toBeGreaterThanOrEqual(2);
      for (const p of pillars) { expect(Math.abs(p.x - r.cx)).toBeLessThan(r.w / 2); expect(Math.abs(p.z - r.cz)).toBeLessThan(r.d / 2); }
      for (const s of r.covers.filter((c) => c.kind === "step")) { expect(Math.round(s.h / STEP_H) * STEP_H).toBeCloseTo(s.h); expect(isSurface(s)).toBe(true); }
      // (la tarima de la nave, si la lleva, es el escalón bajo del centro)
      const dais = r.covers.find((c) => c.kind === "step" && Math.abs(c.x - r.cx) < 0.01 && Math.abs(c.z - r.cz) < 0.01);
      if (dais) expect(dais.h).toBeCloseTo(STEP_H);
    }
  });
  it("foso: el peligro deja anillo libre y el puente lo cruza de lado a lado", () => {
    for (const r of fightRooms.filter((x) => x.shape === "foso")) {
      const hz = r.covers.find((c) => c.kind === "hazard")!; expect(hz).toBeTruthy();
      expect(hz.w).toBeLessThan(r.w - 6); expect(hz.d).toBeLessThan(r.d - 6);
      const bridge = r.covers.filter((c) => c.kind === "block").some((c) => (c.d > hz.d && c.w < 4) || (c.w > hz.w && c.d < 4));
      expect(bridge).toBe(true);
      for (const c of r.covers) { expect(Math.abs(c.x - r.cx) + c.w / 2).toBeLessThan(r.w / 2 + 0.01); expect(Math.abs(c.z - r.cz) + c.d / 2).toBeLessThan(r.d / 2 + 0.01); }
    }
  });
  it("pasarela: plataforma elevada y escalones de 0,4 m para subir", () => {
    for (const r of fightRooms.filter((x) => x.shape === "pasarela")) {
      const pl = r.covers.find((c) => c.kind === "platform"); expect(pl).toBeTruthy();
      expect(topOf(pl!)).toBeGreaterThan(1.8); // (por debajo se pasa de pie)
      const steps = r.covers.filter((c) => c.kind === "step");
      expect(steps.length).toBeGreaterThan(0);
      for (const s of steps) expect(Math.round(s.h / STEP_H) * STEP_H).toBeCloseTo(s.h);
    }
  });
  it("las formas con columnas o pasarela no tapan las bocas de las puertas", () => {
    // (el foso cruza a propósito por su puente: se comprueba aparte)
    for (const m of MAPS) for (const r of m.rooms.filter((x) => ["nave", "pasarela", "L", "T", "cross", "U"].includes(x.shape))) {
      for (const sd of doorsOf(m, r)) {
        const half = doorWidth(m, r, sd) / 2;
        const inLane = (x: number, z: number, w: number, d: number) => sd === "n" || sd === "s"
          ? Math.abs(x - r.cx) < half + w / 2 && Math.abs(z - (r.cz + (sd === "n" ? 1 : -1) * (r.d / 2 - 2))) < 2 + d / 2
          : Math.abs(z - r.cz) < half + d / 2 && Math.abs(x - (r.cx + (sd === "e" ? 1 : -1) * (r.w / 2 - 2))) < 2 + w / 2;
        for (const c of r.covers) if ((c.kind === "block" || c.kind === "crate" || c.kind === "pad" || c.kind === "barrier") && (c.y ?? 0) === 0) expect(inLane(c.x, c.z, c.w, c.d)).toBe(false);
      }
    }
  });
});
