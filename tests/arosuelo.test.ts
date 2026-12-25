import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { aroSuelo, trazo } from "../src/game/arosuelo";

describe("marca de zona en el suelo", () => {
  it("el borde dibujado coincide con el radio de juego y el centro queda libre", () => {
    const m = aroSuelo(3.6, new THREE.MeshBasicMaterial()); m.geometry.computeBoundingSphere(); expect(m.geometry.boundingSphere!.radius).toBeCloseTo(3.6, 1);
    expect(trazo(0.99, 0.3)).toBeGreaterThan(0.8); expect(trazo(1.01, 0.3)).toBe(0); expect(trazo(0.5, 0.3)).toBe(0); expect(trazo(0.8, 0.3)).toBeLessThan(0.1);
  });
  it("todas comparten la misma textura y cada una guarda su color", () => {
    const a = new THREE.MeshBasicMaterial({ color: 0xff0000 }), b = new THREE.MeshBasicMaterial({ color: 0x00ff00 }); aroSuelo(1, a); aroSuelo(6, b);
    expect(a.map).toBe(b.map); expect(a.color.getHex()).toBe(0xff0000); expect(b.color.getHex()).toBe(0x00ff00);
  });
});
