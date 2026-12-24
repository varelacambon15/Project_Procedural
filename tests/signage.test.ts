import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { READOUTS, ROOM_NAMES, WARNINGS, doorTargets, roomName, routeNext } from "../src/game/signage";
import { RAID_THEMES, doorWidth, generateRaid } from "../src/game/raidgen";

const SEEDS = [11, 4242, 977];
describe("cartelería", () => {
  it("todos los temas tienen nombres, avisos y datos en español e inglés", () => {
    for (const { id } of RAID_THEMES) { expect(ROOM_NAMES[id], id).toBeTruthy(); const two = [ROOM_NAMES[id].start, ROOM_NAMES[id].boss, ...ROOM_NAMES[id].rooms, ...WARNINGS[id].map((w) => w[1]), ...READOUTS[id].map((r) => r[0])]; for (const [es, en] of two) { expect(es.length).toBeGreaterThan(1); expect(en.length).toBeGreaterThan(1); } }
  });
  it("siguiendo «ruta principal» se llega siempre al sector final, y las placas llevan a la sala de verdad", () => {
    for (let s = 1; s <= 60; s++) {
      const map = generateRaid(s * 71, { rooms: 4 + (s % 5), difficulty: 1 }), next = routeNext(map), goal = map.rooms.find((r) => r.kind === "boss")?.i ?? map.rooms.length - 1;
      for (const r of map.rooms) { let at = r.i, n = 0; while (at !== goal && n++ < 20) { const door = doorTargets(map, map.rooms[at]).find((d) => d.to === next[at]); expect(door).toBeTruthy(); at = next[at]; } expect(at).toBe(goal); }
      for (const r of map.rooms) for (const { side, to } of doorTargets(map, r)) { const o = map.rooms[to], dx = o.cx - r.cx, dz = o.cz - r.cz; expect(side === "n" ? dz > 0 : side === "s" ? dz < 0 : side === "e" ? dx > 0 : dx < 0).toBe(true); }
      expect(new Set(map.rooms.filter((r) => r.kind === "fight").slice(0, 7).map((r) => roomName(map, r.i)[0])).size).toBe(Math.min(7, map.rooms.filter((r) => r.kind === "fight").length));
    }
  });
  for (const { id } of RAID_THEMES) it(`${id}: una placa por puerta, nada invade el paso ni frena balas`, () => {
    let doors = 0, plates = 0;
    for (const seed of SEEDS) {
      const hooks: RaidHooks = { mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} }, raid = new Raid(new THREE.Scene(), hooks);
      raid.start(seed, { rooms: 6, difficulty: 1, theme: id }); const map = raid.map!, S = raid.signs!; expect(S.used).toBeLessThanOrEqual(1);
      doors += map.corridors.length * 2; plates += S.placed.filter((p) => p.kind === "door").length;
      for (const p of S.placed) { const r = map.rooms[p.room], x = p.pos.x - RAID_ORIGIN.x - r.cx, z = p.pos.z - RAID_ORIGIN.z - r.cz;
        expect(Math.abs(x)).toBeLessThanOrEqual(r.w / 2 + 0.3); expect(Math.abs(z)).toBeLessThanOrEqual(r.d / 2 + 0.3); if (p.kind === "floor") continue;
        const ax = p.normal.z !== 0, along = ax ? x : z, side = p.normal.z < 0 ? "n" : p.normal.z > 0 ? "s" : p.normal.x < 0 ? "e" : "w"; if (doorTargets(map, r).some((d) => d.side === side)) expect(Math.abs(along) - p.w / 2).toBeGreaterThan(doorWidth(map, r, side) / 2); }
      raid.end();
    }
    expect(plates / doors).toBeGreaterThan(id === "arena" ? 0.6 : 0.9); // (en la Arena, con el atrezo nuevo, las gradas y sus soportes no dejan sitio en una de cada tres; siempre queda la flecha del suelo)
  });
  it("las plantas del ascensor y la defensa (una sala) no llevan números de sector", () => {
    const hooks: RaidHooks = { mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} }, raid = new Raid(new THREE.Scene(), hooks);
    raid.startNode(5, "fight", [], 0, 1); expect(raid.signs).toBeNull(); raid.end();
  });
});
