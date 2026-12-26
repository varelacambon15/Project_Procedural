// Rendimiento residual del disparo (gun.ts, fire): una sola lectura de cámara por disparo (antes dos
// getWorldPosition(this.camera) en la misma función, para nearCount y para el rayo) y blancos del tiro en un
// solo bucle (antes dummies().filter(alive).flatMap(hitboxes) + spread de world: dos arrays intermedios).
// Aserciones de fuente acotadas a `fire` (patrón hud-tension) + conductual: mismo orden/elementos de blancos,
// misma lista de impactos y una sola llamada a camera.getWorldPosition.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { Gun } from "../src/game/gun";
import { EffectRunner } from "../src/weapons/effects";
import type { Item } from "../src/game/inventory";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const gunSrc = readFileSync(join(ROOT, "src/game/gun.ts"), "utf8");
const fireFn = gunSrc.match(/private fire\(moving: number, echo = false\) \{[\s\S]*?\n  \}/);

const pistolSpec = {
  seed: 1, type: "pistol", archetype: "pistol", fireMode: "semi", modeShift: null, burst: 1,
  layout: "body", parts: [], barrelLength: 0.12, muzzle: null, optic: null,
  rarity: { id: "comun", weight: 1, budget: 0, tiers: ["A"], accessories: [0, 0], color: "#fff" },
  paint: { id: "x", color: null }, level: 1,
  stats: { dano: 20, cadencia: 300, precision: 80, alcance: 30, manejo: 60, cargador: 12 },
  effects: [], name: "Test Pistol", statSeed: 1, bonus: {}, tweaks: {},
} as unknown as Item["spec"];

function hitbox(dummy: unknown, zone: string, z: number) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(4, 4, 0.1), new THREE.MeshBasicMaterial());
  m.position.set(0, 0, z);
  m.userData = { dummy, zone };
  return m;
}

function fakeDummy(alive: boolean, z: number) {
  const d: Record<string, unknown> = { alive, intangible: false, health: 100, layers: [{ max: 100 }], helmeted: false, armored: false, mech: false, kind: { scale: 1, boss: false }, center: new THREE.Vector3(0, 0, z), hitboxes: [] as THREE.Mesh[] };
  const a = hitbox(d, "body", z), b = hitbox(d, "head", z);
  d.hitboxes = [a, b];
  return { d, meshes: [a, b] };
}

function rig(dummies: Record<string, unknown>[], world: THREE.Object3D[] = []) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100);
  scene.add(camera);
  const onHit = vi.fn();
  const asm = { assemble: async () => null };
  const gun = new Gun(camera, scene, asm as never, world, { dummies: () => dummies, onHit, onShot: () => {}, shake: () => {} } as never);
  const g = gun as unknown as Record<string, unknown>;
  g.item = { uid: 1, ammo: 12, spec: pistolSpec } as Item;
  g.fx = new EffectRunner<never, THREE.Vector3>(pistolSpec);
  // Aislar el camino de cálculo del disparo de audio/animación/efectos visuales (no se cambia nada de su lógica)
  g.sfx = () => {};
  g.hitSound = () => {};
  g.ejectCasing = () => {};
  g.tracer = () => {};
  g.impactFx = () => {};
  (gun.anim as unknown as { shot: () => void }).shot = () => {};
  for (const d of dummies) for (const m of (d.hitboxes as THREE.Mesh[])) scene.add(m);
  for (const w of world) scene.add(w);
  scene.updateMatrixWorld(true);
  return { gun, camera, onHit, g };
}

describe("gun.ts fire: lecturas de cámara y lista de blancos", () => {
  it("fuente: dentro de fire hay UNA llamada a camera.getWorldPosition (antes 2) y sigue habiendo una al fogonazo", () => {
    expect(fireFn).not.toBeNull();
    if (!fireFn) return;
    const body = fireFn[0];
    expect((body.match(/this\.camera\.getWorldPosition\(/g) ?? []).length).toBe(1);
    expect((body.match(/this\.flash\.getWorldPosition\(/g) ?? []).length).toBe(1);
    expect(body).not.toContain("origin0"); // sin la variable duplicada
  });
  it("fuente: dentro de fire no queda la cadena .filter(...).flatMap(...) de blancos; se construye con un solo bucle", () => {
    expect(fireFn).not.toBeNull();
    if (!fireFn) return;
    const body = fireFn[0];
    expect(body).not.toMatch(/\.filter\([^\n]*?\)\.flatMap\(/);
    expect(body).toContain("const targets: THREE.Object3D[] = [];");
    expect(body).toContain("for (const d of this.hooks.dummies()) if (d.alive) for (const h of d.hitboxes) targets.push(h);");
    expect(body).toContain("for (const w of this.world) targets.push(w);");
  });
  it("conductual: fire lee la cámara una sola vez y entrega a intersectObjects los mismos blancos en el mismo orden", () => {
    const dead = fakeDummy(false, -2), a = fakeDummy(true, -4), c = fakeDummy(true, -3);
    const wall = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 0.1), new THREE.MeshBasicMaterial());
    wall.position.set(0, 0, -50);
    const { gun, camera, onHit } = rig([dead.d, a.d, c.d], [wall]);
    const seen: THREE.Object3D[][] = [];
    const ray = (gun as unknown as { ray: THREE.Raycaster }).ray;
    const orig = ray.intersectObjects.bind(ray);
    ray.intersectObjects = ((objs: THREE.Object3D[], recursive?: boolean) => { seen.push([...objs]); return orig(objs, recursive); }) as typeof ray.intersectObjects;
    const spy = vi.spyOn(camera, "getWorldPosition");
    (gun as unknown as { fire(moving: number, echo?: boolean): void }).fire(0);
    expect(spy).toHaveBeenCalledTimes(1);
    // mismo orden que [...dummies.filter(alive).flatMap(hitboxes), ...world]: per-digamos vivos en orden, luego world
    expect(seen[0]).toEqual([...a.meshes, ...c.meshes, wall]);
    // el muerto (más cerca que C) no está en la lista: impacta primero en C
    expect(onHit).toHaveBeenCalledTimes(1);
    expect(onHit.mock.calls[0][0]).toBe(c.d);
  });
});
