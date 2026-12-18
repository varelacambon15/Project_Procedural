import { describe, expect, it } from "vitest";
import { CELL } from "../src/game/raidgen";
import {
  createTowerFog, distancesFrom, generateShaftTower, isCorridorRevealed, isRoomRevealed,
  revealCorridor, revealRoom, revealedCorridors, revealedRooms, roomDistance,
  towerCorridorKey, towerRoomCount, type TowerFloor,
} from "../src/game/shafttower";

/** BFS propio del test (independiente de la implementacion) sobre las aristas del plano. */
function bfs(f: TowerFloor, from: number): number[] {
  const adj = new Map<number, number[]>();
  for (const r of f.rooms) adj.set(r.id, []);
  for (const c of f.corridors) { adj.get(c.a)!.push(c.b); adj.get(c.b)!.push(c.a); }
  const dist = new Map(f.rooms.map((r) => [r.id, -1]));
  dist.set(from, 0);
  const q = [from];
  for (let h = 0; h < q.length; h++) for (const n of adj.get(q[h])!) {
    if (dist.get(n) === -1) { dist.set(n, dist.get(q[h])! + 1); q.push(n); }
  }
  return f.rooms.map((r) => dist.get(r.id)!);
}

const SEEDS = Array.from({ length: 50 }, (_, i) => i + 1);
const DEPTHS = [1, 2, 3, 4, 5];

describe("SHAFT// torre T1: plano de planta", () => {
  it("salas segun profundidad: 5, 6, 7, 8 y tope 9", () => {
    expect([1, 2, 3, 4, 5, 9, 20].map(towerRoomCount)).toEqual([5, 6, 7, 8, 9, 9, 9]);
    expect(towerRoomCount(0)).toBe(5);
    for (const d of DEPTHS) for (const seed of SEEDS) {
      const f = generateShaftTower(seed, d);
      expect(f.rooms).toHaveLength(towerRoomCount(d));
      expect(f.rooms.length).toBeGreaterThanOrEqual(5);
      expect(f.rooms.length).toBeLessThanOrEqual(9);
      if (d <= 2) { expect(f.rooms.length).toBeGreaterThanOrEqual(5); expect(f.rooms.length).toBeLessThanOrEqual(6); }
    }
  });

  it("50 semillas x profundidades 1-5: conexo, pozo a >=2 y plano valido", () => {
    for (const seed of SEEDS) for (const depth of DEPTHS) {
      const f = generateShaftTower(seed, depth);
      const dist = bfs(f, f.arrival);
      // Conexo desde la llegada y distancias del plano = BFS independiente.
      expect(dist.every((x) => x >= 0)).toBe(true);
      expect(f.rooms.map((r) => r.dist)).toEqual(dist);
      expect(distancesFrom(f, f.arrival)).toEqual(dist);
      expect(roomDistance(f, f.arrival, f.descent)).toBe(dist[f.descent]);
      // Pozo: sala real, distinta de la llegada y a distancia >= 2.
      expect(f.rooms.some((r) => r.id === f.descent)).toBe(true);
      expect(f.descent).not.toBe(f.arrival);
      expect(dist[f.descent]).toBeGreaterThanOrEqual(2);
      expect(f.rooms[f.arrival].id).toBe(f.arrival);
      expect(f.rooms[f.arrival].dist).toBe(0);
      // Celdas unicas, centro = celda * CELL, pasillos sin duplicar y entre vecinas.
      expect(new Set(f.rooms.map((r) => r.cell.join(","))).size).toBe(f.rooms.length);
      for (const r of f.rooms) { expect(r.cx).toBe(r.cell[0] * CELL); expect(r.cz).toBe(r.cell[1] * CELL); }
      const keys = f.corridors.map((c) => towerCorridorKey(c.a, c.b));
      expect(new Set(keys).size).toBe(keys.length);
      for (const c of f.corridors) {
        expect(c.a).not.toBe(c.b);
        const A = f.rooms[c.a], B = f.rooms[c.b];
        expect(Math.abs(A.cell[0] - B.cell[0]) + Math.abs(A.cell[1] - B.cell[1])).toBe(1);
      }
    }
  });

  it("determinismo: misma semilla + profundidad = plano identico (50 semillas)", () => {
    for (const seed of SEEDS) for (const depth of DEPTHS) {
      expect(generateShaftTower(seed, depth)).toEqual(generateShaftTower(seed, depth));
    }
    // Y hay variedad: no todos los planos de una profundidad son el mismo.
    const variants = new Set(SEEDS.map((s) => JSON.stringify(generateShaftTower(s, 3))));
    expect(variants.size).toBeGreaterThan(40);
  });
});

describe("SHAFT// torre T1: niebla del minimapa", () => {
  it("al inicio solo esta revelada la llegada (el pozo nunca sale marcado)", () => {
    for (const seed of SEEDS) for (const depth of DEPTHS) {
      const f = generateShaftTower(seed, depth);
      const fog = createTowerFog(f);
      expect(fog.rooms).toEqual([f.arrival]);
      expect(fog.corridors).toEqual([]);
      expect(isRoomRevealed(fog, f.descent)).toBe(false);
      expect(revealedRooms(f, fog).map((r) => r.id)).toEqual([f.arrival]);
      expect(revealedCorridors(f, fog)).toEqual([]);
    }
  });

  it("revealRoom revela exactamente esa sala e inmutable; idempotente", () => {
    const f = generateShaftTower(7, 3);
    const fog = createTowerFog(f);
    const other = f.rooms.find((r) => r.id !== f.arrival)!.id;
    const next = revealRoom(fog, f, other);
    expect(next.rooms).toEqual([f.arrival, other].sort((a, b) => a - b));
    expect(next.corridors).toEqual([]);
    expect(fog.rooms).toEqual([f.arrival]); // el anterior no se toca
    expect(revealRoom(next, f, other).rooms).toEqual(next.rooms);
    expect(() => revealRoom(fog, f, 999)).toThrow(RangeError);
  });

  it("revealCorridor revela exactamente ese pasillo (orden da igual) y nunca salas", () => {
    const f = generateShaftTower(11, 4);
    let fog = createTowerFog(f);
    const c = f.corridors[0];
    const next = revealCorridor(fog, f, c.b, c.a);
    expect(next.corridors).toEqual([towerCorridorKey(c.a, c.b)]);
    expect(next.rooms).toEqual([f.arrival]);
    expect(fog.corridors).toEqual([]);
    expect(isCorridorRevealed(next, c.a, c.b)).toBe(true);
    expect(revealCorridor(next, f, c.a, c.b).corridors).toEqual(next.corridors);
    expect(revealedCorridors(f, next)).toEqual([{ a: c.a, b: c.b }]);
    // Los ids no unidos por un pasillo no se pueden revelar.
    const alien = f.rooms.map((r) => r.id).filter((id) => id !== c.a && id !== c.b)
      .find((id) => !f.corridors.some((x) => towerCorridorKey(x.a, x.b) === towerCorridorKey(c.a, id)));
    if (alien !== undefined) expect(() => revealCorridor(fog, f, c.a, alien)).toThrow(RangeError);
  });

  it("revelar pasillos no destapa el pozo; el minimapa solo ve lo revelado", () => {
    const f = generateShaftTower(3, 5);
    let fog = createTowerFog(f);
    for (const c of f.corridors) fog = revealCorridor(fog, f, c.a, c.b);
    expect(isRoomRevealed(fog, f.descent)).toBe(false);
    expect(revealedRooms(f, fog).map((r) => r.id)).toEqual([f.arrival]);
    const seen = revealRoom(fog, f, f.descent);
    expect(revealedRooms(f, seen).map((r) => r.id)).toEqual([f.arrival, f.descent].sort((a, b) => a - b));
  });
});
