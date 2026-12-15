// Armas pequeñas (nota del usuario: "se ve pequeña"): en cadera se acercan/agrandan hasta un tamaño aparente mínimo
// parecido al de las demás; al apuntar (ADS) la ampliación se desvanece y la mira no cambia de tamaño.
import { describe, expect, it } from "vitest";
import { HIP_APPARENT_MIN_H, HIP_APPARENT_MIN_W, HIP_ENLARGE_MAX, HIP_H_MAX, HIP_W_MAX, aimScale, apparentEnlarge } from "../src/game/vmfit";

describe("tamaño aparente mínimo de armas pequeñas", () => {
  it("las armas que ya llegan al mínimo no se tocan (escala 1)", () => {
    expect(apparentEnlarge(HIP_APPARENT_MIN_W, HIP_APPARENT_MIN_H)).toBe(1);
    expect(apparentEnlarge(0.45, 0.4)).toBe(1);
    expect(apparentEnlarge(0.6, 0.5)).toBe(1);
    expect(apparentEnlarge(0, 0)).toBe(1);
    expect(apparentEnlarge(NaN, 0.3)).toBe(1);
  });

  it("las pequeñas se agrandan hasta que ancho y alto llegan al mínimo", () => {
    for (const [w, h] of [[0.23, 0.21], [0.25, 0.22], [0.27, 0.27], [0.29, 0.26]]) {
      const s = apparentEnlarge(w, h, HIP_APPARENT_MIN_W, HIP_APPARENT_MIN_H, HIP_ENLARGE_MAX, HIP_W_MAX, HIP_H_MAX);
      expect(s, `${w}x${h}`).toBeGreaterThan(1);
      expect(w * s, `${w}x${h} ancho`).toBeGreaterThanOrEqual(HIP_APPARENT_MIN_W - 1e-9);
      expect(h * s, `${w}x${h} alto`).toBeGreaterThanOrEqual(HIP_APPARENT_MIN_H - 1e-9);
      expect(s).toBeLessThanOrEqual(HIP_ENLARGE_MAX);
    }
    // Mismo tamaño relativo: una silueta muy pequeña crece más que una cerca del mínimo
    expect(apparentEnlarge(0.15, 0.15)).toBeGreaterThan(apparentEnlarge(0.26, 0.26));
  });

  it("nunca pasa del tope de ampliación ni de los límites de pantalla en cadera", () => {
    expect(apparentEnlarge(0.02, 0.02)).toBe(HIP_ENLARGE_MAX);
    // Un arma con el alto ya en el máximo de la clase solo puede crecer hasta ese máximo
    const s = apparentEnlarge(0.25, 0.49, HIP_APPARENT_MIN_W, HIP_APPARENT_MIN_H, HIP_ENLARGE_MAX, HIP_W_MAX, HIP_H_MAX);
    expect(0.49 * s).toBeLessThanOrEqual(HIP_H_MAX + 1e-9);
    expect(0.25 * s).toBeLessThanOrEqual(HIP_W_MAX + 1e-9);
  });

  it("al apuntar la ampliación desaparece (ADS no cambia)", () => {
    const s = apparentEnlarge(0.2, 0.2);
    expect(aimScale(s, 1)).toBe(1);
    expect(aimScale(s, 0)).toBe(s);
    expect(aimScale(s, 0.5)).toBeCloseTo((1 + s) / 2, 9);
  });
});
