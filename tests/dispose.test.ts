// Liberación de recursos de un nivel: se cuentan y se liberan geometrías, materiales y texturas, sin dejar basura que
// crezca en cada visita (hall → nivel → hall). El caso de 20 ciclos comprueba que lo vivo vuelve a cero cada vez.
import { describe, expect, it, vi } from "vitest";
import * as THREE from "three";
import { countResources, disposeLoose, disposeObject3D } from "../src/game/dispose";

const tex = () => new THREE.Texture();

/** Nivel de prueba: piezas con geometría y material propios, más una textura compartida por dos materiales. */
function level(sharedTex: THREE.Texture | null = null) {
  const root = new THREE.Group();
  const t = sharedTex ?? tex();
  const matA = new THREE.MeshStandardMaterial({ map: t });
  const matB = new THREE.MeshStandardMaterial({ map: t });
  const geo = new THREE.BoxGeometry(1, 1, 1);
  const m1 = new THREE.Mesh(geo, matA), m2 = new THREE.Mesh(geo, matB);
  root.add(m1, m2);
  const line = new THREE.Line(new THREE.BufferGeometry(), new THREE.LineBasicMaterial());
  root.add(line);
  return root;
}

describe("liberación de recursos al desmontar un nivel", () => {
  it("cuenta geometrías, materiales y texturas únicas", () => {
    const shared = tex();
    const root = level(shared);
    const c = countResources(root);
    expect(c.geometries).toBe(2); // caja compartida + línea
    expect(c.materials).toBe(3);  // matA + matB + material de la línea
    expect(c.textures).toBe(1);   // la misma textura en dos materiales
    expect(shared).toBeDefined();
  });

  it("libera todo y desengancha el grupo del padre", () => {
    const parent = new THREE.Group(), root = level();
    parent.add(root);
    const geoSpy = vi.spyOn(THREE.BufferGeometry.prototype, "dispose");
    const matSpy = vi.spyOn(THREE.Material.prototype, "dispose");
    const texSpy = vi.spyOn(THREE.Texture.prototype, "dispose");
    const counts = disposeObject3D(root);
    expect(counts).toEqual({ geometries: 2, materials: 3, textures: 1 });
    expect(geoSpy).toHaveBeenCalledTimes(2);
    expect(matSpy).toHaveBeenCalledTimes(3);
    expect(texSpy).toHaveBeenCalledTimes(1); // (deduplicada)
    expect(root.parent).toBeNull();
    expect(parent.children.length).toBe(0);
    geoSpy.mockRestore(); matSpy.mockRestore(); texSpy.mockRestore();
  });

  it("no libera la geometría interna de los sprites (es compartida por todos)", () => {
    const sprite = new THREE.Sprite(new THREE.SpriteMaterial());
    const root = new THREE.Group(); root.add(sprite);
    const geoSpy = vi.spyOn(sprite.geometry, "dispose");
    disposeObject3D(root);
    expect(geoSpy).not.toHaveBeenCalled();
    geoSpy.mockRestore();
  });

  it("20 ciclos de carga y descarga no hacen crecer los recursos vivos", () => {
    let live = 0;
    const origGeo = THREE.BufferGeometry.prototype.dispose, origMat = THREE.Material.prototype.dispose, origTex = THREE.Texture.prototype.dispose;
    THREE.BufferGeometry.prototype.dispose = function () { live--; return origGeo.call(this); };
    THREE.Material.prototype.dispose = function () { live--; return origMat.call(this); };
    THREE.Texture.prototype.dispose = function () { live--; return origTex.call(this); };
    try {
      for (let i = 0; i < 20; i++) {
        const root = level();
        const c = countResources(root);
        live += c.geometries + c.materials + c.textures;
        expect(live).toBe(6); // (este ciclo aporta 2 geometrías, 3 materiales y 1 textura)
        disposeObject3D(root);
        expect(live).toBe(0); // tras descargar, no queda nada de este ciclo
      }
    } finally {
      THREE.BufferGeometry.prototype.dispose = origGeo;
      THREE.Material.prototype.dispose = origMat;
      THREE.Texture.prototype.dispose = origTex;
    }
  });

  it("libera también texturas en ranuras poco habituales (emissiveMap, normalMap)", () => {
    const mat = new THREE.MeshStandardMaterial({ normalMap: tex(), emissiveMap: tex() });
    const root = new THREE.Group(); root.add(new THREE.Mesh(new THREE.PlaneGeometry(), mat));
    const c = disposeObject3D(root);
    expect(c.textures).toBe(2);
  });

  it("disposeLoose libera el material del proyectil pero nunca una geometría compartida", () => {
    const shared = new THREE.SphereGeometry(0.2, 6, 4);
    const mat = new THREE.MeshBasicMaterial({ color: 0xff0000 });
    const orb = new THREE.Mesh(shared, mat);
    const parent = new THREE.Group(); parent.add(orb);
    const geoSpy = vi.spyOn(shared, "dispose"), matSpy = vi.spyOn(mat, "dispose");
    disposeLoose(orb, new Set([shared]));
    expect(matSpy).toHaveBeenCalledTimes(1);
    expect(geoSpy).not.toHaveBeenCalled();
    expect(orb.parent).toBeNull();
    // (una geometría propia, en cambio, sí se libera)
    const own = new THREE.Mesh(new THREE.RingGeometry(1, 2, 8), new THREE.MeshBasicMaterial());
    const ownSpy = vi.spyOn(own.geometry, "dispose");
    disposeLoose(own);
    expect(ownSpy).toHaveBeenCalledTimes(1);
  });
});