// Hacha arrojadiza, cuchillo que sangra y rebaja de granadas y aparatos (27/12).
import "./cortesdom";
import * as THREE from "three";
import { afterEach, describe, expect, it, vi } from "vitest";
import { Dummy, KINDS } from "../src/game/dummies";
import { GadgetFx, type GadgetHooks } from "../src/game/gadgetfx";
import { GADGET_KINDS, makeGadget, refreshGadget } from "../src/game/gadgets";
import { GRENADE_KINDS, GRENADE_RARITY, GADGET_GRENADE_KINDS, KNIFE_BLEED, makeGrenade, refreshGrenade } from "../src/game/grenades";
import { hacha } from "../src/game/hacha";
import { setBlockers } from "../src/game/projblock";

const foe = (z: number, x = 0) => ({ alive: true, ragdolled: false, kind: { key: "basic", scale: 1 }, center: new THREE.Vector3(x, 1.1, z), aimCenter: new THREE.Vector3(x, 1.2, z), group: new THREE.Group(), push: vi.fn(), sangra: vi.fn() });
function rig(foes: ReturnType<typeof foe>[]) {
  const scene = new THREE.Scene(), onHit = vi.fn(), sound = vi.fn();
  const h: GadgetHooks = { enemies: () => foes as unknown as Dummy[], onHit, colliders: [], shootables: [], view: () => ({ eye: new THREE.Vector3(0, 1.5, 0), dir: new THREE.Vector3(0, 0, -1) }), feet: () => new THREE.Vector3(), lunge() {}, launch() {}, refill() {}, boost() {}, slowTime() {}, moveDir: () => null, teleport() {}, sound };
  return { scene, onHit, sound, fx: new GadgetFx(scene, h) };
}
const corre = (r: ReturnType<typeof rig>, s: number) => { for (let i = 0; i < s * 60; i++) r.fx.update(1 / 60); };
afterEach(() => setBlockers([]));

describe("hacha arrojadiza", () => {
  it("vuela: no pega al salir, sino al llegar, una sola vez y con todo el daño", () => {
    const e = foe(-10), r = rig([e]), g = makeGadget(1, "axe", "comun"); expect(r.fx.use(g)).toBe(true); expect(r.onHit).not.toHaveBeenCalled();
    corre(r, 0.25); expect(r.onHit).not.toHaveBeenCalled(); corre(r, 0.5); expect(r.onHit).toHaveBeenCalledTimes(1); expect(r.onHit.mock.calls[0].slice(2)).toEqual([g.power, "cortante"]); expect(e.push).toHaveBeenCalled(); corre(r, 4); expect(r.onHit).toHaveBeenCalledTimes(1);
  });
  it("se clava en la pared, no la atraviesa y acaba retirándose", () => {
    const e = foe(-10), r = rig([e]), n = r.scene.children.length; setBlockers([new THREE.Box3(new THREE.Vector3(-2, 0, -6), new THREE.Vector3(2, 3, -5.7))]); r.fx.use(makeGadget(1, "axe", "comun")); corre(r, 1); expect(r.onHit).not.toHaveBeenCalled(); expect(r.sound).toHaveBeenCalledWith("axeWall"); corre(r, 6); expect((r.fx as unknown as { hachas: unknown[] }).hachas).toHaveLength(0); expect(n).toBeGreaterThanOrEqual(0);
  });
  it("cae con la distancia y limpiar la zona la quita", () => {
    const r = rig([foe(-60)]); r.fx.use(makeGadget(1, "axe", "comun")); corre(r, 1.4); expect(r.onHit).not.toHaveBeenCalled(); expect(r.sound).toHaveBeenCalledWith("axeWall"); r.fx.use(makeGadget(2, "axe", "comun")); r.fx.clear(); expect((r.fx as unknown as { hachas: unknown[] }).hachas).toHaveLength(0);
  });
  it("mide lo que un tomahawk y no pasa de 3.000 triángulos", () => {
    const h = hacha(), t = new THREE.Box3().setFromObject(h).getSize(new THREE.Vector3()); let n = 0; h.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g) n += (g.index ? g.index.count : g.attributes.position.count) / 3; });
    expect(t.y).toBeGreaterThan(0.38); expect(t.y).toBeLessThan(0.52); expect(t.z).toBeLessThan(0.05); expect(n).toBeLessThan(3000);
  });
});
describe("cuchillo y rebaja", () => {
  it("el cuchillo pega la mitad que antes y deja sangrando; el hacha, lo que pegaba el cuchillo", () => {
    expect(GRENADE_KINDS.knife.damage).toBe(130); expect(GRENADE_KINDS.axe.damage).toBe(260); expect(GRENADE_KINDS.axe.recharge).toBeGreaterThan(GRENADE_KINDS.knife.recharge);
    const e = foe(-5), r = rig([e]), g = makeGadget(1, "knife", "comun"); r.fx.use(g); expect(e.sangra).toHaveBeenCalledWith(g.power * KNIFE_BLEED.share, KNIFE_BLEED.seconds);
  });
  it("el sangrado reparte su daño, se renueva sin sumarse y se acaba", () => {
    const d = new Dummy(KINDS.elite, "x", new THREE.Vector3(), { appendChild: () => {} } as unknown as HTMLElement, () => {}), v = d.health; d.sangra(80, 4); d.sangra(80, 4); for (let i = 0; i < 60 * 5; i++) d.update(1 / 60, new THREE.PerspectiveCamera());
    expect(v - d.health).toBeGreaterThan(65); expect(v - d.health).toBeLessThan(85); expect(d.sangrando).toBe(false);
  });
  it("mismos números en granadas y equipamiento para las que comparten efecto", () => {
    for (const k of [...GADGET_GRENADE_KINDS, "axe"] as const) { expect(GADGET_KINDS[k].power, k).toBe(GRENADE_KINDS[k].damage); expect(GADGET_KINDS[k].recharge, k).toBe(GRENADE_KINDS[k].recharge); }
  });
  it("lo guardado con los números viejos baja al límite de hoy, y lo de hoy no se toca", () => {
    const g = refreshGrenade({ ...makeGrenade(5, "frag", "legendaria"), damage: 480, recharge: 5.6 }); expect(g.damage).toBeLessThanOrEqual(Math.round(220 * GRENADE_RARITY.legendaria.mult * 1.08)); expect(g.recharge).toBeGreaterThan(8);
    for (let s = 1; s < 80; s++) { const a = makeGrenade(s); expect(refreshGrenade(a)).toEqual(a); const b = makeGadget(s); expect(refreshGadget(b)).toEqual(b); }
    expect(refreshGadget({ ...makeGadget(3, "turret", "comun"), power: 27, recharge: 21 })).toMatchObject({ power: 21 });
  });
});
