// Mapa (tarea 23): estados de sala, puertas cerradas, objetivo, botín, encuadre y marcas en el borde.
import { describe, expect, it } from "vitest";
import { MINI_SCALE, VIEW, edgeMark, planCount, planView, raidPlan, type PlanExitKind, type PlanMarks } from "../src/game/floorplan";
import { MAP_COLORS, drawPlan, mapIcon } from "../src/game/mapdraw";
import { generateRaid } from "../src/game/raidgen";
import { hasKey } from "../src/i18n";
import { DEFAULT_BINDS, DEFAULT_PAD } from "../src/game/input";
const map = generateRaid(4242, { rooms: 8, difficulty: 1 }), fights = map.rooms.filter((r) => r.kind === "fight"), cur = fights[1];
const marks = (o: Partial<PlanMarks> = {}): PlanMarks => ({ seen: { [map.rooms[0].i]: "clear", [fights[0].i]: "clear", [cur.i]: "seen" }, locked: true, goal: { x: 5, z: 6, exit: false }, loot: [{ x: 1, z: 2, kind: "loot", color: "#a866f0" }, { x: 3, z: 4, kind: "chest" }], ...o });
const pose = { x: cur.cx, z: cur.cz, yaw: 0 }, kinds = Object.keys(MAP_COLORS).filter((k) => !["player", "foe", "boss"].includes(k)) as PlanExitKind[];

describe("mapa", () => {
  it("cada sala con su estado, su papel y su número de sector", () => {
    const p = raidPlan(map, pose, cur.i, marks()); expect(p.rects.map((r) => r.n)).toEqual(map.rooms.map((r) => r.i + 1)); expect(p.rects.map((r) => r.role)).toEqual(map.rooms.map((r) => r.kind));
    expect(p.rects.filter((r) => r.state === "clear")).toHaveLength(2); expect(p.rects.filter((r) => r.state === "unseen")).toHaveLength(map.rooms.length - 3);
    expect(planCount(p)).toEqual({ seen: 3, rooms: map.rooms.length, loot: 2 });
  });
  it("puertas cerradas mientras dura el combate y normales después", () => {
    const n = (l: boolean, k: PlanExitKind) => raidPlan(map, pose, cur.i, marks({ locked: l })).exits.filter((e) => e.kind === k).length;
    expect(n(true, "locked")).toBeGreaterThan(0); expect(n(true, "door")).toBe(0); expect(n(false, "locked")).toBe(0); expect(n(false, "door")).toBe(n(true, "locked"));
  });
  it("objetivo, salida y botín con el color de su rareza", () => {
    const p = raidPlan(map, pose, cur.i, marks()); expect(p.exits).toContainEqual({ x: 5, z: 6, kind: "objective" }); expect(p.exits).toContainEqual({ x: 1, z: 2, kind: "loot", color: "#a866f0" });
    expect(raidPlan(map, pose, cur.i, marks({ goal: { x: 9, z: 9, exit: true } })).exits).toContainEqual({ x: 9, z: 9, kind: "extract" }); expect(raidPlan(map, pose, cur.i, marks({ goal: null })).exits.some((e) => e.kind === "objective")).toBe(false);
  });
  it("minimapa: en los mapas grandes una sala nunca queda por debajo de 28 px de lienzo", () => {
    let worst = 1e9, old = 1e9; for (let s = 1; s <= 40; s++) for (const rooms of [4, 6, 8, 12]) {
      const m = generateRaid(s * 977, { rooms, difficulty: 1 }), p = raidPlan(m, { x: m.rooms[0].cx, z: m.rooms[0].cz, yaw: 0 }, m.rooms[0].i), v = planView(p.bounds, p.player, 264, 16, MINI_SCALE), min = Math.min(...m.rooms.map((r) => Math.min(r.w, r.d)));
      expect(v.sc).toBeGreaterThanOrEqual(MINI_SCALE); expect(min * v.sc).toBeGreaterThanOrEqual(28); worst = Math.min(worst, min * v.sc); old = Math.min(old, min * planView(p.bounds, p.player, 264, 16).sc); if (!v.whole) expect(v.sc).toBeCloseTo((264 - 32) / (VIEW * 2));
    }
    console.log(`sala más pequeña en el minimapa: ${old.toFixed(0)} -> ${worst.toFixed(0)} px de 264`);
  });
  it("lo que queda fuera se marca en el borde, en su dirección", () => {
    expect(edgeMark(100, 100, 264, 20)).toBeNull(); const r = edgeMark(900, 132, 264, 20)!; expect(r.x).toBeCloseTo(244); expect(r.z).toBeCloseTo(132); expect(r.a).toBeCloseTo(Math.PI / 2);
    const u = edgeMark(132, -500, 264, 20)!; expect(u.z).toBeCloseTo(20); expect(u.a).toBeCloseTo(0);
  });
  it("cada marca tiene textos en los dos idiomas y su propio dibujo; tecla y botón libres", () => {
    for (const l of ["es", "en"] as const) for (const k of [...kinds, "title", "rooms", "lootLeft", "close", "none", "role.start", "role.loot"]) expect(hasKey(l, `map.${k}`), k).toBe(true);
    const trace = (k: PlanExitKind) => { const log: string[] = []; const g = new Proxy({}, { get: (_, n) => (...a: unknown[]) => void log.push(`${String(n)}(${a.map((x) => typeof x === "number" ? x.toFixed(1) : x)})`), set: () => true }); mapIcon(g as never, k, 10); return log.join(); };
    expect(new Set(kinds.map(trace)).size).toBe(kinds.length);
    for (const b of [DEFAULT_BINDS, DEFAULT_PAD]) { const v = Object.values(b as Record<string, unknown>); expect(new Set(v).size).toBe(v.length); expect(b.map).toBeDefined(); }
  });
  it("dibuja sin fallar en los dos tamaños", () => {
    const g = new Proxy({}, { get: () => () => undefined, set: () => true }), p = raidPlan(map, pose, cur.i, marks());
    for (const [size, k, minScale] of [[264, 1.15, MINI_SCALE], [800, 1.7, 0]]) expect(() => drawPlan(g as never, p, [{ x: 0, z: 0, boss: true, alpha: 1 }], { size, k, pad: 16, minScale, t: 1, label: (r) => String(r.n) })).not.toThrow();
  });
});
