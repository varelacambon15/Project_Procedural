// Auditoría 15-12: D5 (ciclo de zancada real en sabueso/araña/rodante) — mezcla por velocidad, en enemyai.ts.
import { describe, expect, it } from "vitest";
import { runnerClock, strideAmp, strideK } from "../src/game/enemyai";

describe("D5: la zancada depende de la velocidad real", () => {
  it("mezcla 0..1: 0 a paso, 1 al galope, monótona y con transición suave (sin saltos)", () => {
    expect(strideK(0)).toBe(0); expect(strideK(2.4)).toBe(0); expect(strideK(5.6)).toBe(1); expect(strideK(9)).toBe(1);
    expect(strideK(4)).toBeGreaterThan(0.3); expect(strideK(4)).toBeLessThan(0.7);
    let prev = strideK(0);
    for (let s = 0.05; s <= 7; s += 0.05) {
      const v = strideK(s);
      expect(v).toBeGreaterThanOrEqual(prev);            // nunca retrocede al acelerar
      expect(v - prev).toBeLessThan(0.03);               // y sube suave (smoothstep: sin escalones)
      prev = v;
    }
  });
  it("amplitud entre sus topes: a paso la de siempre, corriendo la máxima, y mayor cuanto más rápido", () => {
    expect(strideAmp(0, 0.42, 0.66)).toBeCloseTo(0.42, 6);
    expect(strideAmp(8, 0.42, 0.66)).toBeCloseTo(0.66, 6);
    expect(strideAmp(4, 0.42, 0.66)).toBeGreaterThan(strideAmp(3, 0.42, 0.66));
    expect(strideAmp(3, 0.45, 0.78, 3, 5.6)).toBeCloseTo(0.45, 6); // (sabueso: bajo 3 m/s sigue a paso)
  });
  it("rodante: rebote más alto cuanto más rápido, con su propia curva (2.5–6.5 m/s)", () => {
    const bounce = (s: number) => 0.05 + 0.07 * strideK(s, 2.5, 6.5);
    expect(bounce(6.5)).toBeGreaterThan(bounce(3) + 0.02);
    expect(bounce(2)).toBeCloseTo(0.05, 6);
  });
  it("reloj de los robots: sabueso/araña aceleran su cadencia con la velocidad; el resto y el rodante, igual que antes", () => {
    expect(runnerClock("hound", 1.2, 1)).toBeCloseTo(5, 6);   // paso: fórmula vieja intacta
    expect(runnerClock("hound", 6, 1)).toBeGreaterThan(10);   // galope: ciclo mucho más rápido
    expect(runnerClock("spider", 6, 1)).toBeGreaterThan(runnerClock("spider", 2, 1));
    expect(runnerClock("roller", 6, 1)).toBeCloseTo(5, 6);    // (su luz parpadea con este reloj: no se toca)
    expect(runnerClock("drone", 6, 1)).toBeCloseTo(5, 6);
    expect(runnerClock(undefined, 6, 1)).toBeCloseTo(5, 6);
    let prev = runnerClock("hound", 0, 1);
    for (let s = 0.1; s <= 8; s += 0.1) { const v = runnerClock("hound", s, 1); expect(v - prev).toBeLessThan(0.6); prev = v; }
  });
});
