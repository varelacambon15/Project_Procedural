import { describe, expect, it } from "vitest";
import { STREAK_TIERS, STREAK_WINDOW, StreakTracker } from "../src/game/streaks";

describe("rachas de bajas", () => {
  it("paga cada umbral una sola vez y conserva la mejor racha", () => {
    const s = new StreakTracker();
    let paid = 0;
    for (let i = 1; i <= 30; i++) if (s.kill(i * 0.5) !== null) paid++;
    expect(s.count).toBe(30);
    expect(s.best).toBe(30);
    expect(paid).toBe(STREAK_TIERS.length);
    expect(s.kill(15.5)).toBeNull(); // (30 ya cobrado: no repite)
  });

  it("una pausa mayor que la ventana reinicia la racha y vuelve a pagar", () => {
    const s = new StreakTracker();
    for (let i = 1; i <= 5; i++) s.kill(i);
    expect(s.count).toBe(5);
    expect(s.kill(5 + STREAK_WINDOW + 0.1)).toBeNull();
    expect(s.count).toBe(1);
    for (let i = 2; i <= 5; i++) s.kill(10 + i);
    expect(s.count).toBe(5); // (racha nueva: 1 + cuatro bajas más)
  });

  it("respeta la ventana exacta y el reinicio manual", () => {
    const s = new StreakTracker();
    s.kill(1); s.kill(1 + STREAK_WINDOW); // (justo en el límite: no corta)
    expect(s.count).toBe(2);
    s.reset();
    expect(s.count).toBe(0);
    expect(s.active).toBe(false);
  });

  it("defensa paga más créditos que supervivencia y la incursión algo intermedio", () => {
    const run = (mode: "survival" | "defense" | "raid") => {
      const s = new StreakTracker();
      let last = null;
      for (let i = 1; i <= 5; i++) last = s.kill(i, mode);
      return last!.credits;
    };
    expect(run("defense")).toBeGreaterThan(run("raid"));
    expect(run("raid")).toBeGreaterThan(run("survival"));
  });

  it("indica cuántas bajas faltan para el siguiente umbral", () => {
    const s = new StreakTracker();
    s.kill(1); s.kill(2); s.kill(3);
    expect(s.toNext).toBe(STREAK_TIERS[0].n - 3);
    expect(s.active).toBe(true);
  });
});