// Retirada de un drop de botín (lootdrop.GroundItem.remove): los recursos PROPIOS de la pieza se liberan y los del GLB
// base (que comparten todas las copias: materiales `tinted` y geometrías del GLB) NUNCA se disponen. Antes, remove()
// solo sacaba la malla de la escena y dejaba el modelo en GPU: fuga lenta por cada drop que expiraba o se recogía.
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
function mount(body: THREE.Object3D) {
  const scene = new THREE.Scene();
  const item = new GroundItem(scene, [], new THREE.Vector3(0, 1, 0), new THREE.Vector3(), "rara", "#ffffff");
  item.setModel(body);
  return { scene, item };
}
/** Ejecuta `fn` recogiendo (sin deduplicar) geometrías y materiales que se disponen. */
function disposed(fn: () => void) {
  const geos = new Set<THREE.BufferGeometry>(), mats = new Set<THREE.Material>();
  const og = THREE.BufferGeometry.prototype.dispose, om = THREE.Material.prototype.dispose;
  THREE.BufferGeometry.prototype.dispose = function () { geos.add(this); return og.call(this); };
  THREE.Material.prototype.dispose = function () { mats.add(this); return om.call(this); };
  try { fn(); } finally { THREE.BufferGeometry.prototype.dispose = og; THREE.Material.prototype.dispose = om; }
  return { geos, mats };
}

describe("retirada del botín: libera lo propio y respeta lo compartido", () => {
  it("la armadura procedural se marca como propia y remove() libera sus geometrías y materiales", () => {
    const body = armorObject("torso", "standard", "rara");
    expect(body.userData.owned).toBe(true); // (la marca distingue la pieza por código de las copias del GLB)
    const own = countResources(body);
    expect(own.geometries).toBeGreaterThan(5); // (~8-10 geometrías nuevas por llamada: aquí no hay GLB que las comparta)
    const { scene, item } = mount(body);
    const { geos, mats } = disposed(() => item.remove());
    expect(scene.children).not.toContain(item.mesh); // (sale de la escena)
    expect(geos.size).toBe(own.geometries); // todas sus geometrías propias, liberadas
    expect(mats.size).toBe(own.materials + 2); // sus materiales + los dos del LootMark (disco y haz)
  });

  it("un modelo GLB/compartido no se dispone: geometría y material de caché intactos", () => {
    const sharedGeo = share(new THREE.BoxGeometry(0.3, 0.3, 0.3));
    const sharedMat = share(new THREE.MeshStandardMaterial());
    const body = new THREE.Group();
    body.add(new THREE.Mesh(sharedGeo, sharedMat)); // copia que comparte geo/material de la base (patrón glbObject/grenadeObject)
    const { scene, item } = mount(body);
    const geoSpy = vi.spyOn(sharedGeo, "dispose"), matSpy = vi.spyOn(sharedMat, "dispose");
    item.remove();
    expect(scene.children).not.toContain(item.mesh);
    expect(geoSpy).not.toHaveBeenCalled();
    expect(matSpy).not.toHaveBeenCalled();
    expect(isShared(sharedGeo)).toBe(true);
    geoSpy.mockRestore(); matSpy.mockRestore();
  });

  it("reemplazar el modelo no deja vivo el anterior (setModel dos veces)", () => {
    const first = armorObject("head", "light", "rara");
    const own = countResources(first);
    const { item } = mount(first);
    const { geos } = disposed(() => item.setModel(armorObject("torso", "heavy", "epica")));
    expect(geos.size).toBe(own.geometries); // el primero se libera al sustituirse (antes se quedaba colgado)
  });

  it("patrón de fuente: remove() pasa por disposeLoose solo con los recursos propios marcados", () => {
    const remove = readFileSync(join(ROOT, "src/game/lootdrop.ts"), "utf8").match(/remove\(\) \{[\s\S]*?\n  \}/);
    expect(remove).not.toBeNull();
    expect(remove![0]).toContain("disposeLoose(this.mesh)");
    expect(remove![0]).toContain("this.mesh.userData.owned");
    const armor = readFileSync(join(ROOT, "src/game/armormodel.ts"), "utf8");
    expect(armor).toContain("shareBase(wrap)"); // geometrías y materiales del GLB base: de caché
    expect(armor).toContain("t = share(c)"); // materiales teñidos (visor/testigo): de caché
  });
});
