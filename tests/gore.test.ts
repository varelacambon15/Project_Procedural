import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GORE_CAPS, Gore, sideOf } from "../src/game/gore";
import { settings } from "../src/game/settings";

describe("desmembramiento: corte por plano y pool de cubitos", () => {
  const box = (y: number) => { const m = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2)); m.position.y = y; m.updateMatrixWorld(true); return m; };
  const plane = new THREE.Plane().setFromNormalAndCoplanarPoint(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 1, 0));

  it("clasifica cada malla: entera delante, entera detrás o cortada", () => {
    expect(sideOf(box(1.5), plane)).toBe(1);
    expect(sideOf(box(0.5), plane)).toBe(-1);
    expect(sideOf(box(1.05), plane)).toBe(0);
  });

  it("el pool tiene tope fijo, los cubitos caen al suelo y se apagan", () => {
    const g = new Gore(); g.attach(new THREE.Scene());
    for (let i = 0; i < GORE_CAPS.bits + 50; i++) g.bit(new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 0), 0xffffff, { life: 2, floor: 0, stain: true });
    expect(g.counts.bits).toBe(GORE_CAPS.bits);
    for (let i = 0; i < 60; i++) g.update(1 / 60);
    expect(g.counts.stains).toBeGreaterThan(0);
    expect(g.counts.stains).toBeLessThanOrEqual(GORE_CAPS.stains);
    for (let i = 0; i < 120; i++) g.update(1 / 60);
    expect(g.counts.bits).toBe(0);
  });

  it("estallido de cabeza: respeta el tope global aunque mueran muchos a la vez", () => {
    const g = new Gore(); g.attach(new THREE.Scene());
    for (let i = 0; i < 40; i++) g.headBurst(new THREE.Vector3(0, 2, 0), 0xd2702e, 0, false, 46);
    // Tope duro global: cubitos sólidos (GORE_CAPS.bits) + brillos aditivos (la mitad). Nunca crece sin límite.
    expect(g.counts.bits).toBeLessThanOrEqual(GORE_CAPS.bits + Math.round(GORE_CAPS.bits / 2));
    expect(g.counts.bits).toBeGreaterThan(0);
    for (let i = 0; i < 40; i++) g.chunk(new THREE.Mesh(), new THREE.Vector3(1, 1, 1), new THREE.Vector3(1, 1, 1), 0);
    expect(g.counts.chunks).toBeLessThanOrEqual(GORE_CAPS.chunks); // tope de miembros en escena
  });

  it("violencia reducida: ni restos (bits) ni manchas, solo humo", () => {
    const prev = settings.goreReduced; settings.goreReduced = true;
    try {
      const g = new Gore(); g.attach(new THREE.Scene());
      g.burst(new THREE.Vector3(0, 2, 0), 0xd2702e, 60, 0, false, 1);
      g.spray(new THREE.Vector3(0, 2, 0), new THREE.Vector3(0, 1, 0), 20, 0xd2702e, 0);
      for (let i = 0; i < 10; i++) g.update(1 / 60);
      expect(g.counts.bits).toBe(0); // sin despedazamiento (solo queda el humo si alguien lo pide aparte)
      expect(g.counts.stains).toBe(0); // sin salpicaduras
    } finally { settings.goreReduced = prev; }
  });
});
