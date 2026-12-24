// Sonda del subbloque muslo en Dummy.build (dummies.ts thighProbe): apagada por
// defecto y sin efecto; encendida subdivide sin cambiar conteos observables.
// La medición vive en tools/dummybuildthigh-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, thighProbe, type DummyLook } from "../src/game/dummies";

const overlay = { appendChild: () => {} } as unknown as HTMLElement;
Dummy.weaponProvider = null;
const LOOK: DummyLook = { suit: 0x111111, dark: 0x222222, vest: 0x333333, bulk: 1, extras: ["helmet", "pads"] };

function conteos(d: Dummy) {
  let mallas = 0, grupos = 0, mallasPiernas = 0, muslos = 0;
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown>; legs?: THREE.Object3D[]; knees?: THREE.Object3D[] };
  for (const pierna of x.legs ?? []) pierna.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      mallasPiernas++;
      const g = m.geometry as THREE.CapsuleGeometry;
      if (g.type === "CapsuleGeometry" && Math.abs((g.parameters?.radius ?? -1) - 0.09) < 1e-9) muslos++;
    }
  });
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    piernas: x.legs?.length ?? -1, rodillas: x.knees?.length ?? -1, mallasPiernas, muslos,
    hp: d.layers[0].value, max: d.layers[0].max,
  };
}
function corrida(kind: keyof typeof KINDS, conSonda: boolean) {
  thighProbe.reset();
  thighProbe.on = conSonda;
  let snap: ReturnType<typeof conteos> | null = null;
  for (let i = 0; i < 12; i++) {
    const d = new Dummy({ ...KINDS[kind] }, `test-${kind}`, new THREE.Vector3(0, 0, 0), overlay, () => {}, LOOK);
    if (i === 0) snap = conteos(d);
  }
  thighProbe.on = false;
  const propia = thighProbe.geoMs + thighProbe.restoMs;
  return {
    snap,
    calls: thighProbe.calls, total: thighProbe.totalMs,
    suma: propia, resto: thighProbe.totalMs - thighProbe.ajenoMs,
  };
}
function caso(kind: keyof typeof KINDS) {
  expect(thighProbe.on).toBe(false);
  const sinSonda = corrida(kind, false);
  expect(sinSonda.calls).toBe(0);
  expect(sinSonda.total).toBe(0);
  const conSonda = corrida(kind, true);
  expect(conSonda.snap).toEqual(sinSonda.snap);
  expect(conSonda.calls).toBe(12);
  expect(conSonda.total).toBeGreaterThan(0);
  expect(Math.abs(conSonda.suma - conSonda.resto)).toBeLessThanOrEqual(Math.max(0.05, conSonda.resto * 0.15));
  thighProbe.reset();
}

describe("dummybuildthigh-costes: sonda del subbloque muslo apagada y sin efecto", () => {
  it("basic: mismos conteos encendida que apagada", () => { caso("basic"); });
  it("cyberrifle: mismos conteos encendida que apagada", () => { caso("cyberrifle"); });
  it("guardian: mismos conteos encendida que apagada", () => { caso("guardian"); });
});
