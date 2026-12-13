import { describe, expect, it } from "vitest";
import { OBJECTIVE_BASE, OBJECTIVE_DOUBLE_FROM, OBJECTIVE_FROM_WAVE, OBJECTIVE_PER_WAVE, WaveObjective } from "../src/game/waveobjectives";

/** `rnd` fijo para forzar un tipo de objetivo (0 → clean, 0.26 → head, 0.51 → quick, 0.76 → noreload). */
const pick = (v: number) => () => v;

describe("objetivos secundarios de oleada", () => {
  it("no hay objetivo en la primera oleada y sí desde la segunda", () => {
    const o = new WaveObjective();
    o.begin(1, 0, pick(0));
    expect(o.active).toBe(false);
    o.begin(OBJECTIVE_FROM_WAVE, 0, pick(0));
    expect(o.active).toBe(true);
    expect(o.kind).toBe("clean");
  });

  it("clean falla al recibir daño y no paga", () => {
    const o = new WaveObjective();
    o.begin(3, 10, pick(0));
    o.damage();
    expect(o.failed).toBe(true);
    expect(o.finish(30)).toBe(0);
  });

  it("clean sin daño paga base + extra por oleada", () => {
    const o = new WaveObjective();
    o.begin(3, 10, pick(0));
    expect(o.finish(30)).toBe(OBJECTIVE_BASE + OBJECTIVE_PER_WAVE * 3);
    expect(o.done).toBe(true);
  });

  it("head pide bajas a la cabeza y la oleada 6+ pide una más", () => {
    const o = new WaveObjective();
    o.begin(2, 0, pick(0.26));
    expect(o.kind).toBe("head");
    const need = o.def!.target!;
    for (let i = 0; i < need - 1; i++) o.hit(true);
    expect(o.finish(20)).toBe(0);
    o.hit(true);
    expect(o.finish(20)).toBeGreaterThan(0);

    const hard = new WaveObjective();
    hard.begin(OBJECTIVE_DOUBLE_FROM + 1, 0, pick(0.26));
    expect(hard.def!.target!).toBe(need + 1);
    for (let i = 0; i < need; i++) hard.hit(true);
    expect(hard.finish(20)).toBe(0);
  });

  it("quick exige terminar dentro del tiempo y noreload falla al recargar", () => {
    const q = new WaveObjective();
    q.begin(2, 100, pick(0.51));
    expect(q.kind).toBe("quick");
    expect(q.finish(100 + q.def!.time! + 1)).toBe(0);
    const q2 = new WaveObjective(); q2.begin(2, 100, pick(0.51));
    expect(q2.finish(100 + 5)).toBeGreaterThan(0);

    const n = new WaveObjective();
    n.begin(2, 0, pick(0.76));
    expect(n.kind).toBe("noreload");
    n.reload();
    expect(n.finish(30)).toBe(0);
  });
});