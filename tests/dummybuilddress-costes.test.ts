// Sonda del subbloque dress en Dummy.build (dummies.ts dressProbe, bulkUp +
// dressKind): apagada por defecto y sin efecto; encendida subdivide sin
// cambiar conteos observables. La medicion vive en
// tools/dummybuilddress-costes.ts.
import "./cortesdom";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { Dummy, KINDS, dressProbe, type DummyLook } from "../src/game/dummies";

const overlay = { appendChild: () => {} } as unknown as HTMLElement;
Dummy.weaponProvider = null;
const LOOK: DummyLook = { suit: 0x111111, dark: 0x222222, vest: 0x333333, bulk: 1, extras: ["helmet", "pads"] };

function conteos(d: Dummy) {
  let mallas = 0, grupos = 0, mallasPiernas = 0, acolchados = 0;
  const x = d as unknown as { mats?: unknown[]; own?: Set<unknown>; legs?: THREE.Object3D[]; knees?: THREE.Object3D[]; huntch?: number };
  for (const pierna of x.legs ?? []) pierna.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!m.isMesh) return;
    mallasPiernas++;
    const p = (m.geometry as THREE.BoxGeometry).parameters;
    if (m.geometry.type === "BoxGeometry" && p && Math.abs(p.width - 0.17) < 1e-9 && Math.abs(p.height - 0.3) < 1e-9) acolchados++;
  });
  d.group.traverse((o) => { if ((o as THREE.Mesh).isMesh) mallas++; if (o.isGroup) grupos++; });
  return {
    mallas, grupos, mats: x.mats?.length ?? -1, hitboxes: d.hitboxes.length,
    propios: x.own?.size ?? -1, extras: d.look?.extras?.join("+") ?? "",
    piernas: x.legs?.length ?? -1, rodillas: x.knees?.length ?? -1, mallasPiernas, acolchados,
    huntch: x.huntch ?? -1,
    hp: d.layers[0].value, max: d.layers[0].max,
  };
}
function corrida(kind: keyof typeof KINDS, conSonda: boolean) {
  dressProbe.on = false;
  // Calentamiento fuera de medida: la primera llamada compila bulkUp/dressKind
  // antes de la primera marca y quedaria como hueco suma/total.
  new Dummy({ ...KINDS[kind] }, `test-${kind}`, new THREE.Vector3(0, 0, 0), overlay, () => {}, LOOK);
  dressProbe.reset();
  dressProbe.on = conSonda;
  let snap: ReturnType<typeof conteos> | null = null;
  for (let i = 0; i < 12; i++) {
    const d = new Dummy({ ...KINDS[kind] }, `test-${kind}`, new THREE.Vector3(0, 0, 0), overlay, () => {}, LOOK);
    if (i === 0) snap = conteos(d);
  }
  dressProbe.on = false;
  const suma = dressProbe.matsMs + dressProbe.cascoMs + dressProbe.torsoMs + dressProbe.mochilaMs + dressProbe.muslosMs + dressProbe.kindMs;
  return { snap, calls: dressProbe.calls, total: dressProbe.totalMs, suma };
}
function caso(kind: keyof typeof KINDS) {
  expect(dressProbe.on).toBe(false);
  const sinSonda = corrida(kind, false);
  expect(sinSonda.calls).toBe(0);
  expect(sinSonda.total).toBe(0);
  const conSonda = corrida(kind, true);
  expect(conSonda.snap).toEqual(sinSonda.snap);
  expect(conSonda.calls).toBe(12);
  expect(conSonda.total).toBeGreaterThan(0);
  expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
  dressProbe.reset();
}

describe("dummybuilddress-costes: sonda del subbloque dress apagada y sin efecto", () => {
  it("basic: mismos conteos encendida que apagada", () => { caso("basic"); });
  it("cyberrifle: mismos conteos encendida que apagada", () => { caso("cyberrifle"); });
  it("guardian: mismos conteos encendida que apagada", () => { caso("guardian"); });
});
