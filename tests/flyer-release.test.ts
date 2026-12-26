// Vuelo a la mano (equipFromGround): la malla se usa visualmente durante 0,28 s y se libera AL TERMINAR el flyer con
// GroundItem.release(), calcado de remove() sin la marca (unmark ya la dispuso al despegar). La armadura procedural
// (owned) libera sus recursos; lo compartido del GLB no se toca.
import "./fakedom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { GroundItem } from "../src/game/lootdrop";
import { armorObject } from "../src/game/armormodel";
import { countResources, isShared, share } from "../src/game/dispose";

const ROOT = fileURLToPath(new URL("..", import.meta.url));
const main = readFileSync(join(ROOT, "src/game/main.ts"), "utf8");
const lootdrop = readFileSync(join(ROOT, "src/game/lootdrop.ts"), "utf8");
function mount(body: THREE.Object3D) {
  const scene = new THREE.Scene();
  const item = new GroundItem(scene, [], new THREE.Vector3(0, 1, 0), new THREE.Vector3(), "rara", "#ffffff");
  item.setModel(body);
  return { scene, item };
}
function disposed(fn: () => void) {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>();
  const og = THREE.BufferGeometry.prototype.dispose, om = THREE.Material.prototype.dispose;
  THREE.BufferGeometry.prototype.dispose = function () { geos.add(this); return og.call(this); };
  THREE.Material.prototype.dispose = function () { mats.add(this); return om.call(this); };
  try { fn(); } finally { THREE.BufferGeometry.prototype.dispose = og; THREE.Material.prototype.dispose = om; }
  return { geos, mats };
}

describe("vuelo a la mano: libera al aterrizar y respeta lo compartido", () => {
  it("release() libera la armadura procedural al terminar el vuelo y no vuelve a disponer la marca", () => {
    const body = armorObject("torso", "standard", "rara");
    expect(body.userData.owned).toBe(true);
    const own = countResources(body);
    const { scene, item } = mount(body);
    const spy = vi.spyOn(item.mark, "dispose");
    item.unmark(); // (despegar: se quita la marca, la malla sigue volando)
    expect(scene.children).toContain(item.mesh);
    const { geos, mats } = disposed(() => item.release()); // (aterrizar: se suelta)
    expect(scene.children).not.toContain(item.mesh);
    expect(geos.size).toBe(own.geometries);
    expect(mats.size).toBe(own.materials);
    expect(spy).toHaveBeenCalledTimes(1); // (solo el de unmark; release no toca la marca)
  });

  it("un modelo GLB/compartido no se dispone al soltarlo", () => {
    const sharedGeo = share(new THREE.BoxGeometry(0.3, 0.3, 0.3));
    const sharedMat = share(new THREE.MeshStandardMaterial());
    const body = new THREE.Group(); body.add(new THREE.Mesh(sharedGeo, sharedMat));
    const { scene, item } = mount(body);
    const geoSpy = vi.spyOn(sharedGeo, "dispose"), matSpy = vi.spyOn(sharedMat, "dispose");
    item.unmark(); item.release();
    expect(scene.children).not.toContain(item.mesh);
    expect(geoSpy).not.toHaveBeenCalled(); expect(matSpy).not.toHaveBeenCalled();
    expect(isShared(sharedGeo)).toBe(true);
    geoSpy.mockRestore(); matSpy.mockRestore();
  });

  it("patrón de fuente: el flyer libera en su callback final (no al despegar) y release es remove() sin mark.dispose", () => {
    const eq = main.match(/function equipFromGround\([\s\S]*?\n  \}/)?.[0] ?? "";
    for (const x of ["gnade", "garmor", "ggad"]) {
      const call = `flyToHand(${x}.mesh, () => { ${x}.gi.release(); });`;
      expect(eq).toContain(call);
      expect(eq.indexOf(`${x}.gi.unmark()`)).toBeLessThan(eq.indexOf(call)); // (unmark al despegar, release al aterrizar)
    }
    expect(main).toContain("scene.remove(fl.obj); fl.done();"); // (done se llama al final del vuelo)
    const rel = lootdrop.match(/release\(\) \{[\s\S]*?\n  \}/)?.[0] ?? "";
    expect(rel).not.toBe("");
    expect(rel).not.toContain("mark.dispose");
    expect(rel).toContain("this.mesh.userData.owned");
    expect(rel).toContain("disposeLoose(this.mesh)");
  });
});
