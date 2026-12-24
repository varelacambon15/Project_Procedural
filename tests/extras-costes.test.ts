// Sonda de la fase de extras (raidextras.ts extrasProbe): apagada por defecto y sin efecto; encendida acumula ms
// por constructor (secreta/atajo/reto dentro de build()). La medición vive en tools/extras-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { extrasProbe } from "../src/game/raidextras";

const conteos = (r: ReturnType<typeof rig>) => {
  let mallas = 0;
  (r.raid as unknown as { group: THREE.Group }).group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; });
  const plan = (r.map as unknown as { extras?: { secret: unknown; shortcut: unknown; dare: unknown } }).extras;
  return {
    salas: r.map.rooms.length,
    pasillos: r.map.corridors.length,
    colliders: r.colliders.length,
    mallas,
    boxes: (r.raid as unknown as { boxes: unknown[] }).boxes.length,
    covers: r.map.rooms.reduce((a, x) => a + x.covers.length, 0),
    planSecret: plan?.secret ? 1 : 0,
    planShortcut: plan?.shortcut ? 1 : 0,
    planDare: plan?.dare ? 1 : 0,
    estados: (r.raid as unknown as { states: unknown[] }).states.length,
  };
};
const una = () => {
  const r = rig({ raid: { rooms: 6, difficulty: 0, theme: "arena", secrets: true } }, 7);
  const c = conteos(r);
  r.raid.end();
  return c;
};
const unaEncendida = () => {
  extrasProbe.reset(); extrasProbe.on = true; const c = una(); extrasProbe.on = false;
  return {
    c,
    snap: { secretCalls: extrasProbe.secretCalls, shortcutCalls: extrasProbe.shortcutCalls, dareCalls: extrasProbe.dareCalls, secretChildren: extrasProbe.secretChildren, shortcutChildren: extrasProbe.shortcutChildren, dareChildren: extrasProbe.dareChildren },
    extrasMs: extrasProbe.extrasMs,
    suma: extrasProbe.secretMs + extrasProbe.shortcutMs + extrasProbe.dareMs,
  };
};

describe("extras-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y el mismo rig", () => {
    expect(extrasProbe.on).toBe(false);
    extrasProbe.reset();
    const sinSonda = una();
    expect(extrasProbe.extrasMs).toBe(0);
    expect(extrasProbe.secretCalls).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda);
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap);
    expect(e1.snap.secretCalls).toBe(e1.c.planSecret);
    expect(e1.snap.shortcutCalls).toBe(e1.c.planShortcut);
    expect(e1.snap.dareCalls).toBeLessThanOrEqual(e1.c.planDare);
    expect(e1.snap.secretCalls).toBe(1);
    expect(e1.snap.secretChildren).toBeGreaterThan(0);
    expect(e1.extrasMs).toBeGreaterThan(0);
    expect(Math.abs(e1.suma - e1.extrasMs)).toBeLessThanOrEqual(Math.max(5, e1.extrasMs * 0.15));
    extrasProbe.reset();
  });
});
