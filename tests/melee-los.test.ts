// Cuerpo a cuerpo del jugador con línea de visión: una pared entre la cámara y el enemigo corta el golpe y el imán
// (mismo patrón que la granada de tiempo y las explosiones: `segmentBlocked(eye, punto)`).
import "./fakedom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { setBlockers } from "../src/game/projblock";
import { Gun, type Control } from "../src/game/gun";

vi.mock("../src/game/audio", () => ({
  audio: vi.fn(() => ({ currentTime: 0 })),
  fadeOut: vi.fn(),
  loadSamples: vi.fn(async () => []),
  out: vi.fn(() => ({})),
  playSample: vi.fn(() => ({ g: {}, src: {} })),
  sample: vi.fn((f: string | null | undefined) => (f ? { file: f } : null)),
  soundManifest: { efectos: {} },
}));

const DT = 1 / 60;
/** Pared de lado a lado entre la cámara (0,0,0) y el muñeco (z = −1,5). */
const WALL = [new THREE.Box3(new THREE.Vector3(-1, -1, -1.3), new THREE.Vector3(1, 3, -0.7))];
afterEach(() => setBlockers([]));

function rig(z = -1.5) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100);
  scene.add(camera);
  camera.position.set(0, 0, 0); camera.updateMatrixWorld(true);
  const hits: { melee?: boolean }[] = [], lunges: number[] = [];
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.2), new THREE.MeshBasicMaterial());
  mesh.position.set(0, 0, z); mesh.updateMatrixWorld(true);
  const dummy = {
    alive: true, health: 100, layers: [{ max: 100 }], center: new THREE.Vector3(0, 0, z), hitboxes: [mesh],
    kind: { boss: false, shield: false }, push: () => {}, impactSound: () => "body",
  };
  mesh.userData.dummy = dummy; mesh.userData.zone = "body";
  const gun = new Gun(camera, scene, { assemble: async () => null } as never, [], {
    dummies: () => [dummy as never], onShot: () => {},
    onHit: (_d, _z, _p, dmg, _e, _crit, melee) => { hits.push({ dmg, melee }); return dmg; },
    lunge: (_dir, dist) => { lunges.push(dist); },
  } as never);
  const ctrl = (extra: Partial<Control> = {}): Control => ({
    fire: false, aim: false, moving: 0, sprinting: false, lookX: 0, lookY: 0, vy: 0, grounded: true, inspect: false, ...extra,
  });
  const frame = (extra: Partial<Control> = {}) => gun.update(DT, ctrl(extra)), run = (n: number, extra: Partial<Control> = {}) => { for (let i = 0; i < n; i++) frame(extra); };
  return { gun, hits, lunges, frame, run };
}

describe("cuerpo a cuerpo con línea de visión (pared entre cámara y enemigo)", () => {
  it("la patada no golpea a través de la pared y sí al descubierto", () => {
    const r = rig();
    setBlockers(WALL);
    r.frame({ kick: true }); r.frame(); r.run(14);
    expect(r.hits).toHaveLength(0);
    setBlockers([]);
    r.run(60); // enfriamiento de la patada (0,85 s)
    r.frame({ kick: true }); r.frame(); r.run(14);
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0].melee).toBe(true);
  });

  it("el puñetazo no pega ni el imán arrastra a través de la pared; sin pared, sí", () => {
    const r = rig();
    setBlockers(WALL);
    r.frame({ fire: true }); r.frame(); r.run(8);
    expect(r.lunges).toHaveLength(0); // (el imán no arrastra hacia un blanco tapado)
    expect(r.hits).toHaveLength(0);
    setBlockers([]);
    r.run(40); // enfriamiento del puño (0,36 s)
    r.frame({ fire: true }); r.frame(); r.run(8);
    expect(r.hits).toHaveLength(1);
    expect(r.hits[0].melee).toBe(true);
    expect(r.lunges).toHaveLength(1);
    expect(r.lunges[0]).toBeGreaterThan(0);
  });
});
