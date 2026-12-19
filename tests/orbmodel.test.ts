// La granada «orbe» (encargo 15-12): el proyectil procedural que vuela, se lleva en la mano y sale en la miniatura.
// Se comprueba el modelo (carcasa, centro, luces y presupuesto), no la lógica de la granada.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { grenadeIcon, grenadeObject } from "../src/game/grenademodel";

const tris = (o: THREE.Object3D) => {
  let n = 0;
  o.traverse((m) => {
    const mesh = m as THREE.Mesh;
    if (!mesh.isMesh) return;
    const g = mesh.geometry;
    n += (g.index ? g.index.count : g.attributes.position.count) / 3;
  });
  return Math.round(n);
};
const meshes = (o: THREE.Object3D) => { let n = 0; o.traverse((m) => { if ((m as THREE.Mesh).isMesh) n++; }); return n; };

describe("granada orbe", () => {
  const orb = grenadeObject(null, "orb", "rara", 0.13);
  it("vuela con su propia carcasa (no con el GLB del equipamiento) y sin luces nuevas", () => {
    expect(meshes(orb)).toBeGreaterThanOrEqual(10);
    let lights = 0;
    orb.traverse((o) => { if ((o as THREE.Light).isLight) lights++; });
    expect(lights).toBe(0); // sin luz dinámica: el brillo es solo el material emisivo del núcleo
  });
  it("mide lo pedido, va centrada (gira sobre su eje) y proyecta sombra", () => {
    const b = new THREE.Box3().setFromObject(orb), s = b.getSize(new THREE.Vector3());
    expect(Math.max(s.x, s.y, s.z)).toBeCloseTo(0.13, 4);
    expect(Math.abs((b.min.y + b.max.y) / 2)).toBeLessThan(0.002);
    expect(Math.abs((b.min.x + b.max.x) / 2)).toBeLessThan(0.002);
    let sinSombra = 0;
    orb.traverse((m) => { const mesh = m as THREE.Mesh; if (mesh.isMesh && !mesh.castShadow) sinSombra++; });
    expect(sinSombra).toBe(0);
  });
  it("la carcasa es de doble cara: por la rendija no se ve el fondo a través del cuerpo", () => {
    const lados = new Set<THREE.Side>();
    orb.traverse((m) => { const mesh = m as THREE.Mesh; if (mesh.isMesh) lados.add((mesh.material as THREE.MeshStandardMaterial).side); });
    expect(lados.has(THREE.DoubleSide)).toBe(true);
  });
  it("presupuesto de triángulos del proyectil (es una pieza pequeña que puede haber varias en escena)", () => {
    expect(tris(orb)).toBeLessThanOrEqual(2600);
  });
  it("la miniatura es la misma granada: ni más luces ni pieza vacía", () => {
    const icono = grenadeIcon("orb", "rara");
    expect(meshes(icono)).toBeGreaterThanOrEqual(10);
    expect(icono.getObjectByName("peana")).toBeTruthy(); // anillo de rareza
    let lights = 0;
    icono.traverse((o) => { if ((o as THREE.Light).isLight) lights++; });
    expect(lights).toBe(0);
  });
});
