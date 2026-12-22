// E36-1: barras de vida de enemigos: ni a través de las paredes (flotaban sin nadie debajo) ni gigantes de lejos.
import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { BAR_TOP, barHeight, barPoint, barScale } from "../src/game/hpbar";

const cam = () => { const c = new THREE.PerspectiveCamera(75, 960 / 470, 0.1, 200); c.position.set(0, 1.6, 0); c.updateProjectionMatrix(); c.updateMatrixWorld(true); return c; };

describe("E36-1: barra de vida del enemigo", () => {
  it("sigue a la cámara del fotograma actual: tras girar 90° sin dibujar, la barra está centrada", () => {
    const c = cam(), foe = new THREE.Vector3(-20, 1.6, 0); c.rotation.y = Math.PI / 2;
    const p = barPoint(foe, c, 960, 470)!;
    expect(p.x).toBeCloseTo(480, 0); expect(p.y).toBeCloseTo(235, 0); expect(p.dist).toBeCloseTo(20, 3);
  });
  it("detrás de la cámara no hay barra; con el enemigo encima se queda en el borde de arriba", () => {
    const c = cam(); expect(barPoint(new THREE.Vector3(0, 1.6, 5), c, 960, 470)).toBeNull();
    expect(barPoint(new THREE.Vector3(0, 4, -1.5), c, 960, 470)!.y).toBe(BAR_TOP);
  });
  it("de lejos la barra encoge con el enemigo: 150 px a 14 m, 57 px desde 37 m (antes 82)", () => {
    expect(barScale(8)).toBe(1); expect(barScale(14)).toBe(1); expect(barScale(28)).toBeCloseTo(0.5); expect(Math.round(150 * barScale(50))).toBe(57);
  });
  it("la barra va justo encima de la malla (alturas medidas en el juego, en metros)", () => {
    const mesh: [string, number, number, number][] = [["condenser", 2.6, 1, 1.55], ["drone", 0.7, 1, 0.17], ["spider", 1.2, 1, 0.86], ["pylon", 2.6, 1, 3.05], ["cyberpistol", 1.85, 0.94, 1.83], ["glitch", 1.85, 1, 2.0], ["basic", 1.91, 1, 1.8], ["large", 1.95, 1.4, 2.58]];
    for (const [key, top, scale, hi] of mesh) { const d = barHeight({ key, top, scale }) - hi; expect(d, key).toBeGreaterThan(0.04); expect(d, key).toBeLessThan(0.2); }
  });
  it("detrás de un muro no sale (salvo la mejora que enseña todas)", () => {
    const src = readFileSync("src/game/dummies.ts", "utf8");
    expect(src).toMatch(/if \(\(aim && this\.barLos\) \|\| eye\)/); expect(src).toMatch(/this\.engagedT > 0 && \(this\.barLos \|\| eye\)/);
  });
});
