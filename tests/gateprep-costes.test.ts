// Sonda de prepare() en runtime (gates.ts gateProbe): apagada por defecto y sin efecto; encendida acumula la
// primera creacion de hojas y las repeticiones idempotentes. La medicion vive en tools/gateprep-costes.ts.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { rig } from "./salabot";
import { Gate, gateProbe } from "../src/game/gates";

const mallasDe = (g: THREE.Group) => { let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++; }); return n; };
interface GateLike { prepare(): void; set(g: "closed"): void }
const todas = (r: ReturnType<typeof rig>) => [...(r.raid as unknown as { gates: Map<number, GateLike[]> }).gates.values()].flat();

const una = () => {
  const r = rig({ raid: { rooms: 4, difficulty: 0, theme: "arena" } }, 7);
  const gs = todas(r);
  const antes = gs.reduce((a, g) => a + mallasDe((g as unknown as Gate).group), 0);
  for (const g of gs) g.prepare();
  const trasPrimera = gs.reduce((a, g) => a + mallasDe((g as unknown as Gate).group), 0);
  for (const g of gs) { g.prepare(); g.set("closed"); }
  const trasSegunda = gs.reduce((a, g) => a + mallasDe((g as unknown as Gate).group), 0);
  const c = {
    salas: r.map.rooms.length,
    pasillos: r.map.corridors.length,
    colliders: r.colliders.length,
    compuertas: gs.length,
    antes, trasPrimera, trasSegunda,
    estados: (r.raid as unknown as { states: unknown[] }).states.length,
  };
  r.raid.end();
  return c;
};
const unaEncendida = () => {
  gateProbe.reset(); gateProbe.on = true; const c = una(); gateProbe.on = false;
  return {
    c,
    snap: { realCalls: gateProbe.realCalls, repeatCalls: gateProbe.repeatCalls, leafMeshes: gateProbe.leafMeshes },
    suma: gateProbe.realMs + gateProbe.repeatMs,
  };
};

describe("gateprep-costes: sonda apagada por defecto y sin efecto", () => {
  it("apagada: no acumula; encendida dos veces da los mismos conteos y prepare es idempotente", () => {
    expect(gateProbe.on).toBe(false);
    gateProbe.reset();
    const sinSonda = una();
    expect(gateProbe.realCalls).toBe(0);
    expect(gateProbe.repeatCalls).toBe(0);
    const e1 = unaEncendida();
    const e2 = unaEncendida();
    expect(e1.c).toEqual(sinSonda);
    expect(e2.c).toEqual(sinSonda);
    expect(e1.snap).toEqual(e2.snap);
    expect(e1.snap.realCalls).toBe(e1.c.compuertas);
    expect(e1.snap.repeatCalls).toBe(e1.c.compuertas * 2);
    expect(e1.c.trasPrimera).toBe(e1.c.trasSegunda);
    expect(e1.c.trasPrimera - e1.c.antes).toBe(e1.snap.leafMeshes);
    expect(e1.snap.leafMeshes).toBeGreaterThan(0);
    gateProbe.reset();
  });

  it("Gate directo: prepare crea hojas una vez; la segunda llamada no cambia las mallas", () => {
    const g = new Gate(2);
    const antes = mallasDe(g.group);
    g.prepare();
    const tras = mallasDe(g.group);
    g.prepare();
    expect(mallasDe(g.group)).toBe(tras);
    expect(tras).toBeGreaterThan(antes);
  });
});
