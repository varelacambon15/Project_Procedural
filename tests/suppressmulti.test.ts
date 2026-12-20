// Encargo E27: la torreta de supresión reparte cada ráfaga entre los 3 enemigos vivos más cercanos dentro de su radio.
// Torreta normal y dron siguen disparando a uno. Escena vacía (sin render), como gadgetmodel.test.ts.
import "./fakedom";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GadgetFx, type GadgetHooks } from "../src/game/gadgetfx";
import { makeGadget } from "../src/game/gadgets";
import type { Dummy } from "../src/game/dummies";

/** Enemigo falso: solo lo que gadgetfx toca (posición, centro y las llamadas que recibe). */
function foe(x: number, z: number, y = 0) {
  const d = {
    alive: true,
    center: new THREE.Vector3(x, y + 1.1, z),
    slow: vi.fn(), push: vi.fn(),
  };
  return { d, as: d as unknown as Dummy };
}

function gadgetRig(foes: Dummy[]) {
  const scene = new THREE.Scene(), feet = new THREE.Vector3(0, 0, 0), onHit = vi.fn(), sound = vi.fn();
  const hooks: GadgetHooks = {
    enemies: () => foes, onHit, colliders: [], shootables: [],
    view: () => ({ eye: new THREE.Vector3(0, 1.5, 0), dir: new THREE.Vector3(0, 0, -1) }),
    feet: () => feet, lunge: () => undefined, launch: () => undefined, refill: () => undefined,
    boost: () => undefined, slowTime: () => undefined, moveDir: () => null, teleport: () => undefined,
    sound, heal: () => undefined,
  };
  return { scene, onHit, sound, fx: new GadgetFx(scene, hooks) };
}

describe("E27 · torreta de supresión: hasta 3 objetivos por ráfaga", () => {
  it("con 5 enemigos en radio golpea a los 3 más cercanos, con su daño y freno, y un solo sonido por ráfaga", () => {
    // La torreta se despliega 4 m por delante (0, 0, -4); los enemigos rodean esa posición.
    const list = [foe(-3.5, -4), foe(1.5, -4), foe(0.3, -4), foe(-0.7, -4), foe(2.5, -4)];
    const rig = gadgetRig(list.map((f) => f.as));
    const g = makeGadget(1, "suppress", "comun");
    expect(rig.fx.use(g)).toBe(true);
    rig.sound.mockClear(); // (el despliegue suena con "zap")
    rig.fx.update(0.05);

    const hit = rig.onHit.mock.calls.map((c) => c[0] as Dummy);
    expect(hit).toHaveLength(3);
    expect(new Set(hit).size).toBe(3);
    // Los 3 más cercanos: 0,3 / -0,7 / 1,5 (por orden de distancia)
    expect([list[2].as, list[3].as, list[1].as]).toContain(hit[0]);
    expect(new Set(hit)).toEqual(new Set([list[2].as, list[3].as, list[1].as]));
    expect(hit[0]).toBe(list[2].as); // el cabezal apunta al más cercano
    for (const c of rig.onHit.mock.calls) expect(c[2]).toBe(g.power);
    for (const f of [list[2], list[3], list[1]]) expect(f.d.slow).toHaveBeenCalledWith(0.6, 0.45);
    expect(list[0].d.slow).not.toHaveBeenCalled();
    expect(list[4].d.slow).not.toHaveBeenCalled();
    expect(rig.sound).toHaveBeenCalledTimes(1);
    expect(rig.sound).toHaveBeenCalledWith("shot");

    // Misma cadencia de 0,22 s: la siguiente ráfaga vuelve a golpear a los mismos 3 y suma otro sonido.
    rig.fx.update(0.1);
    expect(rig.onHit).toHaveBeenCalledTimes(3);
    expect(rig.sound).toHaveBeenCalledTimes(1);
    rig.fx.update(0.2);
    expect(rig.onHit).toHaveBeenCalledTimes(6);
    expect(rig.sound).toHaveBeenCalledTimes(2);
  });

  it("con 2 enemigos golpea a los 2; ignora muertos y a los que están fuera de radio", () => {
    const a = foe(-0.5, -4), b = foe(0.9, -4), dead = foe(0.1, -4), outside = foe(0.2, -30), outX = foe(25, -4);
    dead.d.alive = false;
    const rig = gadgetRig([a.as, b.as, dead.as, outside.as, outX.as]);
    expect(rig.fx.use(makeGadget(2, "suppress", "comun"))).toBe(true);
    rig.sound.mockClear();
    rig.fx.update(0.05);
    const hit = rig.onHit.mock.calls.map((c) => c[0] as Dummy);
    expect(hit).toHaveLength(2);
    expect(new Set(hit)).toEqual(new Set([a.as, b.as]));
    expect(dead.d.slow).not.toHaveBeenCalled();
    expect(outside.d.slow).not.toHaveBeenCalled();
    expect(outX.d.slow).not.toHaveBeenCalled();
    expect(rig.sound).toHaveBeenCalledWith("shot");
    expect(rig.sound).toHaveBeenCalledTimes(1);
  });

  it("torreta normal y dron siguen disparando solo al más cercano y no frenan", () => {
    for (const kind of ["turret", "drone"] as const) {
      const list = [foe(-2, -4), foe(0.4, -4), foe(1.2, -4), foe(-0.8, -4), foe(3, -4)];
      const rig = gadgetRig(list.map((f) => f.as));
      expect(rig.fx.use(makeGadget(3, kind, "comun"))).toBe(true);
      rig.sound.mockClear();
      rig.fx.update(0.05);
      const hit = rig.onHit.mock.calls.map((c) => c[0] as Dummy);
      expect(hit, kind).toEqual([list[1].as]); // el más cercano (0,4 m)
      expect(rig.sound).toHaveBeenCalledTimes(1);
      for (const f of list) expect(f.d.slow).not.toHaveBeenCalled();
    }
  });
});
