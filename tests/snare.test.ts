// Cepo láser (27/12): doce haces, quién los corta y qué pasa al saltar.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { SNARE, Snares, direcciones, distHaz } from "../src/game/snare";
import { makeGrenade } from "../src/game/grenades";

const enemigo = (x: number, z: number) => ({ alive: true, kind: { scale: 1 }, group: { position: new THREE.Vector3(x, 0, z) }, get center() { return new THREE.Vector3(this.group.position.x, 1.2, this.group.position.z); } });

describe("cepo láser", () => {
  it("doce direcciones unitarias, repartidas alrededor y con haces bajos y altos", () => {
    const d = direcciones(0.4);
    expect(d).toHaveLength(12);
    for (const v of d) expect(Math.hypot(v.x, v.y, v.z)).toBeCloseTo(1, 5);
    expect(d.filter((v) => v.y < 0)).toHaveLength(8);
    const a = d.map((v) => Math.atan2(v.z, v.x)).sort((x, y) => x - y);
    for (let i = 1; i < 12; i++) expect(a[i] - a[i - 1]).toBeLessThan(Math.PI / 3);
  });
  it("un haz que pasa por encima de la cabeza no lo corta nadie; uno a la altura del cuerpo, sí", () => {
    const o = { x: 0, y: 1.35, z: 0 };
    expect(distHaz(o, { x: 8, y: 0, z: 0 }, 4, 0, 0, 1.9)).toBeLessThan(0.01);
    expect(distHaz(o, { x: 4, y: 6, z: 0 }, 4, 0, 0, 1.9)).toBeGreaterThan(1);
    expect(distHaz(o, { x: 8, y: 0, z: 0 }, 4, 1.5, 0, 1.9)).toBeCloseTo(1.5, 2);
  });
  it("sube, tiende, espera y salta contra quien corta un haz; sin nadie, revienta al acabar su vida", () => {
    const d = enemigo(30, 30), booms: THREE.Vector3[] = [], sonidos: string[] = [], scene = new THREE.Scene();
    const s = new Snares(scene, { dummies: () => [d] as never, boom: (_g, at) => { booms.push(at); }, suena: (q) => { sonidos.push(q); } });
    const m = new THREE.Object3D(); scene.add(m); s.arma(makeGrenade(3, "snare", "rara"), m, new THREE.Vector3(0, 0.07, 0));
    for (let i = 0; i < 90; i++) s.update(1 / 60);
    expect(m.position.y).toBeGreaterThan(1.2); expect(booms).toHaveLength(0); expect(sonidos).toEqual(["salta", "tiende"]);
    d.group.position.set(1.2, 0, 0); // (tan cerca que algún haz lo cruza)
    for (let i = 0; i < 60 && !booms.length; i++) s.update(1 / 60);
    expect(booms).toHaveLength(1); expect(booms[0].distanceTo(d.center)).toBeLessThan(0.6); expect(s.activos).toBe(0); expect(scene.children).toHaveLength(0);
    d.group.position.set(40, 0, 40); s.arma(makeGrenade(4, "snare"), m, new THREE.Vector3());
    for (let i = 0; i < (SNARE.vida + 2) * 30; i++) s.update(1 / 30);
    expect(booms).toHaveLength(2);
  });
});
