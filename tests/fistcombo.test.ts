import { describe, expect, it } from "vitest";
import { FIST_COMBO_WINDOW, FistCombo, fistDamage, fistPush } from "../src/game/fistcombo";

describe("combo de puños", () => {
  it("encadena izquierda, derecha y remate", () => {
    const c = new FistCombo();
    expect(c.press()).toBe(1);
    c.openWindow();
    expect(c.press()).toBe(2);
    c.openWindow();
    expect(c.press()).toBe(3);
  });

  it("si pasa la ventana de 0,5 s vuelve a empezar por la izquierda", () => {
    const c = new FistCombo();
    c.press(); c.openWindow();
    c.press(); c.openWindow();
    c.update(FIST_COMBO_WINDOW - 0.01);
    expect(c.step).toBe(2);
    c.update(0.02);
    expect(c.step).toBe(0);
    expect(c.press()).toBe(1);
  });

  it("no encadena si la ventana aún no se ha abierto", () => {
    const c = new FistCombo();
    c.press();
    expect(c.press()).toBe(1); // sin openWindow, la ventana sigue cerrada
  });

  it("el remate se fuerza al esprintar y cierra el combo", () => {
    const c = new FistCombo();
    expect(c.press(true)).toBe(3);
    c.openWindow();
    expect(c.press()).toBe(1);
  });

  it("el daño crece 1 / 1 / 1,6", () => {
    expect(fistDamage(20, 1)).toBe(20);
    expect(fistDamage(20, 2)).toBe(20);
    expect(fistDamage(20, 3)).toBeCloseTo(32, 6);
  });

  it("solo el remate empuja de verdad", () => {
    expect(fistPush(1)).toBe(0.5);
    expect(fistPush(2)).toBe(0.5);
    expect(fistPush(3)).toBe(1.4);
  });
});
