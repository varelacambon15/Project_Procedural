// Cabina del ascensor: con el viaje en marcha nadie se queda fuera. Las puertas tardan 0,9 s en cerrarse y antes solo
// frenaban el paso desde la mitad: quien salía corriendo aparecía en la planta siguiente dentro de un muro.
import "./cortesdom";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
vi.mock("three/examples/jsm/loaders/GLTFLoader.js", () => ({ GLTFLoader: class { loadAsync() { return new Promise(() => {}); } } }));
import { ShaftRun } from "../src/game/shaftrun";

const DT = 1 / 60, R = 0.35;
function setup(seed: number, done = () => false) {
  const colliders: THREE.Box3[] = []; let turn = 0;
  const hooks = new Proxy({ build: () => ({ pos: new THREE.Vector3(700, 0, 0), yaw: (turn++ % 4) * Math.PI / 2 }), done } as Record<string, unknown>, { get: (o, k) => (k in o ? o[k as string] : () => {}) });
  const run = new ShaftRun(new THREE.Scene(), colliders, hooks as never); const at = run.start(seed); return { run, colliders, p: at.pos.clone() };
}
/** Mueve al jugador hacia un punto local de la cabina parando en las cajas (como player.ts). */
function walk(s: ReturnType<typeof setup>, to: [number, number], speed: number) {
  const goal = s.run.world(to[0], 0, to[1]), d = goal.sub(s.p); d.y = 0; const l = d.length(); if (l < 1e-3) return; d.multiplyScalar(Math.min(l, speed * DT) / l);
  for (const ax of ["x", "z"] as const) { const n = s.p.clone(); n[ax] += d[ax]; if (!s.colliders.some((b) => n.x + R > b.min.x && n.x - R < b.max.x && n.z + R > b.min.z && n.z - R < b.max.z)) s.p.copy(n); }
}

describe("cabina del ascensor", () => {
  for (const wait of [0, 0.1, 0.3, 0.44, 0.8]) it(`salir corriendo ${wait} s después de arrancar: la puerta ya no deja pasar y viajas dentro`, () => {
    const s = setup(11, () => true); let gone = -1, floors = 0, last = s.run.s!.floor;
    for (let t = 0; t < 60 && floors < 5; t += DT) {
      const travel = s.run.s!.phase === "travel"; gone = travel && s.run.s!.floor > 0 ? gone + DT : -1;
      walk(s, travel && gone >= wait ? [6, 0] : [0, 0], 8); s.run.update(DT, s.p, false);
      if (s.run.s!.floor !== last) { last = s.run.s!.floor; floors++; expect(s.run.inside, `planta ${last}`).toBe(true); }
    }
    expect(floors).toBe(5);
  });
  it("si aun así alguien queda fuera, viaja en el centro de la cabina", () => {
    const s = setup(5, () => true); let out = false;
    for (let t = 0; t < 40 && s.run.s!.floor < 2; t += DT) { s.run.update(DT, s.p, false); if (s.run.s!.phase === "travel" && s.run.s!.floor === 1 && !out) { out = true; s.p.copy(s.run.world(33, 0, 1)); } }
    expect(s.p.distanceTo(s.run.world(0, 0, 0))).toBeLessThan(2.5);
  });
});
