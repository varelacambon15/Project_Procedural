import { describe, expect, it } from "vitest";
import { doorsOf, generateRaid } from "../src/game/raidgen";
import { floorInfo } from "../src/game/shaftpartida";
import { TORRE, cobroSalida, dificultad, precioTorre, preparaPlanta, salasDe } from "../src/game/torreplanta";

const planta = (seed: number, floor: number) => {
  const f = floorInfo(seed, floor), d = dificultad(f), map = generateRaid((seed * 31 + floor * 977) >>> 0, { rooms: salasDe(f), difficulty: d.nivel, theme: f.theme, layout: "chain", secrets: !f.boss, objectives: !f.boss && floor > 2 });
  return { f, map, p: preparaPlanta(map, f) };
};
describe("Plantas del Descenso", () => {
  it("la cabina de bajada tiene pared libre, sitio delante y camino desde la llegada (60 semillas × 6 plantas)", () => {
    for (let s = 1; s <= 60; s++) for (const n of [1, 2, 4, 5, 9, 13]) {
      const { f, map, p } = planta(s * 7919, n), fin = map.rooms[p.salida], ini = map.rooms[0], id = `semilla ${s} planta ${n}`;
      expect(fin.kind, id).toBe(f.boss ? "boss" : "start"); expect(doorsOf(map, fin).length, id).toBe(1); expect(p.llegada, id).not.toBeNull();
      for (const [room, c] of [[fin, p.bajada], [ini, p.llegada!]] as const) {
        expect(Math.abs(c.x - room.cx) + 2.2, id).toBeLessThan(room.w / 2 + 0.001); expect(Math.abs(c.z - room.cz) + 2.2, id).toBeLessThan(room.d / 2 + 0.001);
        for (const b of room.covers) { if (b.kind === "notch") continue; const mx = c.x + c.dx * 2, mz = c.z + c.dz * 2; expect(Math.abs(b.x - mx) < b.w / 2 + 1.4 && Math.abs(b.z - mz) < b.d / 2 + 1.4, `${id}: cobertura sobre la cabina`).toBe(false); }
      }
      const visto = new Set([0]); let q = [0]; while (q.length) { const a = q.pop()!; for (const c of map.corridors) if (!c.service) { const o = c.a === a ? c.b : c.b === a ? c.a : -1; if (o >= 0 && !visto.has(o)) { visto.add(o); q.push(o); } } }
      expect(visto.size, `${id}: salas sin camino`).toBe(map.rooms.filter((r) => map.corridors.some((c) => !c.service && (c.a === r.i || c.b === r.i))).length); expect(visto.has(p.salida), id).toBe(true);
    }
  });
  it("tamaño, dificultad, tienda y cobro suben con la planta", () => {
    expect([1, 2, 3, 4, 5, 6].map((n) => salasDe(floorInfo(1, n)))).toEqual([4, 5, 6, 7, 3, 4]);
    expect(dificultad(floorInfo(1, 1))).toEqual({ nivel: 0, indice: 0 }); expect(dificultad(floorInfo(1, 11)).nivel).toBe(2);
    expect(precioTorre("weapon", "rara", 4)).toBe(TORRE.tienda.rara); expect(precioTorre("weapon", "rara", 9)).toBeGreaterThan(TORRE.tienda.rara);
    expect(cobroSalida(1000)).toBe(1200); expect(cobroSalida(5000)).toBe(5400);
    const { map } = planta(4242, 4); expect(map.rooms.some((r) => r.event === "merchant")).toBe(true);
  });
});
