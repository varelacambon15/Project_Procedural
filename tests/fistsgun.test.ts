// Integración de los puños en Gun (sin navegador): combo de tres golpes, ventana de encadenado, remate al esprintar,
// vaivén de los brazos al andar, escudo del guardián y que un arma equipada siga disparando sin mezclarse con los puños.
import "./fakedom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Gun, type Control } from "../src/game/gun";
import type { Item } from "../src/game/inventory";

const DT = 1 / 60;
type Hit = { zone: string; dmg: number; crit: boolean; melee?: boolean };

function rig(zone = "body") {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100);
  scene.add(camera);
  camera.updateMatrixWorld(true);
  const hits: Hit[] = [];
  const pushes: number[] = [];
  const shots: (boolean | undefined)[] = [];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.2), new THREE.MeshBasicMaterial());
  mesh.position.set(0, 0, -1.5);
  mesh.updateMatrixWorld(true);
  const dummy = {
    alive: true, health: 100, layers: [{ max: 100 }], center: new THREE.Vector3(0, 0, -1.5),
    hitboxes: [mesh], kind: { boss: false, shield: false },
    push: (_dir: unknown, force: number) => { pushes.push(force); },
    impactSound: () => "body", // (E09: sonido del puñetazo por blindaje; este muñeco falso va sin chaleco)
  };
  mesh.userData.dummy = dummy; mesh.userData.zone = zone;
  // Modelo mínimo del arma (una caja) para probar la ruta del arma sin cargar GLB.
  const asm = {
    assemble: async () => {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.03), new THREE.MeshBasicMaterial()));
      const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
      return {
        group, parts: [], length: 0.2, height: 0.08, muzzle: v(0.12, 0.02, 0), sightY: 0.04, zoom: 1,
        handles: { grip: v(0, 0, 0), support: v(0.1, 0, 0), magwell: v(0.04, -0.03, 0), charge: v(0.06, 0.03, 0),
          anchors: {}, supportSegment: null, supportWrap: false, supportPiece: "handgun" },
        mounts: { optic: null, muzzle: null, device: null, light: null },
      };
    },
  };
  const gun = new Gun(camera, scene, asm as never, [], {
    dummies: () => [dummy as never],
    onShot: (melee?: boolean) => { shots.push(melee); },
    onHit: (_d, z, _p, dmg, _e, crit, melee) => { hits.push({ zone: z, dmg, crit, melee }); return dmg; },
  });
  const ctrl = (fire = false, extra: Partial<Control> = {}): Control => ({
    fire, aim: false, moving: 0, sprinting: false, lookX: 0, lookY: 0, vy: 0, grounded: true, inspect: false, ...extra,
  });
  const state = gun as unknown as {
    walkT: number; fistRun: number; punchT: number; punchSide: number;
    fistCombo: { step: number; window: number };
  };
  return { gun, hits, pushes, shots, ctrl, state };
}

function frame(r: ReturnType<typeof rig>, fire = false, extra: Partial<Control> = {}) {
  r.gun.update(DT, r.ctrl(fire, extra));
}
function run(r: ReturnType<typeof rig>, frames: number, extra: Partial<Control> = {}) {
  for (let i = 0; i < frames; i++) frame(r, false, extra);
}
/** Pulsa y suelta el botón; el golpe empieza y se resuelve en los fotogramas siguientes. */
function press(r: ReturnType<typeof rig>, extra: Partial<Control> = {}) {
  frame(r, true, extra);
  frame(r, false, extra);
}
/** Espera a que termine un golpe normal (0,34 s) y a que pase su enfriamiento (0,36 s). */
function recover(r: ReturnType<typeof rig>, frames = 21) { run(r, frames); }

const pistolSpec = {
  seed: 1, type: "pistol", archetype: "pistol", fireMode: "semi", modeShift: null, burst: 1,
  layout: "body", parts: [], barrelLength: 0.12, muzzle: null, optic: null,
  rarity: { id: "comun", weight: 1, budget: 0, tiers: ["A"], accessories: [0, 0], color: "#fff" },
  paint: { id: "x", color: null }, level: 1,
  stats: { dano: 20, cadencia: 300, precision: 80, alcance: 30, manejo: 60, cargador: 12 },
  effects: [], name: "Test Pistol", statSeed: 1, bonus: {}, tweaks: {},
} as unknown as Item["spec"];

describe("puños en Gun: combo, movimiento y no regresión", () => {
  it("encadena izquierda, derecha y remate con daño y empuje crecientes", () => {
    const r = rig();
    press(r); expect(r.state.punchSide).toBe(-1); recover(r);
    press(r); expect(r.state.punchSide).toBe(1); recover(r);
    press(r); expect(r.state.punchSide).toBe(-1); run(r, 11);
    expect(r.hits.map((h) => h.dmg)).toEqual([20, 20, 32]);
    expect(r.hits.every((h) => h.melee && !h.crit && h.zone === "body")).toBe(true);
    expect(r.pushes).toEqual([0.5, 0.5, 1.4]);
    expect(r.shots).toEqual([true, true, true]);
  });

  it("si la ventana de 0,5 s se agota, el siguiente golpe vuelve al primero (no sale remate)", () => {
    const r = rig();
    press(r); recover(r);
    press(r); recover(r);
    run(r, 40); // 0,67 s sin golpear: la ventana se cierra y el combo se reinicia
    press(r); recover(r);
    press(r); run(r, 11);
    expect(r.hits.map((h) => h.dmg)).toEqual([20, 20, 20, 20]);
    expect(r.pushes).toEqual([0.5, 0.5, 0.5, 0.5]);
  });

  it("al esprintar el primer golpe va directo al remate", () => {
    const r = rig();
    press(r, { sprinting: true }); run(r, 11, { sprinting: true });
    expect(r.hits.map((h) => h.dmg)).toEqual([32]);
    expect(r.pushes).toEqual([1.4]);
  });

  it("el escudo del guardián no recibe crítico y la cabeza sí (el 1,25× se mantiene)", () => {
    const escudo = rig("shield");
    press(escudo); recover(escudo);
    expect(escudo.hits).toEqual([{ zone: "shield", dmg: 20, crit: false, melee: true }]);
    expect(escudo.pushes).toEqual([0.5]);
    const cabeza = rig("head");
    press(cabeza); recover(cabeza);
    expect(cabeza.hits).toEqual([{ zone: "head", dmg: 25, crit: true, melee: true }]);
  });

  it("los brazos acompañan al andar y descansan quietos", () => {
    const r = rig();
    run(r, 40);
    expect(r.state.walkT).toBe(0);
    expect(r.state.fistRun).toBe(0);
    run(r, 40, { moving: 0.7 });
    expect(r.state.walkT).toBeGreaterThan(0.5);
    expect(r.state.fistRun).toBeGreaterThan(0.2);
    run(r, 60);
    expect(r.state.walkT).toBeLessThan(0.01);
  });

  it("un arma equipada dispara igual, reinicia el combo y no ejecuta puños", async () => {
    const r = rig();
    press(r); recover(r);
    press(r); recover(r);
    expect(r.state.fistCombo.step).toBe(2);
    const item: Item = { uid: 7, ammo: 12, spec: pistolSpec };
    await r.gun.equip(item);
    expect(r.state.fistCombo.step).toBe(0);
    expect(r.state.fistCombo.window).toBe(0);
    expect(r.state.punchT).toBe(0);
    run(r, 90); // saca el arma
    frame(r, true);
    frame(r, false);
    expect(r.hits.length).toBe(3);
    expect(r.hits[2]).toMatchObject({ zone: "body", dmg: 20, crit: false });
    expect(r.hits[2].melee ?? false).toBe(false);
    expect(r.shots.slice(0, 2)).toEqual([true, true]);
    expect(r.shots.length).toBe(3);
    expect(r.shots[2] ?? false).toBe(false);
    expect(r.pushes.length).toBe(2); // solo los dos puños anteriores empujaron
    expect(item.ammo).toBe(11);
  });
});

it("el golpe de empuñadura impacta una sola vez en el fotograma 12 y conserva la munición", async () => {
  const r = rig();
  const item: Item = { uid: 8, ammo: 12, spec: pistolSpec };
  await r.gun.equip(item);
  run(r, 90);
  frame(r, false, { kick: true });
  run(r, 10);
  expect(r.hits).toHaveLength(0);
  frame(r);
  expect(r.hits).toHaveLength(1);
  expect(r.hits[0].dmg).toBe(55);
  run(r, 30);
  expect(r.hits).toHaveLength(1);
  expect(item.ammo).toBe(12);
});

it("una carga antigua no modifica el arma equipada después", async () => {
  const { gun } = rig();
  const first: Item = { uid: 31, ammo: 12, spec: pistolSpec };
  const last: Item = { uid: 32, ammo: 11, spec: { ...pistolSpec, seed: 2 } };
  const assemble = gun.modelFor.bind(gun);
  const old = await assemble(first);
  old.ownSight = { kind: "visor", zoom: 4 };
  let release!: () => void;
  const wait = new Promise<void>(resolve => { release = resolve; });
  gun.modelFor = item => item === first ? wait.then(() => old) : assemble(item);
  const pending = gun.equip(first);
  await gun.equip(last);
  const active = { sight: gun.sight, zoom: gun.zoom };
  release();
  await pending;
  expect(gun.spec).toBe(last.spec);
  expect({ sight: gun.sight, zoom: gun.zoom }).toEqual(active);
});
