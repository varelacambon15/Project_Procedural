// Telégrafo de rol consumido: roleTelegraph (squadai.ts:223) → aviso (squad.ts:141) → relay (waves.ts:476) → Dummy (dummies.ts).
// La pose se aplica de verdad en update() (lean/dip/roll durante el wind); la fidelidad fina en partida queda no verificada.
import "./cortesdom";
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Dummy, KINDS, ROLE_TELEGRAPH_POSE } from "../src/game/dummies";
import { Squad, type SquadMember } from "../src/game/squad";
import { TELEGRAPH_SECONDS, eliteDownAlert, roleTelegraph, type Tactic } from "../src/game/squadai";
import { rng } from "../src/game/raidgen";

const srcSquad = readFileSync("src/game/squad.ts", "utf8");
const srcWaves = readFileSync("src/game/waves.ts", "utf8");
const srcRadio = readFileSync("src/game/radio.ts", "utf8");
const TACTICS: Tactic[] = ["press", "flank", "cover", "snipe", "shield", "heal", "support"];
const poseOf = (d: Dummy) => (d as unknown as { pose: { lean: number; dip: number; roll: number } }).pose;

function gunner(): Dummy {
  const overlay = (document as unknown as { createElement: (t: string) => HTMLElement }).createElement("div");
  const d = new Dummy({ ...KINDS.gunner }, "tg-test", new THREE.Vector3(), overlay, () => {});
  new THREE.Scene().add(d.group);
  return d;
}
const cam = new THREE.PerspectiveCamera();

describe("consumo en Dummy: pose aplicada durante el wind (dummies.ts)", () => {
  it("los 7 papeles tienen pose en la tabla y se aplican con su wind de 0,5 s", () => {
    expect(TELEGRAPH_SECONDS).toBe(0.5);
    for (const t of TACTICS) {
      const tg = roleTelegraph(t);
      const off = ROLE_TELEGRAPH_POSE[tg.pose];
      expect(off, `${t} (${tg.pose}) sin entrada en ROLE_TELEGRAPH_POSE`).toBeTruthy();
      const d = gunner();
      for (let i = 0; i < 3; i++) d.update(0.1, cam, 800, 600);
      const base = { ...poseOf(d) };
      d.telegraph(tg.pose, tg.wind);
      expect(d.telegraphPose, t).toBe(tg.pose);
      d.update(0.1, cam, 800, 600);
      const mid = poseOf(d);
      expect(d.telegraphT, `${t} wind descontado`).toBeCloseTo(tg.wind - 0.1, 9);
      expect(mid.lean, t).toBeCloseTo(base.lean + (off.lean ?? 0), 9);
      expect(mid.dip, t).toBeCloseTo(base.dip + (off.dip ?? 0), 9);
      expect(mid.roll, t).toBeCloseTo(base.roll + (off.roll ?? 0), 9);
      for (let i = 0; i < 12; i++) d.update(0.1, cam, 800, 600);
      expect(d.telegraphPose, `${t} expira`).toBeNull();
      expect(d.telegraphT, t).toBe(0);
      const end = poseOf(d);
      expect(end.lean, t).toBeCloseTo(base.lean, 9);
      expect(end.dip, t).toBeCloseTo(base.dip, 9);
      expect(end.roll, t).toBeCloseTo(base.roll, 9);
      d.dispose();
    }
  });
  it("pose desconocida o wind no positivo no hacen nada", () => {
    const d = gunner();
    d.telegraph("inventada", 0.5);
    d.telegraph("lean_blade", 0);
    d.telegraph("lean_blade", -1);
    expect(d.telegraphPose).toBeNull();
    expect(d.telegraphT).toBe(0);
    d.dispose();
  });
});

describe("emisión en Squad: pose+wind viajan con el cue", () => {
  const member = (num: number, key: string, x: number, z: number): SquadMember =>
    ({ num, key, pos: { x, z }, alive: true, sees: false, reach: 20 });
  it("semillas 1/42/1999: todo aviso con pose lleva wind 0,5 y el cue de esa pose; cover no se emite", () => {
    const poseToCue = new Map(TACTICS.filter((t) => t !== "cover").map((t) => [roleTelegraph(t).pose, roleTelegraph(t).cue]));
    for (const seed of [1, 42, 1999]) {
      const r = rng(seed);
      const members: SquadMember[] = [member(1, "elite", 12, 0), member(2, "gunner", -14, 4), member(3, "medic", -10, -8), member(4, "sniper", 16, 10), member(5, "guardian", 8, -9)];
      members.forEach((m, i) => { m.pos = { x: m.pos.x + (r() - 0.5) * 4, z: m.pos.z + (r() - 0.5) * 4 }; void i; });
      const squad = new Squad();
      let withPose = 0;
      for (let tick = 0; tick < 80; tick++) {
        members.forEach((m, i) => { m.sees = (((tick >> 2) + i) % 2 === 0); });
        const out = squad.tick(0.25, tick * 0.25, members, { x: 0, z: 0 }, () => [], {});
        for (const c of out.callouts) {
          if (c.pose != null || c.wind != null) {
            withPose++;
            expect(c.wind, `s${seed} ${c.situacion}`).toBe(TELEGRAPH_SECONDS);
            expect(poseToCue.get(c.pose!), `s${seed} pose=${c.pose}`).toBe(c.situacion);
            expect(ROLE_TELEGRAPH_POSE[c.pose!], `s${seed} pose=${c.pose}`).toBeTruthy();
          }
        }
      }
      expect(withPose, `s${seed} avisos con pose`).toBeGreaterThan(0);
    }
    expect(/t\.tactic !== "cover"/.test(srcSquad)).toBe(true); // (squad.ts:140: cover nunca se anuncia)
    expect(/situacion: tg\.cue/.test(srcSquad) && /wind: tg\.wind/.test(srcSquad) && /pose: tg\.pose/.test(srcSquad)).toBe(true);
  });
});

describe("cue y repliegue intactos (citas)", () => {
  it("el cue sigue saliendo por la radio y está en las situaciones declaradas", () => {
    const sits = new Set([...(srcRadio.match(/const SITUATIONS = new Set\(\[([\s\S]*?)\]\);/)?.[1] ?? "").matchAll(/"(\w+)"/g)].map((m) => m[1]));
    for (const t of TACTICS) expect(sits.has(roleTelegraph(t).cue), `${t} cue=${roleTelegraph(t).cue}`).toBe(true);
    expect(/radio!\.say\(c\.situacion, d\.num/.test(srcWaves)).toBe(true); // waves.ts:476 (misma puerta de voz)
    expect(/d\.telegraph\(c\.pose, c\.wind\)/.test(srcWaves)).toBe(true); // (el relay nuevo, sin listener)
  });
  it("eliteDownAlert sigue resolviendo el repliegue y squad.ts sigue oponiéndolo", () => {
    const alert = eliteDownAlert(
      [{ id: 1, pos: { x: 12, z: 0 }, alive: false, kind: "elite" }, { id: 2, pos: { x: 14, z: 0 }, alive: true, kind: "glitch" }, { id: 3, pos: { x: -20, z: 0 }, alive: true, kind: "gunner" }],
      "elite", { x: 12, z: 0 });
    expect(alert?.situacion).toBe("order_retreat");
    expect(/retreatT = RETREAT_SECONDS/.test(srcSquad)).toBe(true);
  });
});
