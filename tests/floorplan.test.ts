// E08 · planta 2D pura de la sala/zona actual (hub, incursión, cacería y sala de oleadas).
import { describe, expect, it } from "vitest";
import { arenaPlan, hubPlan, huntPlan, raidPlan } from "../src/game/floorplan";
import { HUB_HALL, HUB_RANGE, HUB_ROOM } from "../src/game/hubatmo";
import { CABINA, CAMPO, PARADAS } from "../src/game/sitios";
import { doorsOf, generateRaid } from "../src/game/raidgen";
import { t } from "../src/i18n";
import { generateDistrict } from "../src/game/districtgen";

describe("floorplan · hub", () => {
  it("hall: rectángulo real, jugador y sus dos puertas (sala de mando y campo)", () => {
    const p = hubPlan({ x: 0, z: 10, yaw: 0 });
    expect(p.rects).toHaveLength(1);
    expect(p.rects[0]).toMatchObject({ x: 0, z: 20, w: 48, d: 40, kind: "hall", current: true });
    expect(p.exits).toEqual(expect.arrayContaining([{ x: 24, z: 18, kind: "door" }, { x: 0, z: PARADAS.hall.z - CABINA.frente, kind: "door" }]));
    expect(p.player).toEqual({ x: 0, z: 10, yaw: 0 });
    expect(p.bounds.minX).toBe(HUB_HALL.minX - 2); expect(p.bounds.maxZ).toBe(HUB_HALL.maxZ + 2);
  });
  it("hall: las zonas salen en el mapa, dentro de la sala y con nombre en los dos idiomas", () => {
    const p = hubPlan({ x: 0, z: 10, yaw: 0 }), b = p.bounds; expect(p.zones).toHaveLength(6);
    for (const q of p.zones!) { expect(q.x - q.w / 2).toBeGreaterThanOrEqual(b.minX); expect(q.x + q.w / 2).toBeLessThanOrEqual(b.maxX); expect(q.z + q.d / 2).toBeLessThanOrEqual(b.maxZ); expect(t(q.name)).not.toBe(q.name); }
    expect(hubPlan({ x: 34, z: 12, yaw: 0 }).zones).toBeUndefined();
  });
  it("sala de mando y campo de tiro: resaltan su zona y su salida de vuelta", () => {
    const room = hubPlan({ x: 34, z: 12, yaw: 0 });
    expect(room.rects[0]).toMatchObject({ x: (HUB_ROOM.minX + HUB_ROOM.maxX) / 2, z: (HUB_ROOM.minZ + HUB_ROOM.maxZ) / 2, kind: "room", current: true });
    expect(room.exits).toEqual([{ x: 24, z: 18, kind: "door" }]);
    const range = hubPlan({ x: 0, z: CAMPO.RF + 36, yaw: 0 });
    expect(range.rects[0]).toMatchObject({ x: 0, z: CAMPO.RF + 36.25, w: 49, d: 92.5, kind: "range", current: true });
    expect(range.exits).toEqual([{ x: 0, z: PARADAS.campo.z + CABINA.frente, kind: "door" }]);
    expect(range.bounds.maxZ).toBe(HUB_RANGE.maxZ + 2);
  });
});

describe("floorplan · incursión", () => {
  it("pinta todas las salas y pasillos, resalta la actual, marca sus puertas y el jefe", () => {
    const map = generateRaid(4242, { rooms: 6, difficulty: 0 });
    const cur = map.rooms.find((r) => r.kind === "fight")!;
    const boss = map.rooms.find((r) => r.kind === "boss")!;
    const p = raidPlan(map, { x: cur.cx, z: cur.cz, yaw: 0 }, cur.i);
    expect(p.rects).toHaveLength(map.rooms.length);
    expect(p.paths).toHaveLength(map.corridors.length);
    expect(p.rects.filter((r) => r.current).map((r) => [r.x, r.z])).toEqual([[cur.cx, cur.cz]]);
    const doors = doorsOf(map, cur);
    expect(p.exits.filter((e) => e.kind === "door")).toHaveLength(doors.length);
    expect(p.exits).toContainEqual({ x: boss.cx, z: boss.cz, kind: "goal" });
    for (const e of p.exits.filter((x) => x.kind === "door")) {
      expect(Math.abs(e.x - cur.cx)).toBeLessThanOrEqual(cur.w / 2 + 0.001);
      expect(Math.abs(e.z - cur.cz)).toBeLessThanOrEqual(cur.d / 2 + 0.001);
      expect(Math.abs(e.x - cur.cx) === cur.w / 2 || Math.abs(e.z - cur.cz) === cur.d / 2).toBe(true); // sobre una pared
    }
    // Sin índice explícito, la sala actual sale de la posición del jugador.
    const inferred = raidPlan(map, { x: cur.cx + 1, z: cur.cz - 1, yaw: 0 });
    expect(inferred.rects.find((r) => r.current)).toMatchObject({ x: cur.cx, z: cur.cz });
  });
});

describe("floorplan · cacería", () => {
  it("dibuja los edificios del distrito, terminales y extracción con los límites reales", () => {
    const d = generateDistrict(777);
    const p = huntPlan(d, { x: d.spawn.player.x, z: d.spawn.player.z, yaw: d.spawn.yaw });
    expect(p.rects).toHaveLength(d.blds.length);
    expect(p.rects.every((r) => r.kind === "building")).toBe(true);
    expect(p.exits.filter((e) => e.kind === "terminal")).toHaveLength(d.terminals.length);
    expect(p.exits).toContainEqual({ x: d.extract.x, z: d.extract.z, kind: "extract" });
    expect(p.bounds).toEqual({ minX: -d.size / 2, maxX: d.size / 2, minZ: -d.size / 2, maxZ: d.size / 2 });
  });
});

describe("floorplan · sala de oleadas", () => {
  it("usa el rectángulo real de wavesRoom, la puerta de salida y la posición del jugador", () => {
    const b = { x0: -30, x1: 30, z0: -76, z1: -1.5 };
    const p = arenaPlan(b, { x: 4, z: -70, yaw: 1 });
    expect(p.rects[0]).toMatchObject({ x: 0, z: -38.75, w: 60, d: 74.5, kind: "arena", current: true });
    expect(p.exits).toEqual([{ x: 0, z: -1.5, kind: "door" }]);
    expect(p.player).toEqual({ x: 4, z: -70, yaw: 1 });
  });
});
