// defensefx (auditoría Bloque D): selección de objetivo sin búsqueda en cooldown, mismo desempate que el sort
// estable anterior, y liberación de los recursos propios (proyectiles y torres de mesh()) en cada retirada
// sin tocar las geometrías compartidas a nivel de módulo. Montado de verdad en Node con escena Three.js.
import * as THREE from "three";
import { describe, expect, it, vi } from "vitest";
import { DefenseFx, type Pad } from "../src/game/defensefx";
import type { Dummy } from "../src/game/dummies";

/** Enemigo falso: solo lo que defensefx toca (posición, centro y llamadas de efecto). */
function foe(x: number, z: number, y = 0) {
  const d = {
    alive: true,
    center: new THREE.Vector3(x, y + 0.9, z),
    group: { position: new THREE.Vector3(x, y, z) },
    slow: vi.fn(), freeze: vi.fn(), push: vi.fn(),
  };
  return d as unknown as Dummy;
}
function rig(foes: Dummy[]) {
  const scene = new THREE.Scene(), onHit = vi.fn(), sound = vi.fn();
  const fx = new DefenseFx(scene, { enemies: () => foes, onHit, sound });
  const pad: Pad = { pos: new THREE.Vector3(0, 0, 0), marker: new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial()), placed: null };
  fx.pads.push(pad);
  return { scene, fx, pad, onHit, sound };
}
function meshes(root: THREE.Object3D) { const out: THREE.Mesh[] = []; root.traverse((o) => { if ((o as THREE.Mesh).isMesh) out.push(o as THREE.Mesh); }); return out; }

describe("defensefx: selección de objetivo (misma semántica que antes)", () => {
  it("en cooldown de disparo no busca objetivo; al acabar el cooldown elige al más cercano", () => {
    const a = foe(5, 0), b = foe(-4, 0), r = rig([a, b]);
    r.fx.build(r.pad, "gatling");
    r.pad.placed!.t = 0.05;
    const dTo = vi.spyOn(THREE.Vector3.prototype, "distanceTo"), dSq = vi.spyOn(THREE.Vector3.prototype, "distanceToSquared");
    try {
      r.fx.update(0.01, true); // 0.05 - 0.01 = 0.04 > 0: no puede disparar
      expect(dTo).not.toHaveBeenCalled(); expect(dSq).not.toHaveBeenCalled();
      expect(r.onHit).not.toHaveBeenCalled();
      r.pad.placed!.t = 0;
      r.fx.update(0.01, true);
      expect(r.onHit).toHaveBeenCalledTimes(1);
      expect(r.onHit.mock.calls[0][0]).toBe(b); // -4 está más cerca que 5
    } finally { dTo.mockRestore(); dSq.mockRestore(); }
  });

  it("empate a distancia: gana el primero de foes (como el sort estable + [0]); sin enemigos no dispara", () => {
    const a = foe(5, 0), b = foe(-5, 0);
    const r1 = rig([a, b]); r1.fx.build(r1.pad, "gatling"); r1.fx.update(0.01, true);
    expect(r1.onHit).toHaveBeenCalledTimes(1); expect(r1.onHit.mock.calls[0][0]).toBe(a);
    const r2 = rig([b, a]); r2.fx.build(r2.pad, "gatling"); r2.fx.update(0.01, true);
    expect(r2.onHit.mock.calls[0][0]).toBe(b);
    const r3 = rig([]); r3.fx.build(r3.pad, "gatling"); r3.fx.update(0.01, true);
    expect(r3.onHit).not.toHaveBeenCalled();
  });

  it("mortero respeta el mínimo de 8 m (no elige al más cercano si está por dentro)", () => {
    const near = foe(3, 0), far = foe(12, 0);
    const r = rig([near, far]); r.fx.build(r.pad, "mortar"); r.fx.update(0.01, true);
    expect(r.fx.shots).toHaveLength(1);
    expect(r.fx.shots[0].target).toBe(far);
  });

  it("misiles: el reparto entre objetivos usa la misma lista en orden de foes", () => {
    const a = foe(6, 0), b = foe(0, 7), c = foe(-5, 0);
    const r = rig([a, b, c]); r.fx.build(r.pad, "rockets"); r.fx.update(0.01, true);
    const targets = r.fx.shots.map((s) => s.target);
    expect(targets.length).toBeGreaterThan(1);
    r.fx.shots.forEach((s, i) => expect(s.target).toBe([a, b, c][i % 3]));
  });
});

describe("defensefx: liberación de recursos propios sin tocar los compartidos", () => {
  it("proyectil al impactar: libera su material pero NO la geometría compartida sphereGeo", () => {
    const r = rig([foe(5, 0)]); r.fx.build(r.pad, "cannon"); r.fx.update(0.01, true);
    expect(r.fx.shots).toHaveLength(1);
    const m = r.fx.shots[0].m, mat = m.material as THREE.Material, geo = m.geometry;
    const matD = vi.spyOn(mat, "dispose"), geoD = vi.spyOn(geo, "dispose");
    try {
      r.fx.update(1, true); // k >= 1: impacto/caducidad
      expect(r.fx.shots).toHaveLength(0);
      expect(matD).toHaveBeenCalled();
      expect(geoD).not.toHaveBeenCalled();
      expect(m.parent).toBeNull();
    } finally { geoD.mockRestore(); }
  });

  it("sell(): libera geometrías y materiales del grupo de torre", () => {
    const r = rig([]); r.fx.build(r.pad, "gatling");
    const root = r.pad.placed!.root, ms = meshes(root);
    expect(ms.length).toBeGreaterThan(0);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    r.fx.sell(r.pad);
    expect(root.parent).toBeNull();
    expect(gD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
  });

  it("upgrade(): libera el grupo viejo y monta uno nuevo", () => {
    const r = rig([]); r.fx.build(r.pad, "gatling");
    const old = r.pad.placed!.root, ms = meshes(old);
    expect(ms.length).toBeGreaterThan(0);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    r.fx.upgrade(r.pad);
    expect(old.parent).toBeNull();
    expect(r.pad.placed!.root).not.toBe(old);
    expect(gD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
  });

  it("torre con geometrías compartidas (tar): dispone sus materiales y deja intactas discGeo/ringGeo", () => {
    const r = rig([]); r.fx.build(r.pad, "tar");
    const root = r.pad.placed!.root, ms = meshes(root);
    expect(ms.length).toBeGreaterThanOrEqual(2);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    const shared = ms.map((m) => m.geometry.type === "CircleGeometry" || m.geometry.type === "RingGeometry");
    expect(shared.some(Boolean)).toBe(true); expect(shared.some((s) => !s)).toBe(true); // disco/anillo + marcas de nivel
    r.fx.sell(r.pad);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
    gD.forEach((s, i) => expect(s.mock.calls.length > 0, ms[i].geometry.type).toBe(!shared[i])); // discGeo/ringGeo intactas; la marca sí se libera
    gD.forEach((s) => s.mockRestore());
  });

  it("muro derruido en update(): vende y libera su grupo", () => {
    const r = rig([foe(1, 0)]); r.fx.build(r.pad, "barrier"); // el muro solo pierde vida con enemigos a <1,8 m
    const root = r.pad.placed!.root, ms = meshes(root);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    r.pad.placed!.hp = 0.1;
    r.fx.update(0.01, true);
    expect(r.pad.placed).toBeNull(); expect(root.parent).toBeNull();
    expect(gD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
  });

  it("clear(): libera torres, proyectiles y fx pendientes; no dispone geometrías compartidas", () => {
    const r = rig([foe(5, 0)]);
    r.fx.build(r.pad, "cannon");
    r.fx.update(0.01, true); // dispara y deja un proyectil vivo
    expect(r.fx.shots).toHaveLength(1);
    const proj = r.fx.shots[0].m, projMat = proj.material as THREE.Material, projGeo = proj.geometry;
    const pm = vi.spyOn(projMat, "dispose"), pg = vi.spyOn(projGeo, "dispose");
    const root = r.pad.placed!.root, ms = meshes(root);
    const gD = ms.map((m) => vi.spyOn(m.geometry, "dispose"));
    const mD = ms.map((m) => vi.spyOn(m.material as THREE.Material, "dispose"));
    r.fx.clear();
    expect(pm).toHaveBeenCalled(); expect(pg).not.toHaveBeenCalled();
    expect(proj.parent).toBeNull();
    expect(gD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
    expect(r.fx.pads).toHaveLength(0); expect(r.fx.shots).toHaveLength(0); expect(r.fx.fx).toHaveLength(0);
    pg.mockRestore();
  });

  it("clear(): también libera los materiales de los fx (rayos) pendientes", () => {
    const r = rig([foe(5, 0)]);
    r.fx.build(r.pad, "gatling");
    r.fx.update(0.01, true); // dispara: deja un rayo (bolt) en fx
    const fxs = r.fx.fx;
    expect(fxs.length).toBeGreaterThan(0);
    const mD = fxs.map((f) => vi.spyOn(f.m.material as THREE.Material, "dispose"));
    r.fx.clear();
    expect(mD.every((s) => s.mock.calls.length > 0)).toBe(true);
  });
});
