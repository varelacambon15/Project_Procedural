import { describe, expect, it } from "vitest";
import {
  assignRoles, assignTactics, escortPoint, grenadeReaction, MAX_PRESSING, MAX_SUPPRESSING, MAX_TURRETS_PER_COMBAT,
  medicPost, peekPoints, pickCoverSpot, pickDomeTarget, pressingCount, wantsTurret, type CoverBox, type TacticMember,
} from "../src/game/squadai";
import { Squad, type SquadMember } from "../src/game/squad";

const P = { x: 0, z: 0 };
const m = (id: number, kind: string, x: number, z: number, hurt = 0): TacticMember => ({ id, kind, pos: { x, z }, alive: true, hurt });
const inside = (p: { x: number; z: number }, b: CoverBox) => p.x > b.min.x && p.x < b.max.x && p.z > b.min.z && p.z < b.max.z;

describe("escuadra: invariantes declarados en squadai.ts", () => {
  it("escuadra vacía: ningún reparto ni reacción rompe nada", () => {
    expect(assignTactics([], P).size).toBe(0);
    expect(assignRoles([], P).size).toBe(0);
    expect(grenadeReaction([], P)).toEqual([]);
    expect(pickDomeTarget([], 1)).toBeNull();
    expect(medicPost([], 1, P)).toBeNull();
    expect(escortPoint([], 1, P)).toBeNull();
  });

  it("un solo miembro: presiona (tácticas) o avanza (roles), sin flancos inventados", () => {
    const t = assignTactics([m(1, "cyberpistol", 3, 4)], P);
    expect(t.get(1)).toMatchObject({ tactic: "press", pressing: true });
    expect(pressingCount(t)).toBeLessThanOrEqual(MAX_PRESSING);
    expect(assignRoles([{ id: 1, kind: "cyberpistol", pos: { x: 3, z: 4 }, alive: true }], P).get(1)).toMatchObject({ role: "advance" });
    expect(medicPost([m(1, "medic", 2, 2)], 1, P)).toBeNull();
    expect(escortPoint([m(1, "guardian", 2, 2)], 1, P)).toBeNull();
  });

  it("presión y flancos: como mucho MAX_PRESSING presionando y flancos a lados opuestos", () => {
    const ms = [m(1, "cyberpistol", 0, 5), m(2, "cybershotgun", 1, 6), m(3, "basic", -1, 7), m(4, "cyberpistol", 4, 8), m(5, "basic", -5, 6), m(6, "cyberpistol", 3, 12)];
    const t = assignTactics(ms, P);
    expect(pressingCount(t)).toBeLessThanOrEqual(MAX_PRESSING);
    const flanks = [...t.values()].filter((o) => o.tactic === "flank");
    expect(flanks.length).toBeGreaterThanOrEqual(2);
    expect(new Set(flanks.map((o) => o.side)).size).toBe(2);
    const r = assignRoles(ms.map((x) => ({ id: x.id, kind: x.kind, pos: x.pos, alive: true })), P);
    const adv = [...r.values()].filter((o) => o.role === "advance");
    expect(adv.length).toBeLessThanOrEqual(MAX_PRESSING);
    const rf = [...r.values()].filter((o) => o.role === "flank");
    if (rf.length >= 2) expect(new Set(rf.map((o) => o.side)).size).toBe(2);
  });

  it("granada: la huida queda más lejos del centro que el enemigo y a radio+1 (también en el centro)", () => {
    const at = { x: 0, z: 0 };
    const ms = [m(1, "cyberpistol", 1, 0), m(2, "cyberpistol", 0, 0), m(3, "cyberpistol", 9, 9)];
    const out = grenadeReaction(ms, at, 4.5);
    expect(out.map((o) => o.id)).toEqual([1, 2]);
    for (const o of out) {
      const src = ms.find((x) => x.id === o.id)!;
      expect(Math.hypot(o.flee.x - at.x, o.flee.z - at.z)).toBeCloseTo(5.5);
      expect(Math.hypot(o.flee.x - at.x, o.flee.z - at.z)).toBeGreaterThan(Math.hypot(src.pos.x - at.x, src.pos.z - at.z));
    }
  });

  it("cúpula: solo heridos ≥0,5 dentro del alcance, y el más herido (todos heridos)", () => {
    const ms = [m(1, "medic", 0, 0, 0.9), m(2, "cyberpistol", 3, 0, 0.6), m(3, "cyberrifle", 1, 0, 0.95), m(4, "cyberpistol", 30, 0, 1)];
    expect(pickDomeTarget(ms, 1)?.id).toBe(3);
    expect(pickDomeTarget([m(1, "medic", 0, 0), m(2, "cyberpistol", 3, 0, 0.49)], 1)).toBeNull();
    expect(pickDomeTarget(ms, 99)).toBeNull();
  });

  it("torreta pura: comandante/cibercapitán con deployed<1; nadie más", () => {
    expect(wantsTurret("commander", 0)).toBe(true);
    expect(wantsTurret("commander", MAX_TURRETS_PER_COMBAT)).toBe(false);
    expect(wantsTurret("cybercaptain", 0)).toBe(true);
    expect(wantsTurret("gunner", 0)).toBe(false);
  });

  it("supresión (la cumple el llamador con slice): nunca más de MAX_SUPPRESSING a la vez", () => {
    const sq = new Squad();
    const ms: SquadMember[] = [1, 2, 3, 4].map((i) => ({ num: i, key: "cyberrifle", pos: { x: i * 3, z: 8 }, alive: true, sees: true, reach: 30 }));
    sq.tick(0.1, 0, ms, P, () => []);
    const out = sq.tick(0.5, 0.5, ms.map((x) => ({ ...x, sees: false })), P, () => []);
    expect(out.suppress.size).toBeLessThanOrEqual(MAX_SUPPRESSING);
    expect(out.suppress.size).toBeGreaterThan(0);
  });

  it("pickCoverSpot: la cara oculta de una caja no puede caer dentro de otra solapada", () => {
    const a: CoverBox = { min: { x: -0.8, z: 9 }, max: { x: 0.8, z: 10 } }; // su punto oculto es (0, 10,6)
    const b: CoverBox = { min: { x: -1, z: 10 }, max: { x: 1, z: 11.5 } }; // …y cae dentro de esta
    const sp = pickCoverSpot({ x: 0, z: 11 }, P, [a, b], [], 12)!;
    expect(sp).not.toBeNull();
    expect([a, b].some((x) => inside(sp.at, x))).toBe(false);
    expect(sp.at.z).toBeGreaterThan(11.5);
    // sin alternativa válida dentro de maxDist, null (nunca el punto dentro de la caja vecina)
    expect(pickCoverSpot({ x: 0, z: 11 }, P, [a, b], [], 0.5)).toBeNull();
    // y los puntos de asomarse quedan fuera de la caja guardada
    const peek = peekPoints(sp, P);
    expect(peek.some((q) => inside(q, sp.box))).toBe(false);
  });

  it("sala minúscula: sin cobertura cercana devuelve null, no un punto inventado", () => {
    const far: CoverBox = { min: { x: 20, z: 20 }, max: { x: 21, z: 21 } };
    expect(pickCoverSpot({ x: 0, z: 2 }, P, [far], [], 12)).toBeNull();
    expect(pickCoverSpot({ x: 0, z: 2 }, P, [], [], 12)).toBeNull();
  });
});
