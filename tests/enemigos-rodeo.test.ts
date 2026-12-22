// Enemigos de verdad (Dummy) contra las coberturas de las arenas: ¿llegan a su sitio de ataque o se quedan empujando una caja?
import "./cortesdom";
import { afterAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS } from "../src/game/dummies";
import { ARENA_THEME_IDS, generateArena, type ArenaBounds } from "../src/game/arenagen";
import { segmentBlocked, setBlockers } from "../src/game/projblock";

const B: ArenaBounds = { x0: -30, x1: 30, z0: 29, z1: 102 };
const overlay = () => (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div");
const boxesOf = (seed: number) => {
  const a = generateArena(seed, B, 22, ARENA_THEME_IDS[seed % 3]);
  return [...a.covers, ...(a.center ? [a.center] : [])].map((c) => new THREE.Box3(new THREE.Vector3(c.x - c.w / 2, 0, c.z - c.d / 2), new THREE.Vector3(c.x + c.w / 2, c.h, c.z + c.d / 2)));
};
const free = (x: number, z: number, bs: THREE.Box3[], r = 0.8) => !bs.some((b) => x > b.min.x - r && x < b.max.x + r && z > b.min.z - r && z < b.max.z + r);
afterAll(() => setBlockers([]));

/** Suelta a un enemigo al fondo y dice si acaba atacando (a tiro y viendo) en lo que tardaría dando un rodeo razonable. */
function run(key: string, seed: number, range: number, speed: number, boxes = boxesOf(seed)) {
  setBlockers(boxes); let s = seed * 7919 + 13; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  const spot = (z0: number, z1: number) => { for (;;) { const x = -22 + rnd() * 44, z = z0 + rnd() * (z1 - z0); if (free(x, z, boxes)) return new THREE.Vector3(x, 0, z); } };
  const at = spot(78, 88), me = spot(44, 60), mr = Math.random; Math.random = rnd;
  try {
    const d = new Dummy({ ...KINDS[key] }, `n${seed}`, at.clone(), overlay(), () => {}); new THREE.Scene().add(d.group);
    let hits = 0, still = 0, t = 0; d.needsLos = range > 3;
    d.chase = { target: () => me, speed, range, damage: 1, interval: 1, cd: 0, onAttack: () => { hits++; } } as never;
    const limit = at.distanceTo(me) * 1.5 / speed + 3, cam = new THREE.PerspectiveCamera(), prev = new THREE.Vector3();
    for (; t < limit && !hits; t += 1 / 30) { prev.copy(d.group.position); d.update(1 / 30, cam, 800, 600); if (prev.distanceTo(d.group.position) < speed / 30 * 0.25) still += 1 / 30; }
    const eye = me.clone().setY(1.4), inside = !free(d.group.position.x, d.group.position.z, boxes, 0.2);
    return { ok: hits > 0, still, t, inside, sees: !segmentBlocked(d.center, eye) };
  } finally { Math.random = mr; }
}
/** Punto de salida del enemigo sin cajas (para montarle el rincón delante). */
const start = (seed: number) => { let s = seed * 7919 + 13; const rnd = () => ((s = (s * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); return { x: -22 + rnd() * 44, z: 78 + rnd() * 10 }; };
const N = 60;
describe("los enemigos rodean los obstáculos", () => {
  it.each([["basic", 1.9, 3.4], ["cybergrenadier", 2.4, 3], ["cyberrifle", 16, 3.2], ["hound", 1.8, 5]] as const)("%s llega a atacar", (key, range, speed) => {
    const r = Array.from({ length: N }, (_, i) => run(key, i + 1, range, speed)), ok = r.filter((x) => x.ok).length;
    if (process.env.NUM) { console.log(key, "ataca", ok, "/", N, "· parado", (r.reduce((a, x) => a + x.still, 0) / N).toFixed(2), "s · tarda", (r.filter((x) => x.ok).reduce((a, x) => a + x.t, 0) / Math.max(1, ok)).toFixed(1), "s"); return; }
    expect(ok / N).toBeGreaterThanOrEqual(0.95); expect(r.every((x) => !x.inside)).toBe(true);
  });
  it("sale de un rincón en U y no se queda empujando el fondo", () => {
    const w = (x0: number, x1: number, z0: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 3, z1));
    // (muro de 14 m con dos brazos de 4 m, abierto hacia el enemigo, justo en medio de su camino)
    const U = (i: number) => { const a = start(i + 1); return [w(a.x - 7, a.x + 7, 70, 71), w(a.x - 7, a.x - 6, 70, 75), w(a.x + 6, a.x + 7, 70, 75)]; };
    const ok = Array.from({ length: 10 }, (_, i) => run("basic", i + 1, 1.9, 3.4, U(i))).filter((x) => x.ok).length;
    if (process.env.NUM) console.log("rincón en U", ok, "/ 10"); else expect(ok).toBe(10);
  });
});
