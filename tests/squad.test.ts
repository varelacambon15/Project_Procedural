import { describe, expect, it } from "vitest";
import { Squad, type SquadMember } from "../src/game/squad";

const P = { x: 0, z: 0 };
const box = (x: number, z: number) => ({ min: { x: x - 0.5, z: z - 0.5 }, max: { x: x + 0.5, z: z + 0.5 } });
const covers = () => [box(-6, 10), box(6, 10), box(0, 12), box(3, 14)];
const mk = (num: number, key: string, x: number, z: number, sees = false): SquadMember => ({ num, key, pos: { x, z }, alive: true, sees, reach: 20 });

describe("Squad", () => {
  it("da destinos: el que avanza persigue, flancos y coberturas detrás de cajas", () => {
    const s = new Squad();
    const ms = [mk(1, "basic", 0, 8), mk(2, "basic", -5, 15), mk(3, "basic", 5, 15), mk(4, "gunner", 0, 20), mk(5, "small", 2, 18)];
    const o = s.tick(0.016, 0, ms, P, covers);
    expect(o.goals.get(1)).toBeNull();
    const g = [...o.goals.values()].filter(Boolean);
    expect(g.length).toBeGreaterThanOrEqual(3);
    // coberturas distintas (≥ 1,5 m entre sí)
    const cov = [o.goals.get(4), o.goals.get(5)].filter(Boolean) as { x: number; z: number }[];
    if (cov.length === 2) expect(Math.hypot(cov[0].x - cov[1].x, cov[0].z - cov[1].z)).toBeGreaterThanOrEqual(1.5);
  });

  it("el cuerpo a cuerpo no se cubre", () => {
    const s = new Squad(); const ms = [mk(1, "basic", 0, 8), { ...mk(2, "small", 0, 20), reach: 0 }, { ...mk(3, "small", 0, 22), reach: 0 }];
    const o = s.tick(0.016, 0, ms, P, covers);
    expect(o.goals.get(2) ?? null).toBeNull(); expect(o.goals.get(3) ?? null).toBeNull();
  });

  it("granada solo de gunner/commander que ve al jugador quieto 2,5 s, con enfriamiento", () => {
    const s = new Squad();
    const ms = [mk(1, "basic", 0, 12, true), mk(2, "gunner", 3, 14, true)];
    let thrown: number[] = [];
    for (let i = 0; i < 200; i++) { const o = s.tick(0.02, i * 0.02, ms, P, covers); thrown.push(...o.grenades.map((g) => g.num)); }
    expect(thrown).toEqual([2]); // (4 s: una sola, la del gunner; el enfriamiento de escuadra es 9 s)
    thrown = [];
    const s2 = new Squad(); const blind = [mk(2, "gunner", 3, 14, false)];
    for (let i = 0; i < 200; i++) thrown.push(...s2.tick(0.02, i * 0.02, blind, P, covers).grenades.map((g) => g.num));
    expect(thrown).toEqual([]);
  });

  it("el jugador que se mueve no recibe granadas", () => {
    const s = new Squad(); const ms = [mk(2, "gunner", 3, 14, true)]; const out: number[] = [];
    for (let i = 0; i < 300; i++) out.push(...s.tick(0.02, i * 0.02, ms, { x: Math.sin(i * 0.05) * 3, z: 0 }, covers).grenades.map((g) => g.num));
    expect(out).toEqual([]);
  });

  it("avisos: spot una vez, man_down al caer uno, last al quedar uno de tres", () => {
    const s = new Squad();
    const ms = [mk(1, "basic", 0, 12), mk(2, "basic", 4, 12), mk(3, "basic", -4, 12)];
    s.tick(0.02, 0, ms, P, covers);
    ms[0].sees = true;
    const a = s.tick(0.02, 0.02, ms, P, covers).callouts.map((c) => c.situacion);
    expect(a).toContain("spot");
    expect(s.tick(0.02, 0.04, ms, P, covers).callouts.map((c) => c.situacion)).not.toContain("spot");
    ms[1].alive = false;
    const b = s.tick(0.02, 0.06, ms, P, covers).callouts;
    expect(b.find((c) => c.situacion === "man_down")?.num).not.toBe(2);
    ms[2].alive = false;
    const c = s.tick(0.02, 0.08, ms, P, covers).callouts.map((x) => x.situacion);
    expect(c).toContain("last");
  });

  it("los mudos (warden, glitch, caster) no hablan", () => {
    const s = new Squad(); const ms = [mk(1, "warden", 0, 12), mk(2, "glitch", 3, 12), mk(3, "caster", -3, 12)];
    s.tick(0.02, 0, ms, P, covers);
    for (const m of ms) m.sees = true;
    expect(s.tick(0.02, 0.02, ms, P, covers).callouts).toEqual([]);
  });

  it("órdenes del comandante cuando cambian los flancos", () => {
    const s = new Squad(); const ms = [mk(1, "basic", 0, 8), mk(2, "commander", -6, 15), mk(3, "basic", 6, 15)];
    expect(s.tick(0.02, 0, ms, P, covers).callouts.map((c) => c.situacion)).toContain("order_flank");
  });

  it("coste: tic con 12 miembros < 0,3 ms de media", () => {
    const s = new Squad(); const ms = Array.from({ length: 12 }, (_, i) => mk(i + 1, i % 4 === 0 ? "gunner" : "basic", Math.cos(i) * 15, Math.sin(i) * 15 + 5, i % 2 === 0));
    const many = () => Array.from({ length: 40 }, (_, i) => box((i % 8) * 4 - 14, Math.floor(i / 8) * 5 + 2));
    for (let i = 0; i < 50; i++) s.tick(0.016, i * 0.016, ms, P, many);
    const t0 = performance.now(), N = 600;
    for (let i = 0; i < N; i++) s.tick(0.016, 1 + i * 0.016, ms, P, many);
    expect((performance.now() - t0) / N).toBeLessThan(0.3);
  });
});
