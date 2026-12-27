// Auditoría Bloque D: los aparatos de gadgetfx no cruzan paredes (mismo patrón que grenadefx/gun: `segmentBlocked`
// con las cajas de `setBlockers`, y `falloff` de grenades.ts para el borde de la explosión).
import "./fakedom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { setBlockers } from "../src/game/projblock";
import { falloff } from "../src/game/grenades";
import { GadgetFx, type GadgetHooks } from "../src/game/gadgetfx";
import { makeGadget } from "../src/game/gadgets";
import type { Dummy } from "../src/game/dummies";

function foe(x: number, z: number, y = 0) {
  const d = {
    alive: true, kind: { scale: 1 },
    center: new THREE.Vector3(x, y + 1.1, z), aimCenter: new THREE.Vector3(x, y + 1.1, z),
    slow: vi.fn(), push: vi.fn(),
  };
  return { d, as: d as unknown as Dummy };
}

const box = (x0: number, z0: number, x1: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, 0, z0), new THREE.Vector3(x1, 3, z1));

function rig(foes: Dummy[], colliders: THREE.Box3[] = []) {
  const scene = new THREE.Scene(), feet = new THREE.Vector3(0, 0, 0), onHit = vi.fn(), sound = vi.fn();
  const beams: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  const hooks: GadgetHooks = {
    enemies: () => foes, onHit, colliders, shootables: [],
    view: () => ({ eye: new THREE.Vector3(0, 1.5, 0), dir: new THREE.Vector3(0, 0, -1) }),
    feet: () => feet, lunge: () => undefined, launch: () => undefined, refill: () => undefined,
    boost: () => undefined, slowTime: () => undefined, moveDir: () => null, teleport: () => undefined,
    sound, heal: () => undefined, beam: (a, b) => { beams.push({ a, b }); },
  };
  return { fx: new GadgetFx(scene, hooks), onHit, beams, sound };
}

afterEach(() => { setBlockers([]); vi.useRealTimers(); });

describe("gadgetfx: torreta, dron y supresión con línea de visión", () => {
  it("no eligen ni disparan a un enemigo tras muro; el haz no le llega y sí al visible", () => {
    // Torreta/dron/supresión a 4 m por delante: (0, 0, -4); el cañón, en (0, 0.62, -4).
    setBlockers([box(-0.5, -5.2, 0.5, -4.8)]); // muro entre el aparato (z=-4) y el enemigo tapado (z=-5,4)
    const hidden = foe(0, -5.4); // centro (0,1.1,-5.4): a 1,4 m del cañón (más cerca), pero tras el muro
    const visible = foe(2, -5); // centro (2,1.1,-5): a 2,3 m, a la vista
    for (const kind of ["turret", "drone", "suppress"] as const) {
      const r = rig([hidden.as, visible.as]);
      expect(r.fx.use(makeGadget(1, kind, "comun"))).toBe(true);
      r.onHit.mockClear(); r.beams.length = 0;
      r.fx.update(0.05);
      const hit = r.onHit.mock.calls.map((c) => c[0] as Dummy);
      expect(hit, kind).toContain(visible.as);
      expect(hit, kind).not.toContain(hidden.as);
      expect(r.beams.some((b) => b.b.equals(hidden.d.center)), kind).toBe(false);
      expect(r.beams.some((b) => b.b.equals(visible.d.center)), kind).toBe(true);
    }
  });

  it("entre los que sí ve, sigue eligiendo al más cercano", () => {
    setBlockers([]);
    const near = foe(0, -5), far = foe(1, -6);
    const r = rig([far.as, near.as]);
    r.fx.use(makeGadget(1, "turret", "comun"));
    r.onHit.mockClear(); r.fx.update(0.05);
    expect(r.onHit.mock.calls.map((c) => c[0])).toEqual([near.as]);
  });
});

describe("gadgetfx: explosión (orbe/mina/cadena) con LOS y falloff de borde", () => {
  it("la explosión (método común de orbe/mina/cadena) no daña tras muro y sí al descubierto, con el falloff de grenadefx", () => {
    // Cadena: el primer estallido es a 4 m por delante del jugador, en (0, 0,6, -4). Muro entre ese punto y el tapado.
    vi.useFakeTimers();
    const wall = box(-1, -4.4, 1, -4.2);
    setBlockers([wall]);
    const g = makeGadget(1, "chain", "comun");
    const hidden = foe(0, -4.6); // centro (0,1.1,-4.6): a 1,2 m del estallido, tras el muro
    const open = foe(2.5, -4); // centro (2.5,1.1,-4): a 2,55 m, fuera del muro
    const r = rig([hidden.as, open.as], [wall]);
    expect(r.fx.use(g)).toBe(true);
    vi.advanceTimersByTime(300); // solo el primer estallido (250 ms); los otros dos se cancelan con clear
    r.fx.clear();
    const hit = r.onHit.mock.calls.map((c) => c[0] as Dummy);
    expect(hit).not.toContain(hidden.as);
    expect(hit).toContain(open.as);
    const call = r.onHit.mock.calls.find((c) => c[0] === open.as)!;
    const at = new THREE.Vector3(0, 0.6, -4);
    const dist = Math.max(0, open.d.center.distanceTo(at) - 0.3);
    expect(call[2]).toBe(falloff({ damage: g.power, radius: g.radius }, dist));
    expect(call[3]).toBe("explosive");
  });

  it("el falloff coincide con grenadefx: daño entero en el núcleo y ~borde 25 % en el borde", () => {
    setBlockers([]);
    const g = makeGadget(1, "mine", "comun"); // radius 3,5
    const explodeAt = (r: ReturnType<typeof rig>, from: THREE.Vector3) =>
      (r.fx as unknown as { explode(at: THREE.Vector3, r: number, dmg: number, c: number): void }).explode(from, g.radius, g.power, 0xff4040);
    const from = new THREE.Vector3(0, 0.6, 0);
    // Núcleo (distancia 0,5 < 0,3·r): daño base entero
    const core = foe(0.5, 0);
    const rc = rig([core.as]);
    explodeAt(rc, from);
    expect(rc.onHit.mock.calls[0][2]).toBe(g.power);
    // Borde (distancia 3,49, casi el radio 3,5): criterio exacto de grenadefx
    const edge = foe(0, 0);
    edge.d.center.set(3.49, 0.6, 0); edge.d.aimCenter.set(3.49, 0.6, 0);
    const re = rig([edge.as]);
    explodeAt(re, from);
    const dist = Math.max(0, 3.49 - 0.3 * 1);
    const expected = falloff({ damage: g.power, radius: g.radius }, dist);
    const t = Math.max(0, (dist / g.radius - 0.3) / 0.7);
    expect(expected).toBe(Math.round(g.power * (1 - 0.75 * t)));
    expect(re.onHit.mock.calls[0][2]).toBe(expected);
    expect(expected / g.power).toBeLessThan(0.4); // muy por debajo del 40 % de borde que daba antes (1 - 0,6·dd/r)
  });
});

describe("gadgetfx: cuchillo y arpón con línea de visión", () => {
  it("el cuchillo no impacta tras muro; sin muro, sí", () => {
    const wall = box(-1, -2.2, 1, -1.8);
    const e = foe(0, -3);
    const r = rig([e.as]);
    setBlockers([wall]);
    expect(r.fx.use(makeGadget(1, "knife", "comun"))).toBe(true);
    expect(r.onHit).not.toHaveBeenCalled();
    // El haz visual tampoco acaba en el enemigo tapado
    expect(r.beams[0].b.distanceTo(e.d.aimCenter)).toBeGreaterThan(1);
    setBlockers([]);
    r.beams.length = 0;
    expect(r.fx.use(makeGadget(2, "knife", "comun"))).toBe(true);
    expect(r.onHit.mock.calls.map((c) => c[0])).toEqual([e.as]);
  });

  it("el arpón no ensarta tras muro ni descarga a un aliado tras muro", () => {
    const wall = box(-1, -2.2, 1, -1.8);
    const behindW1 = foe(0, -3);
    setBlockers([wall]);
    let r = rig([behindW1.as]);
    expect(r.fx.use(makeGadget(1, "harpoon", "comun"))).toBe(true);
    expect(r.onHit).not.toHaveBeenCalled();
    expect(r.beams[0].b.distanceTo(behindW1.d.aimCenter)).toBeGreaterThan(1);

    // Sin muro delante: ensarta al primero; el segundo, tras otro muro a 1,5 m, no recibe descarga
    const best = foe(0, -3), shielded = foe(0, -4.5);
    const wall2 = box(-1, -4.0, 1, -3.5);
    setBlockers([wall2]);
    r = rig([best.as, shielded.as]);
    expect(r.fx.use(makeGadget(2, "harpoon", "comun"))).toBe(true);
    const hit = r.onHit.mock.calls.map((c) => c[0] as Dummy);
    expect(hit).toContain(best.as);
    expect(hit).not.toContain(shielded.as);
    // Sin muro, el aliado cercano sí recibe la descarga
    setBlockers([]);
    r = rig([best.as, shielded.as]);
    expect(r.fx.use(makeGadget(3, "harpoon", "comun"))).toBe(true);
    expect(r.onHit.mock.calls.map((c) => c[0] as Dummy)).toContain(shielded.as);
  });
});

describe("gadgetfx: temporizadores de cadena y fallo", () => {
  it("clear() cancela las tres cargas en cadena (ninguna estalla después); sin clear, sí estallan", () => {
    vi.useFakeTimers();
    const e = foe(0, -4);
    let r = rig([e.as]);
    r.fx.use(makeGadget(1, "chain", "comun"));
    r.fx.clear();
    r.onHit.mockClear();
    vi.advanceTimersByTime(5000);
    expect(r.onHit).not.toHaveBeenCalled();

    // Control: sin clear, las cargas estallan y dañan al enemigo de la zona
    r = rig([e.as]);
    r.fx.use(makeGadget(2, "chain", "comun"));
    vi.advanceTimersByTime(5000);
    expect(r.onHit.mock.calls.length).toBeGreaterThan(0);
  });

  it("la marca inicial del fallo no alcanza a un enemigo tras muro; sí al visible y, sin muro, al tapado", () => {
    // El fallo se coloca 7 m por delante: (0, 0, -7), radio 6.
    const wall = box(-2, -9, -1.8, -5); // entre la fuente (x=0) y el enemigo tapado (x=-3); fuera del camino del jugador, que un muro delante ya no se atraviesa
    setBlockers([wall]);
    const hidden = foe(-3, -7), visible = foe(2, -7);
    let r = rig([hidden.as, visible.as]);
    expect(r.fx.use(makeGadget(1, "glitch", "comun"))).toBe(true);
    expect(r.fx.glitched.has(visible.as)).toBe(true);
    expect(r.fx.glitched.has(hidden.as)).toBe(false);
    // Sin muro, el de detrás (dentro del radio) sí queda marcado
    setBlockers([]);
    r = rig([hidden.as, visible.as]);
    expect(r.fx.use(makeGadget(2, "glitch", "comun"))).toBe(true);
    expect(r.fx.glitched.has(hidden.as)).toBe(true);
    expect(r.fx.glitched.has(visible.as)).toBe(true);
  });

  it("la mina no detona ni se consume tras muro; en abierto conserva radio 2,2 y daño", () => {
    // La mina se coloca 2 m por delante: (0, 0, -2); su sensor, en (0, 1, -2) con radio 2,2.
    const wall = box(-1, -2.9, 1, -2.7);
    setBlockers([wall]);
    const hidden = foe(0, -3); // centro (0,1.1,-3): a 1,0 m del sensor, tras el muro
    let r = rig([hidden.as], [wall]);
    expect(r.fx.use(makeGadget(1, "mine", "comun"))).toBe(true);
    for (let i = 0; i < 12; i++) r.fx.update(0.1); // 1,2 s: pasa el armado (0,6 s) sin detonar
    expect(r.onHit).not.toHaveBeenCalled();
    // No se consumió: al quitar el muro, la misma mina detona y daña con el falloff de siempre
    setBlockers([]);
    r.fx.update(0.1);
    expect(r.onHit).toHaveBeenCalledTimes(1);
    expect(r.onHit.mock.calls[0][0]).toBe(hidden.as);
    const g = makeGadget(2, "mine", "comun");
    const sensor = new THREE.Vector3(0, 1, -2);
    expect(r.onHit.mock.calls[0][2]).toBe(falloff({ damage: g.power, radius: g.radius }, hidden.d.center.distanceTo(sensor) - 0.3));
    // En abierto: a 2,10 m del sensor detona; a 2,25 m (fuera del radio 2,2) no
    const near = foe(0, 0.1), far = foe(0, 0.25);
    r = rig([near.as]);
    r.fx.use(makeGadget(3, "mine", "comun"));
    for (let i = 0; i < 12; i++) r.fx.update(0.1);
    expect(r.onHit.mock.calls.map((c) => c[0])).toEqual([near.as]);
    r = rig([far.as]);
    r.fx.use(makeGadget(4, "mine", "comun"));
    for (let i = 0; i < 12; i++) r.fx.update(0.1);
    expect(r.onHit).not.toHaveBeenCalled();
  });

  it("el fallo no lanza el rayo de 45 al enemigo tras muro; sí al visible", () => {
    setBlockers([box(-1, -7.6, 2, -7.4)]); // muro entre el glitchado y el de detrás
    const src = foe(0, -7), hidden = foe(0.5, -8), visible = foe(-3, -7);
    const r = rig([src.as, hidden.as, visible.as]);
    expect(r.fx.use(makeGadget(1, "glitch", "comun"))).toBe(true);
    r.onHit.mockClear();
    for (let i = 0; i < 30; i++) r.fx.update(0.04); // 1,2 s: varios ticks de 0,8 s
    const hit = r.onHit.mock.calls.map((c) => c[0] as Dummy);
    expect(hit.length).toBeGreaterThan(0);
    expect(hit).not.toContain(hidden.as);
    expect(hit).toContain(visible.as);
    // Sin muro, el de detrás (más cercano) sí recibe el rayo
    setBlockers([]);
    const r2 = rig([src.as, hidden.as, visible.as]);
    r2.fx.use(makeGadget(2, "glitch", "comun"));
    r2.onHit.mockClear();
    for (let i = 0; i < 30; i++) r2.fx.update(0.04);
    expect(r2.onHit.mock.calls.map((c) => c[0] as Dummy)).toContain(hidden.as);
  });
});
