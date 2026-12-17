import { describe, expect, it } from "vitest";
import { IMPULSE, ImpulseTracker } from "../src/game/impulse";

describe("impulso de racha", () => {
  it("se activa al encadenar las bajas mínimas dentro de la ventana", () => {
    const im = new ImpulseTracker();
    im.kill(1); im.kill(2);
    expect(im.active).toBe(false);
    expect(im.reloadSpeed).toBe(1);
    expect(im.damageMult).toBe(1);
    im.kill(3);
    expect(im.active).toBe(true);
    expect(im.chain).toBe(3);
    expect(im.reloadSpeed).toBeGreaterThan(1);
    expect(im.damageMult).toBeGreaterThan(1);
  });

  it("se apaga cuando pasa la ventana sin nuevas bajas aunque te muevas", () => {
    const im = new ImpulseTracker();
    im.kill(1); im.kill(2); im.kill(3);
    im.update(0.1, 3.1, true);
    expect(im.active).toBe(true);
    im.update(0.1, 3 + IMPULSE.window + 0.01, true);
    expect(im.active).toBe(false);
    expect(im.reloadSpeed).toBe(1);
    expect(im.damageMult).toBe(1);
  });

  it("se pierde si te quedas quieto el tiempo suficiente y moverse reinicia la espera", () => {
    const im = new ImpulseTracker();
    im.kill(1); im.kill(2); im.kill(3);
    // quieto casi el límite, un paso moviéndote y vuelta a quieto: sigue activo
    im.update(IMPULSE.idleSeconds - 0.1, 3.1, false);
    im.update(0.05, 3.15, true);
    im.update(IMPULSE.idleSeconds - 0.1, 3.2, false);
    expect(im.active).toBe(true);
    // ahora sí, quieto de sobra: se pierde
    im.update(0.2, 3.4, false);
    expect(im.active).toBe(false);
    expect(im.chain).toBe(0);
  });

  it("un golpe corta el impulso y la cadena; hacen falta bajas nuevas", () => {
    const im = new ImpulseTracker();
    im.kill(1); im.kill(2); im.kill(3);
    im.hit();
    expect(im.active).toBe(false);
    expect(im.chain).toBe(0);
    im.kill(3.5); im.kill(4);
    expect(im.active).toBe(false);
    im.kill(5);
    expect(im.active).toBe(true);
  });

  it("sin encadenar (pausa mayor que la ventana) no se activa y reset lo limpia todo", () => {
    const im = new ImpulseTracker();
    im.kill(1); im.kill(2);
    im.kill(2 + IMPULSE.window + 0.1);
    expect(im.active).toBe(false);
    expect(im.chain).toBe(1);
    im.kill(2 + IMPULSE.window + 0.2);
    im.kill(2 + IMPULSE.window + 0.3);
    expect(im.active).toBe(true);
    im.reset();
    expect(im.active).toBe(false);
    expect(im.chain).toBe(0);
  });
});
