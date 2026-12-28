// Limpieza de granadas al cambiar de zona (bloque D): GrenadeFx.clear() debe retirar TODO lo vivo (en vuelo,
// atracción de singularidad, ondas, estasis, núcleos, humo, señuelos, fuego, tinta y el pinzado de cadáveres),
// y main.ts debe llamarla donde hoy limpia gadgets/remote y en los caminos equivalentes sin pantalla de carga.
// Comportamiento con el montaje de explosion_los.test.ts; llamadas verificadas con el patrón hud-tension.
import "./fakedom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { makeGrenade, type GrenadeSpec } from "../src/game/grenades";

vi.mock("../src/game/audio", () => ({
  soundManifest: { efectos: { explosion: ["explosion"], explosion_grave: ["grave"], humo: ["humo"] } },
  loadSamples: vi.fn(async () => []),
  sample: vi.fn((f: string | null | undefined) => (f ? { file: f } : null)),
  playSample: vi.fn(() => ({ g: {}, src: {} })),
  playSampleAt: vi.fn(() => null),
  fadeOut: vi.fn(),
  audio: vi.fn(() => ({ currentTime: 0 })),
  out: vi.fn(() => ({})),
}));
vi.mock("../src/game/grenademodel", () => ({
  grenadeObject: vi.fn(),
  loadGrenadeModel: vi.fn(async () => null),
  loadTimeGrenadeModel: vi.fn(async () => null),
}));
import { GrenadeFx } from "../src/game/grenadefx";
import type { Dummy } from "../src/game/dummies";

function foe(x: number, z: number) {
  const d = {
    alive: true, health: 100, layers: [{ max: 100 }], center: new THREE.Vector3(x, 1.1, z),
    aimCenter: new THREE.Vector3(x, 1.1, z), group: new THREE.Group(),
    kind: { scale: 1, boss: false }, slow: vi.fn(), push: vi.fn(), applyStatus: vi.fn(),
    suspend: vi.fn(), freeze: vi.fn(),
    helmeted: false, armored: false, mech: false,
  };
  return d as unknown as Dummy;
}

/** Vista de las colecciones privadas que clear() debe vaciar (el propio main.ts no las ve: solo el estado interno). */
function interno(fx: GrenadeFx) {
  return fx as unknown as {
    flying: { mesh: THREE.Object3D }[]; pulls: unknown[]; shocks: { mesh: THREE.Object3D }[];
    fields: { dome: THREE.Object3D; ring: THREE.Object3D; motes: THREE.Object3D }[];
    smokes: { mesh: THREE.Mesh }[]; sirens: { ring: THREE.Mesh }[];
    fires: { disc: THREE.Mesh; rim: THREE.Mesh; embers: THREE.Points }[];
    inks: { obj: THREE.Object3D }[]; nucleos: { m: THREE.Mesh }[];
    deadHold: Map<unknown, number>; clear(): void;
  };
}

describe("GrenadeFx.clear(): no queda nada vivo de granadas", () => {
  it("retira vuelo, pulls, shocks, estasis, núcleos, humo, señuelos, fuego (varios), tinta y deadHold", () => {
    const scene = new THREE.Scene(), onHit = vi.fn(), mark = vi.fn();
    const vivo = foe(2, 2);
    const fx = new GrenadeFx(scene, {
      dummies: () => [vivo], onHit, mark, listener: () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }),
    });
    const nx = interno(fx);
    const boom = (kind: GrenadeSpec["kind"], at: THREE.Vector3) =>
      (fx as unknown as { detonate(g: GrenadeSpec, at: THREE.Vector3): void }).detonate(makeGrenade(1, kind, "comun"), at);
    const cero = new THREE.Vector3(0, 1.1, 0);
    boom("smoke", cero); // humera
    boom("siren", cero); // señuelo
    boom("incendiary", cero); // charco de fuego 1
    boom("incendiary", new THREE.Vector3(6, 1.1, 0)); // charco de fuego 2 (el bucle viejo se saltaba el segundo)
    boom("ink", cero); // tinta sobre el enemigo
    boom("time", cero); // onda + cúpula de estasis
    boom("singularity", cero); // atracción pendiente
    boom("cluster", cero); // 4 bombetas en vuelo + núcleo
    nx.deadHold.set(vivo, 1.2); // cadáver pinzado por la estasis
    // (todo se pobló: si alguno vale 0, el montaje dejó de reflejar el flujo real)
    expect(nx.flying.length).toBe(4); expect(nx.pulls.length).toBe(1); expect(nx.shocks.length).toBe(1);
    expect(nx.fields.length).toBe(1); expect(nx.nucleos.length).toBe(4); // (2 incendiarias + tinta + racimo: todas estallan) expect(nx.smokes.length).toBe(1);
    expect(nx.sirens.length).toBe(1); expect(nx.fires.length).toBe(2); expect(nx.inks.length).toBe(1);
    const propias = [
      ...nx.flying.map((f) => f.mesh), ...nx.shocks.map((s) => s.mesh),
      ...nx.fields.flatMap((f) => [f.dome, f.ring, f.motes]), ...nx.smokes.map((s) => s.mesh),
      ...nx.sirens.map((s) => s.ring), ...nx.fires.flatMap((f) => [f.disc, f.rim, f.embers]),
      ...nx.nucleos.map((n) => n.m),
    ];
    const marcas = nx.inks.map((m) => m.obj); // (la tinta cuelga del cuerpo del enemigo, no de la escena)
    for (const o of propias) expect(o.parent).toBe(scene);
    for (const m of marcas) expect(m.parent).toBe(vivo.group);

    nx.clear();

    expect(nx.flying).toHaveLength(0); expect(nx.pulls).toHaveLength(0); expect(nx.shocks).toHaveLength(0);
    expect(nx.fields).toHaveLength(0); expect(nx.nucleos).toHaveLength(0); expect(nx.smokes).toHaveLength(0);
    expect(nx.sirens).toHaveLength(0); expect(nx.fires).toHaveLength(0); expect(nx.inks).toHaveLength(0);
    expect(nx.deadHold.size).toBe(0);
    expect(fx.stasisZones()).toHaveLength(0); // (la física deja de sostener cadáveres de la zona anterior)
    for (const o of [...propias, ...marcas]) expect(o.parent).toBeNull(); // (fuera de la escena: nada viaja a la zona nueva)
  });
});

describe("la limpieza se llama donde toca (fuente, patrón hud-tension)", () => {
  const ROOT = fileURLToPath(new URL("..", import.meta.url));
  const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
  const gsrc = readFileSync(join(ROOT, "src/game/grenadefx.ts"), "utf8");

  it("el punto de gadgets/remote al entrar en carga retira también las granadas", () => {
    expect(main).toContain("if (!wasLoading) { gadgets.clear(); remote.clear(); nades.clear(); energia.clear(); magneto.clear(); }");
  });
  it("returnHub, apply (reset de partida), loadFailure y leaveSurvival también llaman a nades.clear()", () => {
    for (const name of ["returnHub", "apply", "loadFailure", "leaveSurvival"] as const) {
      const fn = main.match(new RegExp(`function ${name}\\([\\s\\S]*?\\n  \\}`));
      expect(fn, name).not.toBeNull();
      expect(fn![0]).toContain("nades.clear()");
    }
  });
  it("leaveSurvival también retira gadgets y remote (sale sin pantalla de carga: muerte y toHub)", () => {
    const fn = main.match(/function leaveSurvival\(\) \{[\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    expect(fn[0]).toContain("gadgets.clear()");
    expect(fn[0]).toContain("remote.clear()");
  });
  it("clear() de grenadefx cubre todo lo que persiste (vuelo, pulls, shocks, estasis, núcleos y deadHold)", () => {
    const fn = gsrc.match(/clear\(\) \{[\s\S]*?\n  \}/);
    expect(fn).not.toBeNull();
    if (!fn) return;
    for (const clave of ["flying", "pulls", "shocks", "fields", "nucleos", "deadHold", "smokes", "sirens", "fires", "inks"])
      expect(fn[0]).toContain(clave);
  });
});