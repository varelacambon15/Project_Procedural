import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { GORE_CAPS, Gore, sideOf } from "../src/game/gore";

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
});
