// Efectos de combate en Three.js sin WebGL: se construyen sobre una escena vacía y se comprueba que los pools
// acotan las mallas vivas, que no crecen sin fin al repetir impactos y que update/dispose lo dejan todo limpio.
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { CombatFx } from "../src/game/combatfx";
import { FX_CAPS_MEDIUM, fxCaps, type FxResource } from "../src/game/fxpool";

// Lienzo falso: gradientes y trazos no dibujan nada; solo hacen falta para construir las texturas de los sprites.
const fakeCtx = () => new Proxy({}, {
  get: (_t, k) => k === "createRadialGradient" || k === "createLinearGradient"
    ? () => ({ addColorStop: () => {} })
    : () => {},
  set: () => true,
});
beforeAll(() => {
  (globalThis as unknown as { document: unknown }).document = {
    createElement: () => ({ width: 0, height: 0, getContext: () => fakeCtx(), style: {} }),
    createElementNS: () => ({ style: {}, setAttribute: () => {}, addEventListener: () => {} }),
  };
});

const totalCaps = (caps: Record<FxResource, number>) => Object.values(caps).reduce((s, n) => s + n, 0);
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const N = V(0, 0, 1);

/** Un fotograma con todos los efectos del pool, incluido el tope de impactos y marcas. */
function frame(fx: CombatFx, t: number) {
  for (let k = 0; k < 8; k++) {
    fx.impact(V(k * 0.01, 0, -1), N, k % 3 === 0 ? "metal" : k % 3 === 1 ? "concrete" : "flesh", { count: 7, decal: true });
  }
  fx.mark(V(0, 0, 0), N, 1.8, true);
  fx.muzzleFlash(V(0, 0, -0.5));
  fx.casing(V(0, 0, -0.5), V(1, 2, 0));
  fx.tracer(V(0, 1, -0.5), V(0, 1, -5));
  fx.beam(V(0, 1, -0.5), V(0, 1, -5));
  fx.charge(V(0, 1, -0.5));
  fx.smoke(V(0, 0.1, -2));
  fx.fire(V(0, 0.1, -2), V(0, 1, 0), 4);
  fx.blast(V(0, 0.1, -2));
  fx.update(t);
}

describe("CombatFx: pools acotados, reutilización y limpieza", () => {
  it("los impactos repetidos no crean más mallas que ranuras hay en los topes", () => {
    const scene = new THREE.Scene();
    const fx = new CombatFx(scene, "medium");
    const maxSlots = totalCaps(FX_CAPS_MEDIUM);
    for (let f = 0; f < 60; f++) frame(fx, 0.05);
    expect(scene.children.length).toBeGreaterThan(0);
    expect(scene.children.length).toBeLessThanOrEqual(maxSlots);
    expect(fx.stats().active).toBeLessThanOrEqual(maxSlots);
    // Ya saturado: 200 fotogramas más sin vaciar no añaden ni una malla a la escena (se reutilizan las ranuras).
    const before = scene.children.length;
    for (let f = 0; f < 200; f++) frame(fx, 0.05);
    expect(scene.children.length).toBe(before);
    fx.dispose();
  });

  it("update devuelve todos los efectos al pool (activos a 0 y mallas ocultas) y dispose limpia la escena", () => {
    const scene = new THREE.Scene();
    const fx = new CombatFx(scene, "medium");
    for (let f = 0; f < 10; f++) frame(fx, 0.05);
    expect(fx.stats().active).toBeGreaterThan(0);
    // Ningún efecto dura más de 15 s (marca de impacto); con 20 s se libera todo.
    fx.update(20);
    expect(fx.stats().active).toBe(0);
    for (const o of scene.children) expect(o.visible).toBe(false);
    // Las mallas siguen ahí (ranuras reutilizables): un impacto nuevo reutiliza el mismo número de hijos.
    const slots = scene.children.length;
    fx.impact(V(0, 0, 0), N, "metal", { count: 5, decal: true });
    expect(scene.children.length).toBe(slots);
    expect(fx.stats().active).toBeGreaterThan(0);
    fx.dispose();
    expect(fx.stats().active).toBe(0);
    expect(scene.children.length).toBe(0);
  });

  it("un impacto con el pool lleno degrada sin lanzar y setQuality rehace los pools al tope nuevo", () => {
    const scene = new THREE.Scene();
    const fx = new CombatFx(scene, "medium");
    for (let k = 0; k < 400; k++) fx.impact(V(0, 0, -1), N, "metal", { count: 7, decal: true });
    expect(scene.children.length).toBeLessThanOrEqual(totalCaps(FX_CAPS_MEDIUM));
    fx.setQuality("low");
    expect(fx.caps).toEqual(fxCaps("low"));
    expect(scene.children.length).toBe(0); // se retiraron las mallas de los pools anteriores
    expect(fx.stats().active).toBe(0);
    for (let k = 0; k < 400; k++) fx.impact(V(0, 0, -1), N, "concrete", { count: 7, decal: true });
    expect(scene.children.length).toBeLessThanOrEqual(totalCaps(fxCaps("low")));
    fx.update(20);
    expect(fx.stats().active).toBe(0);
    fx.dispose();
    expect(scene.children.length).toBe(0);
  });
});
