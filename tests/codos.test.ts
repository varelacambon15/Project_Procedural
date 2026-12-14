// Pasillos en codo de la incursión (encargo «los pasillos en codo están rotos»): el giro es un cuadrado de W × W donde
// la pared interior de cada tramo acaba en su esquina cóncava, la exterior llega al borde convexo, y suelo y techo lo
// cubren una sola vez. Aquí se comprueba contra los colisionadores de verdad que el recorrido puerta → giro → puerta
// (por el eje y a ±0,3W) está libre y que los bordes exteriores del giro tienen pared.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";

import { Raid, RAID_ORIGIN, type RaidHooks } from "../src/game/raid";
import type { ThemeKit } from "../src/game/themes/kit";
import type { DoorSide, RaidRoom } from "../src/game/raidgen";

const SEEDS = Array.from({ length: 10 }, (_, i) => 3100 + i * 37);

function build(seed: number) {
  const hooks: RaidHooks = {
    mobs: { stop() {} } as unknown as RaidHooks["mobs"], colliders: [], shootables: [],
    toast() {}, onClear() {}, onWin() {}, onChest() {}, announce() {},
  };
  const raid = new Raid(new THREE.Scene(), hooks);
  raid.start(seed, { rooms: 8, difficulty: 2 });
  return { hooks, map: raid.map!, kit: (raid as unknown as { kit: ThemeKit }).kit };
}

/** Punto de la puerta de la sala en el lado dado (mismo criterio que el constructor del pasillo: muro + 1 m). */
function doorOf(r: RaidRoom, s: DoorSide): [number, number] {
  return [s === "e" ? r.cx + r.w / 2 + 1 : s === "w" ? r.cx - r.w / 2 - 1 : r.cx,
    s === "n" ? r.cz + r.d / 2 + 1 : s === "s" ? r.cz - r.d / 2 - 1 : r.cz];
}
const at = (alongZ: boolean, u: number, v: number): [number, number] => (alongZ ? [v, u] : [u, v]);

interface Leg { alongZ: boolean; v: number; uDoor: number; uBend: number; dir: number }

/** Los dos tramos del codo, tal y como se recorren desde cada sala hacia el giro. */
function legsOf(a: RaidRoom, b: RaidRoom, bend: [number, number], sides: [DoorSide, DoorSide]) {
  const leg = (room: RaidRoom, s: DoorSide): Leg => {
    const p = doorOf(room, s), alongZ = s === "n" || s === "s";
    const v = alongZ ? room.cx : room.cz, uDoor = alongZ ? p[1] : p[0], uBend = alongZ ? bend[1] : bend[0];
    return { alongZ, v, uDoor, uBend, dir: Math.sign(uBend - uDoor) };
  };
  return [leg(a, sides[0]), leg(b, sides[1])];
}

const inside = (box: THREE.Box3, x: number, y: number, z: number) =>
  x > box.min.x && x < box.max.x && y > box.min.y && y < box.max.y && z > box.min.z && z < box.max.z;

describe("pasillos en codo", () => {
  it("el recorrido puerta → giro → puerta no choca con ningún colisionador", () => {
    const bad: string[] = [];
    let bends = 0;
    for (const seed of SEEDS) {
      const { hooks, map } = build(seed);
      for (const c of map.corridors) {
        if (!c.bend || !c.sides) continue;
        bends++;
        const a = map.rooms[c.a], b = map.rooms[c.b], p0 = doorOf(a, c.sides[0]), p1 = doorOf(b, c.sides[1]);
        const W = c.width;
        for (const [from, to, name] of [[p0, c.bend, "ida"], [c.bend, p1, "vuelta"]] as const) {
          const dx = to[0] - from[0], dz = to[1] - from[1], len = Math.hypot(dx, dz) || 1;
          const px = -dz / len, pz = dx / len;
          for (let i = 1; i <= 10; i++) {
            const t = i / 10, x = from[0] + dx * t, z = from[1] + dz * t;
            for (const off of [-0.3 * W, 0, 0.3 * W]) {
              const wx = RAID_ORIGIN.x + x + px * off, wz = RAID_ORIGIN.z + z + pz * off;
              if (hooks.colliders.some((box) => inside(box, wx, 1, wz))) bad.push(`semilla ${seed} codo ${c.a}-${c.b} (${name}) en ${wx.toFixed(1)},${wz.toFixed(1)}`);
            }
          }
        }
      }
    }
    expect(bends).toBeGreaterThan(8); // (las semillas sí traen codos)
    expect(bad.slice(0, 10)).toEqual([]);
  });

  it("los bordes exteriores del giro tienen pared (y no hay muro en el paso)", () => {
    const bad: string[] = [];
    let bends = 0;
    for (const seed of SEEDS) {
      const { hooks, map } = build(seed);
      for (const c of map.corridors) {
        if (!c.bend || !c.sides) continue;
        bends++;
        const a = map.rooms[c.a], b = map.rooms[c.b], W = c.width;
      const legs = legsOf(a, b, c.bend, c.sides);
      legs.forEach((leg, i) => {
          // Pared exterior: al lado contrario al giro (el del otro tramo); su canto llega al borde exterior cuadrado.
          const dirOth = legs[1 - i].dir, W2 = W / 2;
          const vOut = leg.v + dirOth * (W2 + 0.5);
          for (const k of [0.2, 0.4, 0.5]) {
            const u = leg.uBend + leg.dir * W2 * (1 - k);
            const [x, z] = at(leg.alongZ, u, vOut);
            const wx = RAID_ORIGIN.x + x, wz = RAID_ORIGIN.z + z;
            if (!hooks.colliders.some((box) => inside(box, wx, 1, wz))) bad.push(`semilla ${seed} codo ${c.a}-${c.b}: borde exterior sin pared en ${wx.toFixed(1)},${wz.toFixed(1)}`);
          }
      });
      }
    }
    expect(bends).toBeGreaterThan(8);
    expect(bad.slice(0, 10)).toEqual([]);
  });

  it("cada tramo de cada codo tiene techo y pilares (el segundo no queda pelado)", () => {
    const CH = 4.2; // altura por defecto de los pasillos (la misma que en raid.ts)
    const bad: string[] = [];
    let legs = 0;
    for (const seed of SEEDS) {
      const { hooks, map, kit } = build(seed);
      // (unión de los kits de tema: el pasillo puede tener su propia altura de techo, o ser al aire libre)
      const H = kit.corridorH ?? CH, open = !!kit.openSky;
      for (const c of map.corridors) {
        if (!c.bend || !c.sides) continue;
        const a = map.rooms[c.a], b = map.rooms[c.b], W = c.width;
        legsOf(a, b, c.bend, c.sides).forEach((leg, i) => {
          legs++;
          // Tramo recto del codo: de la puerta al borde del cuadrado del giro por el lado de esa puerta
          const edge = leg.uBend - leg.dir * (W / 2), span = Math.abs(edge - leg.uDoor);
          // Techo: rayo vertical desde el punto medio del tramo, en el eje del pasillo
          // (los temas al aire libre no llevan techo en el pasillo: solo se comprueba en los interiores)
          if (!open) {
            const [x, z] = at(leg.alongZ, (leg.uDoor + edge) / 2, leg.v);
            const up = new THREE.Raycaster(new THREE.Vector3(RAID_ORIGIN.x + x, 1, RAID_ORIGIN.z + z), new THREE.Vector3(0, 1, 0), 0, H + 2);
            const hit = up.intersectObjects(hooks.shootables, false)[0];
            if (!hit || hit.point.y < H - 0.5) bad.push(`semilla ${seed} codo ${c.a}-${c.b} tramo ${i}: sin techo en el punto medio`);
          }
          // Pilares: rayo a lo largo del tramo pegado a cada pared (0,15 m de la cara: dentro del saliente de 0,18), a media altura.
          // (solo con la decoración genérica del pasillo: los kits temáticos la sustituyen por su relieve propio —
          // juntas rehundidas, armarios empotrados, petos de estadio—, con profundidad y ritmo distintos)
          if (kit.plain) for (const side of [-1, 1]) {
            const [ox, oz] = at(leg.alongZ, leg.uDoor + leg.dir * 1.8, leg.v + side * (W / 2 - 0.15));
            const [dx, dz] = at(leg.alongZ, leg.dir, 0);
            const ray = new THREE.Raycaster(new THREE.Vector3(RAID_ORIGIN.x + ox, 2, RAID_ORIGIN.z + oz), new THREE.Vector3(dx, 0, dz), 0, span - 2.4);
            const n = ray.intersectObjects(hooks.shootables, false).length;
            if (n < 3) bad.push(`semilla ${seed} codo ${c.a}-${c.b} tramo ${i} pared ${side}: ${n} pilares`);
          }
        });
      }
    }
    expect(legs).toBeGreaterThan(16); // (dos tramos por codo)
    expect(bad.slice(0, 10)).toEqual([]);
  });
});
