import { describe, expect, it } from "vitest";
import { RADAR_FLOOR, RADAR_MAX_BLIPS, RADAR_RANGE, contactShown, nearContacts, pulseFade, radarBlips, wrapPi } from "../src/game/radarblips";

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
  it("sobre la planta de sala (E08) van los mismos enemigos que en el disco, con sus coordenadas del mundo", () => {
    // nearContacts es el filtro de radarBlips sin proyectar: mismo recorte por distancia, altura y tope.
    const cs = [near(0, -29.9), near(0, -30.1), near(5, -5, 3.01), near(5, -5, -3), near(2, 2, 0, true)];
    const out = nearContacts(self, cs);
    expect(out).toEqual([cs[0], cs[3], cs[4]]);
    expect(out).toHaveLength(radarBlips(self, 0, cs).length);
    expect(out.map((c) => !!c.boss)).toEqual(radarBlips(self, 0, cs).map((b) => b.boss));
    expect(nearContacts(self, Array.from({ length: 40 }, (_, i) => near(1 + i * 0.5, 1)))).toHaveLength(RADAR_MAX_BLIPS);
    // el disco y la planta comparten criterio: para cualquier lista, pintan los mismos
    const many = Array.from({ length: 60 }, (_, i) => near((i % 11) - 5, i - 30, (i % 7) - 3, i % 5 === 0));
    expect(nearContacts(self, many).length).toBe(radarBlips(self, 1.3, many).length);
  });
});
describe("mapa: los enemigos solo salen marcados (24/12)", () => {
  it("un enemigo cualquiera no sale; marcado o captado por el sensor de latidos, sí; los nuestros, siempre", () => {
    expect(contactShown({})).toBe(false); expect(contactShown({ marked: true })).toBe(true); expect(contactShown({ pulse: true })).toBe(true); expect(contactShown({ ally: true })).toBe(true);
  });
  it("el eco del sensor se apaga entre latido y latido sin desaparecer", () => {
    expect(pulseFade(0)).toBe(1); expect(pulseFade(0.5)).toBeLessThan(0.8); expect(pulseFade(1)).toBeCloseTo(0.25);
    expect(radarBlips(self, 0, [{ ...near(0, -10), fade: 0.5 }])[0].alpha).toBeCloseTo(radarBlips(self, 0, [near(0, -10)])[0].alpha / 2);
  });
});
