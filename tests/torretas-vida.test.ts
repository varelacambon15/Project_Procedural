// Torretas desplegables: duración de equipamiento, vida, destrucción y selección de blanco enemiga.
import "./cortesdom";
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";

vi.mock("../src/game/audio", () => ({
  soundManifest: { efectos: {} }, loadSamples: vi.fn(async () => []), sample: vi.fn(() => null),
  playSample: vi.fn(() => null), playSampleAt: vi.fn(() => null), audio: vi.fn(() => ({ currentTime: 0 })), out: vi.fn(() => ({})),
}));

import { GadgetFx, type GadgetHooks } from "../src/game/gadgetfx";
import { GADGET_KINDS, makeGadget } from "../src/game/gadgets";
import { Remote, type RemoteHooks } from "../src/game/remote";
import { SuperFx } from "../src/game/superfx";
import { SUPERS } from "../src/game/supers";
import { createTurretTarget, pickTurretTarget, TURRET_HP } from "../src/game/turrets";
import { Waves } from "../src/game/waves";
import { setBlockers } from "../src/game/projblock";
import type { Dummy } from "../src/game/dummies";

function gadgetRig() {
  const scene = new THREE.Scene(), feet = new THREE.Vector3(), hooks: GadgetHooks = {
    enemies: () => [], onHit: vi.fn(), colliders: [], shootables: [],
    view: () => ({ eye: new THREE.Vector3(0, 1.5, 0), dir: new THREE.Vector3(0, 0, -1) }),
    feet: () => feet, lunge: vi.fn(), launch: vi.fn(), refill: vi.fn(), boost: vi.fn(), slowTime: vi.fn(), moveDir: () => null,
    teleport: vi.fn(), sound: vi.fn(),
  };
  return { scene, fx: new GadgetFx(scene, hooks) };
}

describe("torretas desplegables: datos y vida", () => {
  it("reduce solo las tres de equipamiento y conserva dron y súper", () => {
    expect([GADGET_KINDS.turret.duration, GADGET_KINDS.suppress.duration, GADGET_KINDS.rturret.duration]).toEqual([9, 8, 12]);
    expect(GADGET_KINDS.drone.duration).toBe(12);
    expect(SUPERS.sentry.active).toBe(20);
  });

  it("parte de 180/220/260/600 PV y las de equipamiento escalan con rareza", () => {
    expect(TURRET_HP).toEqual({ turret: 180, suppress: 220, rturret: 260, sentry: 600 });
    const p = new THREE.Vector3();
    expect(createTurretTarget("turret", p, "legendaria").maxHp).toBe(306);
    expect(createTurretTarget("suppress", p, "legendaria").maxHp).toBe(374);
    expect(createTurretTarget("rturret", p, "legendaria").maxHp).toBe(442);
    expect(createTurretTarget("sentry", p, "legendaria").maxHp).toBe(600);
  });

  it("el daño queda entre cero y el máximo y avisa una sola vez al destruir", () => {
    const calls: [number, number][] = [], t = createTurretTarget("turret", new THREE.Vector3(), "comun", (n, hp) => calls.push([n, hp]));
    t.hit(-10); t.hit(0); expect(t.hp).toBe(180);
    t.hit(40); expect(t.hp).toBe(140);
    t.hit(500); expect(t.hp).toBe(0);
    t.hit(20); expect(t.hp).toBe(0);
    expect(calls).toEqual([[40, 140], [140, 0]]);
  });

  it("elige una cercana, no roba agro a distancia y descarta la destruida", () => {
    const from = new THREE.Vector3(), player = new THREE.Vector3(0, 0, 12);
    const near = createTurretTarget("turret", new THREE.Vector3(0, 0, -4));
    const other = createTurretTarget("suppress", new THREE.Vector3(0, 0, -8));
    expect(pickTurretTarget(from, player, [other, near])).toBe(near);
    expect(pickTurretTarget(from, new THREE.Vector3(0, 0, -2), [other])).toBeNull();
    expect(pickTurretTarget(from, new THREE.Vector3(0, 0, -2), [other], other)).toBe(other);
    other.hit(1e6);
    expect(pickTurretTarget(from, player, [other], other)).toBeNull();
  });
});

describe("torretas desplegables: daño y retirada", () => {
  it("mini torreta: 180→140→0 y desaparece; el dron no recibe este blanco", () => {
    const rig = gadgetRig(); expect(rig.fx.use(makeGadget(1, "turret", "comun"))).toBe(true);
    const root = rig.scene.children[0], t = rig.fx.turretTargets[0];
    expect(t.maxHp).toBe(180); t.hit(40); expect(t.hp).toBe(140);
    t.hit(500); rig.fx.update(1 / 60);
    expect(t.hp).toBe(0); expect(rig.fx.turretTargets).toHaveLength(0); expect(root.parent).toBeNull();
    expect(rig.fx.use(makeGadget(2, "drone", "comun"))).toBe(true); expect(rig.fx.turretTargets).toHaveLength(0);
    rig.fx.clear();
  });

  it("supresión: 220 PV y retirada limpia al agotarlos", () => {
    const rig = gadgetRig(); rig.fx.use(makeGadget(3, "suppress", "comun"));
    const t = rig.fx.turretTargets[0]; expect(t.maxHp).toBe(220); t.hit(220); rig.fx.update(0.1);
    expect(rig.fx.turretTargets).toHaveLength(0); rig.fx.clear();
  });

  it("remota: 260 PV, rompe el enlace y queda retirada al destruirla", () => {
    const scene = new THREE.Scene(), hooks: RemoteHooks = {
      enemies: () => [], colliders: [], shootables: [], hit: vi.fn(), explode: vi.fn(), chip: vi.fn(), tracer: vi.fn(), mark: vi.fn(), name: () => "",
      sound: vi.fn(), loop: vi.fn(), shake: vi.fn(), low: () => true,
    };
    const r = new Remote(scene, hooks); r.start(makeGadget(4, "rturret", "comun"), new THREE.Vector3(), 0);
    const t = r.turretTargets[0]; expect(t.maxHp).toBe(260); t.hit(60); expect(t.hp).toBe(200);
    t.hit(1000); expect(t.hp).toBe(0); expect(r.kind).toBeNull(); expect(r.turretTargets).toHaveLength(0); expect(r.active).toBe(false);
  });

  it("súper: 600 PV y se acaba antes si la destruyen, sin cambiar su duración base", () => {
    const scene = new THREE.Scene(), fx = new SuperFx(scene, {
      dummies: () => [], onHit: vi.fn(), shake: vi.fn(), sound: vi.fn(), aim: () => new THREE.Vector3(0, 0, -6),
    });
    expect(fx.cast("sentry")).toBe(true); fx.update(0.71, new THREE.Vector3());
    const t = fx.turretTargets[0]; expect(t).toBeDefined(); expect(t.maxHp).toBe(600);
    t.hit(120); expect(t.hp).toBe(480); t.hit(600);
    expect(fx.turretTargets).toHaveLength(0); expect(fx.activeId).toBeNull(); fx.reset();
  });
});

describe("torretas desplegables: IA enemiga", () => {
  it("un enemigo cercano la elige, el cuerpo a cuerpo le quita vida y el proyectil no daña al jugador", () => {
    setBlockers([]);
    const scene = new THREE.Scene(), player = new THREE.Vector3(0, 0, 12), onPlayerHit = vi.fn();
    const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), {
      onWaveEnd: vi.fn(), onAllDone: vi.fn(), onPlayerHit,
    } as unknown as ConstructorParameters<typeof Waves>[5]);
    const target = createTurretTarget("turret", new THREE.Vector3(0, 0, -4)), options = vi.fn(() => [target]); w.turrets = options;
    const melee = w.spawnAt("cyberblade", new THREE.Vector3());
    melee.squadGoal = new THREE.Vector3(8, 0, 8); melee.squadRun = melee.squadHold = melee.squadCover = true; melee.suppressAt = new THREE.Vector3(5, 0, 5);
    expect(melee.chase!.target()).toBe(target.pos); expect(melee.chase!.aimY!()).toBe(0.65);
    expect(melee.squadGoal).toBeNull(); expect(melee.squadRun).toBe(false); expect(melee.squadHold).toBe(false); expect(melee.squadCover).toBe(false); expect(melee.suppressAt).toBeNull();
    melee.chase!.target(); melee.chase!.aimY!(); expect(options).toHaveBeenCalledTimes(1); // (caché común del tic, no una lista y un raycast por llamada)
    melee.chase!.onAttack(25); expect(target.hp).toBe(155); expect(onPlayerHit).not.toHaveBeenCalled();
    const gun = w.spawnAt("cyberpistol", new THREE.Vector3());
    (w as unknown as { orb(d: Dummy, speed: number, dmg: number, spread?: number, bullet?: boolean): unknown }).orb(gun, 30, 30, 0, true);
    for (let i = 0; i < 20; i++) w.update(1 / 60);
    expect(target.hp).toBe(125); expect(onPlayerHit).not.toHaveBeenCalled();
    target.hit(1000); expect(melee.chase!.target()).toBe(player);
    w.stop();
  });

  it("Defensa: quien va al núcleo no se distrae y sus virote y bomba dañan el núcleo", () => {
    setBlockers([]);
    const scene = new THREE.Scene(), player = new THREE.Vector3(0, 0, 12), onPlayerHit = vi.fn(), coreHit = vi.fn();
    const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), { onWaveEnd: vi.fn(), onAllDone: vi.fn(), onPlayerHit } as unknown as ConstructorParameters<typeof Waves>[5]);
    const corePos = new THREE.Vector3(0, 0, -4), target = createTurretTarget("turret", new THREE.Vector3(2, 0, -4));
    w.core = { pos: corePos, targets: () => true, hit: coreHit }; w.turrets = () => [target];
    const d = w.spawnAt("cybergrenadier", new THREE.Vector3()); expect(d.chase!.target()).toBe(corePos);
    (w as unknown as { bolt(d: Dummy, speed: number, dmg: number, boom: number): void }).bolt(d, 30, 16, 2);
    for (let i = 0; i < 20; i++) w.update(1 / 60);
    expect(coreHit).toHaveBeenCalledWith(16); expect(target.hp).toBe(180); expect(onPlayerHit).not.toHaveBeenCalled();
    coreHit.mockClear(); (w as unknown as { bomb(d: Dummy, dmg: number): void }).bomb(d, 22);
    for (let i = 0; i < 80; i++) w.update(1 / 60);
    expect(coreHit).toHaveBeenCalledWith(22); expect(target.hp).toBe(180); w.stop();
  });

  it("un proyectil ya lanzado no choca contra la torreta destruida", () => {
    setBlockers([]);
    const scene = new THREE.Scene(), player = new THREE.Vector3(0, 0, -6), onPlayerHit = vi.fn();
    const w = new Waves(scene, [], { appendChild: () => {} } as unknown as HTMLElement, () => player, vi.fn(), { onWaveEnd: vi.fn(), onAllDone: vi.fn(), onPlayerHit } as unknown as ConstructorParameters<typeof Waves>[5]);
    const target = createTurretTarget("turret", new THREE.Vector3(0, 0, -4)); w.turrets = () => [target];
    const gun = w.spawnAt("cyberpistol", new THREE.Vector3());
    (w as unknown as { orb(d: Dummy, speed: number, dmg: number, spread?: number, bullet?: boolean): unknown }).orb(gun, 30, 30, 0, true);
    target.hit(1000); for (let i = 0; i < 20; i++) w.update(1 / 60);
    expect(onPlayerHit).toHaveBeenCalledWith(30, "orb", expect.any(THREE.Vector3)); w.stop();
  });
});
