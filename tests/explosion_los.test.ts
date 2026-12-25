// Daño de explosión y cadena con línea de visión: una pared entre el centro y la víctima la deja sin daño
// (mismo patrón que la granada de tiempo: `segmentBlocked(at, d.center)`).
import "./fakedom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { setBlockers } from "../src/game/projblock";
import { makeGrenade } from "../src/game/grenades";
import type { Dummy } from "../src/game/dummies";

vi.mock("../src/game/audio", () => ({
  soundManifest: { efectos: { explosion: ["explosion"], explosion_grave: ["grave"] } },
  loadSamples: vi.fn(async () => []),
  sample: vi.fn((f: string | null | undefined) => (f ? { file: f } : null)),
  playSample: vi.fn(() => ({ g: {}, src: {} })),
  playSampleAt: vi.fn(() => null),
  audio: vi.fn(() => ({ currentTime: 0 })),
  out: vi.fn(() => ({})),
}));
vi.mock("../src/game/grenademodel", () => ({
  grenadeObject: vi.fn(),
  loadGrenadeModel: vi.fn(async () => null),
  loadTimeGrenadeModel: vi.fn(async () => null),
}));
import { GrenadeFx } from "../src/game/grenadefx";
import { Gun } from "../src/game/gun";

function foe(x: number, z: number, y = 0) {
  const d = {
    alive: true, health: 100, layers: [{ max: 100 }], center: new THREE.Vector3(x, y + 1.1, z),
    aimCenter: new THREE.Vector3(x, y + 1.1, z), group: { position: new THREE.Vector3(x, y, z) },
    kind: { scale: 1, boss: false }, slow: vi.fn(), push: vi.fn(), applyStatus: vi.fn(),
    helmeted: false, armored: false, mech: false,
  };
  return { d, as: d as unknown as Dummy };
}

/** Pared entre el origen (0,1.1,0) y los enemigos con z ≈ 3. */
const WALL = [new THREE.Box3(new THREE.Vector3(-1, 0, 1), new THREE.Vector3(1, 3, 2))];
afterEach(() => setBlockers([]));

describe("explosión con línea de visión (pared entre centro y víctima)", () => {
  it("GrenadeFx.explode: la granada normal no daña tras la pared y sí al descubierto", () => {
    setBlockers(WALL);
    const hidden = foe(0, 3), open = foe(0, -1), scene = new THREE.Scene(), onHit = vi.fn();
    const fx = new GrenadeFx(scene, {
      dummies: () => [hidden.as, open.as], onHit, listener: () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }),
    }) as unknown as { detonate(g: unknown, at: THREE.Vector3): void };
    fx.detonate(makeGrenade(1, "frag", "comun"), new THREE.Vector3(0, 1.1, 0));
    const hit = onHit.mock.calls.map((c) => c[0]);
    expect(hit).toContain(open.as);
    expect(hit).not.toContain(hidden.as);
  });

  it("GrenadeFx.chainShock: el rayo no salta a quien está tras la pared", () => {
    setBlockers(WALL);
    const hidden = foe(0, 3), open = foe(0, -1), scene = new THREE.Scene(), onHit = vi.fn();
    const fx = new GrenadeFx(scene, {
      dummies: () => [hidden.as, open.as], onHit, listener: () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }),
    }) as unknown as { detonate(g: unknown, at: THREE.Vector3): void };
    fx.detonate(makeGrenade(1, "shockchain", "comun"), new THREE.Vector3(0, 1.1, 0));
    const elec = onHit.mock.calls.filter((c) => c[3] === "electrico").map((c) => c[0]);
    expect(elec).toContain(open.as);
    expect(elec).not.toContain(hidden.as);
  });

  it("Gun.explode y Gun.chain: tampoco cruzan la pared", () => {
    setBlockers(WALL);
    const hidden = foe(0, 3), open = foe(0, -1), open2 = foe(0, -2), onHit = vi.fn();
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100);
    scene.add(camera);
    const gun = new Gun(camera, scene, { assemble: async () => null } as never, [], {
      dummies: () => [hidden.as, open.as, open2.as], onHit, onShot: () => {},
    } as never);
    const at = new THREE.Vector3(0, 1.1, 0);
    gun.explode(at, 100, "explosive", undefined, 0xffb060, false, 5);
    let hit = onHit.mock.calls.map((c) => c[0]);
    expect(hit).toContain(open.as); expect(hit).toContain(open2.as); expect(hit).not.toContain(hidden.as);
    onHit.mockClear();
    (gun as unknown as { chain(from: Dummy, dmg: number, jumps: number): void }).chain(open.as, 20, 3);
    hit = onHit.mock.calls.map((c) => c[0]);
    expect(hit).toContain(open2.as); expect(hit).not.toContain(hidden.as);
    expect(open2.d.applyStatus).toHaveBeenCalled();
  });

  it("cadena de 2 saltos: si el salto 2 cruza la pared se corta ahí (no daña al tercero)", () => {
    setBlockers(WALL);
    // Origen A ve a B (salto 1) y a C (salto 2, por el lado despejado); la pared está solo entre B y C.
    const A = foe(3.5, 0), B = foe(0, 3), C = foe(0, -3.5);
    const scene = new THREE.Scene(), onHit = vi.fn();
    const fx = new GrenadeFx(scene, {
      dummies: () => [B.as, C.as], onHit, listener: () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }),
    }) as unknown as { detonate(g: unknown, at: THREE.Vector3): void };
    const g = makeGrenade(1, "shockchain", "comun");
    fx.detonate(g, A.as.center);
    const chainDmg = g.damage * 0.4;
    const chainHits = (d: Dummy) => onHit.mock.calls.filter((c) => c[0] === d && c[3] === "electrico" && Math.abs(c[2] - chainDmg) < 1e-6);
    expect(chainHits(B.as)).toHaveLength(1);
    expect(chainHits(C.as)).toHaveLength(0);

    const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100); scene.add(camera);
    const gun = new Gun(camera, scene, { assemble: async () => null } as never, [], {
      dummies: () => [B.as, C.as], onHit, onShot: () => {},
    } as never);
    onHit.mockClear();
    (gun as unknown as { chain(from: Dummy, dmg: number, jumps: number, range?: number): void }).chain(A.as, 20, 3, 10);
    const hit = onHit.mock.calls.map((c) => c[0]);
    expect(hit).toContain(B.as); expect(hit).not.toContain(C.as);
  });
});
