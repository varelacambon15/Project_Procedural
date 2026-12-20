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

  it("fase 2: el comandante despliega una torreta por combate y el sanitario pone cúpula al herido", () => {
    const s = new Squad();
    const cmd = mk(1, "commander", 0, 12, true);
    const o1 = s.tick(0.02, 0, [cmd], P, covers);
    expect(o1.turrets).toHaveLength(1);
    expect(o1.turrets[0].num).toBe(1);
    expect(Math.hypot(o1.turrets[0].at.x - 0, o1.turrets[0].at.z - 12)).toBeLessThan(2);
    expect(o1.callouts.map((c) => c.situacion)).toContain("order_suppress");
    expect(s.tick(0.02, 0.04, [cmd], P, covers).turrets).toEqual([]); // (una por combate)
    cmd.alive = false; s.tick(0.02, 0.06, [cmd], P, covers); // (combate acabado: se resetea)
    cmd.alive = true;
    expect(s.tick(0.02, 0.08, [cmd], P, covers).turrets).toHaveLength(1);

    const s2 = new Squad();
    const medic = mk(1, "medic", 1, 12, true), hurt = { ...mk(2, "basic", 0, 12, true), hurt: 0.7 };
    let domes = 0, target = 0;
    for (let i = 0; i < 40; i++) { const o = s2.tick(0.02, i * 0.02, [medic, hurt], P, covers); domes += o.domes.length; target = o.domes[0]?.target ?? target; }
    expect(domes).toBe(1); expect(target).toBe(2); // (y el enfriamiento de 14 s evita repetir)
    expect(s2.tick(0.02, 0.8, [medic, { ...hurt, hurt: 0.1 }], P, covers).domes).toEqual([]);
  });

  it("fase 3: francotirador cambia de puesto tras dos disparos y deja mina si te acercas", () => {
    const s = new Squad();
    const sn = { ...mk(1, "sniper", 0, 22, false), shots: 2 };
    const o = s.tick(0.02, 0, [sn], P, covers);
    const g = o.goals.get(1);
    expect(g).not.toBeNull();
    expect(Math.hypot(g!.x, g!.z)).toBeCloseTo(22, 5);
    expect(Math.hypot(g!.x - sn.pos.x, g!.z - sn.pos.z)).toBeGreaterThan(1);

    const s2 = new Squad();
    const close = mk(1, "sniper", 0, 5, true);
    const m1 = s2.tick(0.02, 0, [close], P, covers);
    expect(m1.mines).toEqual([{ num: 1, at: { x: 0, z: 5 } }]);
    expect(m1.goals.get(1)!.z).toBeCloseTo(22, 5); // (huye al radial opuesto)
    expect(s2.tick(0.02, 0.04, [close], P, covers).mines).toEqual([]); // (enfriamiento)
  });

  it("fase 3: large carga recto y avisa; guardián escolta; élite caído ordena retirada", () => {
    const s = new Squad();
    const lg = mk(1, "large", 0, 8, true);
    const o1 = s.tick(0.02, 0, [lg], P, covers);
    expect(o1.goals.get(1)).toBeNull();
    expect(o1.callouts.filter((c) => c.situacion === "charge")).toHaveLength(1);
    expect(s.tick(0.02, 0.04, [lg], P, covers).callouts.filter((c) => c.situacion === "charge")).toHaveLength(0);

    const s2 = new Squad();
    const guardi = mk(1, "guardian", 0, 6, false), ally = mk(2, "basic", 0, 12, false);
    const og = s2.tick(0.02, 0, [guardi, ally], P, covers).goals.get(1)!;
    expect(og).not.toBeNull();
    expect(og.z).toBeGreaterThan(10); expect(og.z).toBeLessThan(12); // (entre el aliado y el jugador)

    const s3 = new Squad();
    const elite = mk(1, "elite", 0, 8, false), foot = mk(2, "basic", 0, 10, false);
    s3.tick(0.02, 0, [elite, foot], P, covers);
    elite.alive = false;
    const dead = s3.tick(0.02, 0.04, [elite, foot], P, covers);
    expect(dead.callouts.map((c) => c.situacion)).toContain("order_retreat");
    const ret = s3.tick(0.02, 0.06, [elite, foot], P, covers).goals.get(2)!;
    expect(ret.z).toBeCloseTo(18, 5); expect(ret.x).toBeCloseTo(0, 5); // (repliegue por su radial)
  });
});
