// Vigilancia del contexto WebGL: se avisa al perderlo, se deja restaurar y, si no vuelve, se pide la recarga.
import { describe, expect, it } from "vitest";
import { GPU_STUCK_MS, GpuWatch } from "../src/game/gpuwatch";

const make = (stuckMs = GPU_STUCK_MS) => {
  const calls: string[] = [];
  const timers = new Map<number, () => void>();
  let id = 0;
  const watch = new GpuWatch({
    onLost: () => calls.push("lost"),
    onRestored: () => calls.push("restored"),
    onStuck: (ms) => calls.push(`stuck:${ms}`),
  }, stuckMs, {
    set: (fn) => { id++; timers.set(id, fn); return id; },
    clear: (tid) => { timers.delete(tid); },
  }, () => 0);
  const fire = () => { for (const fn of [...timers.values()]) fn(); };
  return { watch, calls, timers, fire };
};

describe("vigilancia del contexto WebGL", () => {
  it("avisa al perder el contexto y deja de estarlo al volver", () => {
    const { watch, calls, timers } = make();
    watch.lost();
    expect(watch.isLost).toBe(true);
    expect(calls).toEqual(["lost"]);
    expect(timers.size).toBe(1);
    watch.restored();
    expect(watch.isLost).toBe(false);
    expect(calls).toEqual(["lost", "restored"]);
    expect(timers.size).toBe(0);
  });

  it("avisos repetidos de pérdida solo cuentan una vez", () => {
    const { watch, calls } = make();
    watch.lost(); watch.lost();
    expect(calls).toEqual(["lost"]);
  });

  it("si no vuelve en GPU_STUCK_MS pide la recarga una sola vez", () => {
    const { watch, calls, fire } = make(8000);
    watch.lost();
    fire();
    expect(calls).toContain("stuck:8000");
    expect(watch.reloads).toBe(1);
    fire();
    expect(watch.reloads).toBe(1);
  });

  it("si vuelve antes del plazo, el temporizador de recarga se cancela", () => {
    const { watch, calls, timers, fire } = make(8000);
    watch.lost(); watch.restored();
    fire();
    expect(calls).not.toContain("stuck:8000");
    expect(timers.size).toBe(0);
  });

  it("al parar no queda ningún temporizador pendiente", () => {
    const { watch, timers } = make();
    watch.lost(); watch.stop();
    expect(timers.size).toBe(0);
    expect(watch.isLost).toBe(false);
  });
});