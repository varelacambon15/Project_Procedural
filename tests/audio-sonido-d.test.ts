// Bloque D (sonido): impacto de bala una sola vez, clave del choque del coche RC con muestra real, reanudación del
// AudioContext en el primer gesto y nodos que se desconectan al terminar. Mockea `audio.ts` como sonidos_conexion.test.ts.
import "./fakedom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { existsSync, readFileSync } from "node:fs";
import * as THREE from "three";

const fakeCtx = {
  currentTime: 0,
  createGain: vi.fn(() => ({ connect: vi.fn(), disconnect: vi.fn(), gain: { value: 0 } })),
};

vi.mock("../src/game/audio", async () => {
  const { readFileSync: read } = await import("node:fs");
  const manifest = JSON.parse(read(new URL("../assets/sonidos/manifest.json", import.meta.url), "utf8"));
  return {
    soundManifest: manifest,
    initSounds: vi.fn(async () => manifest),
    loadSamples: vi.fn(async () => []),
    sample: vi.fn((f: string | null | undefined) => (f ? { file: f } : null)),
    playSample: vi.fn(() => ({ g: {}, src: {} })),
    playSampleAt: vi.fn(() => null),
    audio: vi.fn(() => fakeCtx),
    out: vi.fn(() => ({})),
    fadeOut: vi.fn(),
  };
});

import { playSample, sample, soundManifest } from "../src/game/audio";
import { Gun } from "../src/game/gun";
import type { Item } from "../src/game/inventory";

const manifest = JSON.parse(readFileSync(new URL("../assets/sonidos/manifest.json", import.meta.url), "utf8")) as {
  efectos: Record<string, string[]>;
};
const playMock = vi.mocked(playSample);
const sampleMock = vi.mocked(sample);

function playedFiles(): string[] {
  return playMock.mock.calls.map(([buf]) => (buf as unknown as { file?: string } | null)?.file).filter((f): f is string => !!f);
}

beforeEach(() => {
  vi.clearAllMocks();
  fakeCtx.currentTime = 0;
  sampleMock.mockImplementation((f) => (f ? ({ file: f } as unknown as AudioBuffer) : null));
  playMock.mockReturnValue({ g: {}, src: {} } as never);
});

const pistolSpec = {
  seed: 1, type: "pistol", archetype: "pistol", fireMode: "semi", modeShift: null, burst: 1,
  layout: "body", parts: [], barrelLength: 0.12, muzzle: null, optic: null,
  rarity: { id: "comun", weight: 1, budget: 0, tiers: ["A"], accessories: [0, 0], color: "#fff" },
  paint: { id: "x", color: null }, level: 1,
  stats: { dano: 20, cadencia: 300, precision: 80, alcance: 30, manejo: 60, cargador: 12 },
  effects: [], name: "Test Pistol", statSeed: 1, bonus: {}, tweaks: {},
} as unknown as Item["spec"];

function gunRig() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100);
  scene.add(camera);
  camera.updateMatrixWorld(true);
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const asm = {
    assemble: async () => ({
      group: new THREE.Group(), parts: [], length: 0.2, height: 0.08, muzzle: v(0.12, 0.02, 0), sightY: 0.04, zoom: 1,
      handles: { grip: v(0, 0, 0), support: v(0.1, 0, 0), magwell: v(0.04, -0.03, 0), charge: v(0.06, 0.03, 0), anchors: {}, supportSegment: null, supportWrap: false, supportPiece: "handgun" },
      mounts: { optic: null, muzzle: null, device: null, light: null },
    }),
  };
  const gun = new Gun(camera, scene, asm as never, [], { dummies: () => [], onHit: () => {} });
  return gun;
}

function dummy(alive = true, extra: Record<string, unknown> = {}) {
  return { alive, health: 100, layers: [{ max: 100 }], helmeted: false, armored: false, mech: false, kind: { boss: false, shield: false }, center: new THREE.Vector3(), hitboxes: [], push: () => {}, ...extra };
}

function applyHit(gun: Gun, d: ReturnType<typeof dummy>, zone: string, sound = true) {
  (gun as unknown as { applyHit(d: unknown, z: string, p: THREE.Vector3, dmg: number, e: null, c: boolean, s: boolean): void })
    .applyHit(d, zone, new THREE.Vector3(0, 0, -1), 10, null, false, sound);
}

describe("Bloque D: impacto de bala suena una sola vez", () => {
  it("cuerpo, cabeza, casco y blindaje: una muestra del pack por impacto (no dos)", async () => {
    const gun = gunRig();
    await gun.equip({ uid: 1, ammo: 0, spec: pistolSpec } as Item);
    for (const [zone, extra, key] of [
      ["body", {}, "bala_carne"],
      ["head", {}, "bala_carne"],
      ["head", { helmeted: true }, "bala_metal"],
      ["body", { armored: true }, "bala_metal"],
    ] as [string, Record<string, unknown>, string][]) {
      playMock.mockClear();
      applyHit(gun, dummy(true, extra), zone);
      const files = playedFiles().filter((f) => manifest.efectos.bala_carne.includes(f) || manifest.efectos.bala_metal.includes(f));
      expect(files, `${zone} ${JSON.stringify(extra)}`).toHaveLength(1);
      expect(manifest.efectos[key]).toContain(files[0]);
    }
  });

  it("baja: el golpe mortal suena una sola vez", async () => {
    const gun = gunRig();
    await gun.equip({ uid: 2, ammo: 0, spec: pistolSpec } as Item);
    playMock.mockClear();
    const dying = dummy(true);
    // (onHit real marca alive=false en el golpe mortal; aquí lo simulamos dentro del hook)
    (gun as unknown as { hooks: { onHit: () => void } }).hooks.onHit = () => { dying.alive = false; };
    applyHit(gun, dying, "body");
    const files = playedFiles().filter((f) => manifest.efectos.bala_carne.includes(f) || manifest.efectos.bala_metal.includes(f));
    expect(files).toHaveLength(1);
    expect(manifest.efectos.bala_carne).toContain(files[0]);
  });

  it("sound=false (explosión, cadena, rebote): no añade muestra de impacto de bala", async () => {
    const gun = gunRig();
    await gun.equip({ uid: 4, ammo: 0, spec: pistolSpec } as Item);
    playMock.mockClear();
    applyHit(gun, dummy(true), "body", false);
    expect(playedFiles().filter((f) => manifest.efectos.bala_carne.includes(f) || manifest.efectos.bala_metal.includes(f))).toHaveLength(0);
  });
});

describe("Bloque D: el nodo de ganancia de sfx", () => {
  it("en las rutas con muestra (seco, explosión) no crea un nodo colgante", async () => {
    const gun = gunRig();
    await gun.equip({ uid: 5, ammo: 0, spec: pistolSpec } as Item);
    fakeCtx.createGain.mockClear();
    (gun as unknown as { sfx(k: string, t?: string): void }).sfx("empty", "pistol");
    (gun as unknown as { sfx(k: string): void }).sfx("boom");
    expect(fakeCtx.createGain).not.toHaveBeenCalled();
  });

  it("fuente: la ganancia de la rama sintetizada se desconecta al acabar la fuente", () => {
    const src = readFileSync(new URL("../src/game/gun.ts", import.meta.url), "utf8");
    const entreMuestras = src.slice(src.indexOf('if (kind === "shot" && type)'), src.indexOf('if (kind === "shot" || kind === "boom")'));
    expect(entreMuestras).not.toContain("createGain"); // (crear el nodo antes de las muestras lo dejaba colgando)
    expect(src).toMatch(/src\.onended = \(\) => g\.disconnect\(\); \/\/ \(fxsound\.ts: la ganancia del golpe/);
  });
});

describe("Bloque D: choque del coche RC con muestra real", () => {
  const main = readFileSync(new URL("../src/game/main.ts", import.meta.url), "utf8");
  const remote = readFileSync(new URL("../src/game/remote.ts", import.meta.url), "utf8");
  it("la cadena remote bump → main playKey → manifest acaba en un choque que existe en disco", () => {
    expect(remote).toContain('this.h.sound("bump"');
    expect(main).toMatch(/k === "bump"\) playKey\("rebote_duro", 0\.3, 1\.2\)/);
    expect(manifest.efectos.rebote_duro?.length).toBeGreaterThan(0);
    for (const f of manifest.efectos.rebote_duro) expect(existsSync(new URL(`../assets/sonidos/${f}`, import.meta.url)), f).toBe(true);
  });
  it("toda clave literal de playKey en main.ts tiene muestras en efectos (nada mudo)", () => {
    const keys = [...main.matchAll(/playKey\("([^"]+)"/g)].map((m) => m[1]);
    expect(keys).toContain("rebote_duro");
    for (const k of keys) expect(manifest.efectos[k]?.length, k).toBeGreaterThan(0);
  });
});
