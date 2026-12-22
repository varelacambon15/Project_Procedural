// Revólver procedural (encargo de diseño 15-12): el detalle añadido (bandas, flautas, bocas de recámara, estrella
// extractora, nervio con mira, guardamonte, martillo, cachas, placa lateral) no puede agrandar el arma ni desbordar
// el sobre del modelo anterior, y no toca las pistolas. Los topes son los medidos el 15-12: 6208 triángulos y 123
// mallas como máximo en las 72 combinaciones (6 clases × 4 eras × 3 rarezas) y envoltura 0,3274 x 0,1704 x 0,0565.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { buildPistol, type BuiltPistol, type PistolLook } from "../src/weapons/pistolmesh";
import { archDesign, PISTOL_ARCHES, type PEra } from "../src/weapons/pistolgen";

const ERAS: PEra[] = ["classic", "modern", "rustic", "scifi"];
const LOOKS: [string, PistolLook][] = [["normal", {}], ["epica", { rich: true }], ["legendaria", { rich: true, legendary: true }]];
const REV = PISTOL_ARCHES.filter((a) => a.family === "revolver").map((a) => a.id);

/** Triángulos, mallas y envoltura de un objeto; falla si alguna pieza tiene coordenadas NaN. */
function stats(o: THREE.Object3D) {
  let tri = 0, mallas = 0;
  o.traverse((x) => {
    const mesh = x as THREE.Mesh;
    if (!mesh.isMesh) return;
    mallas++;
    const g = mesh.geometry;
    tri += (g.index ? g.index.count : g.attributes.position.count) / 3;
    expect(Number.isFinite(mesh.position.x) && Number.isFinite(mesh.position.y) && Number.isFinite(mesh.position.z), `NaN en ${mesh.name}`).toBe(true);
  });
  const s = new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3());
  return { tri: Math.round(tri), mallas, x: s.x, y: s.y, z: s.z };
}
const rol = (b: BuiltPistol, r: string) => stats(b.parts.find((p) => p.role === r)!.object);

describe("revólver procedural: detalle sin salirse del sobre", () => {
  it("presupuesto de triángulos y mallas en todas las clases, eras y rarezas", () => {
    for (const arch of REV) for (const era of ERAS) for (const [look, l] of LOOKS) {
      const s = stats(buildPistol(archDesign(arch, era), l).group);
      expect(s.tri, `${arch} ${era} ${look}`).toBeLessThanOrEqual(11500); // (22/12: eran 6500; el usuario pidió «más triángulos y líneas»)
      expect(s.mallas, `${arch} ${era} ${look}`).toBeLessThanOrEqual(135);
    }
  });

  it("envoltura contenida: el detalle no agranda el arma", () => {
    for (const arch of REV) for (const era of ERAS) for (const [look, l] of LOOKS) {
      const s = stats(buildPistol(archDesign(arch, era), l).group);
      expect(s.x, `${arch} ${era} ${look}`).toBeLessThanOrEqual(0.33);
      expect(s.y, `${arch} ${era} ${look}`).toBeLessThanOrEqual(0.172);
      expect(s.z, `${arch} ${era} ${look}`).toBeLessThanOrEqual(0.058);
    }
  });

  it("el tambor lleva detalle y las rarezas altas más que las comunes", () => {
    for (const arch of REV) for (const era of ERAS) {
      const d = archDesign(arch, era);
      const normal = rol(buildPistol(d, {}), "magazine");
      expect(normal.mallas, `${arch} ${era}`).toBeGreaterThanOrEqual(25);
      expect(normal.tri, `${arch} ${era}`).toBeGreaterThanOrEqual(700);
      const rica = rol(buildPistol(d, { rich: true }), "magazine");
      expect(rica.mallas, `${arch} ${era} epica`).toBeGreaterThan(normal.mallas);
    }
  });

  // (22/12: aquí se comprobaba que las pistolas seguían con las mallas y los triángulos exactos de antes —3.904 a 5.086—.
  //  El usuario pidió más detalle también en ellas, así que ahora se fija que lo tienen y que no se dispara)
  it("las pistolas llevan más detalle que antes, con tope", () => {
    const antes: [PEra, number][] = [["classic", 5086], ["modern", 4282], ["rustic", 3950], ["scifi", 3904]];
    for (const [era, tri] of antes) {
      const s = stats(buildPistol(archDesign("service", era), {}).group);
      expect(s.tri, `service ${era}`).toBeGreaterThan(tri * 1.5);
      expect(s.tri, `service ${era}`).toBeLessThan(13000);
    }
  });
});
