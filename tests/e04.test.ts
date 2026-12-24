// Encargo E04: pozo de gravedad sin daño, charco de fuego de la incendiaria, cable grueso del arpón y daño de apoyo
// de la torreta de supresión. Lógica pura de gadgets/granadas y, para lo visual, las clases de efectos sobre una
// escena vacía (sin render), como gadgetmodel.test.ts y sonidos_conexion.test.ts.
import { claseDe } from "../src/weapons/clase";
import "./fakedom";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GADGET_KINDS, GADGET_RARITIES, GRAVITY_WELL, gadgetEffect, makeGadget, refreshGadget, turretKillTime, type GadgetSpec } from "../src/game/gadgets";
import { GadgetFx, HARPOON_FX, ARC_RADIUS, arcPoints, type GadgetHooks } from "../src/game/gadgetfx";
import { BEAM_RADIUS } from "../src/game/combatfx";
import { fireZone, makeGrenade } from "../src/game/grenades";
import { KINDS, type Dummy } from "../src/game/dummies";
import { PELLETS, WeaponGenerator } from "../src/weapons/generator";
import type { Manifest } from "../src/weapons/types";

// GranadaFx arranca con la carga de sus sonidos y su modelo: aquí solo importan el charco y las llamadas de daño
// (mismo patrón de mocks que sonidos_conexion.test.ts, sin leer el manifiesto de sonidos).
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
import { SAVE_VERSION, parseSave } from "../src/game/save";

/** Enemigo falso: solo lo que gadgetfx toca (posición, centro, escala y las llamadas que recibe). */
function foe(x: number, z: number, y = 0) {
  const d = {
    alive: true,
    center: new THREE.Vector3(x, y + 1.1, z),
    aimCenter: new THREE.Vector3(x, y + 1.1, z),
    group: { position: new THREE.Vector3(x, y, z) },
    kind: { scale: 1 },
    slow: vi.fn(), push: vi.fn(),
  };
  return { d, as: d as unknown as Dummy };
}

function gadgetRig(foes: Dummy[]) {
  const scene = new THREE.Scene(), feet = new THREE.Vector3(0, 0, 0), onHit = vi.fn();
  const hooks: GadgetHooks = {
    enemies: () => foes, onHit, colliders: [], shootables: [],
    view: () => ({ eye: new THREE.Vector3(0, 1.5, 0), dir: new THREE.Vector3(0, 0, -1) }),
    feet: () => feet, lunge: () => undefined, launch: () => undefined, refill: () => undefined,
    boost: () => undefined, slowTime: () => undefined, moveDir: () => null, teleport: () => undefined,
    sound: () => undefined, heal: () => undefined,
  };
  return { scene, onHit, fx: new GadgetFx(scene, hooks) };
}

describe("E04 · pozo de gravedad: control sin daño", () => {
  it("no tiene daño en ninguna rareza y su efecto es atraer y ralentizar", () => {
    expect(GADGET_KINDS.gravity.power).toBe(0);
    for (const r of GADGET_RARITIES) expect(makeGadget(7, "gravity", r).power).toBe(0);
    expect(GRAVITY_WELL.slow).toBe(0.5);
    expect(gadgetEffect("gravity")).toEqual({ type: "gravity", slow: 0.5 });
  });

  it("arrastra al centro y deja a media velocidad a los del radio, y al acabar no estalla", () => {
    const near = foe(-2, -9), far = foe(0, 0);
    const rig = gadgetRig([near.as, far.as]);
    const g: GadgetSpec = makeGadget(1, "gravity", "comun");
    expect(rig.fx.use(g)).toBe(true);
    for (let i = 0; i < 60; i++) rig.fx.update(1 / 60);
    // (el pozo se coloca 9 m por delante: el cercano se acerca al centro y se queda a menos de 0,6 m — un paso de
    //  arrastre de más como mucho — y el lejano ni se entera)
    expect(near.d.group.position.x).toBeGreaterThan(-2); expect(near.d.group.position.x).toBeGreaterThanOrEqual(-0.6); expect(near.d.group.position.x).toBeLessThanOrEqual(-0.53);
    expect(near.d.slow).toHaveBeenLastCalledWith(0.3, 0.5);
    expect(far.d.slow).not.toHaveBeenCalled();
    rig.fx.update(10);
    expect(rig.onHit).not.toHaveBeenCalled();
    expect(rig.scene.children).toHaveLength(0);
  });
});

/** GranadaFx sobre una escena vacía; `detonate` es privado, se llama tal cual lo hace la mecha. */
function grenadeRig(foes: Dummy[]) {
  const scene = new THREE.Scene(), onHit = vi.fn();
  const fx = new GrenadeFx(scene, {
    dummies: () => foes, onHit, listener: () => ({ pos: new THREE.Vector3(), quat: new THREE.Quaternion() }),
  }) as unknown as { detonate(g: unknown, at: THREE.Vector3): void; update(dt: number): void; clear(): void };
  return { scene, onHit, fx };
}

describe("E04 · incendiaria: charco de fuego", () => {
  it("deja una zona de 2,5 m y 4 s con daño moderado, que sube con la rareza; las demás granadas no dejan nada", () => {
    const comun = makeGrenade(1, "incendiary", "comun"), legendaria = makeGrenade(1, "incendiary", "legendaria");
    const z = fireZone(comun)!;
    expect(z.radius).toBe(2.5); expect(z.seconds).toBe(4); expect(z.tick).toBe(0.5);
    expect(z.dps).toBeGreaterThan(20); expect(z.dps).toBeLessThan(30);
    expect(fireZone(legendaria)!.dps).toBeGreaterThan(z.dps);
    expect(fireZone(makeGrenade(1, "frag", "comun"))).toBeNull();
  });

  it("mientras dura quema con el estado fuego a los que pisan el charco (no a los de fuera ni a los que vuelan) y se retira al apagarse", () => {
    const inside = foe(1, 0), edge = foe(0, 2.7), outside = foe(0, 4), flying = foe(0, 0, 3.5);
    const rig = grenadeRig([inside.as, edge.as, outside.as, flying.as]);
    const g = makeGrenade(1, "incendiary", "comun"), z = fireZone(g)!;
    rig.fx.detonate(g, new THREE.Vector3(0, 0.07, 0));
    // (el estallido alcanzó a los cuatro: disco, borde y brasas del charco se suman al destello)
    expect(rig.onHit).toHaveBeenCalledTimes(4);
    expect(rig.scene.children.length).toBeGreaterThanOrEqual(4);
    rig.onHit.mockClear();
    for (let i = 0; i < 8; i++) rig.fx.update(0.5); // 8 tick de 0,5 s = los 4 s de vida del charco
    for (const d of [inside.as, edge.as]) {
      const burns = rig.onHit.mock.calls.filter((c) => c[0] === d);
      expect(burns).toHaveLength(8);
      for (const c of burns) { expect(c[3]).toBe("fuego"); expect(c[2]).toBeCloseTo(z.dps * 0.5, 6); }
    }
    expect(rig.onHit.mock.calls.filter((c) => c[0] === outside.as || c[0] === flying.as)).toHaveLength(0);
    rig.fx.update(0.7);
    expect(rig.scene.children).toHaveLength(0);
    // Al cambiar de zona se retira aunque siga encendido
    rig.fx.detonate(g, new THREE.Vector3(0, 0.07, 0));
    expect(rig.scene.children.length).toBeGreaterThanOrEqual(3);
    rig.fx.clear();
    expect(rig.scene.children).toHaveLength(1); // (queda solo el destello del estallido, que se apaga solo a los 0,45 s)
    rig.fx.update(1);
    expect(rig.scene.children).toHaveLength(0);
  });
});

describe("E04 · arpón eléctrico: cable grueso, destello y arco en el impacto", () => {
  /** Azar con semilla: las mismas desviaciones en cada ejecución. */
  const seeded = (seed: number) => { let s = seed; return () => ((s = (s * 16807) % 2147483647) / 2147483647); };
  const tagged = (scene: THREE.Scene, fx: string) => scene.children.filter((o) => o.userData.fx === fx);

  it("un arco eléctrico va de un punto a otro y solo zigzaguea por el medio", () => {
    const a = new THREE.Vector3(0, 1, -5), b = new THREE.Vector3(0, 1, -3);
    const p = arcPoints(a, b, 0.3, seeded(7));
    expect(p).toHaveLength(7);
    expect(p[0].equals(a)).toBe(true); expect(p[6].equals(b)).toBe(true);
    for (const q of p.slice(1, 6)) { expect(q.z).toBeGreaterThan(-5); expect(q.z).toBeLessThan(-3); expect(Math.hypot(q.x, q.y - 1)).toBeLessThanOrEqual(0.3); }
    expect(Math.max(...p.slice(1, 6).map((q) => Math.hypot(q.x, q.y - 1)))).toBeGreaterThan(0.1);
    // Casi vertical tampoco se rompe, y entre dos puntos iguales no hay tramos
    for (const q of arcPoints(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.02, 4, 0), 0.3, seeded(9))) expect(Number.isFinite(q.x + q.y + q.z)).toBe(true);
    expect(arcPoints(a, a, 0.3)).toHaveLength(2);
  });

  it("al ensartar: cable 3 veces más grueso que un haz, destello y arcos en el impacto; todo se retira solo", () => {
    const target = foe(0, -5);
    const rig = gadgetRig([target.as]);
    expect(rig.fx.use(makeGadget(1, "harpoon", "comun"))).toBe(true);
    expect(rig.onHit).toHaveBeenCalledTimes(1);
    const cable = tagged(rig.scene, "cable");
    expect(cable).toHaveLength(1);
    expect(HARPOON_FX.width).toBe(3);
    expect((cable[0] as THREE.Mesh).scale.x).toBeCloseTo(BEAM_RADIUS * 3, 9);
    expect(tagged(rig.scene, "arc")).toHaveLength(HARPOON_FX.arcs * 6);
    for (const o of tagged(rig.scene, "arc")) expect((o as THREE.Mesh).scale.x).toBe(ARC_RADIUS);
    expect(rig.scene.children.some((o) => o.userData.r === HARPOON_FX.flash)).toBe(true);
    rig.fx.update(1);
    expect(rig.scene.children).toHaveLength(0);
  });

  it("si no ensarta a nadie el cable grueso sale igual, pero sin destello ni arcos", () => {
    const rig = gadgetRig([]);
    expect(rig.fx.use(makeGadget(1, "harpoon", "comun"))).toBe(true);
    expect(tagged(rig.scene, "cable")).toHaveLength(1);
    expect(tagged(rig.scene, "arc")).toHaveLength(0);
    expect(rig.scene.children.some((o) => o.userData.r)).toBe(false);
    expect(rig.onHit).not.toHaveBeenCalled();
  });
});

describe("E04 · torreta de supresión: daño de apoyo", () => {
  const gen = new WeaponGenerator(JSON.parse(readFileSync(new URL("../assets/weapons/manifest.json", import.meta.url), "utf8")) as Manifest);
  /** Segundos que tarda un arma en dejar fuera a un blanco de `hp` PV (sin recarga ni críticos): disparos menos uno, a su cadencia. */
  const ttk = (w: ReturnType<WeaponGenerator["generate"]>, hp: number) => (Math.ceil(hp / (w.stats.dano * (PELLETS[claseDe(w)] ?? 1))) - 1) * 60 / w.stats.cadencia;

  it("hace 10 por disparo en cualquier rareza y matar al enemigo estándar le cuesta ≥3× más que a un arma común de su nivel", () => {
    const hp = KINDS.basic.health, turret = turretKillTime(hp, GADGET_KINDS.suppress.power);
    expect(GADGET_KINDS.suppress.power).toBe(10);
    for (const r of GADGET_RARITIES) expect(makeGadget(5, "suppress", r).power).toBe(10);
    expect(turret).toBeCloseTo(6.38, 2); // 30 disparos
    expect(turretKillTime(hp, 18)).toBeCloseTo(3.52, 2); // (antes: 18 por disparo)
    // Peor caso medido el 19/12 sobre 2.600 armas comunes de niveles 9–11: 1,87 s (revólver)
    expect(turret).toBeGreaterThanOrEqual(3 * 1.87);
    // Y contra armas comunes generadas ahora (muestra pequeña: el generador es lento)
    let worst = 0, n = 0;
    for (let s = 1; s <= 150; s++) {
      const w = gen.generate(s, undefined, "comun");
      if (w.rarity.id !== "comun" || Math.abs(w.level - KINDS.basic.level) > 1) continue;
      n++; worst = Math.max(worst, ttk(w, hp));
    }
    expect(n).toBeGreaterThan(8);
    expect(turret).toBeGreaterThanOrEqual(3 * worst);
  });

  it("en juego: cada disparo quita 10, frena al objetivo y ya no deja fuera al enemigo estándar en el tiempo que tardaba", () => {
    const target = foe(0, -5);
    const rig = gadgetRig([target.as]);
    expect(rig.fx.use(makeGadget(3, "suppress", "legendaria"))).toBe(true);
    for (let i = 0; i < 216; i++) rig.fx.update(1 / 60); // 3,6 s (con el daño antiguo caía en 2,2–3,7 s)
    const hits = rig.onHit.mock.calls.filter((c) => c[0] === target.as);
    expect(hits.length).toBeGreaterThan(0);
    for (const c of hits) expect(c[2]).toBe(10);
    expect(hits.length * 10).toBeLessThan(KINDS.basic.health);
    expect(target.d.slow).toHaveBeenCalledWith(0.6, 0.45);
  });

  it("al cargar una partida guardada antes del cambio, la torreta de supresión pasa al daño actual y el resto del equipo no cambia", () => {
    const old = { ...makeGadget(1, "suppress", "legendaria"), power: 31 }, turret = makeGadget(2, "turret", "legendaria");
    expect(refreshGadget(old)).toEqual({ ...old, power: 10 });
    expect(refreshGadget(turret)).toBe(turret); // (el mismo objeto: no se toca)
    const r = parseSave(JSON.stringify({ version: SAVE_VERSION, savedAt: "", name: "", playSeconds: 0, credits: 0, weapons: [], active: 0, bank: [], shop: { spent: 0, history: [] }, settings: {}, lang: "es", pixelLevel: 64, gadgets: [old, turret] }));
    expect(r.ok).toBe(true); if (!r.ok) return;
    expect(r.data.gadgets?.map((g) => g.power)).toEqual([10, turret.power]);
  });
});
