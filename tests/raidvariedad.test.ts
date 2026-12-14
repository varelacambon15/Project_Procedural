import { describe, expect, it } from "vitest";
import { CELL, DECK_TOP, DOOR_W, RAID_THEMES, STEP_H, doorWidth, doorsOf, generateRaid, isSurface, topOf } from "../src/game/raidgen";

// Variedad de plantas (encargo «que no parezca todo el mismo pasillo», 13/12): formas nuevas (nave, pasarela, foso),
// rutas alternativas y salas de todos los tamaños — sin romper la jugabilidad (salas alcanzables, puertas libres).
// (noRoomsets: esta prueba mide la variedad clásica de plantas; las salas temáticas van en roomsets.test.ts)
const MAPS = RAID_THEMES.flatMap((t) => Array.from({ length: 12 }, (_, s) => generateRaid(2000 + s * 37, { rooms: 6, difficulty: 2, theme: t.id, noRoomsets: true })));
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
  it("planta no rectangular de verdad: salen octógonos, anillos cerrados y salas de dos niveles con balcón", () => {
    // (2.ª pasada del punto 31: no basta con recortar esquinas; anillo con núcleo macizo y balcón a DECK_TOP)
    const shapes = new Set(fightRooms.map((r) => r.shape));
    for (const s of ["oct", "ring", "balcony"] as const) expect(shapes.has(s)).toBe(true);
    expect(fightRooms.filter((r) => r.shape === "oct").length).toBeGreaterThan(5);
    expect(fightRooms.filter((r) => r.shape === "ring").length).toBeGreaterThan(3);
    expect(fightRooms.filter((r) => r.shape === "balcony").length).toBeGreaterThan(0);
    for (const r of fightRooms.filter((x) => x.shape === "oct")) {
      // (cuatro esquinas recortadas: la planta deja de ser un rectángulo)
      expect(r.covers.filter((c) => c.kind === "notch").length).toBe(4);
    }
    for (const r of fightRooms.filter((x) => x.shape === "ring")) {
      // (núcleo macizo de suelo a techo, con paso alrededor: el bloque no toca las paredes)
      const core = r.covers.find((c) => c.kind === "wall" && Math.abs(c.x - r.cx) < 0.01 && Math.abs(c.z - r.cz) < 0.01);
      expect(core).toBeTruthy();
      expect((r.w - core!.w) / 2).toBeGreaterThanOrEqual(4);
      expect((r.d - core!.d) / 2).toBeGreaterThanOrEqual(4);
    }
    for (const r of fightRooms.filter((x) => x.shape === "balcony")) {
      const deck = r.covers.find((c) => c.kind === "deck");
      expect(deck).toBeTruthy();
      expect(topOf(deck!)).toBeCloseTo(DECK_TOP);
      expect(deck!.y).toBeGreaterThan(1.8); // (por debajo se pasa de pie)
      const steps = r.covers.filter((c) => c.kind === "step");
      expect(steps.length).toBeGreaterThan(0);
      for (const s of steps) expect(Math.round(s.h / STEP_H) * STEP_H).toBeCloseTo(s.h);
    }
  });
  it("octógono, anillo y balcón dejan libre una boca de DOOR_W en cada puerta", () => {
    // (navegabilidad: siempre queda un paso recto del ancho mínimo de puerta, 3,5 m adentro de la sala)
    for (const m of MAPS) for (const r of m.rooms.filter((x) => ["oct", "ring", "balcony"].includes(x.shape))) for (const sd of doorsOf(m, r)) {
      const cx = sd === "e" ? r.cx + r.w / 2 - 1.75 : sd === "w" ? r.cx - r.w / 2 + 1.75 : r.cx;
      const cz = sd === "n" ? r.cz + r.d / 2 - 1.75 : sd === "s" ? r.cz - r.d / 2 + 1.75 : r.cz;
      const hw = sd === "e" || sd === "w" ? 1.75 : DOOR_W / 2, hd = sd === "n" || sd === "s" ? 1.75 : DOOR_W / 2;
      for (const c of r.covers) if ((c.kind === "notch" || c.kind === "wall" || c.kind === "pillar" || c.kind === "rack" || c.kind === "block") && (c.y ?? 0) === 0)
        expect(Math.abs(c.x - cx) < c.w / 2 + hw && Math.abs(c.z - cz) < c.d / 2 + hd).toBe(false);
    }
  });
  it("circuitos: hay caminos que se cierran y pasillos en codo sin atravesar salas", () => {
    const withLoop = MAPS.filter((m) => m.corridors.length - m.rooms.length + 1 > 0);
    expect(withLoop.length).toBeGreaterThan(MAPS.length * 0.4); // (la mayoría de los mapas tienen al menos un bucle)
    const elbows = MAPS.flatMap((m) => m.corridors.filter((c) => c.bend).map((c) => [m, c] as const));
    expect(elbows.length).toBeGreaterThan(0);
    for (const [m, c] of elbows) {
      const a = m.rooms[c.a], b = m.rooms[c.b];
      expect(c.sides).toBeTruthy();
      // (ninguna sala ocupa la esquina por la que pasa el codo)
      const cc: [number, number] = [Math.round(c.bend![0] / CELL), Math.round(c.bend![1] / CELL)];
      expect(m.rooms.some((r) => r.cell[0] === cc[0] && r.cell[1] === cc[1])).toBe(false);
      // (sale por un lado de a y entra por uno de b)
      expect(doorsOf(m, a)).toContain(c.sides![0]);
      expect(doorsOf(m, b)).toContain(c.sides![1]);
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
