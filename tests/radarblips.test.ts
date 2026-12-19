import { describe, expect, it } from "vitest";
import { RADAR_FLOOR, RADAR_MAX_BLIPS, RADAR_RANGE, radarBlips, wrapPi } from "../src/game/radarblips";

// Jugador en el origen mirando a -Z (yaw 0 → `face` 0: el norte del disco es el frente de cámara).
const self = { x: 0, y: 0, z: 0 };
const near = (x: number, z: number, y = 0, boss = false) => ({ x, y, z, boss });

describe("minirradar: enemigos pintados (E07)", () => {
  it("solo los enemigos a 30 m o menos", () => {
    const out = radarBlips(self, 0, [near(0, -29.9), near(0, -30), near(0, -30.1), near(31, 0), near(0, 31)]);
    expect(out.map((b) => b.top)).toHaveLength(2);
    expect(out[0].top).toBeCloseTo(50 - 44 * 29.9 / 30); expect(out[1].top).toBeCloseTo(50 - 44); // delante del jugador, hasta el borde del disco
  });
  it("no atraviesa plantas: solo la misma altura ±3 m", () => {
    const out = radarBlips(self, 0, [near(5, -5, 0), near(5, -5, 3), near(5, -5, 3.01), near(5, -5, -3.01), near(5, -5, 6)]);
    expect(out).toHaveLength(2);
    expect(RADAR_FLOOR).toBe(3); expect(RADAR_RANGE).toBe(30);
  });
  it("gira con la cámara: delante queda arriba y a la derecha, a la derecha", () => {
    const out = radarBlips(self, Math.PI / 2, [near(0, -10), near(10, 0), near(0, 10)]);
    // con la cámara girada 90° a la izquierda (face = +90°), el punto que estaba delante (−Z) queda a la izquierda
    expect(out[0].left).toBeCloseTo(50 - 44 * 10 / 30); expect(out[0].top).toBeCloseTo(50);
    expect(out[1].left).toBeCloseTo(50); expect(out[1].top).toBeCloseTo(50 - 44 * 10 / 30);
    expect(out[2].left).toBeCloseTo(50 + 44 / 3); expect(out[2].top).toBeCloseTo(50);
  });
  it("máximo 24 puntos y los jefes marcados", () => {
    const many = Array.from({ length: 40 }, (_, i) => near(1 + i * 0.5, 1));
    expect(radarBlips(self, 0, many)).toHaveLength(RADAR_MAX_BLIPS);
    const out = radarBlips(self, 0, [near(2, 2, 0, true)]);
    expect(out[0].boss).toBe(true); expect(radarBlips(self, 0, [near(2, 2)])[0].boss).toBe(false);
  });
  it("wrapPi: ángulos dentro de (−π, π]", () => {
    expect(wrapPi(0)).toBe(0); expect(wrapPi(Math.PI * 2)).toBeCloseTo(0); expect(wrapPi(-Math.PI * 1.5)).toBeCloseTo(Math.PI / 2); expect(wrapPi(7 * Math.PI / 4)).toBeCloseTo(-Math.PI / 4);
  });
});
