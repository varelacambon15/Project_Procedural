// Sonda del interior de Dummy.build (dummies.ts buildProbe): apagada por
// defecto y sin efecto; encendida subdivide sin cambiar conteos observables.
// La medición vive en tools/dummybuild-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, buildProbe, type DummyLook } from "../src/game/dummies";

const overlay = { appendChild: () => {} } as unknown as HTMLElement;
Dummy.weaponProvider = null;
const LOOK: DummyLook = { suit: 0x111111, dark: 0x222222, vest: 0x333333, bulk: 1, extras: ["helmet", "pads"] };

function conteos(d: Dummy) {
  let mallas = 0, grupos = 0;
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown> };
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    hp: d.layers[0].value, max: d.layers[0].max,
  };
}
function corrida(kind: keyof typeof KINDS, conSonda: boolean) {
  buildProbe.reset();
  buildProbe.on = conSonda;
  let snap: ReturnType<typeof conteos> | null = null;
  for (let i = 0; i < 12; i++) {
    const d = new Dummy({ ...KINDS[kind] }, `test-${kind}`, new THREE.Vector3(0, 0, 0), overlay, () => {}, LOOK);
    if (i === 0) snap = conteos(d);
  }
  buildProbe.on = false;
  return {
    snap,
    calls: buildProbe.calls, total: buildProbe.totalMs,
    suma: buildProbe.glbMs + buildProbe.legsMs + buildProbe.torsoMs + buildProbe.armsMs + buildProbe.headMs + buildProbe.armorMs + buildProbe.dressMs + buildProbe.gunMs + buildProbe.shieldMs,
  };
}
function caso(kind: keyof typeof KINDS) {
  expect(buildProbe.on).toBe(false);
  const sinSonda = corrida(kind, false);
  expect(sinSonda.calls).toBe(0);
  expect(sinSonda.total).toBe(0);
  const conSonda = corrida(kind, true);
  expect(conSonda.snap).toEqual(sinSonda.snap);
  expect(conSonda.calls).toBe(12);
  expect(conSonda.total).toBeGreaterThan(0);
  expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
  buildProbe.reset();
}

describe("dummybuild-costes: sonda del interior de build apagada y sin efecto", () => {
  it("basic: mismos conteos encendida que apagada", () => { caso("basic"); });
  it("cyberrifle: mismos conteos encendida que apagada", () => { caso("cyberrifle"); });
  it("guardian: mismos conteos encendida que apagada", () => { caso("guardian"); });
});
