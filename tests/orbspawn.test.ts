// Núcleo de Plasma: la esfera nace SOBRE la línea de la mirada a la profundidad de la boca (no en la boca).
// Residual documentado («bola aleatoria de gun junto a esquinas»): con el arma pegada a una esquina, la boca queda
// desplazada lateralmente (fuera del muro, pero no sobre la línea de la mirada) y la convergencia desde la boca
// cruzaba la caja en el primer frame: la esfera estallaba en el muro al salir de la boca.
// Aserciones de fuente acotadas a spawnOrb (patrón hud-tension/gunperf-disparo) + conductuales con Gun real y stubs.
// El fogonazo (combat.charge) y la bola del motor de efectos (animeFx.impacto) siguen en la boca: solo se mueve el proyectil.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fileURLToPath } from "node:url";
import { Gun } from "../src/game/gun";
import { EffectRunner, SUNCORE } from "../src/weapons/effects";
import { settings } from "../src/game/settings";
import type { Item } from "../src/game/inventory";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const gunSrc = readFileSync(join(ROOT, "src/game/gun.ts"), "utf8");
const orbFn = gunSrc.match(/private spawnOrb\([\s\S]*?\n  \}/);

const suncoreSpec = {
  seed: 1, type: "pistol", archetype: "pistol", fireMode: "semi", modeShift: null, burst: 1,
  layout: "body", parts: [], barrelLength: 0.12, muzzle: null, optic: null,
  rarity: { id: "comun", weight: 1, budget: 0, tiers: ["A"], accessories: [0, 0], color: "#fff" },
  paint: { id: "x", color: null }, level: 1,
  stats: { dano: 20, cadencia: 300, precision: 80, alcance: 30, manejo: 60, cargador: 12 },
  effects: [{ id: "suncore", tier: "L" }], name: "Test SunCore", statSeed: 1, bonus: {}, tweaks: {},
} as unknown as Item["spec"];

/** Pose de cadera: la boca del arma desplazada del ojo (derecha, abajo, delante). */
const POSE = new THREE.Vector3(0.16, -0.14, -0.25);

function rig() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100);
  scene.add(camera);
  const asm = { assemble: async () => null };
  const gun = new Gun(camera, scene, asm as never, [], { dummies: () => [], onHit: vi.fn(), onShot: () => {}, shake: () => {} } as never);
  const g = gun as unknown as Record<string, unknown>;
  g.item = { uid: 1, ammo: 12, spec: suncoreSpec } as Item;
  g.fx = new EffectRunner<never, THREE.Vector3>(suncoreSpec);
  g.sfx = () => {};
  g.hitSound = () => {};
  g.ejectCasing = () => {};
  g.tracer = () => {};
  g.impactFx = () => {};
  g.spread = () => 0; // dispersión a cero: la dirección del perdigón es exactamente la de la cámara
  (gun.anim as unknown as { shot: () => void }).shot = () => {};
  (gun as unknown as { holder: THREE.Group }).holder.position.copy(POSE);
  scene.updateMatrixWorld(true);
  return { gun, g, scene, camera };
}

/** La boca (muzzle) tal y como la lee fire(): posición mundial del flash. */
function muzzleOf(g: Record<string, unknown>) {
  return (g.flash as THREE.Mesh).getWorldPosition(new THREE.Vector3());
}

const reduceFlash0 = settings.reduceFlash;
afterEach(() => { settings.reduceFlash = reduceFlash0; });

describe("Núcleo de Plasma: la esfera nace sobre la línea de la mirada (esquinas)", () => {
  it("fuente: spawnOrb nace en eye+dir·t con dist=t (convergencia neutra) y el fogonazo sigue en la boca", () => {
    expect(orbFn).not.toBeNull();
    if (!orbFn) return;
    const body = orbFn[0];
    expect(body).not.toContain("core.position.copy(muzzle)"); // antes: nacía en la boca
    expect(body).toContain("core.userData.dist = t");
    // Guardas de lo que NO se mueve: destello en la punta del arma y velocidad/estado intactos
    expect(body).toContain("this.combat.charge(muzzle, 0xf1e4ff, 0.14)");
    expect(body).toContain("animeFx(this.scene).impacto(muzzle, 0x9a4dff, 0.22)");
    expect(body).toContain("vel: dir.clone().multiplyScalar(SUNCORE.speed)");
    // La profundidad se calcula DENTRO de spawnOrb (por perdigón cada esfera usa su dir)
    expect(body).toMatch(/dot\(dir\)/);
  });

  it("conductual: fire (suncore) nace la esfera en eye+dir·t con dist=t y velocidad intacta", () => {
    const { gun, g } = rig();
    settings.reduceFlash = true; // sin combat.charge: no hace falta el motor de efectos de combate
    (gun as unknown as { fire(moving: number): void }).fire(0);
    const orbs = g.orbShots as { core: THREE.Mesh; vel: THREE.Vector3 }[];
    expect(orbs.length).toBe(1);
    const eye = new THREE.Vector3(), dir = new THREE.Vector3(0, 0, -1);
    const muzzle = muzzleOf(g);
    const t = Math.max(0, muzzle.clone().sub(eye).dot(dir));
    const ud = orbs[0].core.userData as { eye: THREE.Vector3; dir: THREE.Vector3; dist: number };
    expect(orbs[0].core.position.x).toBeCloseTo(0, 5); // en la línea de la mirada (x=0, y=0), no en la boca (x=0.16)
    expect(orbs[0].core.position.y).toBeCloseTo(0, 5);
    expect(orbs[0].core.position.z).toBeCloseTo(-t, 5);
    expect(ud.dist).toBeCloseTo(t, 5);
    expect(ud.eye.x).toBeCloseTo(0, 5); expect(ud.eye.y).toBeCloseTo(0, 5); expect(ud.eye.z).toBeCloseTo(0, 5);
    expect(ud.dir.z).toBeCloseTo(-1, 5);
    expect(orbs[0].vel.z).toBeCloseTo(-SUNCORE.speed, 5); // velocidad sin cambio
  });

  it("conductual: el fogonazo sigue en la boca (charge llamado con muzzle, no con el nacimiento)", () => {
    const { gun, g } = rig();
    settings.reduceFlash = false; // para que spawnOrb llame a combat.charge
    const charge = vi.fn(), muzzleFlash = vi.fn(), blast = vi.fn(), beam = vi.fn();
    g.combatFx = { charge, muzzleFlash, blast, beam };
    (gun as unknown as { fire(moving: number): void }).fire(0);
    expect(charge).toHaveBeenCalledTimes(1);
    const at = charge.mock.calls[0][0] as THREE.Vector3, mz = muzzleOf(g);
    expect(at.x).toBeCloseTo(mz.x, 5); // la boca (0.16…), no el nacimiento (0,0,−t)
    expect(at.y).toBeCloseTo(mz.y, 5);
    expect(at.z).toBeCloseTo(mz.z, 5);
  });

  it("borde (a): boca tras el plano del ojo → t=0, nace en el ojo (como un rayo)", () => {
    const { gun, g } = rig();
    const eye = new THREE.Vector3(0, 0, 0), dir = new THREE.Vector3(0, 0, -1);
    const detras = eye.clone().addScaledVector(dir, -0.1); // la boca quedaría por detrás del plano del ojo
    (gun as unknown as { spawnOrb(eye: THREE.Vector3, muzzle: THREE.Vector3, dir: THREE.Vector3, dmg: number, critMult: number, fx: EffectRunner<never, THREE.Vector3>): void })
      .spawnOrb(eye, detras, dir, 10, 1, g.fx as EffectRunner<never, THREE.Vector3>);
    const orbs = g.orbShots as { core: THREE.Mesh }[];
    expect(orbs.length).toBe(1);
    expect(orbs[0].core.position.x).toBeCloseTo(0, 5);
    expect(orbs[0].core.position.y).toBeCloseTo(0, 5);
    expect(orbs[0].core.position.z).toBeCloseTo(0, 5); // en el ojo, no por detrás (z=+0.1)
    expect((orbs[0].core.userData as { dist: number }).dist).toBeCloseTo(0, 5);
  });

  it("borde (b): por perdigón, cada esfera nace en SU línea a SU profundidad (dos dirs distintas)", () => {
    const { gun, g } = rig();
    const eye = new THREE.Vector3(0, 0, 0), muzzle = muzzleOf(g);
    const d1 = new THREE.Vector3(0.1, 0, -1).normalize(), d2 = new THREE.Vector3(-0.05, 0.08, -1).normalize();
    const fx = g.fx as EffectRunner<never, THREE.Vector3>;
    const spawn = (gun as unknown as { spawnOrb(eye: THREE.Vector3, muzzle: THREE.Vector3, dir: THREE.Vector3, dmg: number, critMult: number, fx: EffectRunner<never, THREE.Vector3>): void }).spawnOrb.bind(gun);
    spawn(eye, muzzle, d1, 10, 1, fx);
    spawn(eye, muzzle, d2, 10, 1, fx);
    const orbs = g.orbShots as { core: THREE.Mesh }[];
    expect(orbs.length).toBe(2);
    const t1 = Math.max(0, muzzle.clone().sub(eye).dot(d1));
    const t2 = Math.max(0, muzzle.clone().sub(eye).dot(d2));
    expect(t1).toBeGreaterThan(0); expect(t2).toBeGreaterThan(0); expect(t1).not.toBeCloseTo(t2, 3); // profundidades distintas
    const e1 = eye.clone().addScaledVector(d1, t1), e2 = eye.clone().addScaledVector(d2, t2);
    expect(orbs[0].core.position.distanceTo(e1)).toBeLessThan(1e-6);
    expect((orbs[0].core.userData as { dist: number }).dist).toBeCloseTo(t1, 5);
    expect(orbs[1].core.position.distanceTo(e2)).toBeLessThan(1e-6);
    expect((orbs[1].core.userData as { dist: number }).dist).toBeCloseTo(t2, 5);
    // y no las dos en la boca (antes: ambas nacían en muzzle)
    expect(orbs[0].core.position.distanceTo(orbs[1].core.position)).toBeGreaterThan(1e-3);
  });

  it("conductual: junto a una esquina la esfera NO estalla en el muro y alcanza el blanco (antes estallaba)", () => {
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100);
    scene.add(camera);
    const asm = { assemble: async () => null };
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.6, 0.6), new THREE.MeshBasicMaterial());
    wall.position.set(0.16, -0.12, -0.9); // esquina: la boca (z=-0,25) queda 0,35 m DELANTE del muro (z -0,6…-1,2) y desplazada lateralmente; la caja cubre el pasillo lateral del viejo tramo de convergencia (x 0,10-0,22) pero no el eje de la mirada (x=0)
    const target = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.5, 0.5), new THREE.MeshBasicMaterial());
    target.position.set(0, 0, -10); // blanco en la línea de la mirada, más allá de la esquina
    const gun = new Gun(camera, scene, asm as never, [wall, target], { dummies: () => [], onHit: vi.fn(), onShot: () => {}, shake: () => {} } as never);
    const g = gun as unknown as Record<string, unknown>;
    g.item = { uid: 1, ammo: 12, spec: suncoreSpec } as Item;
    g.fx = new EffectRunner<never, THREE.Vector3>(suncoreSpec);
    g.sfx = () => {}; g.hitSound = () => {}; g.ejectCasing = () => {}; g.tracer = () => {}; g.impactFx = () => {};
    g.spread = () => 0;
    const explode = vi.fn(); g.explode = explode;
    (gun.anim as unknown as { shot: () => void }).shot = () => {};
    (gun as unknown as { holder: THREE.Group }).holder.position.copy(POSE);
    scene.add(wall, target);
    scene.updateMatrixWorld(true);
    settings.reduceFlash = true;
    (gun as unknown as { fire(moving: number): void }).fire(0);
    const orbs = g.orbShots as { core: THREE.Mesh }[];
    expect(orbs.length).toBe(1);
    const update = (gun as unknown as { updateOrbs(dt: number): void }).updateOrbs.bind(gun);
    for (let k = 0; k < 5; k++) update(1 / 60); // 0,083 s: ~2,8 m; ya pasó la esquina (muro en z −0,6…−1,2)
    expect(orbs.length).toBe(1); // no estalló en el muro: prev/next van sobre la línea x=0, fuera de la caja, hasta el impacto z≈-9,75 (antes la convergencia desde la boca cruzaba la caja en el primer frame)
    expect(orbs[0].core.position.z).toBeLessThan(-2); // siguió de largo
    for (let k = 5; k < 30; k++) update(1 / 60); // hasta el blanco en z −9,75
    expect(explode).toHaveBeenCalledTimes(1);
    const at = explode.mock.calls[0][0] as THREE.Vector3;
    expect(at.z).toBeCloseTo(-9.75, 1); // estalló en el blanco, no en el muro (antes: z ≈ −0,6)
    expect(Math.abs(at.x)).toBeLessThan(0.01); // sobre la línea de la mirada
    expect((g.orbShots as unknown[]).length).toBe(0);
  });
});