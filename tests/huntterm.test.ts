import { describe, expect, it } from "vitest";
import { TERM, extractProgress, holdFraction, holdProgress, termPhase } from "../src/game/huntterm";

const HOLD = 1.5; // HUNT.termHold

describe("terminal de la cacería: mantener para hackear (lógica pura)", () => {
  it("fuera del anillo se apaga a 0 aunque estuviera a medias", () => {
    expect(holdProgress(1.2, false, true, 0.1, HOLD)).toBe(0);
    expect(holdProgress(1.2, false, false, 0.1, HOLD)).toBe(0);
  });

  it("dentro y manteniendo sube hasta hold y no se pasa", () => {
    let t = 0;
    for (let i = 0; i < 40; i++) t = holdProgress(t, true, true, 0.1, HOLD); // 4 s de holdeo
    expect(t).toBeCloseTo(HOLD);
    expect(termPhase(t, HOLD)).toBe("done");
  });

  it("tarda ~termHold segundos en completarse manteniendo (no antes)", () => {
    let t = 0, frames = 0;
    while (termPhase(t, HOLD) !== "done") { t = holdProgress(t, true, true, 1 / 60, HOLD); frames++; }
    expect(frames / 60).toBeGreaterThanOrEqual(HOLD);
    expect(frames / 60).toBeLessThan(HOLD + 1 / 60 + 1e-6);
  });

  it("soltar la tecla dentro no reinicia: baja despacio (fuga) y vuelve a subir", () => {
    let t = 0;
    for (let i = 0; i < 10; i++) t = holdProgress(t, true, true, 0.1, HOLD); // ~1 s hackeando
    expect(termPhase(t, HOLD)).toBe("hacking");
    const before = t;
    for (let i = 0; i < 5; i++) t = holdProgress(t, true, false, 0.1, HOLD); // 0,5 s sin mantener
    expect(t).toBeLessThan(before);
    expect(t).toBeGreaterThan(0); // la fuga es lenta: no se va a 0 de golpe
    // y recupera al volver a mantener
    expect(holdProgress(t, true, true, 0.1, HOLD)).toBeGreaterThan(t);
  });

  it("la fuga nunca baja de 0 ni sube de hold", () => {
    expect(holdProgress(0.1, true, false, 10, HOLD)).toBe(0);
    expect(holdProgress(HOLD, true, true, 10, HOLD)).toBe(HOLD);
  });

  it("termPhase: 0 libre · algo hackeando · hold completado", () => {
    expect(termPhase(0, HOLD)).toBe("free");
    expect(termPhase(0.5, HOLD)).toBe("hacking");
    expect(termPhase(HOLD, HOLD)).toBe("done");
    expect(termPhase(99, HOLD)).toBe("done");
  });

  it("holdFraction acota a 0..1", () => {
    expect(holdFraction(0, HOLD)).toBe(0);
    expect(holdFraction(HOLD / 2, HOLD)).toBeCloseTo(0.5);
    expect(holdFraction(HOLD, HOLD)).toBe(1);
    expect(holdFraction(-3, HOLD)).toBe(0);
    expect(holdFraction(50, HOLD)).toBe(1);
  });

  it("extracción: dentro crece hasta su hold, fuera se resetea (sin tecla)", () => {
    const EX = 3;
    expect(extractProgress(0, false, 0.1, EX)).toBe(0);
    let t = 0;
    for (let i = 0; i < 60; i++) t = extractProgress(t, true, 0.1, EX); // 6 s dentro
    expect(t).toBe(EX);
    expect(extractProgress(t, false, 0.1, EX)).toBe(0);
  });

  it("la fuga tiene un valor por defecto razonable (>0)", () => {
    expect(TERM.leak).toBeGreaterThan(0);
  });
});
