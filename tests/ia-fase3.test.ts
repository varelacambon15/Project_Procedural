// Decisiones de la escuadra que completan las fases 2 y 3 del plan de IA: supresión, granada al escondido, retirada del
// malherido, asomarse y reacción a tus granadas (la pelea entera, con enemigos de verdad, está en ia-escuadra-sim).
import { describe, expect, it } from "vitest";
import { Squad, type SquadEnv, type SquadMember, type SquadOut } from "../src/game/squad";
import { MAX_SUPPRESSING, PEEK_HIDE, SUPPRESS_SECONDS, peekPoints, pickCoverSpot, wantsHurtRetreat } from "../src/game/squadai";

const DT = 0.05, m = (num: number, key: string, x: number, z: number, sees = true, extra: Partial<SquadMember> = {}): SquadMember => ({ num, key, pos: { x, z }, alive: true, sees, reach: 22, hurt: 0, ...extra });
/** Avanza `s` segundos y devuelve el último paso y todo lo que ha salido. */
function run(sq: Squad, ms: SquadMember[], pl: { x: number; z: number }, s: number, env: SquadEnv = {}, t0 = 0, covers: Parameters<typeof pickCoverSpot>[2] = []) {
  const all: SquadOut[] = []; for (let t = 0; t < s; t += DT) all.push(sq.tick(DT, t0 + t, ms, pl, () => [...covers], env)); return { last: all[all.length - 1], all };
}

describe("fases 2 y 3 de la IA", () => {
  it("supresión: al perderte, dos como mucho disparan al último sitio donde te vieron, y se cansan", () => {
    const sq = new Squad(), ms = [m(1, "cybershotgun", 0, 8), m(2, "cyberrifle", -3, 12), m(3, "cyberrifle", 3, 12), m(4, "cyberelite", 0, 14), m(5, "sniper", 0, 20)], pl = { x: 0, z: 0 };
    run(sq, ms, pl, 1); for (const x of ms) x.sees = false; const hid = { x: 6, z: -4 };
    const a = run(sq, ms, hid, 1, {}, 1); expect(a.last.suppress.size).toBeGreaterThan(0); expect(a.last.suppress.size).toBeLessThanOrEqual(MAX_SUPPRESSING);
    for (const at of a.last.suppress.values()) expect(at).toEqual({ x: 0, z: 0 }); // (no saben dónde estás ahora)
    expect(a.last.suppress.has(5)).toBe(false); expect(a.last.suppress.has(1)).toBe(false);
    expect(run(sq, ms, hid, SUPPRESS_SECONDS, {}, 2).last.suppress.size).toBe(0);
  });
  it("escondido: una granada al último sitio donde te vieron, solo tras 2,5 s y con sitio de sobra", () => {
    const sq = new Squad(), ms = [m(1, "gunner", 0, 12), m(2, "cyberrifle", 4, 13)]; run(sq, ms, { x: 0, z: 0 }, 1); for (const x of ms) x.sees = false;
    const early = run(sq, ms, { x: 3, z: -3 }, 2, {}, 1); expect(early.all.flatMap((o) => o.grenades).length).toBe(0);
    const late = run(sq, ms, { x: 3, z: -3 }, 2, {}, 3).all.flatMap((o) => o.grenades); expect(late.length).toBe(1); expect(late[0].at).toEqual({ x: 0, z: 0 });
    const never = new Squad(); expect(run(never, [m(1, "gunner", 0, 12, false)], { x: 0, z: 0 }, 8).all.flatMap((o) => o.grenades).length).toBe(0); // (si no te han visto nunca, no)
  });
  it("malherido: se retira una sola vez, y no si está solo ni si es de los que aguantan", () => {
    const sq = new Squad(), ms = [m(1, "cyberrifle", 0, 9, true, { hurt: 0.8 }), m(2, "cyberelite", 4, 9)], pl = { x: 0, z: 0 };
    const a = run(sq, ms, pl, 1); expect(a.last.running.has(1)).toBe(true); expect(Math.hypot(a.last.goals.get(1)!.x, a.last.goals.get(1)!.z)).toBeGreaterThan(9);
    expect(run(sq, ms, pl, 6, {}, 1).last.running.has(1)).toBe(false); expect(run(sq, ms, pl, 6, {}, 7).all.some((o) => o.running.has(1))).toBe(false);
    expect(wantsHurtRetreat("cyberrifle", 0.9, 0, false)).toBe(false); expect(wantsHurtRetreat("large", 0.9, 3, false)).toBe(false); expect(wantsHurtRetreat("commander", 0.9, 3, false)).toBe(false);
  });
  it("granada a los pies: tardan un instante, salen del radio por el lado libre y el escudo aguanta", () => {
    const sq = new Squad(), ms = [m(1, "cyberrifle", 1, 10), m(2, "guardian", -1, 10), m(3, "cyberelite", 0, 30)], g = { id: 1, at: { x: 0, z: 10 }, r: 4, age: 0.1 };
    const env: SquadEnv = { threats: [g], open: (_a, b) => b.x < 3 }; // (a la derecha hay pared)
    expect(run(sq, ms, { x: 0, z: 0 }, 0.1, env).last.running.size).toBe(0); g.age = 0.6;
    const o = run(sq, ms, { x: 0, z: 0 }, 0.1, env, 1).last; expect([...o.running]).toEqual([1]); const to = o.goals.get(1)!; expect(Math.hypot(to.x, to.z - 10)).toBeGreaterThan(4); expect(to.x).toBeLessThan(3);
  });
  it("cobertura alta: escondido y asomado se alternan, y asomado ve al jugador", () => {
    const b = { min: { x: -0.8, z: 9 }, max: { x: 0.8, z: 10 } }, pl = { x: 0, z: 0 }, sp = pickCoverSpot({ x: 0, z: 11 }, pl, [b], [])!;
    for (const q of peekPoints(sp, pl)) expect(Math.abs(q.x)).toBeGreaterThan(1.2);
    const sq = new Squad(), ms = [m(1, "cybershotgun", 0, 6), m(2, "cyberrifle", sp.at.x, sp.at.z, false)], los = (f: { x: number; z: number }) => Math.abs(f.x) > 1.1, out: boolean[] = [];
    for (let t = 0; t < 12; t += DT) { const o = sq.tick(DT, t, ms, pl, () => [b], { los, open: () => true }), g = o.goals.get(2); if (g) { ms[1].pos = { ...g }; ms[1].sees = los(g); out.push(ms[1].sees); } }
    const turns = out.filter((x, i) => i > 0 && x !== out[i - 1]).length; expect(turns).toBeGreaterThanOrEqual(5); expect(out.filter((x) => !x).length * DT).toBeGreaterThan(PEEK_HIDE * 2);
  });
});
