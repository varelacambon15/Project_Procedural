// Hall: nada atraviesa nada y todo puesto/pantalla se alcanza a 2,5 m sin barrera delante.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { HALL_BOT, hallBotBox, hallKitSolidBoxes, HALL_STATIONS, stationBox, type NamedBox } from "../src/game/hallcollide";
import { mezzanineBoxes, RACK_ATREZO_BOX, SHOP_COLLIDER_BOX, MEZZANINE } from "../src/game/hallprops";
import { fits, HALL_BLOCKERS } from "../src/game/furnplace";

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

const PLAYER_R = 0.35;
const blocksPlayer = (b: THREE.Box3) => b.max.y > 0.2 && b.min.y < 1.8;
const probe = (x: number, z: number, r = PLAYER_R) => new THREE.Box3(new THREE.Vector3(x - r, 0.2, z - r), new THREE.Vector3(x + r, 1.8, z + r));

interface Target { name: string; box: THREE.Box3; fx: number; fz: number }
function targets(): Target[] {
  const out: Target[] = HALL_STATIONS.map((s) => ({ name: `station:${s.id}`, box: stationBox(s), fx: Math.sin(s.yaw), fz: Math.cos(s.yaw) }));
  out.push({ name: "rack", box: RACK_ATREZO_BOX.clone(), fx: 1, fz: 0 });
  out.push({ name: "shop", box: SHOP_COLLIDER_BOX.clone(), fx: -1, fz: 0 });
  out.push({ name: "hallbot", box: hallBotBox(), fx: -1, fz: 0 });
  // Pantallas fijas de pared (no interactivas pero visibles): TV, diana, tablón, reloj
  out.push({ name: "tv", box: new THREE.Box3(new THREE.Vector3(8.5, 2.2, 27.8), new THREE.Vector3(11.5, 4.1, 27.95)), fx: 0, fz: -1 });
  out.push({ name: "dartboard", box: new THREE.Box3(new THREE.Vector3(-23.95, 1.0, 16.5), new THREE.Vector3(-23.85, 2.5, 17.5)), fx: 1, fz: 0 });
  out.push({ name: "board", box: new THREE.Box3(new THREE.Vector3(-1.6, 1.25, 0.0), new THREE.Vector3(1.6, 2.95, 0.08)), fx: 0, fz: 1 });
  return out;
}
const faceCenter = (t: Target) => {
  const c = t.box.getCenter(new THREE.Vector3());
  if (t.fx > 0.5) c.x = t.box.max.x; else if (t.fx < -0.5) c.x = t.box.min.x;
  if (t.fz > 0.5) c.z = t.box.max.z; else if (t.fz < -0.5) c.z = t.box.min.z;
  return c;
};
/** Punto de uso a 2,5 m de la cara frontal. */
export const APPR = (t: Target) => { const c = faceCenter(t); return { x: c.x + t.fx * 2.5, z: c.z + t.fz * 2.5 }; };

describe("hall despejado y accesible", () => {
  it("la zona central está libre de piezas fijas", () => {
    const centre = new THREE.Box3(new THREE.Vector3(-16, 0.2, 8), new THREE.Vector3(16, 2.5, 20));
    const bad = fixedBoxes().filter((b) => blocksPlayer(b.box) && overlap(b.box, centre).x > 0 && overlap(b.box, centre).y > 0 && overlap(b.box, centre).z > 0).map((b) => b.name);
    expect(bad).toEqual([]);
  });

  it("toda pantalla o puesto tiene 2,5 m libres delante (sin barrera)", () => {
    const fixed = fixedBoxes();
    const bad: string[] = [];
    for (const t of targets()) {
      const c = faceCenter(t);
      for (let d = 0.45; d <= 2.5 + 1e-6; d += 0.2) {
        const x = c.x + t.fx * d, z = c.z + t.fz * d;
        if (x < -24 || x > 24 || z < 0 || z > 28) { bad.push(`${t.name}: 2,5 m se sale del hall (${x.toFixed(1)},${z.toFixed(1)})`); break; }
        const p = probe(x, z, 0.2);
        const hit = fixed.find((f) => f.name !== t.name && blocksPlayer(f.box) && overlap(f.box, p).x > 0 && overlap(f.box, p).y > 0 && overlap(f.box, p).z > 0);
        if (hit) { bad.push(`${t.name}: ${hit.name} a ${d.toFixed(1)} m delante`); break; }
      }
    }
    expect(bad).toEqual([]);
  });

  it("la colocación de mobiliario no permite tapar el acceso a los puestos/pantallas", () => {
    const bad: string[] = [];
    for (const t of targets()) {
      const a = APPR(t);
      // Un mueble de 0,8 m de huella con centro en el punto de uso no debe caber sobre los bloqueadores.
      if (fits("cooler", { x: a.x, z: a.z, rot: 0 }, [], HALL_BLOCKERS)) bad.push(t.name);
    }
    expect(bad).toEqual([]);
  });

  it("se llega andando desde la entrada a cada puesto/pantalla y a las dos puertas", () => {
    const solids = fixedBoxes().filter((b) => blocksPlayer(b.box)).map((b) => b.box);
    const S = 0.25, x0 = -23.5, z0 = 0.5, nx = Math.floor(47 / S) + 1, nz = Math.floor(27 / S) + 1;
    const blocked = (x: number, z: number) => solids.some((b) => { const o = overlap(b, probe(x, z)); return o.x > 0 && o.y > 0 && o.z > 0; });
    const idx = (x: number, z: number) => Math.round((z - z0) / S) * nx + Math.round((x - x0) / S);
    const start: [number, number] = [0, 6];
    expect(blocked(...start)).toBe(false);
    const seen = new Set<number>([idx(...start)]), q: [number, number][] = [start];
    while (q.length) {
      const [x, z] = q.pop()!;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const nx2 = x + dx * S, nz2 = z + dz * S;
        if (nx2 < -23.5 || nx2 > 23.5 || nz2 < 0.5 || nz2 > 27.5) continue;
        const i = idx(nx2, nz2); if (seen.has(i) || blocked(nx2, nz2)) continue;
        seen.add(i); q.push([nx2, nz2]);
      }
    }
    const reached = (x: number, z: number) => seen.has(idx(Math.round((x - x0) / S) * S + x0, Math.round((z - z0) / S) * S + z0));
    const bad: string[] = [];
    for (const t of targets()) { const a = APPR(t); if (!reached(a.x, a.z)) bad.push(`${t.name}@${a.x.toFixed(1)},${a.z.toFixed(1)}`); }
    for (const [name, x, z] of [["puerta_derecha", 22.5, 18], ["puerta_fondo", 0, 26.5]] as const) if (!reached(x, z)) bad.push(name);
    expect(bad).toEqual([]);
    expect(seen.size).toBeGreaterThan(3000);
  });
});

export { HALL_BOT, MEZZANINE };
