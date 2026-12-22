// Encargo 78: tests de la secuenciación de la pantalla de carga (lógica pura, sin DOM ni WebGL).
import { describe, expect, it } from "vitest";
import { LOAD_MIN_MS, LOAD_TIP_COUNT, pickTip, runLoadSteps, type LoadClock } from "../src/game/loading";
import { hasKey } from "../src/i18n";

/** Reloj falso: `now` solo avanza cuando se llama a `sleep`, así que se puede comprobar la duración mínima. */
function fakeClock(): LoadClock & { t: number; waits: number[] } {
  const c = { t: 1000, waits: [] as number[],
    now() { return this.t; },
    async sleep(ms: number) { this.waits.push(ms); this.t += ms; },
  };
  return c;
}

describe("runLoadSteps", () => {
  it("ejecuta las fases en orden y avisa del progreso real", async () => {
    const seen: string[] = [], prog: number[] = [], clock = fakeClock();
    await runLoadSteps([
      { label: "mundo", run: () => { seen.push("mundo"); } },
      { label: "modelos", run: async () => { await Promise.resolve(); seen.push("modelos"); } },
      { label: "shaders", run: () => { seen.push("shaders"); } },
    ], (f) => prog.push(f), clock, 0);
    expect(seen).toEqual(["mundo", "modelos", "shaders"]);
    expect(prog).toEqual([0, 1 / 3, 2 / 3, 1, 1]);
    expect(clock.waits).toEqual([]);
  });

  it("espera el tiempo restante para que la animación se vea, sin acortar fases", async () => {
    const clock = fakeClock();
    await runLoadSteps([{ label: "x", run: () => { clock.t += 200; } }], () => {}, clock, LOAD_MIN_MS);
    expect(clock.waits).toEqual([LOAD_MIN_MS - 200]);
    expect(clock.t).toBe(1000 + LOAD_MIN_MS);
  });

  it("no espera si el trabajo ya tardó más que la duración mínima", async () => {
    const clock = fakeClock();
    await runLoadSteps([{ label: "x", run: () => { clock.t += 5000; } }], () => {}, clock, LOAD_MIN_MS);
    expect(clock.waits).toEqual([]);
  });

  it("propaga el fallo y deja el progreso en la fase que falló", async () => {
    const clock = fakeClock(), prog: number[] = [];
    await expect(runLoadSteps([
      { label: "ok", run: () => {} },
      { label: "mal", run: () => { throw new Error("GLB roto"); } },
      { label: "nunca", run: () => { throw new Error("no debería ejecutarse"); } },
    ], (f) => prog.push(f), clock, 0)).rejects.toThrow("GLB roto");
    expect(prog).toEqual([0, 1 / 3]);
  });
});

describe("pickTip", () => {
  it("elige un consejo dentro del catálogo y es determinista", () => {
    expect(pickTip(0)).toBe(0);
    expect(pickTip(0.999)).toBe(LOAD_TIP_COUNT - 1);
    expect(pickTip(-3)).toBe(0);
    expect(pickTip(NaN)).toBe(0);
    expect(pickTip(0.42)).toBe(pickTip(0.42));
  });

  it("todos los consejos y textos de carga existen en inglés y en español", () => {
    const keys = ["load.title", "load.dest", "load.tipLabel", "load.step", "load.dest.hall", "load.dest.raid", "load.dest.survival",
      "load.dest.defense", "load.dest.campaign", "load.dest.hack", "load.phase.world", "load.phase.assets",
      "load.phase.shaders", "load.phase.ready", "load.phase.failed", "load.error",
      ...Array.from({ length: LOAD_TIP_COUNT }, (_, i) => `load.tip.${i}`)];
    for (const lang of ["en", "es"] as const) expect(keys.filter((k) => !hasKey(lang, k)).sort()).toEqual([]);
  });
});
