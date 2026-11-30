// Encargo 85: los accesorios montados toman el acabado del arma — carcasa con el color primary del arma (no el
// acento casi negro), la pieza más oscura pasa a metal (misma heurística de luminancia que el resto de piezas) y
// lentes, cristales, puntos de retícula e insertos/emisivos se conservan tal cual. El latón de legendaria no llega
// a los accesorios. Lógica pura con Three.js, sin navegador.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { applyFinish, FINISHES } from "../src/weapons/finish";

const sand = FINISHES.find((f) => f.id === "sand")!;

/** Accesorio de prueba: carcasa de polímero, anilla de acero (más oscura), lente de cristal y punto de retícula. */
function accesorio() {
  const g = new THREE.Group();
  const mk = (name: string, mat: THREE.Material) =>
    new THREE.Mesh(new THREE.BoxGeometry(0.01, 0.01, 0.01), mat);
  g.add(mk("Polymer", new THREE.MeshStandardMaterial({ name: "Polymer", color: 0x111213 })));
  g.add(mk("Steel", new THREE.MeshStandardMaterial({ name: "Steel", color: 0x060607 })));
  const lensMat = new THREE.MeshPhysicalMaterial({ name: "Glass", color: 0x2a4f6e });
  g.add(mk("Glass", lensMat));
  const dotMat = new THREE.MeshBasicMaterial({ color: 0xff3020 });
  g.add(mk("reddot", dotMat));
  return { g, lensMat, dotMat };
}

const matOf = (m: THREE.Object3D) => (m as THREE.Mesh).material as THREE.MeshStandardMaterial;

describe("accesorio montado toma el acabado del arma (85)", () => {
  it("en un arma sand la carcasa pasa a primary (color exacto), la anilla más oscura a metal y la lente no cambia", () => {
    const { g, lensMat, dotMat } = accesorio();
    applyFinish(g, "device", sand, false, false, "modern", "comun", true);
    const [housing, ring, lens, dot] = g.children;
    expect(matOf(housing).name).toBe("primary");
    expect(matOf(housing).color.getHex(THREE.SRGBColorSpace)).toBe(0x857a66); // primary de sand
    expect(matOf(ring).name).toBe("metal");
    expect(lens.material).toBe(lensMat); // la lente se conserva tal cual
    expect(dot.material).toBe(dotMat);   // el punto de la retícula también
  });

  it("los insertos y emisivos del accesorio se conservan (retículas e insertos luminosos intactos)", () => {
    const inserto = new THREE.MeshStandardMaterial({ name: "inserto", color: 0x33ff44, emissive: 0x22cc33 });
    const emiss = new THREE.MeshStandardMaterial({ name: "mat_Emiss", color: 0xff2200, emissive: 0xff2200 });
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), inserto), new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), emiss));
    applyFinish(g, "device", sand, false, false, "modern", "comun", true);
    const [a, b] = g.children as THREE.Mesh[];
    expect(a.material).toBe(inserto);
    expect(b.material).toBe(emiss);
  });

  it("el latón de legendaria no llega a los accesorios (solo gatillo o palanca del arma)", () => {
    const { g } = accesorio();
    applyFinish(g, "device", sand, true, false, "modern", "legendaria", true);
    for (const c of g.children) expect(matOf(c).name).not.toBe("highlight");
  });

  it("sin la marca de accesorio el criterio de siempre no cambia (device en acento, como las miras de serie)", () => {
    const { g } = accesorio();
    applyFinish(g, "device", sand, false, false, "modern", "comun");
    const [housing] = g.children;
    expect(matOf(housing).name).toBe("accent");
    // (el acento de sand 0x222220 recibe el empujón de MIN_LUM al crear el material: 0x292927)
    expect(matOf(housing).color.getHex(THREE.SRGBColorSpace)).toBe(0x292927);
  });
});
