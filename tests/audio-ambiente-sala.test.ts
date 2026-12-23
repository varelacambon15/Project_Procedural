// El ambiente recibe las medidas de verdad de la incursión: cada sala con su altura y techo, el pasillo entre ellas y
// las respuestas que hay que calcular al cargar.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN as O, type RaidHooks } from "../src/game/raid";
import { RAID_THEMES } from "../src/game/raidgen";
import { rt60, spaceKey } from "../src/game/acoustics";
import { AMBIENCES, type AmbId } from "../src/game/ambdefs";

describe("sala que oye el ambiente", () => {
  it("cada tema da medidas, material y RT60 distintos por sala y pasillo; pocas respuestas por mapa", () => {
    const rows: string[] = [];
    for (const { id } of RAID_THEMES) {
      const hooks = { mobs: { stop() {} }, colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} } as unknown as RaidHooks;
      const raid = new Raid(new THREE.Scene(), hooks); raid.start(7, { rooms: 6, difficulty: 1, theme: id });
      const all = raid.acoustics(), keys = new Set(all.map(spaceKey)), def = AMBIENCES[id as AmbId];
      expect(all.length).toBe(raid.map!.rooms.length + 1); expect(keys.size).toBeLessThanOrEqual(14); expect(all.every((s) => s.finish === def.finish && !!s.open === !!def.open)).toBe(true);
      const r = raid.map!.rooms[1], a = raid.acousticAt({ x: O.x + r.cx, y: 0, z: O.z + r.cz })!;
      expect(a).toMatchObject({ theme: id, w: r.w, d: r.d, styles: [r.style, r.shape], cleared: false }); expect(a.h).toBeGreaterThanOrEqual(r.h * 0.9); expect(a.props.length).toBe(r.props?.length ?? 0);
      const c = raid.map!.corridors[0], g = raid.map!.rooms[c.a], h = raid.map!.rooms[c.b], along = Math.abs(h.cx - g.cx) > Math.abs(h.cz - g.cz);
      const e0 = along ? g.cx + Math.sign(h.cx - g.cx) * g.w / 2 : g.cz + Math.sign(h.cz - g.cz) * g.d / 2, e1 = along ? h.cx - Math.sign(h.cx - g.cx) * h.w / 2 : h.cz - Math.sign(h.cz - g.cz) * h.d / 2, m = (e0 + e1) / 2;
      if (!c.bend) expect(raid.acousticAt({ x: O.x + (along ? m : g.cx), y: 0, z: O.z + (along ? g.cz : m) })!.type).toBe("pasillo");
      const rts = all.map((s) => rt60(s)[1]).sort((x, y) => x - y); expect(rts[rts.length - 1] - rts[0]).toBeGreaterThan(0.05);
      rows.push(`${id.padEnd(10)} RT60 medios ${rts[0].toFixed(2)}-${rts[rts.length - 1].toFixed(2)} s, ${keys.size} respuestas`);
      raid.end(); expect(raid.acousticAt({ x: O.x, y: 0, z: O.z })).toBeNull(); expect(raid.acoustics()).toEqual([]);
    }
    console.log(rows.join("\n"));
  }, 60_000);
});
