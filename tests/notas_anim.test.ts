// Notas de animación: gestos largos de granada e inyector e inspección más larga y animada.
import { describe, expect, it } from "vitest";
import { GESTURE_LONG_MAX, GESTURE_MAX, GadgetGesture, ViewAnimator, gestureCurve, gestureParams, type AnimInput } from "../src/game/anim";

const idle = (o: Partial<AnimInput> = {}): AnimInput => ({ dt: 1 / 60, time: 0, ads: 0, moving: 0, sprinting: false, grounded: true, vy: 0, lookX: 0, lookY: 0, length: 0.7, sightY: 0.05, reload: null, draw: 0, holster: 0, inspect: null, cycle: null, empty: false, ...o });

describe("notas de animación (granada, inyector, inspección, equipar)", () => {
  it("granada e inyector son gestos largos, empiezan y acaban en reposo y no pasan del tope largo", () => {
    for (const k of ["nade", "inject"] as const) {
      const p = gestureParams(k);
      expect(p.dur).toBeGreaterThan(GESTURE_MAX);
      expect(p.dur).toBeLessThanOrEqual(GESTURE_LONG_MAX);
      for (const t of [0, 1]) {
        const c = gestureCurve(k, t);
        expect(c.out).toBeCloseTo(0, 5); expect(c.hit).toBeCloseTo(0, 5); expect(c.grip).toBeCloseTo(0, 5);
      }
      const mid = gestureCurve(k, 0.5);
      expect(mid.grip).toBeGreaterThan(0.3);
      const g = new GadgetGesture(); g.start(k);
      let t = 0; while (g.active && t < 2) { g.update(1 / 60); t += 1 / 60; }
      expect(g.active).toBe(false); expect(t).toBeLessThanOrEqual(p.dur + 1 / 60);
    }
  });

  it("la inspección recorre ambos lados y vuelve al punto de partida", () => {
    const a = new ViewAnimator(); a.setClass("rifle");
    const rest = a.update(idle());
    let maxYaw = 0, minYaw = 0;
    for (let p = 0; p <= 1; p += 0.01) { const r = a.update(idle({ inspect: p })); maxYaw = Math.max(maxYaw, r.rot[1]); minYaw = Math.min(minYaw, r.rot[1]); }
    expect(maxYaw).toBeGreaterThan(0.4); expect(minYaw).toBeLessThan(-0.5);
    const end = a.update(idle({ inspect: 1 }));
    expect(Math.abs(end.rot[1] - rest.rot[1])).toBeLessThan(1e-6);
    expect(Math.abs(end.pos[0] - rest.pos[0])).toBeLessThan(1e-6);
  });

  it("sacar el arma hace un arco lateral además de bajar", () => {
    const a = new ViewAnimator(); a.setClass("rifle");
    const rest = a.update(idle());
    const mid = a.update(idle({ draw: 0.5 }));
    expect(mid.pos[0]).toBeGreaterThan(rest.pos[0] + 0.03);
    const full = a.update(idle({ draw: 1 }));
    expect(full.pos[1]).toBeLessThan(rest.pos[1] - 0.1);
  });
});
