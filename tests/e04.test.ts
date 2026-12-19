// Encargo E04: pozo de gravedad sin daño, charco de fuego de la incendiaria, cable grueso del arpón y daño de apoyo
// de la torreta de supresión. Lógica pura de gadgets/granadas y, para lo visual, las clases de efectos sobre una
// escena vacía (sin render), como gadgetmodel.test.ts y sonidos_conexion.test.ts.
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GADGET_KINDS, GADGET_RARITIES, GRAVITY_WELL, gadgetEffect, makeGadget, type GadgetSpec } from "../src/game/gadgets";
import { GadgetFx, type GadgetHooks } from "../src/game/gadgetfx";
import type { Dummy } from "../src/game/dummies";

/** Enemigo falso: solo lo que gadgetfx toca (posición, centro, escala y las llamadas que recibe). */
function foe(x: number, z: number, y = 0) {
  const d = {
    alive: true,
    center: new THREE.Vector3(x, y + 1.1, z),
    group: { position: new THREE.Vector3(x, y, z) },
    kind: { scale: 1 },
    slow: vi.fn(), push: vi.fn(),
  };
  return { d, as: d as unknown as Dummy };
}

function gadgetRig(foes: Dummy[]) {
  const scene = new THREE.Scene(), feet = new THREE.Vector3(0, 0, 0), onHit = vi.fn();
  const hooks: GadgetHooks = {
    enemies: () => foes, onHit, colliders: [], shootables: [],
    view: () => ({ eye: new THREE.Vector3(0, 1.5, 0), dir: new THREE.Vector3(0, 0, -1) }),
    feet: () => feet, lunge: () => undefined, launch: () => undefined, refill: () => undefined,
    boost: () => undefined, slowTime: () => undefined, moveDir: () => null, teleport: () => undefined,
    sound: () => undefined, heal: () => undefined,
  };
  return { scene, onHit, fx: new GadgetFx(scene, hooks) };
}

describe("E04 · pozo de gravedad: control sin daño", () => {
  it("no tiene daño en ninguna rareza y su efecto es atraer y ralentizar", () => {
    expect(GADGET_KINDS.gravity.power).toBe(0);
    for (const r of GADGET_RARITIES) expect(makeGadget(7, "gravity", r).power).toBe(0);
    expect(GRAVITY_WELL.slow).toBe(0.5);
    expect(gadgetEffect("gravity")).toEqual({ type: "gravity", slow: 0.5 });
  });

  it("arrastra al centro y deja a media velocidad a los del radio, y al acabar no estalla", () => {
    const near = foe(-2, -9), far = foe(0, 0);
    const rig = gadgetRig([near.as, far.as]);
    const g: GadgetSpec = makeGadget(1, "gravity", "comun");
    expect(rig.fx.use(g)).toBe(true);
    for (let i = 0; i < 60; i++) rig.fx.update(1 / 60);
    // (el pozo se coloca 9 m por delante: el cercano se acerca al centro y se queda a menos de 0,6 m — un paso de
    //  arrastre de más como mucho — y el lejano ni se entera)
    expect(near.d.group.position.x).toBeGreaterThan(-2); expect(near.d.group.position.x).toBeGreaterThanOrEqual(-0.6); expect(near.d.group.position.x).toBeLessThanOrEqual(-0.53);
    expect(near.d.slow).toHaveBeenLastCalledWith(0.3, 0.5);
    expect(far.d.slow).not.toHaveBeenCalled();
    rig.fx.update(10);
    expect(rig.onHit).not.toHaveBeenCalled();
    expect(rig.scene.children).toHaveLength(0);
  });
});
