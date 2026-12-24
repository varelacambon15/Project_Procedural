import { expect, it } from "vitest";
import * as THREE from "three";
import { contactAO, contactAOAsync } from "../src/weapons/ao";

// Una caja con un tubo pegado encima y una bola suelta lejos: el contacto oscurece, lo que está lejos no
const arma = () => { const r = new THREE.Group(), a = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.03, 12, 6, 4)), b = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.15, 24, 8).toNonIndexed()), d = new THREE.Mesh(new THREE.SphereGeometry(0.02, 20, 12)); b.rotation.z = Math.PI / 2; b.position.y = 0.036; d.position.y = 0.5; r.add(a, b, d); r.rotation.y = 0.7; r.position.set(3, 1, 2); return { r, a, b, d, p: [a, b, d] }; };
const col = (m: THREE.Mesh) => m.geometry.attributes.color && Array.from(m.geometry.attributes.color.array as Float32Array);

it("la oclusión oscurece las uniones, deja lo que está suelto y no toca la geometría compartida", () => {
  const x = arma(), g = x.a.geometry; contactAO(x.r, x.p);
  const c = col(x.a)!, P = x.a.geometry.attributes.position; expect(col(x.d)).toBeUndefined(); expect(g.attributes.color).toBeUndefined();
  let arriba = 1, abajo = 1; for (let i = 0; i < P.count; i++) { if (P.getY(i) > 0.02) arriba = Math.min(arriba, c[i * 3]); if (P.getY(i) < -0.02) abajo = Math.min(abajo, c[i * 3]); }
  expect(arriba).toBeLessThan(0.75); expect(abajo).toBe(1);
});
it("la versión sin parones da lo mismo, también desde la memoria", async () => {
  const x = arma(), y = arma(), z = arma(); contactAO(x.r, x.p); await contactAOAsync(y.r, y.p, undefined, undefined, undefined, "k"); await contactAOAsync(z.r, z.p, undefined, undefined, undefined, "k");
  for (const k of ["a", "b"] as const) { expect(col(y[k])).toEqual(col(x[k])); expect(col(z[k])).toEqual(col(x[k])); }
});
