// Auditoría Bloque D (súperes retiradas 24/12): el Motín no pega ni reserva objetivo a través de muros y el
// Leviatán no elige presa ni muerde sin línea de visión. Patrón gadgetfx-los/explosion_los: montaje real de
// SuperPlus (Kit propio, como hace SuperFx) con AnimeFx real y `segmentBlocked` de verdad sobre `setBlockers`.
import "./fakedom";
import { afterEach, describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { setBlockers } from "../src/game/projblock";
import { AnimeFx } from "../src/game/animefx";
import { SuperPlus, type Kit } from "../src/game/superplus";
import { SUPERS } from "../src/game/supers";
import type { Dummy } from "../src/game/dummies";

function malo(x: number, z: number) {
  const d = {
    alive: true, maxHp: 100, kind: { scale: 1 },
    center: new THREE.Vector3(x, 1.1, z), group: { position: new THREE.Vector3(x, 0, z) },
    muzzlePos: (_v: THREE.Vector3) => false, freeze: vi.fn(), push: vi.fn(),
  };
  return { d, as: d as unknown as Dummy };
}

const caja = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));

/** Monta SuperPlus con un Kit igual al que le presta SuperFx (superfx.ts:103), con AnimeFx real compartido. */
function riga(enemigos: Dummy[]) {
  const scene = new THREE.Scene(), onHit = vi.fn(), fx = new AnimeFx(scene);
  const kit: Kit = {
    scene, hooks: { dummies: () => enemigos, onHit, shake: vi.fn(), sound: vi.fn() },
    power: () => 1, dur: (id) => SUPERS[id].active ?? 6, fx: () => fx,
    alive: () => enemigos.filter((d) => d.alive), pie: (o) => new THREE.Vector3(o.x, 0.02, o.z),
    blast: vi.fn(), punch: vi.fn(), slowmo: vi.fn(),
  };
  const presaDe = () => (plus as unknown as { sierpe: { presa: Dummy | null } }).sierpe.presa;
  const foeDe = () => (plus as unknown as { duelos: { foe: Dummy | null }[] }).duelos[0]?.foe;
  const plus = new SuperPlus(kit);
  return { plus, onHit, fx, presaDe, foeDe };
}

const YO = new THREE.Vector3(0, 1, 0);
afterEach(() => setBlockers([]));

describe("Motín: pega y reserva con línea de visión", () => {
  it("el traidor no reserva ni pega a un leal tras muro (antes caía en `c[0]`); sin muro sí, con el daño de siempre", () => {
    setBlockers([caja(0.8, 0, 3.4, 1.2, 3, 4.6)]); // muro entre el traidor (0,1,4) y el leal tapado (2,1,4)
    const traidor = malo(0, 4), tapado = malo(2, 4);
    const enemigos = [traidor.as];
    const r = riga(enemigos);
    expect(r.plus.trigger("mutiny", YO)).toBe(true);
    enemigos.push(tapado.as); // el leal llega después de la invocación: solo cuenta para el reparto
    r.plus.tick("mutiny", 0.05, 1.3, YO); // reparto (reparto=0) y cd del traidor vencidos de una vez
    expect(r.foeDe()).toBeNull(); // sin reserva a ciegas
    r.fx.update(0.2); // vacía la cola de golpes demorados
    expect(r.onHit).not.toHaveBeenCalled(); // ni daño a través del muro

    setBlockers([]); // control: sin muro reserva al tapado y le pega (70 = max(70, 100·0,2)·1/1, intacto)
    const traidor2 = malo(0, 4), leal2 = malo(2, 4);
    const enemigos2 = [traidor2.as];
    const r2 = riga(enemigos2);
    expect(r2.plus.trigger("mutiny", YO)).toBe(true);
    enemigos2.push(leal2.as);
    r2.plus.tick("mutiny", 0.05, 1.3, YO);
    expect(r2.foeDe()).toBe(leal2.as);
    r2.fx.update(0.2);
    expect(r2.onHit).toHaveBeenCalledWith(leal2.as, expect.anything(), 70, null);
  });

  it("entre leales a la vista sigue eligiendo al más cercano (la selección no cambia)", () => {
    const traidor = malo(0, 4), cerca = malo(0, 6), lejos = malo(3, 8);
    const enemigos = [traidor.as];
    const r = riga(enemigos);
    expect(r.plus.trigger("mutiny", YO)).toBe(true);
    enemigos.push(cerca.as, lejos.as);
    r.plus.tick("mutiny", 0.05, 1.3, YO);
    expect(r.foeDe()).toBe(cerca.as); // a 2 m por delante del lejano a 5 m
});
});

describe("Leviatán: presa y mordisco con línea de visión", () => {
  it("no elige presa tras el muro ni fuera de alcance (antes caía en `list[0]`); a la vista sí", () => {
    setBlockers([caja(-3, -10, -9, 3, 6, -8.1)]); // delante de la cabeza (nace en z=-8); la presa queda detrás
    const presa = malo(0, -16);
    let r = riga([presa.as]);
    expect(r.plus.trigger("leviathan", YO)).toBe(true);
    for (let t = 0.05; t <= 0.7; t += 0.05) r.plus.tick("leviathan", t, 0.05, YO); // la elección vence con cd 0,55
    expect(r.presaDe()).toBeNull();

    setBlockers([]); // control: sin muro la reserva
    r = riga([presa.as]);
    expect(r.plus.trigger("leviathan", YO)).toBe(true);
    for (let t = 0.05; t <= 0.7; t += 0.05) r.plus.tick("leviathan", t, 0.05, YO);
    expect(r.presaDe()).toBe(presa.as);
  });

  it("fuera de alcance ya no reserva a ciegas (antes `list[0]`)", () => {
    const lejos = malo(0, -50); // a 50 m > range 40
    const r = riga([lejos.as]);
    expect(r.plus.trigger("leviathan", YO)).toBe(true);
    for (let t = 0.05; t <= 0.7; t += 0.05) r.plus.tick("leviathan", t, 0.05, YO);
    expect(r.presaDe()).toBeNull();
    expect(r.onHit).not.toHaveBeenCalled();
  });

  it("el mordisco no daña a través del muro; sin muro sí, con el daño de siempre", () => {
    setBlockers([caja(-1, -1, -8.45, 1, 4, -8.25)]); // pared fina entre la boca (z=-8) y la víctima (z=-8,6)
    const victima = malo(0, -8.6);
    let r = riga([victima.as]);
    expect(r.plus.trigger("leviathan", YO)).toBe(true);
    for (let t = 0.05; t <= 0.6; t += 0.05) r.plus.tick("leviathan", t, 0.05, YO); // la cabeza asciende por delante del muro
    expect(r.onHit).not.toHaveBeenCalled();
    expect(victima.d.freeze).not.toHaveBeenCalled();

    setBlockers([]); // control: sin muro muerde al primer tick (520 = (520 ?? 520)·power, intacto)
    r = riga([victima.as]);
    expect(r.plus.trigger("leviathan", YO)).toBe(true);
    r.plus.tick("leviathan", 0.05, 0.05, YO);
    expect(r.onHit).toHaveBeenCalledWith(victima.as, expect.anything(), 520, "electrico");
    expect(victima.d.freeze).toHaveBeenCalled();
  });
});