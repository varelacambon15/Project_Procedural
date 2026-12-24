// Sonda de Squad.tick (squad.ts squadProbe): apagada por defecto y sin efecto; encendida
// subdivide sin cambiar ninguna orden ni aviso. La medición vive en tools/squad-costes.ts.
import { describe, expect, it } from "vitest";
import { Squad, squadProbe, type SquadMember, type SquadOut } from "../src/game/squad";

const PLAYER = { x: 0, z: 0 };
const DT = 1 / 60;
function miembros(sees: boolean): SquadMember[] {
  return [
    { num: 1, key: "cybercaptain", pos: { x: 10, z: 4 }, alive: true, sees, reach: 20, hurt: 0, shots: 0 },
    { num: 2, key: "commander", pos: { x: -9, z: 7 }, alive: true, sees, reach: 20, hurt: 0, shots: 0 },
    { num: 3, key: "medic", pos: { x: -6, z: -10 }, alive: true, sees, reach: 14, hurt: 0, shots: 0 },
    { num: 4, key: "sniper", pos: { x: 16, z: -14 }, alive: true, sees, reach: 30, hurt: 0, shots: 0 },
    { num: 5, key: "cyberrifle", pos: { x: 7, z: 9 }, alive: true, sees, reach: 20, hurt: 0.9, shots: 0 },
    { num: 6, key: "guardian", pos: { x: 3, z: -6 }, alive: true, sees, reach: 0, hurt: 0, shots: 0 },
  ];
}
const env = { los: () => true, open: () => true, threats: [] as never[] };
function serializar(out: SquadOut, agg: { grenades: number; turrets: number; domes: number; mines: number; callouts: number }) {
  const orden = (xs: number[]) => [...xs].sort((a, b) => a - b);
  return {
    goals: [...out.goals.entries()].sort((a, b) => a[0] - b[0]).map(([n, g]) => [n, g ? [g.x, g.z] : null]),
    holding: orden([...out.holding]), running: orden([...out.running]),
    suppress: [...out.suppress.entries()].sort((a, b) => a[0] - b[0]).map(([n, g]) => [n, g.x, g.z]),
    grenades: out.grenades, turrets: out.turrets, domes: out.domes, mines: out.mines, callouts: out.callouts,
    agg,
  };
}
let semilla = 12345;
const aleatorio = () => { semilla ^= semilla << 13; semilla ^= semilla >>> 17; semilla ^= semilla << 5; return ((semilla >>> 0) / 4294967296); };
function corrida(conSonda: boolean, sees: boolean) {
  semilla = 12345;
  const sq = new Squad();
  const members = miembros(sees);
  let now = 0;
  const paso = () => { now += DT; return sq.tick(DT, now, members, PLAYER, () => [], env); };
  for (let i = 0; i < 60; i++) paso();
  squadProbe.reset(); squadProbe.on = conSonda;
  const agg = { grenades: 0, turrets: 0, domes: 0, mines: 0, callouts: 0 };
  let out: SquadOut | undefined;
  for (let i = 0; i < 180; i++) {
    out = paso();
    agg.grenades += out.grenades.length; agg.turrets += out.turrets.length;
    agg.domes += out.domes.length; agg.mines += out.mines.length; agg.callouts += out.callouts.length;
  }
  squadProbe.on = false;
  return {
    snap: serializar(out!, agg),
    calls: squadProbe.calls, roleCalls: squadProbe.roleCalls, total: squadProbe.totalMs,
    suma: squadProbe.prepMs + squadProbe.rolesMs + squadProbe.dynMs + squadProbe.peekMs + squadProbe.hurtMs
      + squadProbe.threatMs + squadProbe.holdSuppMs + squadProbe.avisosMs + squadProbe.grenMs,
  };
}

describe("squad-costes: sonda apagada por defecto y sin efecto", () => {
  it("en combate: no acumula apagada; encendida da las mismas órdenes y avisos", () => {
    expect(squadProbe.on).toBe(false);
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corrida(false, true);
      expect(sinSonda.calls).toBe(0);
      expect(sinSonda.roleCalls).toBe(0);
      expect(sinSonda.total).toBe(0);
      const conSonda = corrida(true, true);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.calls).toBe(180);
      expect(conSonda.roleCalls).toBeGreaterThanOrEqual(5);
      expect(conSonda.total).toBeGreaterThan(0);
      expect(Math.abs(conSonda.suma - conSonda.total)).toBeLessThanOrEqual(Math.max(0.05, conSonda.total * 0.15));
    } finally {
      Math.random = original; squadProbe.on = false; squadProbe.reset();
    }
  });

  it("sin ver al jugador: encendida da la misma salida que apagada", () => {
    const original = Math.random;
    Math.random = aleatorio;
    try {
      const sinSonda = corrida(false, false);
      const conSonda = corrida(true, false);
      expect(conSonda.snap).toEqual(sinSonda.snap);
      expect(conSonda.calls).toBe(180);
    } finally {
      Math.random = original; squadProbe.on = false; squadProbe.reset();
    }
  });
});
