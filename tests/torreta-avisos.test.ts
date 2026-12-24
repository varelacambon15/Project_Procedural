// Despertar de torreta: la mini-torreta del cibercapitan (squad.ts:242-247) salia sin aviso; el comandante
// ya avisaba con order_suppress (squad.ts:170). Ahora ambos pasan por el emisor puro turretWakeCallout
// (squadai.ts), con la guarda MUTE_KINDS (los mismos mudos de squad.ts:36) y una emision por despliegue.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { Squad, type SquadMember } from "../src/game/squad";
import { MUTE_KINDS, turretWakeCallout } from "../src/game/squadai";
import { robotWind } from "../src/game/enemyai";
import { rng } from "../src/game/raidgen";

const covers = (): { min: { x: number; z: number }; max: { x: number; z: number } }[] => [];
const mk = (num: number, key: string, x = 0, z = 0): SquadMember => ({ num, key, pos: { x, z }, alive: true, sees: true, reach: 20 });
const wakeOf = (callouts: { situacion: string; num: number }[], num: number) => callouts.filter((c) => c.situacion === "order_suppress" && c.num === num).length;

describe("torreta-avisos: emisor puro y relevo por despliegue", () => {
  it("turretWakeCallout: solo quien despliega torreta y puede hablar; mudos y resto a null", () => {
    expect(turretWakeCallout("commander")).toBe("order_suppress");
    expect(turretWakeCallout("cybercaptain")).toBe("order_suppress");
    for (const k of ["warden", "boss", "glitch", "caster"]) { expect(MUTE_KINDS.has(k), k).toBe(true); expect(turretWakeCallout(k), k).toBeNull(); }
    for (const k of ["basic", "gunner", "sniper", "cyberpistol", "turret"]) expect(turretWakeCallout(k), k).toBeNull();
  });
  it("cibercapitan: un aviso por despliegue y ninguno fuera de ese tick (65 s)", () => {
    const cap = mk(1, "cybercaptain"), raso = mk(2, "cyberpistol", 2);
    const sq = new Squad(); let dep = 0, wakes = 0, first = -1;
    for (let t = 0; t <= 65; t += 0.5) {
      const out = sq.tick(0.5, t, [cap, raso], { x: 0, z: 10 }, covers);
      const w = wakeOf(out.callouts, 1);
      if (out.turrets.length) { if (first < 0) first = t; expect(w, `t=${t}`).toBe(1); } else expect(w, `t=${t}`).toBe(0);
      dep += out.turrets.length; wakes += w;
    }
    expect(first).toBeGreaterThanOrEqual(6); expect(first).toBeLessThanOrEqual(8);
    expect(dep).toBeGreaterThanOrEqual(2); expect(wakes).toBe(dep);
  });
  it("comandante intacto: una torreta por combate con su aviso, y el raso no despliega ni avisa", () => {
    const sq = new Squad(), cmd = mk(1, "commander", 0, 12);
    const o1 = sq.tick(0.02, 0, [cmd], { x: 0, z: 0 }, covers);
    expect(o1.turrets).toHaveLength(1); expect(wakeOf(o1.callouts, 1)).toBe(1);
    const o2 = sq.tick(0.02, 0.04, [cmd], { x: 0, z: 0 }, covers);
    expect(o2.turrets).toEqual([]); expect(wakeOf(o2.callouts, 1)).toBe(0);
    const sq2 = new Squad(), raso = mk(2, "cyberpistol", 2);
    let depRaso = 0, wakeRaso = 0;
    for (let t = 0; t <= 65; t += 0.5) { const o = sq2.tick(0.5, t, [raso], { x: 0, z: 10 }, covers); depRaso += o.turrets.length; wakeRaso += wakeOf(o.callouts, 2); }
    expect(depRaso).toBe(0); expect(wakeRaso).toBe(0);
  });
  it("semillas 1/42/1999: cada despliegue del cibercapitan trae exactamente su aviso", () => {
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      const cap = mk(1, "cybercaptain", r() * 4 - 2, r() * 4 - 2), raso = mk(2, "cyberpistol", 3, 1);
      const sq = new Squad(); let dep = 0, woke = 0;
      for (let t = 0; t < 20; t += 0.5) {
        const out = sq.tick(0.5, t, [cap, raso], { x: cap.pos.x + 2, z: cap.pos.z + 10 }, covers);
        dep += out.turrets.length; woke += wakeOf(out.callouts, 1);
        expect(wakeOf(out.callouts, 1), `s${seed} t=${t}`).toBeLessThanOrEqual(out.turrets.length);
      }
      expect(dep, `s${seed}`).toBe(1); expect(woke, `s${seed}`).toBe(1);
    }
  });
  it("los mudos siguen sin hablar en la escuadra (guarda citada de squad.ts:36)", () => {
    const sq = new Squad();
    const ms = [mk(1, "warden", 0, 12), mk(2, "glitch", 3, 12), mk(3, "caster", -3, 12)];
    ms.forEach((m) => (m.sees = false));
    sq.tick(0.02, 0, ms, { x: 0, z: 0 }, covers);
    ms.forEach((m) => (m.sees = true));
    expect(sq.tick(0.02, 0.02, ms, { x: 0, z: 0 }, covers).callouts).toEqual([]);
  });
});

describe("torreta-avisos: intactos citados", () => {
  it("el cue sigue en el banco, SHAFT sigue diciendo sh.sentry y el wind de torreta es 0,4 s", () => {
    expect(readFileSync("src/game/radio.ts", "utf8")).toContain('"order_suppress"');
    expect(readFileSync("src/game/shaftevents.ts", "utf8")).toContain('? "sh.sentry"');
    expect(readFileSync("src/game/waves.ts", "utf8")).toContain("this.radio!.say(c.situacion");
    expect(robotWind("turret")).toBe(0.4);
  });
});
