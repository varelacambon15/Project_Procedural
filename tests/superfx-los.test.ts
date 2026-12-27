// Auditoría Bloque D de súperes: daño y selección con línea de visión en superfx.ts (mismo patrón que grenadefx/gun/
// gadgetfx: `segmentBlocked` desde la fuente real y `falloff` de grenades.ts para el borde de la explosión), y
// cancel()/reset() sin restos vivos. SuperFx se monta de verdad en Node con una escena Three.js y enemigos falsos.
import "./cortesdom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";

vi.mock("../src/game/audio", () => ({
  soundManifest: { efectos: {} }, loadSamples: vi.fn(async () => []), sample: vi.fn(() => null),
  playSample: vi.fn(() => null), playSampleAt: vi.fn(() => null), audio: vi.fn(() => ({ currentTime: 0 })), out: vi.fn(() => ({})),
}));

import { SuperFx, type SuperHooks } from "../src/game/superfx";
import { SUPERS, type SuperId } from "../src/game/supers";
import { falloff } from "../src/game/grenades";
import { setBlockers } from "../src/game/projblock";
import type { Dummy } from "../src/game/dummies";

const O = new THREE.Vector3(0, 0, 0);
const box = (x0: number, z0: number, x1: number, z1: number, y1 = 3) => new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, y1, z1));

function foe(x: number, z: number, y = 0) {
  const d = {
    alive: true, kind: { scale: 1, boss: false }, health: 100, layers: [{ max: 100 }],
    center: new THREE.Vector3(x, y + 1.1, z), aimCenter: new THREE.Vector3(x, y + 1.1, z),
    group: { position: new THREE.Vector3(x, y, z) },
    push: vi.fn(), slow: vi.fn(), freeze: vi.fn(), lift: vi.fn(), liftT: 0,
  };
  return { d, as: d as unknown as Dummy };
}

function rig(foes: Dummy[], blockers: THREE.Box3[] = [], opts: Partial<SuperHooks> = {}) {
  setBlockers(blockers);
  const scene = new THREE.Scene(), onHit = vi.fn(), heal = vi.fn(), sound = vi.fn(), shake = vi.fn();
  const hooks: SuperHooks = {
    dummies: () => foes, onHit, shake, sound, heal,
    aim: () => new THREE.Vector3(0, 0, 3),
    view: () => ({ o: new THREE.Vector3(0, 1.6, 0), dir: new THREE.Vector3(0, 0, -1) }),
    hand: () => new THREE.Vector3(0, 1.3, 0),
    dash: (dist) => ({ from: new THREE.Vector3(0, 0, 0), to: new THREE.Vector3(dist, 0, 0) }),
    flash: vi.fn(), sig: vi.fn(), ...opts,
  };
  const fx = new SuperFx(scene, hooks);
  return { fx, scene, onHit, heal, sound, shake };
}

/** Invoca de verdad y avanza hasta el instante "hit" (dispara el efecto). */
function castToHit(fx: SuperFx, id: SuperId, origin = O, maxSec = 15) {
  expect(fx.cast(id)).toBe(true);
  for (let i = 0; i < maxSec * 60 && !fx.castHit; i++) fx.update(1 / 60, origin);
  return fx.castHit;
}
const hitIds = (onHit: ReturnType<typeof vi.fn>) => onHit.mock.calls.map((c) => c[0] as Dummy);
const run = (fx: SuperFx, frames: number, origin = O) => { for (let i = 0; i < frames; i++) fx.update(1 / 60, origin); };

afterEach(() => { setBlockers([]); vi.restoreAllMocks(); });

describe("superfx: explosiones (blast) con LOS y falloff de granadas", () => {
  it("Onda de choque: tras muro no daña; al descubierto sí, con el mismo falloff de grenadefx y daño intacto", () => {
    const wall = box(-1, 2, 1, 3), hidden = foe(0, 4), open = foe(3, 0);
    const r = rig([hidden.as, open.as], [wall]);
    expect(castToHit(r.fx, "shockwave")).toBe(true);
    expect(hitIds(r.onHit)).toContain(open.as);
    expect(hitIds(r.onHit)).not.toContain(hidden.as);
    // Daño en abierto: exactamente falloff({damage,radius}, hypot(x,z) - 0,3·scale) redondeado (sin cambio de balance) y borde al 25 %
    const call = r.onHit.mock.calls.find((c) => c[0] === open.as)!;
    const dist = Math.max(0, Math.hypot(open.d.center.x, open.d.center.z) - 0.3);
    const spec = { damage: SUPERS.shockwave.damage!, radius: SUPERS.shockwave.radius! };
    expect(call[2]).toBe(falloff(spec, dist));
    const t = Math.max(0, (dist / spec.radius - 0.3) / 0.7);
    expect(call[2]).toBe(Math.round(spec.damage * (1 - 0.75 * t)));
    // Sin muro: el mismo enemigo sí recibe
    const r2 = rig([foe(0, 4).as, foe(3, 0).as], []);
    expect(castToHit(r2.fx, "shockwave")).toBe(true);
    expect(hitIds(r2.onHit)).toHaveLength(2);
  });

  it("Inferno: el enemigo tras muro queda fuera y el visible entra", () => {
    const wall = box(-1, 2, 1, 3), hidden = foe(0, 4), open = foe(-3, 0);
    const r = rig([hidden.as, open.as], [wall]);
    expect(castToHit(r.fx, "inferno")).toBe(true);
    expect(hitIds(r.onHit)).toContain(open.as);
    expect(hitIds(r.onHit)).not.toContain(hidden.as);
  });
});

describe("superfx: Cañón de riel con LOS", () => {
  it("el haz se corta en el muro y no daña lo que hay detrás; al visible sí, y sin muro ambos", () => {
    const wall = box(-1, -6, 1, -5);
    const mk = () => ({ hidden: foe(0, -8), open: foe(0, -3) });
    let f = mk();
    let r = rig([f.hidden.as, f.open.as], [wall]);
    expect(castToHit(r.fx, "railgun")).toBe(true);
    expect(hitIds(r.onHit)).toContain(f.open.as);
    expect(hitIds(r.onHit)).not.toContain(f.hidden.as);
    f = mk();
    r = rig([f.hidden.as, f.open.as], []);
    expect(castToHit(r.fx, "railgun")).toBe(true);
    expect(hitIds(r.onHit)).toContain(f.open.as);
    expect(hitIds(r.onHit)).toContain(f.hidden.as);
  });
});

describe("superfx: cristales (shards/torrent) con LOS desde su origen", () => {
  it("Abanico de cristal: no hiere tras muro; sin muro sí", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const wall = box(-2, -3.2, 2, -2.8);
    const hidden = foe(0, -4); hidden.d.center.set(0, 1.5, -4);
    let r = rig([hidden.as], [wall]);
    expect(castToHit(r.fx, "shards")).toBe(true);
    run(r.fx, 30);
    expect(r.onHit).not.toHaveBeenCalled();
    const open = foe(0, -4); open.d.center.set(0, 1.5, -4);
    r = rig([open.as], []);
    expect(castToHit(r.fx, "shards")).toBe(true);
    run(r.fx, 30);
    expect(hitIds(r.onHit)).toContain(open.as);
  });

  it("Torrente de cristal: sus esquirlas no dañan a quien tapa el muro; sin muro sí", () => {
    vi.spyOn(Math, "random").mockReturnValue(0.5);
    const wall = box(-1, -3.2, 1, -2.8);
    // Con random=0,5 las esquirlas del torrente salen por x≈-0,05, y≈1,51 a z=-4 (línea recta desde la palma)
    const hidden = foe(-0.05, -4); hidden.d.center.set(-0.05, 1.51, -4);
    let r = rig([hidden.as], [wall]);
    expect(castToHit(r.fx, "torrent")).toBe(true);
    run(r.fx, 90);
    expect(r.onHit).not.toHaveBeenCalled();
    const open = foe(-0.05, -4); open.d.center.set(-0.05, 1.51, -4);
    r = rig([open.as], []);
    expect(castToHit(r.fx, "torrent")).toBe(true);
    run(r.fx, 90);
    expect(hitIds(r.onHit)).toContain(open.as);
  });
});

describe("superfx: Torreta centinela con LOS", () => {
  it("no elige ni dispara al tapado (aunque esté más cerca); elige al visible; sin muro elige al más cercano", () => {
    const origin = O, aim = () => new THREE.Vector3(0, 0, -6);
    const wall = box(-1.5, -7.6, 1.5, -7.2); // entre la torreta (0,0,-6) y el tapado (0,0,-9)
    const hidden = foe(0, -9), visible = foe(4, -7);
    let r = rig([hidden.as, visible.as], [wall], { aim });
    expect(castToHit(r.fx, "sentry")).toBe(true);
    run(r.fx, 150); // despliegue 0,4 s + giro + disparo
    expect(hitIds(r.onHit)).toContain(visible.as);
    expect(hitIds(r.onHit)).not.toContain(hidden.as);
    expect(r.onHit.mock.calls.every((c) => c[2] === SUPERS.sentry.damage)).toBe(true);
    // Sin muro: el más cercano (hidden) es el blanco
    const h2 = foe(0, -9), v2 = foe(4, -7);
    r = rig([h2.as, v2.as], [], { aim });
    expect(castToHit(r.fx, "sentry")).toBe(true);
    run(r.fx, 150);
    expect(hitIds(r.onHit)).toContain(h2.as);
    expect(hitIds(r.onHit)).not.toContain(v2.as);
  });
});

describe("superfx: Buscadores (misiles) con LOS", () => {
  it("no marca ni elige al enemigo tras muro y sus misiles no le dañan", () => {
    // (azar fijo: los misiles salen abiertos al azar y, de vez en cuando, uno rodeaba el muro sin que fuera un fallo)
    let k = 7; const azar = vi.spyOn(Math, "random").mockImplementation(() => (k = (k * 16807) % 2147483647) / 2147483647);
    const wall = box(-6, -2.6, 6, -2.2, 10), hidden = foe(0, -4);
    const r = rig([hidden.as], [wall]);
    expect(castToHit(r.fx, "seekers")).toBe(true);
    const ms = (r.fx as unknown as { missiles: { target: Dummy | null }[] }).missiles;
    expect(ms.length).toBe(SUPERS.seekers.count);
    expect(ms.every((m) => m.target === null)).toBe(true);
    run(r.fx, 300);
    expect(r.onHit).not.toHaveBeenCalled();
    azar.mockRestore();
  });

  it("si el objetivo queda tras muro en vuelo, lo suelta (retarget con LOS) y no le impacta", () => {
    const wall = box(-50, -2.6, 50, -2.2, 100), hidden = foe(0, -4);
    const r = rig([hidden.as], []);
    expect(castToHit(r.fx, "seekers")).toBe(true);
    const ms = (r.fx as unknown as { missiles: { target: Dummy | null }[] }).missiles;
    expect(ms[0].target).toBe(hidden.as);
    for (let i = 0; i < 120; i++) { if (i === 5) setBlockers([wall]); r.fx.update(1 / 60, O); }
    expect(ms.every((m) => m.target === null)).toBe(true);
    expect(r.onHit).not.toHaveBeenCalled();
  });

  it("el misil que estalla en la cara del muro salpica al enemigo pegado a su lado (2 cm) y no al simétrico del otro lado", () => {
    const wall = box(-4, -5.2, 4, -4.5, 8);
    const ownSide = foe(2.6, -4.48), farSide = foe(2.6, -5.22); // 2 cm a cada lado de la cara del muro
    const r = rig([ownSide.as, farSide.as], [wall]);
    expect(castToHit(r.fx, "seekers")).toBe(true);
    const ms = (r.fx as unknown as { missiles: { mesh: THREE.Mesh; v: THREE.Vector3; target: Dummy | null; t: number; delay: number }[] }).missiles;
    ms.splice(1); // solo un misil, disparado en línea recta contra el muro
    const m = ms[0];
    m.delay = 0; m.t = 0; m.target = null; m.mesh.position.set(0, 1.1, -4.2); m.v.set(0, 0, -6);
    r.onHit.mockClear();
    run(r.fx, 30);
    expect(ms).toHaveLength(0); // estalló en el muro
    const hit = hitIds(r.onHit);
    expect(hit).toContain(ownSide.as);
    expect(hit).not.toContain(farSide.as);
  });

  it("con visión, el misil llega y daña al objetivo", () => {
    const open = foe(0, -4);
    const r = rig([open.as], []);
    expect(castToHit(r.fx, "seekers")).toBe(true);
    for (let i = 0; i < 300 && !r.onHit.mock.calls.length; i++) r.fx.update(1 / 60, O);
    expect(hitIds(r.onHit)).toContain(open.as);
  });
});

describe("superfx: Sanguijuela (drain) y Tormenta (strike) con LOS", () => {
  it("drain no cura ni daña a través de muro; con visión sí", () => {
    const from = new THREE.Vector3(0, 1.3, 0), wall = box(-1.5, 2, 1.5, 2.5);
    const hidden = foe(0, 4);
    let r = rig([hidden.as], [wall], { hand: () => from.clone() });
    (r.fx as unknown as { drain(o: THREE.Vector3): void }).drain(O);
    expect(r.onHit).not.toHaveBeenCalled(); expect(r.heal).not.toHaveBeenCalled();
    const visible = foe(3, 0);
    r = rig([hidden.as, visible.as], [wall], { hand: () => from.clone() });
    (r.fx as unknown as { drain(o: THREE.Vector3): void }).drain(O);
    expect(hitIds(r.onHit)).toEqual([visible.as]); expect(r.heal).toHaveBeenCalled();
    r = rig([foe(0, 4).as], [], { hand: () => from.clone() });
    (r.fx as unknown as { drain(o: THREE.Vector3): void }).drain(O);
    expect(r.onHit).toHaveBeenCalledTimes(1); expect(r.heal).toHaveBeenCalled();
  });

  it("strike no cae sobre quien tapa un muro; con visión sí; el salto a vecinos también respeta muros", () => {
    const wall = box(-1.5, 2, 1.5, 2.5), hidden = foe(0, 4);
    let r = rig([hidden.as], [wall]);
    (r.fx as unknown as { strike(o: THREE.Vector3, dmg: number, range: number): void }).strike(O, 170, 45);
    expect(r.onHit).not.toHaveBeenCalled();
    r = rig([foe(0, 4).as], []);
    (r.fx as unknown as { strike(o: THREE.Vector3, dmg: number, range: number): void }).strike(O, 170, 45);
    expect(r.onHit).toHaveBeenCalledTimes(1);
    // Vecino a 1,1 m del objetivo: tras muro no recibe el salto; sin muro sí (mitad de daño)
    vi.spyOn(Math, "random").mockReturnValue(0);
    const wall2 = box(0.1, 4.3, 0.3, 4.5);
    const t1 = foe(0, 4), n1 = foe(0.4, 4.8);
    r = rig([t1.as, n1.as], [wall2]);
    (r.fx as unknown as { strike(o: THREE.Vector3, dmg: number, range: number): void }).strike(O, 170, 45);
    expect(hitIds(r.onHit)).toEqual([t1.as]);
    const t2 = foe(0, 4), n2 = foe(0.4, 4.8);
    r = rig([t2.as, n2.as], []);
    (r.fx as unknown as { strike(o: THREE.Vector3, dmg: number, range: number): void }).strike(O, 170, 45);
    expect(hitIds(r.onHit)).toEqual([t2.as, n2.as]);
    expect(r.onHit.mock.calls[1][2]).toBeCloseTo(170 * 0.5, 6);
  });
});

describe("superfx: Bomba espiritual (orb) con LOS", () => {
  function orbFly(foes: Dummy[], blockers: THREE.Box3[]) {
    const r = rig(foes, blockers);
    const f = r.fx as unknown as { chargeOrb(t: number, tl: typeof SUPERS.spirit, o: THREE.Vector3): void; orb: { core: THREE.Mesh; halo: THREE.Mesh; shell: THREE.Mesh; v: THREE.Vector3 | null; to: THREE.Vector3 | null; t: number } };
    f.chargeOrb(SUPERS.spirit.hit, SUPERS.spirit, O);
    const ob = f.orb;
    // Por encima del suelo (0,6 × 3,35 = 2,01 m) para que no estalle al ras: vuela a 3 m
    ob.core.position.set(0, 3, 0); ob.halo.position.copy(ob.core.position); ob.shell.position.copy(ob.core.position);
    return { ...r, f, ob };
  }
  it("el cebo por cercanía no detona si el enemigo está tras muro; sin muro sí", () => {
    // Radio de cebo = 0,8 × 3,35 = 2,68 m; el enemigo está a 2,5 m de la trayectoria pero tras un muro
    const wall = box(1, -4, 1.4, -2, 4.5), hidden = foe(2.5, -3); hidden.d.center.y = 3;
    let o = orbFly([hidden.as], [wall]);
    o.ob.v = new THREE.Vector3(0, 0, -8); o.ob.to = new THREE.Vector3(0, 3, -30); o.ob.t = 0;
    run(o.fx, 30);
    expect(o.f.orb).not.toBeNull();
    expect(o.onHit).not.toHaveBeenCalled();
    const open = foe(2.5, -3); open.d.center.y = 3;
    o = orbFly([open.as], []);
    o.ob.v = new THREE.Vector3(0, 0, -8); o.ob.to = new THREE.Vector3(0, 3, -30); o.ob.t = 0;
    run(o.fx, 30);
    expect(o.f.orb).toBeNull();
    expect(hitIds(o.onHit)).toContain(open.as);
  });
  it("al estallar en la cara del muro salpica al enemigo pegado a su lado (2 cm) y no al simétrico del otro lado", () => {
    const wall = box(-4, -5.2, 4, -4.5, 8);
    const ownSide = foe(2.6, -4.48), farSide = foe(2.6, -5.22); // 2 cm a cada lado de la cara z=-4,5
    const o = orbFly([ownSide.as, farSide.as], [wall]);
    o.ob.v = new THREE.Vector3(0, 0, -8); o.ob.to = new THREE.Vector3(0, 3, -30); o.ob.t = 0;
    run(o.fx, 120);
    expect(o.f.orb).toBeNull(); // estalló al tocar el muro
    const hit = hitIds(o.onHit);
    expect(hit).toContain(ownSide.as);
    expect(hit).not.toContain(farSide.as);
  });

  it("en vuelo no cruza el muro: estalla en él y no daña a quien está detrás; sin muro sí daña", () => {
    const wall = box(-4, -5, 4, -4.5, 8), hidden = foe(3, -7);
    let o = orbFly([hidden.as], [wall]);
    o.ob.v = new THREE.Vector3(0, 0, -8); o.ob.to = new THREE.Vector3(0, 3, -20); o.ob.t = 0;
    run(o.fx, 120);
    expect(o.f.orb).toBeNull();
    expect(o.onHit).not.toHaveBeenCalled();
    const open = foe(3, -7);
    o = orbFly([open.as], []);
    o.ob.v = new THREE.Vector3(0, 0, -8); o.ob.to = new THREE.Vector3(0, 3, -20); o.ob.t = 0;
    run(o.fx, 200);
    expect(o.f.orb).toBeNull();
    expect(hitIds(o.onHit)).toContain(open.as);
  });
});

describe("superfx: Impulso de fase (dash) con LOS", () => {
  it("el golpe y el rastro no dañan tras muro; sin muro sí", () => {
    const wall = box(4.5, 0.3, 5.5, 0.6), enemy = foe(5, 1);
    let r = rig([enemy.as], [wall]);
    (r.fx as unknown as { doDash(at: THREE.Vector3): void }).doDash(O);
    expect(r.onHit).not.toHaveBeenCalled();
    (r.fx as unknown as { trailTick(): void }).trailTick();
    expect(r.onHit).not.toHaveBeenCalled();
    const e2 = foe(5, 1);
    r = rig([e2.as], []);
    (r.fx as unknown as { doDash(at: THREE.Vector3): void }).doDash(O);
    expect(hitIds(r.onHit)).toEqual([e2.as]);
    expect(r.onHit.mock.calls[0][2]).toBe(SUPERS.dash.damage);
    (r.fx as unknown as { trailTick(): void }).trailTick();
    expect(r.onHit.mock.calls[1][2]).toBe(SUPERS.dash.tick);
  });
});

describe("superfx: cancel() limpia oleadas, esquirlas y misiles; reset() retira vfx", () => {
  it("cancel() tras Detonación de núcleo: no quedan oleadas ni daño posterior", () => {
    const e = foe(3, 0);
    const r = rig([e.as], []);
    expect(castToHit(r.fx, "core")).toBe(true);
    r.onHit.mockClear(); // (la primera oleada, t=0, estalla en el mismo fotograma del "hit")
    expect((r.fx as unknown as { coreWaves_: unknown[] }).coreWaves_.length).toBeGreaterThan(0);
    expect(r.fx.busy).toBe(true);
    r.fx.cancel();
    expect((r.fx as unknown as { coreWaves_: unknown[] }).coreWaves_.length).toBe(0);
    expect(r.fx.busy).toBe(false);
    run(r.fx, 300);
    expect(r.onHit).not.toHaveBeenCalled();
  });

  it("cancel() tras Abanico de cristal: retira las esquirlas de la escena", () => {
    const r = rig([], []);
    expect(castToHit(r.fx, "shards")).toBe(true);
    expect((r.fx as unknown as { shardsFly: unknown[] }).shardsFly.length).toBeGreaterThan(0);
    expect(r.scene.children.length).toBeGreaterThan(0);
    r.fx.cancel();
    expect((r.fx as unknown as { shardsFly: unknown[] }).shardsFly).toHaveLength(0);
    expect(r.scene.children).toHaveLength(0);
    expect(r.fx.busy).toBe(false);
    run(r.fx, 120);
    expect(r.scene.children).toHaveLength(0);
  });

  it("cancel() tras Buscadores: retira los misiles de la escena y ya no estallan", () => {
    const e = foe(0, -4);
    const r = rig([e.as], []);
    expect(castToHit(r.fx, "seekers")).toBe(true);
    expect((r.fx as unknown as { missiles: unknown[] }).missiles).toHaveLength(SUPERS.seekers.count);
    // 10 misiles + 2 marcas de fijación (vfx) sobre el objetivo
    expect(r.scene.children.length).toBe(SUPERS.seekers.count + 2);
    r.fx.cancel();
    expect((r.fx as unknown as { missiles: unknown[] }).missiles).toHaveLength(0);
    expect(r.scene.children.length).toBe(2); // (solo quedan las marcas, que cancel no toca)
    expect(r.scene.children.every((c) => (c.material as THREE.Material).transparent)).toBe(true);
    expect(r.fx.busy).toBe(false);
    run(r.fx, 300);
    expect(r.onHit).not.toHaveBeenCalled();
  });

  it("reset() retira this.vfx (marcas de Orbital) del escenario y no deja huérfanos", () => {
    const r = rig([], [], { aim: () => new THREE.Vector3(0, 0, 5) });
    expect(castToHit(r.fx, "orbital")).toBe(true);
    expect((r.fx as unknown as { vfx: unknown[] }).vfx.length).toBe(2);
    expect(r.scene.children.length).toBe(2);
    r.fx.reset();
    expect((r.fx as unknown as { vfx: unknown[] }).vfx).toHaveLength(0);
    expect(r.scene.children).toHaveLength(0);
    expect(r.fx.busy).toBe(false);
  });
});
