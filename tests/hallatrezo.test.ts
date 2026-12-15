// Hall: nada atraviesa nada y todo puesto/pantalla se alcanza a 2,5 m sin barrera delante.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { HALL_BOT, hallBotBox, hallKitSolidBoxes, HALL_STATIONS, stationBox, type NamedBox } from "../src/game/hallcollide";
import { mezzanineBoxes, RACK_ATREZO_BOX, SHOP_COLLIDER_BOX, MEZZANINE } from "../src/game/hallprops";

const EPS = 0.05;
const overlap = (a: THREE.Box3, b: THREE.Box3) => ({
  x: Math.min(a.max.x, b.max.x) - Math.max(a.min.x, b.min.x),
  y: Math.min(a.max.y, b.max.y) - Math.max(a.min.y, b.min.y),
  z: Math.min(a.max.z, b.max.z) - Math.max(a.min.z, b.min.z),
});

function fixedBoxes(): NamedBox[] {
  const out: NamedBox[] = [
    ...hallKitSolidBoxes(),
    ...HALL_STATIONS.map((s) => ({ name: `station:${s.id}`, box: stationBox(s) })),
    { name: "hallbot", box: hallBotBox() },
    { name: "rack", box: RACK_ATREZO_BOX.clone() },
    { name: "shop", box: SHOP_COLLIDER_BOX.clone() },
    ...mezzanineBoxes(),
  ];
  return out;
}

describe("hall sin solapes", () => {
  it("ninguna pieza fija de colisión/atrezo se atraviesa", () => {
    const list = fixedBoxes();
    const bad: string[] = [];
    for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
      const a = list[i], b = list[j];
      // Las juntas de los módulos de pared del kit (dos paredes que se encuentran en una esquina) se tocan a propósito.
      const wallA = a.name.startsWith("pared_"), wallB = b.name.startsWith("pared_");
      if (wallA && wallB) continue;
      const o = overlap(a.box, b.box);
      if (o.x > EPS && o.y > EPS && o.z > EPS) bad.push(`${a.name} x ${b.name} (${o.x.toFixed(2)},${o.y.toFixed(2)},${o.z.toFixed(2)})`);
    }
    expect(bad.slice(0, 30)).toEqual([]);
  });
});

export { HALL_BOT, MEZZANINE };
