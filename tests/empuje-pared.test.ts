// Enemigos empotrados en la pared: con una grada pegada al muro, la salida más corta de una caja era el interior de la otra y
// el enemigo rebotaba entre las dos sin salir nunca (la sala no se podía limpiar). Se mira en los mapas de verdad.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import { RAID_THEMES } from "../src/game/raidgen";
import { unstickPoint } from "../src/game/projblock";

const R = 0.32, TOP = 1.5;
const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
const inside = (p: THREE.Vector3, b: THREE.Box3) => b.max.y > p.y + 0.6 && b.min.y < p.y + TOP && p.x > b.min.x - R + 0.01 && p.x < b.max.x + R - 0.01 && p.z > b.min.z - R + 0.01 && p.z < b.max.z + R - 0.01;

describe("nadie se queda metido en un muro", () => {
  it("la grada de la Arena pegada a la pared (medidas de la partida que se bloqueó)", () => {
    const boxes = [box(728, 0, 156, 764, 1.6, 157), box(736.7, 0, 152.6, 755.3, 2.4, 156), box(735.8, 0, 154.4, 736.7, 2, 156), box(734.9, 0, 154.4, 735.8, 1.6, 156)];
    for (let x = 736; x < 756; x += 0.7) for (let z = 152.7; z < 155.9; z += 0.4) {
      const p = new THREE.Vector3(x, 0, z); for (let i = 0; i < 30; i++) unstickPoint(p, R, TOP, boxes);
      expect(boxes.some((b) => inside(p, b)), `desde ${x.toFixed(1)}, ${z.toFixed(1)} acaba en ${p.x.toFixed(1)}, ${p.z.toFixed(1)}`).toBe(false); expect(p.z).toBeLessThan(156);
    }
  });
  it("en los mapas de los diez temas, desde cualquier punto de cualquier caja", () => {
    let n = 0, bad = 0, out = 0; const where: string[] = [];
    for (const [k, th] of RAID_THEMES.entries()) for (const seed of [11 + k, 211 + k]) {
      const colliders: THREE.Box3[] = [], hooks = { mobs: { list: [], core: null, stop() {}, hitPlayer() {}, spawnAt() { throw new Error("sin enemigos"); } } as never, colliders, shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} } as RaidHooks;
      const raid = new Raid(new THREE.Scene(), hooks); raid.start(seed, { rooms: 6, difficulty: 1, theme: th.id });
      for (const r of raid.map!.rooms) for (let x = -r.w / 2 + 0.4; x < r.w / 2 - 0.3; x += 1.1) for (let z = -r.d / 2 + 0.4; z < r.d / 2 - 0.3; z += 1.1) {
        const p = new THREE.Vector3(RAID_ORIGIN.x + r.cx + x, 0, RAID_ORIGIN.z + r.cz + z); if (!colliders.some((b) => inside(p, b))) continue;
        n++; for (let i = 0; i < 12; i++) unstickPoint(p, R, TOP, colliders);
        const dx = Math.abs(p.x - RAID_ORIGIN.x - r.cx) - r.w / 2, dz = Math.abs(p.z - RAID_ORIGIN.z - r.cz) - r.d / 2;
        if (dx > 0 || dz > 0) { out++; where.push(`${th.id} ${seed} fuera`); } else if (colliders.some((b) => inside(p, b))) { bad++; where.push(`${th.id} ${seed}`); }
      }
      raid.end();
    }
    console.log(`puntos dentro de una caja: ${n} · siguen dentro: ${bad} · fuera de la sala: ${out}`, [...new Set(where)].slice(0, 12).join(", "));
    expect(bad + out).toBeLessThanOrEqual(Math.round(n * 0.002));
  }, 60000);
});

describe("quien salta el muro vuelve a la sala", () => {
  it("a los 2 s está dentro y en suelo libre; el que sale por la puerta no se toca", () => {
    for (const [k, theme] of ["arena", "skyline", "foundry"].entries()) {
      const colliders: THREE.Box3[] = [], list: { alive: boolean; group: THREE.Group; kind: { key: string }; layers: unknown[]; center: THREE.Vector3; damage(): void }[] = [];
      const mobs = { list, core: null, stop() {}, hitPlayer() {}, tropa: (k: string) => k, spawnAt(key: string, at: THREE.Vector3) { const g = new THREE.Group(); g.position.copy(at); const d = { alive: true, group: g, kind: { key }, layers: [{ value: 1, max: 1 }], center: g.position, damage() { d.alive = false; } }; list.push(d); return d; } };
      const raid = new Raid(new THREE.Scene(), { mobs: mobs as never, colliders, shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} } as RaidHooks); raid.start(31 + k, { rooms: 6, difficulty: 1, theme });
      const r = raid.map!.rooms.find((x) => x.kind === "fight")!, c = new THREE.Vector3(RAID_ORIGIN.x + r.cx, 0, RAID_ORIGIN.z + r.cz), step = (s: number) => { for (let i = 0; i < s * 20; i++) raid.update(0.05, c); }; step(1);
      const mine = (raid as unknown as { states: { room: unknown; mobs: typeof list }[] }).states.find((s) => s.room === r)!.mobs; expect(mine.length).toBeGreaterThan(0);
      const d = mine[0]; d.group.position.set(c.x + r.w / 2 + 4, 0, c.z + r.d / 2 + 2); step(1.5); expect(Math.abs(d.group.position.x - c.x)).toBeGreaterThan(r.w / 2); step(1);
      expect(Math.abs(d.group.position.x - c.x), theme).toBeLessThan(r.w / 2); expect(Math.abs(d.group.position.z - c.z), theme).toBeLessThan(r.d / 2); expect(colliders.some((b) => inside(d.group.position, b)), `${theme}: vuelve dentro de una caja`).toBe(false);
      raid.end();
    }
  }, 30000);
});
