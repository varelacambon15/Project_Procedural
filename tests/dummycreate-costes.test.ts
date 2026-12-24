// Sonda de creación de Dummy (dummies.ts dummyCreateProbe): apagada por defecto
// y sin efecto; encendida subdivide sin cambiar conteos observables. La medición
// vive en tools/dummycreate-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, dummyCreateProbe, type DummyLook } from "../src/game/dummies";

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
  dummyCreateProbe.reset();
  dummyCreateProbe.on = conSonda;
  const snaps: ReturnType<typeof conteos>[] = [];
  for (let i = 0; i < 12; i++) {
    const d = new Dummy({ ...KINDS[kind] }, `test-${kind}`, new THREE.Vector3(0, 0, 0), overlay, () => {}, LOOK);
    if (i === 0) snaps.push(conteos(d));
  }
  dummyCreateProbe.on = false;
  return {
    snap: snaps[0],
    calls: dummyCreateProbe.calls, total: dummyCreateProbe.totalMs,
    suma: dummyCreateProbe.setupMs + dummyCreateProbe.buildMs + dummyCreateProbe.clipMs + dummyCreateProbe.fuseMs + dummyCreateProbe.asyncMs + dummyCreateProbe.scanMs + dummyCreateProbe.barMs,
  };
}

describe("dummycreate-costes: sonda apagada por defecto y sin efecto", () => {
  it("roller: no acumula apagada; encendida da los mismos conteos", () => {
    expect(dummyCreateProbe.on).toBe(false);
    const sinSonda = corrida("roller", false);
    expect(sinSonda.calls).toBe(0);
    expect(sinSonda.total).toBe(0);
    const conSonda = corrida("roller", true);
    expect(conSonda.snap).toEqual(sinSonda.snap);
    expect(conSonda.calls).toBe(12);
    expect(conSonda.total).toBeGreaterThan(0);
    expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
    dummyCreateProbe.reset();
  });

  it("basic (humanoide primitivo): encendida da los mismos conteos que apagada", () => {
    expect(dummyCreateProbe.on).toBe(false);
    const sinSonda = corrida("basic", false);
    expect(sinSonda.calls).toBe(0);
    expect(sinSonda.total).toBe(0);
    const conSonda = corrida("basic", true);
    expect(conSonda.snap).toEqual(sinSonda.snap);
    expect(conSonda.calls).toBe(12);
    expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
    dummyCreateProbe.reset();
  });
});
