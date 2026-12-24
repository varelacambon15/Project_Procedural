import "./fakedom";
import { afterEach, describe, expect, it } from "vitest";
import * as THREE from "three";
import { BEAM_H, LOOT_LEVEL, LootMark, layable, lootFloor, newFall, restPose, stepFall } from "../src/game/lootdrop";
import { enemyGround } from "../src/game/ground";

const box = (x0: number, y0: number, z0: number, x1: number, y1: number, z1: number) => new THREE.Box3(new THREE.Vector3(x0, y0, z0), new THREE.Vector3(x1, y1, z1));
function drop(at: THREE.Vector3, vel: THREE.Vector3, boxes: THREE.Box3[], rest = new THREE.Quaternion(), rand = Math.random) {
  const f = newFall(vel, rand), pos = at.clone(), rot = new THREE.Quaternion(), hits: number[] = []; let t = 0;
  for (; t < 4 && !(f.resting && f.settle < 0); t += 1 / 60) { const h = stepFall(f, pos, rot, rest, 1 / 60, boxes); if (h) hits.push(h); }
  return { pos, rot, hits, t };
}
afterEach(() => { enemyGround.at = null; });

describe("caída del botín", () => {
  it("cae con peso: golpe fuerte, un bote corto y quieto en menos de 1,3 s, tumbado en su postura", () => {
    const rest = restPose(new THREE.Vector3(0.06, 0.25, 0.8), 1), r = drop(new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(1.2, 3.2, 0), [], rest);
    expect(r.hits[0]).toBeGreaterThan(5); expect(r.hits.length).toBeLessThanOrEqual(2); expect(r.t).toBeLessThan(1.3); expect(r.pos.y).toBe(0); expect(r.rot.angleTo(rest)).toBeLessThan(0.01);
  });
  it("se queda en el balcón donde murió el enemigo, y cae al piso si sale por el borde", () => {
    enemyGround.at = (x, _z, y) => (Math.abs(x) < 2 && y >= 3 ? 3 : 0);
    expect(drop(new THREE.Vector3(0, 4.1, 0), new THREE.Vector3(1.2, 3.2, 0), []).pos.y).toBe(3);
    expect(drop(new THREE.Vector3(1.8, 4.1, 0), new THREE.Vector3(1.2, 3.2, 0), []).pos.y).toBe(0);
  });
  it("no se mete en la pared ni queda dentro de una caja baja: se apoya encima", () => {
    const wall = box(0.6, 0, -5, 1, 4, 5);
    for (let i = 0; i < 40; i++) { const a = (i / 40) * Math.PI * 2, p = drop(new THREE.Vector3(0.3, 1.1, 0), new THREE.Vector3(Math.cos(a) * 2.5, 3.2, Math.sin(a) * 2.5), [wall]).pos; expect(p.x).toBeLessThanOrEqual(0.6 - 0.17); }
    const crate = box(-0.6, 0, -0.6, 0.6, 0.8, 0.6); expect(lootFloor(0, 0, 1.1, [crate])).toBe(0.8); expect(drop(new THREE.Vector3(0, 1.1, 0), new THREE.Vector3(), [crate]).pos.y).toBe(0.8);
  });
  it("un fusil queda de lado; un casco, de pie; y ninguno se hunde en el suelo", () => {
    for (const [x, y, z, lies] of [[0.06, 0.25, 0.8, true], [0.8, 0.25, 0.06, true], [0.3, 0.32, 0.34, false], [0.45, 0.5, 0.25, true]] as const) {
      const m = new THREE.Group(); m.add(new THREE.Mesh(new THREE.BoxGeometry(x, y, z).translate(0.2, 0.3, -0.1))); const b = layable(m, 0.7), root = new THREE.Group(); root.add(b.pivot);
      b.pivot.quaternion.copy(b.rest); b.pivot.position.y = b.lift; root.updateMatrixWorld(true); const s = new THREE.Box3().setFromObject(root, true);
      expect(s.min.y).toBeGreaterThan(0); expect(s.min.y).toBeLessThan(0.03); if (lies) expect(s.max.y - s.min.y).toBeCloseTo(Math.min(x, y, z), 2); else expect(s.max.y - s.min.y).toBeCloseTo(y, 2);
    }
  });
});
describe("marca de rareza", () => {
  it("la altura del haz crece con la rareza y no pasa de 2,6 m; se apaga al acercarse", () => {
    const at = (r: string, d: number) => { const m = new LootMark(r, "#ffffff", 0); for (let i = 0; i < 60; i++) m.update(1 / 60, true, new THREE.Vector3(0, 1.7, d)); return (m.group.getObjectByName("beam") as THREE.Mesh); };
    const h = Object.keys(LOOT_LEVEL).map((r) => at(r, 12).scale.y); for (let i = 1; i < 5; i++) expect(h[i] - h[i - 1]).toBeGreaterThan(0.35); expect(BEAM_H[4]).toBeLessThanOrEqual(2.6);
    const a = (d: number) => (at("epica", d).material as THREE.MeshBasicMaterial).opacity; expect(a(1.5)).toBeLessThan(a(10) * 0.2);
  });
  it("la marca no se enciende hasta tocar el suelo", () => { const m = new LootMark("rara", "#4a9bf0"); m.update(0.5, false, null); expect(((m.group.getObjectByName("ring") as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity).toBe(0); });
});
