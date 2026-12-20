// Efectos de combate en Three.js sin WebGL: se construyen sobre una escena vacía y se comprueba que los pools
// acotan las mallas vivas, que no crecen sin fin al repetir impactos y que update/dispose lo dejan todo limpio.
import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { CombatFx } from "../src/game/combatfx";
import { FX_CAPS_MEDIUM, fxCaps, flashSize, type FxResource } from "../src/game/fxpool";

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
    // (las brasas viven entre 0,35 y 0,75 s al azar, así que su máximo concurrente puede subir de 60 en 60: el tope
    //  de la escena es `maxSlots`; la reutilización sin crecimiento se comprueba con una ráfaga que llena los pools)
    for (let f = 0; f < 200; f++) frame(fx, 0.05);
    expect(scene.children.length).toBeLessThanOrEqual(maxSlots);
    const burst = () => { for (let k = 0; k < 120; k++) { fx.impact(V(0, 0, -1), N, "metal", { count: 7, decal: true }); fx.muzzleFlash(V(0, 0, -0.5)); fx.casing(V(0, 0, -0.5), V(1, 2, 0)); fx.tracer(V(0, 1, -0.5), V(0, 1, -5)); fx.beam(V(0, 1, -0.5), V(0, 1, -5)); fx.charge(V(0, 1, -0.5)); fx.smoke(V(0, 0.1, -2)); fx.blast(V(0, 0.1, -2)); } };
    burst();
    const full = scene.children.length;
    burst(); // ya saturado: no añade ni una malla a la escena (se reutilizan las ranuras)
    expect(scene.children.length).toBe(full);
    fx.update(20); // se vacían todas las ranuras para poder reutilizarlas abajo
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

  it("fuego, explosión, carga y haz respetan sus topes y se reciclan sin crear mallas", () => {
    const scene = new THREE.Scene();
    const fx = new CombatFx(scene, "medium");
    for (let k = 0; k < 120; k++) {
      fx.fire(V(0, 0, -2), V(0, 1, 0), 5);
      fx.blast(V(1, 0, -2), 0xffb060, 0.8);
      fx.charge(V(0, 0.5, -0.5), 0x36e0ff, 0.14);
      fx.beam(V(0, 1, -0.5), V(5, 1, -5), 0x9fe8ff, 0.12);
      fx.muzzleFlash(V(0, 0, -0.5), "shotgun", 0.06);
    }
    const caps = fx.caps;
    // Nunca más ranuras que el tope de su pool: fuego comparte llama y brasa; el resto tiene pool propio.
    const maxSlots = caps.flame + caps.ember + caps.charge + caps.beam + caps.muzzle;
    expect(scene.children.length).toBeLessThanOrEqual(maxSlots);
    expect(fx.stats().active).toBeLessThanOrEqual(maxSlots);
    const slots = scene.children.length;
    for (let k = 0; k < 50; k++) { fx.blast(V(0, 0, -2)); fx.charge(V(0, 1, -0.5)); fx.beam(V(0, 1, -0.5), V(1, 1, -1)); }
    expect(scene.children.length).toBe(slots); // saturado: reutiliza ranuras
    fx.update(20);
    expect(fx.stats().active).toBe(0);
    fx.dispose();
    expect(scene.children.length).toBe(0);
  });

  it("reset retira los efectos en curso sin desmontar las ranuras (haces del equipamiento)", () => {
    const scene = new THREE.Scene();
    const fx = new CombatFx(scene, "low");
    fx.beam(V(0, 1, -0.5), V(0, 1, -5), 0x9fe8ff, 0.12);
    fx.fire(V(0, 0.1, -2), V(0, 1, 0), 4);
    fx.muzzleFlash(V(0, 0, -0.5), "electric");
    const slots = scene.children.length;
    expect(slots).toBeGreaterThan(0);
    expect(fx.stats().active).toBeGreaterThan(0);
    fx.reset();
    expect(fx.stats().active).toBe(0);
    expect(scene.children.length).toBe(slots); // mismas ranuras, listas para reutilizar
    for (const o of scene.children) expect(o.visible).toBe(false);
    fx.beam(V(0, 1, -0.5), V(2, 1, -2), 0x9fe8ff);
    expect(fx.stats().active).toBe(1);
    expect(scene.children.length).toBe(slots);
    fx.update(20);
    expect(fx.stats().active).toBe(0);
    fx.dispose();
    expect(scene.children.length).toBe(0);
  });
});

type Inner = {
  sparkPool: { forEach(fn: (it: { mat: THREE.MeshBasicMaterial; base: number }) => void): void };
  flashPool: { forEach(fn: (it: { mesh: THREE.Mesh; base: number }) => void): void };
};
const inner = (fx: CombatFx) => fx as unknown as Inner;

describe("E18: impactos por material, escala del fogonazo y bote de casquillo", () => {
  it("el aceite del robot se dibuja normal y oscuro; el metal y el escudo, aditivos y claros (9 chispas el escudo, 7 el metal)", () => {
    const scene = new THREE.Scene();
    const fx = new CombatFx(scene, "medium");
    const sparks = () => {
      const out: { col: number; blend: THREE.Blending }[] = [];
      inner(fx).sparkPool.forEach((it) => out.push({ col: it.mat.color.getHex(), blend: it.mat.blending }));
      return out;
    };
    const maxCh = (c: number) => Math.max((c >> 16) & 255, (c >> 8) & 255, c & 255);
    fx.impact(V(0, 1, -1), N, "robot", { count: 4, decal: false });
    let s = sparks();
    expect(s.length).toBe(4);
    for (const p of s) { expect(p.blend).toBe(THREE.NormalBlending); expect(maxCh(p.col)).toBeLessThan(0x80); }
    fx.update(20);
    fx.impact(V(0, 1, -1), N, "shield", { decal: false });
    s = sparks();
    expect(s.length).toBe(9);
    for (const p of s) { expect(p.blend).toBe(THREE.AdditiveBlending); expect((p.col & 255) >= ((p.col >> 16) & 255)).toBe(true); }
    fx.update(20);
    fx.impact(V(0, 1, -1), N, "metal", { decal: false });
    s = sparks();
    expect(s.length).toBe(7);
    for (const p of s) { expect(p.blend).toBe(THREE.AdditiveBlending); expect(maxCh(p.col)).toBeGreaterThan(0x80); }
    fx.update(20);
    fx.dispose();
  });

  it("el tamaño del fogonazo sale de flashSize(arma) y el silenciador lo deja por debajo de la pistola", () => {
    const scene = new THREE.Scene();
    const fx = new CombatFx(scene, "medium");
    const size = () => { let v = 0; inner(fx).flashPool.forEach((it) => { v = it.base; }); return v; };
    fx.muzzleFlash(V(0, 0, -0.5), "normal", 0.04, flashSize("normal", "pistol"));
    const pistol = size(); fx.update(20);
    fx.muzzleFlash(V(0, 0, -0.5), "normal", 0.04, flashSize("normal", "rifle"));
    const rifle = size(); fx.update(20);
    fx.muzzleFlash(V(0, 0, -0.5), "normal", 0.04, flashSize("normal", "sniper"));
    const sniper = size(); fx.update(20);
    expect(pistol).toBeLessThan(rifle);
    expect(rifle).toBeLessThan(sniper);
    fx.muzzleFlash(V(0, 0, -0.5), "suppressed", 0.04, flashSize("suppressed", "rifle"));
    expect(size()).toBeLessThan(pistol);
    fx.update(20);
    fx.dispose();
  });

  it("el casquillo bota en el suelo (floorY) 2-3 veces y avisa con una fuerza que decae en cada bote", () => {
    const scene = new THREE.Scene();
    const fx = new CombatFx(scene, "medium");
    const hits: number[] = [];
    fx.onCasingBounce = (k) => hits.push(k);
    fx.casing(V(0, 0.3, 0), V(1, -3, 0), "small", 18, 0);
    for (let i = 0; i < 180; i++) fx.update(1 / 60);
    expect(hits.length).toBeGreaterThanOrEqual(2);
    expect(hits.length).toBeLessThanOrEqual(3);
    expect(hits[0]).toBeGreaterThan(0.5); // el primer bote es el fuerte
    for (let i = 1; i < hits.length; i++) expect(hits[i]).toBeLessThan(hits[i - 1]);
    for (const k of hits) { expect(k).toBeGreaterThan(0); expect(k).toBeLessThanOrEqual(1); }
    // por debajo de un umbral de caída no suena (caída suave)
    const soft: number[] = [];
    fx.onCasingBounce = (k) => soft.push(k);
    fx.reset();
    fx.casing(V(0, 0.005, 0), V(0, -0.1, 0), "small", 18, 0);
    for (let i = 0; i < 60; i++) fx.update(1 / 60);
    expect(soft.length).toBe(0);
    fx.update(20);
    fx.dispose();
  });
});
