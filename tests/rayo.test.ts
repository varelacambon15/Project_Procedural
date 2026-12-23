// Un rayo sobre un triángulo degenerado no puede tumbar el montaje de un arma (fallo de three r160).
import { expect, it } from "vitest";
import * as THREE from "three";
import "../src/weapons/rayo";

it("la interpolación en un triángulo sin área devuelve un vector, no null", () => {
  const p = new THREE.Vector3(), n = new THREE.Vector3(0, 1, 0);
  const r = THREE.Triangle.getInterpolation(p, p, p, p, n, n, n, new THREE.Vector3());
  expect(r).not.toBeNull();
  expect((r as THREE.Vector3).length()).toBe(0);
});

it("y en uno normal no cambia nada", () => {
  const a = new THREE.Vector3(0, 0, 0), b = new THREE.Vector3(1, 0, 0), c = new THREE.Vector3(0, 0, 1), n = new THREE.Vector3(0, 1, 0);
  const r = THREE.Triangle.getInterpolation(new THREE.Vector3(0.2, 0, 0.2), a, b, c, n, n, n, new THREE.Vector3()) as THREE.Vector3;
  expect(r.y).toBeCloseTo(1);
});
