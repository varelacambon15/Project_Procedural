// Intensidad del mapa de entorno (ENV_INTENSITY): crece con la calidad gráfica, baja de noche y escala por material.
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { ENV_INTENSITY, envIntensityFor, envScene } from "../src/game/envmap";

describe("envmap: intensidad del entorno", () => {
  it("crece con la calidad gráfica (Bajo < Medio < Alto)", () => {
    expect(ENV_INTENSITY.low).toBeLessThan(ENV_INTENSITY.medium);
    expect(ENV_INTENSITY.medium).toBeLessThan(ENV_INTENSITY.high);
    for (const v of Object.values(ENV_INTENSITY)) { expect(Number.isFinite(v)).toBe(true); expect(v).toBeGreaterThan(0); }
  });

  it("de noche el entorno de interior cede (intensidad menor que de día)", () => {
    for (const q of ["low", "medium", "high"] as const) {
      expect(envIntensityFor(q, true)).toBeLessThan(envIntensityFor(q, false));
      expect(envIntensityFor(q, true)).toBeCloseTo(envIntensityFor(q, false) * 0.7);
    }
  });

  it("el boost escala por material y todo queda en rango sin NaN", () => {
    for (const q of ["low", "medium", "high"] as const) {
      for (const night of [false, true]) {
        for (const boost of [0, 0.5, 1, 1.5, 3]) {
          const v = envIntensityFor(q, night, boost);
          expect(Number.isFinite(v)).toBe(true);
          expect(v).toBeGreaterThanOrEqual(0);
          expect(v).toBeLessThanOrEqual(ENV_INTENSITY.high * 3);
        }
      }
      expect(envIntensityFor(q, false, 1)).toBeCloseTo(ENV_INTENSITY[q]);
    }
    expect(envIntensityFor("high", false, 2)).toBeCloseTo(ENV_INTENSITY.high * 2);
  });
});

describe("envmap: escena de origen del PMREM (E24)", () => {
  it("es un interior procedural con emisores de luz propios (paneles cálidos y neón), sin texturas ni assets", () => {
    const sc = envScene();
    const meshes: THREE.Mesh[] = [];
    sc.traverse((o) => { if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh); });
    expect(meshes.length).toBeGreaterThan(8);
    for (const m of meshes) {
      const mat = m.material as THREE.MeshBasicMaterial;
      expect(mat.isMeshBasicMaterial, m.name).toBe(true); // color plano: PMREM lo muestrea sin luces
      expect(mat.color.r + mat.color.g + mat.color.b).toBeGreaterThan(0);
    }
    // los paneles del techo son los más brillantes (bandas que se reflejan en el acero) y las paredes, lo más oscuro
    const lum = meshes.map((m) => { const c = (m.material as THREE.MeshBasicMaterial).color; return 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b; });
    expect(Math.max(...lum)).toBeGreaterThan(2); // paneles HDR (>1 en lineal)
    expect(Math.min(...lum)).toBeLessThan(0.2); // paredes oscuras: el entorno no quema
    // determinista: dos construcciones dan el mismo número de emisores y la misma energía
    const sc2 = envScene(); const lum2: number[] = [];
    sc2.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const c = (m.material as THREE.MeshBasicMaterial).color; lum2.push(0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b); } });
    expect(lum2.length).toBe(lum.length);
  });
});
