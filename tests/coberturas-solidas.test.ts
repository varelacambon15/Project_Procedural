// Toda cobertura maciza frena al jugador y a las balas en todos los temas (los pilares de cinco temas se atravesaban).
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";

const SOLID = new Set(["pillar", "rack", "block", "wall", "crate", "barrier"]);
describe("coberturas macizas", () => {
  const seen = new Map<string, number>(), holes: string[] = [];
  it("20 incursiones: todas tienen caja y las balas del jugador las tocan", () => {
    const hooks: RaidHooks = { mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} };
    const raid = new Raid(new THREE.Scene(), hooks), ray = new THREE.Raycaster();
    for (let seed = 1; seed <= 20; seed++) {
      raid.start(seed * 131, { rooms: 5, difficulty: 1 }); const map = raid.map!; for (const o of hooks.shootables) o.updateMatrixWorld(true);
      for (const r of map.rooms) for (const c of r.covers) {
        const k = c.kind ?? "crate", y0 = c.y ?? 0; if (!SOLID.has(k) || c.h < 0.9 || y0 > 1.5) continue; seen.set(`${map.theme}:${k}`, (seen.get(`${map.theme}:${k}`) ?? 0) + 1);
        const x = RAID_ORIGIN.x + c.x, z = RAID_ORIGIN.z + c.z, y = y0 + Math.min(c.h, 1.7) / 2;
        if (!hooks.colliders.some((b) => x > b.min.x - 0.3 && x < b.max.x + 0.3 && z > b.min.z - 0.3 && z < b.max.z + 0.3 && b.min.y < y + 0.5 && b.max.y > y - 0.2)) holes.push(`${map.theme}:${k}`);
        if (k === "pillar") { ray.set(new THREE.Vector3(x - c.w / 2 - 0.3, y0 + 1.2, z), new THREE.Vector3(1, 0, 0)); ray.far = c.w + 0.6; if (!ray.intersectObjects(hooks.shootables, false).length) holes.push(`${map.theme}:${k}: bala`); }
      }
    }
    expect([...new Set(holes)]).toEqual([]);
  });
  it("la muestra cubre los temas que fallaban", () => { for (const t of ["archive", "biolab", "datacore", "labyrinth"]) expect([...seen.keys()].some((k) => k === `${t}:pillar`), t).toBe(true); });
});
