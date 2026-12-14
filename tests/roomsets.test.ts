import { describe, expect, it } from "vitest";
import { CELL, RAID_THEMES, doorsOf, generateRaid, isSurface, topOf } from "../src/game/raidgen";
import { ROOMSET_STYLES, isRoomSet } from "../src/game/roomsets";

// Salas temáticas nuevas: cada una se reconoce por su montaje, deja paso entre sus puertas y no repite el tema.
const SEEDS = [11, 47, 83, 129, 211];
const maps = ROOMSET_STYLES.flatMap((style) => SEEDS.map((s) => generateRaid(3000 + s, { rooms: 6, difficulty: 2, forceStyle: style })));
/** La sala forzada de cada semilla (la primera de combate). */
const forcedRooms = (style: string) => SEEDS.map((s) => generateRaid(3000 + s, { rooms: 6, difficulty: 2, forceStyle: style }).rooms.find((r) => r.style === style)!);

/** Celdas de 0,4 m libres de sólidos y unidas desde la primera boca (los escalones se suben andando). */
function pathBetweenDoors(room: { cx: number; cz: number; w: number; d: number; covers: { x: number; z: number; w: number; d: number; h: number; y?: number; kind?: string }[] }, doors: ("n" | "s" | "e" | "w")[]): boolean {
  if (doors.length < 2) return true;
  const S = 0.4, nx = Math.floor(room.w / S), nz = Math.floor(room.d / S);
  const block = (x: number, z: number) => room.covers.some((c) => {
    if (c.kind === "hazard") return false;
    if (c.kind === "deck") return false; // (por debajo se pasa de pie)
    const y0 = c.y ?? 0;
    if (y0 >= 1.9) return false;
    if (isSurface(c) && c.kind === "step") return false; // (se suben andando)
    return Math.abs(x - c.x) < c.w / 2 + 0.25 && Math.abs(z - c.z) < c.d / 2 + 0.25 && y0 < 1.7 && topOf(c) > 0.3;
  });
  const idx = (x: number, z: number) => Math.floor((z - room.cz + room.d / 2) / S) * nx + Math.floor((x - room.cx + room.w / 2) / S);
  const doorPoint = (sd: "n" | "s" | "e" | "w") => sd === "n" ? [room.cx, room.cz + room.d / 2 - 2.2] : sd === "s" ? [room.cx, room.cz - room.d / 2 + 2.2] : sd === "e" ? [room.cx + room.w / 2 - 2.2, room.cz] : [room.cx - room.w / 2 + 2.2, room.cz];
  const first = doorPoint(doors[0]), start = idx(first[0], first[1]);
  const seen = new Set<number>([start]), q = [start];
  while (q.length) {
    const n = q.pop()!, ix = n % nx, iz = Math.floor(n / nx);
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const x = ix + dx, z = iz + dz;
      if (x < 0 || z < 0 || x >= nx || z >= nz) continue;
      const id = z * nx + x, px = room.cx - room.w / 2 + (x + 0.5) * S, pz = room.cz - room.d / 2 + (z + 0.5) * S;
      if (seen.has(id) || block(px, pz)) continue;
      seen.add(id); q.push(id);
    }
  }
  return doors.slice(1).every((sd) => { const [x, z] = doorPoint(sd); return seen.has(idx(x, z)); });
}

describe("salas temáticas nuevas", () => {
  it("cada sala se monta en varias semillas con pieza central, dos niveles y coberturas de 1,1-1,3 m", () => {
    for (const style of ROOMSET_STYLES) {
      const rooms = forcedRooms(style);
      expect(rooms.length).toBe(SEEDS.length);
      for (const r of rooms) {
        expect(isRoomSet(r.style)).toBe(true);
        expect(r.covers.length).toBeGreaterThanOrEqual(4);
        // (pieza central reconocible: bloque, columna o armario)
        expect(r.covers.some((c) => c.kind === "block" || c.kind === "pillar" || c.kind === "rack")).toBe(true);
        // (una altura a la que subir: losa, bloque o escalón alto)
        expect(r.covers.some((c) => (isSurface(c) && topOf(c) >= 1.9) || c.h >= 1.9)).toBe(true);
        // (cobertura jugable baja: 1,1-1,3 m)
        expect(r.covers.some((c) => (c.kind === "crate" || c.kind === "barrier") && c.h >= 1.1 && c.h <= 1.3)).toBe(true);
        // (acento propio emisivo)
        expect(typeof r.accent).toBe("number");
        // (cabe en su celda: nada asoma del rectángulo)
        for (const c of r.covers) { expect(Math.abs(c.x - r.cx) + c.w / 2).toBeLessThanOrEqual(r.w / 2 + 0.01); expect(Math.abs(c.z - r.cz) + c.d / 2).toBeLessThanOrEqual(r.d / 2 + 0.01); }
      }
    }
  });

  it("deja camino libre de una puerta a las demás en todas las semillas", () => {
    for (const m of maps) for (const r of m.rooms.filter((x) => isRoomSet(x.style))) expect(pathBetweenDoors(r, doorsOf(m, r))).toBe(true);
  });

  it("una incursión normal muestra al menos 3 salas temáticas distintas y no repite dos seguidas", () => {
    for (const t of RAID_THEMES) for (let s = 0; s < 8; s++) {
      const m = generateRaid(500 + s * 31, { rooms: 6, difficulty: 1, theme: t.id });
      const sets = m.rooms.filter((r) => isRoomSet(r.style)).map((r) => r.style);
      expect(new Set(sets).size).toBeGreaterThanOrEqual(3);
      const ordered = m.rooms.filter((r) => isRoomSet(r.style)).sort((a, b) => a.i - b.i).map((r) => r.style);
      for (let i = 1; i < ordered.length; i++) expect(ordered[i]).not.toBe(ordered[i - 1]);
    }
  });

  it("las salas temáticas no se salen de la celda del mapa", () => {
    for (const m of maps) for (const r of m.rooms.filter((x) => isRoomSet(x.style))) { expect(r.w).toBeLessThan(CELL - 4); expect(r.d).toBeLessThan(CELL - 4); }
  });
});