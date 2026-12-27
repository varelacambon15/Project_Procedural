// Tarea 7 (cierre): llamadas de audio que faltaban por conectar (humera y preparación de puñetazos) y calibración de
// los pasos de recarga por clase (escopeta con cargador y revólver de portilla). Mockea `audio.ts` como `radio.test.ts`.
import "./fakedom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import * as THREE from "three";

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
    audio: vi.fn(() => ({ currentTime: 0 })),
    out: vi.fn(() => ({})),
    fadeOut: vi.fn(),
    lootChime: vi.fn(), uiSound: vi.fn(), armorCue: vi.fn(), startMusic: vi.fn(), onMusicToggle: vi.fn(), setMusicOn: vi.fn(), startAmbience: vi.fn(), stopAmbience: vi.fn(),
  };
});
vi.mock("../src/game/grenademodel", () => ({
  grenadeObject: vi.fn(),
  loadGrenadeModel: vi.fn(async () => null),
  loadTimeGrenadeModel: vi.fn(async () => null),
}));

import { playSample, sample, soundManifest } from "../src/game/audio";
import { makeGrenade } from "../src/game/grenades";
import { GrenadeFx } from "../src/game/grenadefx";
import { Gun, type Control } from "../src/game/gun";
import type { Item } from "../src/game/inventory";

const manifest = JSON.parse(readFileSync(new URL("../assets/sonidos/manifest.json", import.meta.url), "utf8")) as {
  efectos: Record<string, string[]>;
  tipos: Record<string, { recarga: { id: string; pasos: { evento: string; archivo: string; en: number }[] }[] }>;
};
const playMock = vi.mocked(playSample);
const sampleMock = vi.mocked(sample);
const DT = 1 / 60;

/** Archivos del pack que se han reproducido (el mock de `sample` devuelve `{ file }`). */
function playedFiles(): string[] {
  return playMock.mock.calls.map(([buf]) => (buf as unknown as { file?: string } | null)?.file).filter((f): f is string => !!f);
}

beforeEach(() => {
  vi.clearAllMocks();
  sampleMock.mockImplementation((f) => (f ? ({ file: f } as unknown as AudioBuffer) : null));
  playMock.mockReturnValue({ g: {}, src: {} } as never);
});

describe("humera con las muestras propias del pack", () => {
  function smokeFx() {
    const scene = new THREE.Scene();
    const fx = new GrenadeFx(scene, {
      dummies: () => [], onHit: () => {}, listener: () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }),
    });
    return fx as unknown as { detonate(g: unknown, at: THREE.Vector3): void };
  }

  it("al estallar reproduce una muestra de `efectos.humo`", () => {
    const fx = smokeFx();
    playMock.mockClear();
    fx.detonate(makeGrenade(1, "smoke", "comun"), new THREE.Vector3(0, 0, 0));
    const files = playedFiles();
    expect(files).toHaveLength(1);
    expect(manifest.efectos.humo).toContain(files[0]);
  });

  it("si faltan las de humo cae a la explosión de siempre", () => {
    const sm = soundManifest as { efectos: Record<string, string[]> };
    const saved = sm.efectos.humo;
    sm.efectos.humo = [];
    try {
      playMock.mockClear();
      smokeFx().detonate(makeGrenade(1, "smoke", "comun"), new THREE.Vector3(0, 0, 0));
      const files = playedFiles();
      expect(files).toHaveLength(1);
      expect(manifest.efectos.explosion).toContain(files[0]);
    } finally { sm.efectos.humo = saved; }
  });
});

// ---------- Rig mínimo de Gun (mismo patrón que fistsgun) ----------

const pistolSpec = {
  seed: 1, type: "pistol", archetype: "pistol", fireMode: "semi", modeShift: null, burst: 1,
  layout: "body", parts: [], barrelLength: 0.12, muzzle: null, optic: null,
  rarity: { id: "comun", weight: 1, budget: 0, tiers: ["A"], accessories: [0, 0], color: "#fff" },
  paint: { id: "x", color: null }, level: 1,
  stats: { dano: 20, cadencia: 300, precision: 80, alcance: 30, manejo: 60, cargador: 12 },
  effects: [], name: "Test Pistol", statSeed: 1, bonus: {}, tweaks: {},
} as unknown as Item["spec"];

function specOf(type: string, extra: Partial<Item["spec"]> = {}): Item["spec"] {
  return { ...pistolSpec, type, archetype: type, name: `Test ${type}`, ...extra } as unknown as Item["spec"];
}

function rig(part?: { role: string; object: THREE.Object3D }) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, 16 / 9, 0.01, 100);
  scene.add(camera);
  camera.updateMatrixWorld(true);
  const hitboxes = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.2, 0.2), new THREE.MeshBasicMaterial());
  hitboxes.position.set(0, 0, -1.5); hitboxes.updateMatrixWorld(true);
  const dummy = {
    alive: true, health: 100, layers: [{ max: 100 }], center: new THREE.Vector3(0, 0, -1.5),
    hitboxes: [hitboxes], kind: { boss: false, shield: false }, push: () => {},
    // (E09: el puñetazo elige el sonido por blindaje con Dummy.impactSound; este muñeco falso va sin chaleco)
    impactSound: () => "body",
  };
  hitboxes.userData.dummy = dummy; hitboxes.userData.zone = "body";
  const asm = {
    assemble: async () => {
      const group = new THREE.Group();
      group.add(new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.03), new THREE.MeshBasicMaterial()));
      if (part) group.add(part.object);
      const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
      return {
        group, parts: part ? [part] : [], length: 0.2, height: 0.08, muzzle: v(0.12, 0.02, 0), sightY: 0.04, zoom: 1,
        handles: { grip: v(0, 0, 0), support: v(0.1, 0, 0), magwell: v(0.04, -0.03, 0), charge: v(0.06, 0.03, 0),
          anchors: {}, supportSegment: null, supportWrap: false, supportPiece: "handgun" },
        mounts: { optic: null, muzzle: null, device: null, light: null },
      };
    },
  };
  const gun = new Gun(camera, scene, asm as never, [], {
    dummies: () => [dummy as never],
    onHit: (_d, _z, _p, dmg) => dmg,
  });
  const ctrl = (fire = false, extra: Partial<Control> = {}): Control => ({
    fire, aim: false, moving: 0, sprinting: false, lookX: 0, lookY: 0, vy: 0, grounded: true, inspect: false, ...extra,
  });
  return { gun, ctrl };
}

function press(r: ReturnType<typeof rig>, extra: Partial<Control> = {}) {
  r.gun.update(DT, r.ctrl(true, extra));
  r.gun.update(DT, r.ctrl(false, extra));
}

async function gunWith(spec: Item["spec"], part?: { role: string; object: THREE.Object3D }) {
  const r = rig(part);
  const item: Item = { uid: 7, ammo: 0, spec };
  await r.gun.equip(item);
  (r.gun as unknown as { equipT: number }).equipT = 0; // (saltar el gesto de sacar el arma)
  return { gun: r.gun, item };
}

describe("puñetazos: preparación al empezar el golpe", () => {
  it("el gancho izquierdo abre con `punos_preparar`, resuelve con su gancho y el golpe en carne", () => {
    const r = rig();
    playMock.mockClear();
    press(r);
    const prep = playedFiles().filter((f) => manifest.efectos.punos_preparar.includes(f));
    expect(prep).toHaveLength(1);
    expect(playMock.mock.calls[0][1]).toBe(0.24); // ganancia del golpe normal
    for (let i = 0; i < 11; i++) r.gun.update(DT, r.ctrl(false));
    const files = playedFiles();
    expect(files.some((f) => manifest.efectos.punos_gancho_izq.includes(f))).toBe(true);
    expect(files.some((f) => manifest.efectos.punos_golpe_carne.includes(f))).toBe(true);
  });

  it("no repite la misma muestra de preparación en dos golpes seguidos y el remate suena más fuerte", () => {
    const r = rig();
    playMock.mockClear();
    press(r);
    for (let i = 0; i < 21; i++) r.gun.update(DT, r.ctrl(false));
    const first = playedFiles().find((f) => manifest.efectos.punos_preparar.includes(f))!;
    playMock.mockClear();
    press(r);
    const second = playedFiles().find((f) => manifest.efectos.punos_preparar.includes(f))!;
    expect(second).not.toBe(first);
    expect(manifest.efectos.punos_preparar).toContain(second);

    const heavy = rig();
    playMock.mockClear();
    press(heavy, { sprinting: true }); // al esprintar va directo al remate
    const prep = playMock.mock.calls.filter(([b]) => manifest.efectos.punos_preparar.includes((b as unknown as { file: string }).file));
    expect(prep).toHaveLength(1);
    expect(prep[0][1]).toBe(0.34);
  });
});

describe("recarga: pasos del pack alineados con la animación de cada clase", () => {
  it("escopeta con cargador: los pasos siguen las fases de la recarga de cargador, no las fracciones fijas", async () => {
    const mag = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.08, 0.03), new THREE.MeshBasicMaterial());
    const { gun } = await gunWith(specOf("shotgun", { fireMode: "pump", stats: { ...pistolSpec.stats, cargador: 8 } }), { role: "magazine", object: mag });
    (gun as unknown as { startReload(): void }).startReload();
    const steps = (gun as unknown as { reloadSnd: { pasos: { evento: string; en: number }[] } | null }).reloadSnd!.pasos;
    const phases: [string, number][] = [["tilt", 0.14], ["grab", 0.12], ["out", 0.14], ["pouch", 0.16], ["in", 0.2], ["rack", 0.14], ["settle", 0.1]];
    const at = (id: string, f: number) => { let acc = 0; for (const [p, w] of phases) { if (p === id) return acc + w * f; acc += w; } return NaN; };
    const byEvent = Object.fromEntries(steps.map((s) => [s.evento, s.en]));
    expect(byEvent.cargador_fuera).toBeCloseTo(at("out", 0.55), 6);
    expect(byEvent.cargador_dentro).toBeCloseTo(at("in", 0.85), 6);
    expect(byEvent.armar).toBeCloseTo(at("rack", 0.45), 6);
    expect(byEvent.cargador_fuera).not.toBeCloseTo(0.2, 3); // no la fracción fija del manifest
  });

  it("escopeta de usar y tirar: no tiene fases de recarga y recargarla no falla", async () => {
    const { gun } = await gunWith(specOf("shotgun", { fireMode: "pump", effects: [{ id: "throwaway", tier: "L" }], stats: { ...pistolSpec.stats, cargador: 8 } } as never));
    expect(() => (gun as unknown as { startReload(): void }).startReload()).not.toThrow();
    expect((gun as unknown as { reloadT: number }).reloadT).toBeGreaterThan(0);
  });

  it("revólver de portilla (acción simple): los pasos siguen las fases de la recarga `gate`, no las del tambor", async () => {
    const { gun } = await gunWith(specOf("revolver", { seed: 0, stats: { ...pistolSpec.stats, cargador: 6 } }));
    (gun as unknown as { actionOf: (s: unknown) => string }).actionOf = () => "revolver_simple";
    (gun as unknown as { startReload(): void }).startReload();
    const steps = (gun as unknown as { reloadSnd: { id: string; pasos: { evento: string; en: number }[] } | null }).reloadSnd!;
    expect(steps.id).toBe("python");
    const raw: [string, number][] = [["tilt", 0.5], ["gate", 0.35], ...Array.from({ length: 6 }, () => ["round", 1] as [string, number]), ["close", 0.35], ["settle", 0.45]];
    const tot = raw.reduce((a, [, w]) => a + w, 0), phs = raw.map(([id, w]) => [id, w / tot] as [string, number]);
    const at = (id: string, f: number, nth = 0) => { let acc = 0, seen = 0; for (const [p, w] of phs) { if (p === id) { if (seen === nth) return acc + w * f; seen++; } acc += w; } return NaN; };
    expect(steps.pasos.map((s) => s.evento)).toEqual(["abrir_tambor", "vaciar", "cargar", "girar", "cerrar_tambor"]);
    expect(steps.pasos[0].en).toBeCloseTo(at("gate", 0.2), 6);
    expect(steps.pasos[1].en).toBeCloseTo(at("gate", 0.9), 6);
    expect(steps.pasos[2].en).toBeCloseTo(at("round", 0.85, 3), 6);
    expect(steps.pasos[3].en).toBeCloseTo(at("round", 0.95, 5), 6);
    expect(steps.pasos[4].en).toBeCloseTo(at("close", 0.7), 6);
    expect(steps.pasos[4].en).toBeGreaterThan(at("close", 0)); // el cierre suena cuando ya se han cargado las balas
    for (let i = 1; i < steps.pasos.length; i++) expect(steps.pasos[i].en).toBeGreaterThanOrEqual(steps.pasos[i - 1].en);
  });

  it("revólver de doble acción: conserva el mapeo por fases del tambor", async () => {
    const { gun } = await gunWith(specOf("revolver", { seed: 0, stats: { ...pistolSpec.stats, cargador: 6 } }));
    (gun as unknown as { startReload(): void }).startReload();
    const steps = (gun as unknown as { reloadSnd: { id: string; pasos: { evento: string; en: number }[] } | null }).reloadSnd!;
    expect(steps.id).toBe("python");
    const phases: [string, number][] = [["tilt", 0.12], ["open", 0.12], ["eject", 0.14], ["load", 0.36], ["close", 0.12], ["settle", 0.14]];
    const at = (id: string, f: number) => { let acc = 0; for (const [p, w] of phases) { if (p === id) return acc + w * f; acc += w; } return NaN; };
    expect(steps.pasos.map((s) => s.evento)).toEqual(["abrir_tambor", "vaciar", "cargar", "girar", "cerrar_tambor"]);
    const en = Object.fromEntries(steps.pasos.map((s) => [s.evento, s.en]));
    expect(en.abrir_tambor).toBeCloseTo(at("open", 0.5), 6);
    expect(en.vaciar).toBeCloseTo(at("eject", 0.4), 6);
    expect(en.cargar).toBeCloseTo(at("load", 0.75), 6);
    expect(en.girar).toBeCloseTo(at("close", 0.1), 6);
    expect(en.cerrar_tambor).toBeCloseTo(at("close", 0.7), 6);
  });
});

describe("E17: rebote de bala (efectos `rebote` y `rebote de cargador`)", () => {
  it("al rebotar suena el rebote del pack (duro si sale de un mech), además del impacto en el segundo enemigo", async () => {
    const { gun } = await gunWith(specOf("rifle"));
    const first = { alive: true, health: 100, layers: [{ max: 100 }], center: new THREE.Vector3(0, 0, -3), mech: false, kind: { boss: false, shield: false }, push: () => {} };
    const second = { ...first, center: new THREE.Vector3(0.5, 0, -3) };
    const g = gun as unknown as { hooks: { dummies: () => unknown[] }; runFx(a: unknown[], moving: number): void };
    g.hooks.dummies = () => [first, second] as never[];
    const rebota = (mech: boolean) => { first.mech = mech; playMock.mockClear(); g.runFx([{ type: "bounce", from: first, at: first.center, dmg: 5 }], 0); return playedFiles(); };
    expect(manifest.efectos.rebote_medio).toContain(rebota(false)[0]);
    expect(manifest.efectos.rebote_duro).toContain(rebota(true)[0]);
    expect(playMock.mock.calls[0][1]).toBe(0.3);
  });
});
