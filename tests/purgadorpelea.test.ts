import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { Purger } from "../src/game/purger";
import { posa, purgadorModel, triangulos, type Gesto } from "../src/game/purgadormodel";
import { PurgadorFx } from "../src/game/purgadorfx";
import { CuerpoPurga, danoBola, dpsPurgador, pasoBolas, PELEA, type PeleaHooks } from "../src/game/purgadorpelea";
import { pickTrack, GRID } from "../src/game/music";

const quieto: Gesto = { paso: 0, anda: 0, t: 0, garra: -1, mano: 1, orbe: -1, agacha: 0, alza: 1, furia: 0 };
function monta() {
  const scene = new THREE.Scene(), suena: string[] = [], heridas: number[] = [], h: PeleaHooks = { colliders: [], suelo: () => 0, suena: (q) => { suena.push(q); }, tiembla() {}, hiere: (n) => { heridas.push(n); }, rompe() {}, enSala: () => true, camara: () => new THREE.PerspectiveCamera() };
  const fx = new PurgadorFx(scene, () => 0.5), group = new THREE.Group(), d = { alive: true, group, ponCuerpo: (m: { root: THREE.Object3D }) => group.add(m.root) }, c = new CuerpoPurga(d as never, fx, h), P = new Purger(); P.arrive(dpsPurgador(0)); return { c, fx, h, P, suena, heridas, group };
}
const jugador = (z: number, x = 0) => ({ pos: new THREE.Vector3(x, 0, z), eye: new THREE.Vector3(x, 1.6, z), vel: new THREE.Vector3() });

describe("el Purgador (cuerpo y pelea)", () => {
  it("mide más de tres metros, cabe en el presupuesto de un jefe y tiene cabeza, cuerpo y miembros que se pueden acertar", () => {
    const m = purgadorModel(); posa(m.rig, quieto); m.root.updateMatrixWorld(true); const b = new THREE.Box3().setFromObject(m.root), zonas = new Set<string>(); m.root.traverse((o) => { if ((o as THREE.Mesh).isMesh) zonas.add(o.userData.zone); });
    expect(b.max.y).toBeGreaterThan(3.2); expect(b.max.y).toBeLessThan(4.2); expect(b.min.y).toBeGreaterThan(-0.2); expect(b.min.y).toBeLessThan(0.2); expect(triangulos()).toBeLessThanOrEqual(6000); expect([...zonas].sort()).toEqual(["body", "head", "limb"]);
  });
  it("encogido pasa por una puerta", () => { const m = purgadorModel(); posa(m.rig, { ...quieto, agacha: 0.85 }); m.root.updateMatrixWorld(true); expect(new THREE.Vector3().setFromMatrixPosition(m.rig.get("cabeza")!.matrixWorld).y).toBeLessThan(2.6); });
  it("aguanta diez veces más que antes y va más lento que tú corriendo hasta enfurecido", () => { const P = new Purger(); P.arrive(dpsPurgador(0)); expect(P.hp).toBeGreaterThanOrEqual(12000); const Q = new Purger(); Q.arrive(dpsPurgador(400)); expect(Q.hp).toBe(32000); expect(PELEA.paso * 1.4).toBeLessThan(4); });
  it("de cerca avisa y da un zarpazo; si te apartas durante el aviso, falla", () => {
    const a = monta(), p = jugador(2.8); for (let i = 0; i < 150 && !a.heridas.length; i++) a.c.update(1 / 60, a.P, p, 1, false, 1); expect(a.heridas).toHaveLength(1); expect(a.suena).toContain("rugido");
    const b = monta(), q = jugador(2.8); for (let i = 0; i < 200; i++) { b.c.update(1 / 60, b.P, q, 1, false, 1); if (b.c.g.garra > 0.1) q.pos.z = q.eye.z = 9; if (b.c.g.garra > 0.9) break; } expect(b.heridas).toHaveLength(0);
  });
  it("de lejos forma una bola y la lanza; la bola hiere al llegar y siempre acaba deshaciéndose", () => {
    const a = monta(), p = jugador(14); for (let i = 0; i < 900 && !a.fx.bolas.length; i++) a.c.update(1 / 60, a.P, p, 1, false, 1); expect(a.fx.bolas).toHaveLength(1); for (let i = 0; i < 400 && a.fx.bolas.length; i++) { a.fx.update(1 / 60, a.h.camara()); pasoBolas(a.fx, 1 / 60, p, a.h, 1); } expect(a.fx.bolas).toHaveLength(0); expect(a.heridas).toEqual([PELEA.orbe.dano]);
    expect(danoBola(0)).toBe(PELEA.orbe.dano); expect(danoBola(PELEA.orbe.radio)).toBe(0); expect(danoBola(1)).toBeGreaterThan(danoBola(2)); a.fx.quita();
  });
  it("aturdido no avanza ni ataca", () => { const a = monta(), p = jugador(20); a.P.damage(1, "electric"); expect(a.P.stunned).toBe(true); const z = a.group.position.z; a.c.update(1 / 60, a.P, p, 1, false, 1); expect(a.group.position.z).toBe(z); });
  it("con él en la planta suena su pista, por encima de las demás", () => { expect(pickTrack({ scene: "shaft", intensity: 0, purga: true })).toBe("u1"); expect(pickTrack({ scene: "shaft", intensity: 0 })).toBe("i1"); expect(GRID.u1.bpm).toBeGreaterThan(GRID.j2.bpm!); });
});
