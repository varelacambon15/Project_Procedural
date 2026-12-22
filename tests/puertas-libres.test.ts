// Ninguna puerta tapada: los kits de tema visten la sala entera y sus zócalos, gradas u hornos cruzaban el hueco (en
// «arena» no se podía salir de la primera sala). Se comprueba contra los colisionadores reales de la incursión.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Raid, RAID_ORIGIN as O, type RaidHooks } from "../src/game/raid";
import { RAID_THEMES, doorsOf } from "../src/game/raidgen";
import { clipToLanes } from "../src/game/doorclip";

function build(seed: number, theme: string) {
  const hooks: RaidHooks = { mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [], toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {} };
  const raid = new Raid(new THREE.Scene(), hooks); raid.start(seed, { rooms: 5, difficulty: 1, theme });
  return { map: raid.map!, boxes: hooks.colliders };
}
describe("puertas libres", () => {
  it.each(RAID_THEMES.map((t) => t.id))("%s: por el centro de cada puerta se pasa andando (1,8 m de alto, sin saltar)", (theme) => {
    const bad: string[] = [];
    for (const seed of [1, 2]) {
      const { map, boxes } = build(seed, theme);
      for (const r of map.rooms) for (const d of doorsOf(map, r)) {
        const ax = d === "n" || d === "s", sg = d === "n" || d === "e" ? 1 : -1;
        for (let o = -2.5; o <= 1.2; o += 0.25) {
          const x = O.x + (ax ? r.cx : r.cx + sg * (r.w / 2 + o)), z = O.z + (ax ? r.cz + sg * (r.d / 2 + o) : r.cz);
          const hit = boxes.find((b) => x + 0.35 > b.min.x && x - 0.35 < b.max.x && z + 0.35 > b.min.z && z - 0.35 < b.max.z && b.min.y < 1.8 && b.max.y > 0.42);
          if (hit) { bad.push(`semilla ${seed} sala ${r.i} (${r.kind}/${r.style}) puerta ${d} a ${o} m: caja de ${hit.min.y.toFixed(2)} a ${hit.max.y.toFixed(2)}`); break; }
        }
      }
    }
    expect(bad).toEqual([]);
  });
  it("una pieza que cruza la boca se parte en dos y lo del suelo o el techo no se toca", () => {
    const lane = [{ x0: -3, x1: 3, z0: 5, z1: 11, alongX: true }], b = { x0: -10, x1: 10, y0: 0, y1: 1.6, z0: 9, z1: 10 };
    expect(clipToLanes(b, lane).map((p) => [p.x0, p.x1])).toEqual([[-10, -3], [3, 10]]);
    expect(clipToLanes({ ...b, x0: -2, x1: 2 }, lane)).toEqual([]);
    expect(clipToLanes({ ...b, y1: 0.05 }, lane)).toHaveLength(1);
    expect(clipToLanes({ ...b, y0: 4, y1: 5 }, lane)).toHaveLength(1);
  });
});
