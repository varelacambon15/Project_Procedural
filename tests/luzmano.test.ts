// La linterna y la luz del reloj: se meten en los materiales de three y comparten un solo búfer.
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { luzMano, ponEntorno, ponLinterna, quitaLinterna } from "../src/game/luzmano";
import { fixWatchOwned, WATCH } from "../src/game/watch";
describe("luz de mano", () => {
  it("todos los materiales con luz llevan el mismo búfer, también al clonar sus uniformes", () => { for (const k of ["standard", "physical", "lambert", "phong"] as const) { const u = THREE.UniformsUtils.clone(THREE.ShaderLib[k].uniforms) as Record<string, { value: unknown }>; expect(u.uMano.value).toBe(luzMano); expect(THREE.ShaderLib[k].fragmentShader).toContain("#include <opaque_fragment>"); expect(THREE.ShaderLib[k].fragmentShader).toContain("#include <lights_pars_begin>"); } });
  it("va en espacio de cámara: delante es −Z, gires hacia donde gires", () => { const c = new THREE.PerspectiveCamera(); c.position.set(5, 2, -3); c.rotation.y = 1.1; c.updateMatrixWorld(true); const d = c.getWorldDirection(new THREE.Vector3()); ponLinterna(c, c.position.clone().addScaledVector(d, 0.5), d, 0xffffff); expect(luzMano[2]).toBeCloseTo(-0.5, 4); expect(luzMano[6]).toBeCloseTo(-1, 4); expect(luzMano[3]).toBeGreaterThan(0); quitaLinterna(); expect(luzMano[3]).toBe(0); });
  it("la luz del reloj se enciende y se apaga", () => { ponEntorno(1); expect(luzMano[15]).toBeGreaterThan(5); ponEntorno(0); expect(luzMano[15]).toBe(0); });
});
describe("programas del reloj", () => {
  it("de serie solo la hora; en una partida antigua se conserva el que estaba puesto; lo desconocido se quita", () => { expect(fixWatchOwned(undefined)).toEqual(["hora"]); expect(fixWatchOwned(undefined, "cubo")).toEqual(["hora", "cubo"]); expect(fixWatchOwned(["luz", "nada", 3])).toEqual(["hora", "luz"]); });
  it("los que se compran tienen precio y nivel", () => { for (const w of WATCH) { expect(w.nivel).toBeGreaterThanOrEqual(1); expect(w.id === "hora" ? w.precio === 0 : w.precio > 0).toBe(true); } });
});
