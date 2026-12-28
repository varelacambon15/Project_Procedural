import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { fovAlrededor, OCULAR, ojoVisor, radioOcular, Visor } from "../src/game/visor";
import { VM_FOV } from "../src/game/anim";
import { VM_BACK } from "../src/game/vmfit";

const camaras = () => { const c = new THREE.PerspectiveCamera(60, 16 / 9, 0.02, 300), vm = new THREE.PerspectiveCamera(VM_FOV, 16 / 9, 0.02, 30); c.position.set(3, 1.6, -4); c.rotation.set(0.1, 0.7, 0); c.add(vm); vm.position.z = VM_BACK; c.updateMatrixWorld(true); vm.updateProjectionMatrix(); c.updateProjectionMatrix(); return { c, vm }; };
const montado = (dy = 0) => { const { c, vm } = camaras(), arma = new THREE.Group(), v = new Visor(), r = 0.02; c.add(arma); arma.rotation.y = Math.PI / 2; v.monta(arma, 0, dy, 0, r); arma.position.set(0, 0, -ojoVisor(r * 0.9)); c.updateMatrixWorld(true); return { c, vm, v }; };

describe("visor de francotirador", () => {
  it("el ocular llena el alto pedido y queda centrado", () => { const { c, vm, v } = montado(); v.update(1, 8, 75, c, vm); expect(v.pantalla.x).toBeCloseTo(0.5, 2); expect(v.pantalla.y).toBeCloseTo(0.5, 2); expect(v.pantalla.z * 2).toBeCloseTo(OCULAR, 1); expect(v.pantalla.w).toBe(1); });
  it("la imagen aumentada mira exactamente adonde apunta la cámara, con los aumentos de la óptica", () => {
    const { c, vm, v } = montado(); v.update(1, 8, 72, c, vm); expect(v.camara.fov).toBeCloseTo(9);
    const p = new THREE.Vector3(0, 0, -40).applyMatrix4(c.matrixWorld).project(v.camara); expect(Math.abs(p.x)).toBeLessThan(1e-6); expect(Math.abs(p.y)).toBeLessThan(1e-6);
  });
  it("en cadera no cuesta nada: ni se ve ni se pinta", () => { const { c, vm, v } = montado(); v.update(0, 8, 75, c, vm); expect(v.activo).toBe(false); expect(v.grupo.visible).toBe(false); let n = 0; v.pinta({ render: () => n++ } as never, new THREE.Scene(), true, 512); expect(n).toBe(0); });
  it("alrededor apenas se acerca: el aumento lo pone el cristal", () => { expect(fovAlrededor(75)).toBeGreaterThan(55); });
  it("mide el radio del ocular en la cara trasera, no en la campana de delante", () => {
    const g = new THREE.Group(), ocular = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.01, 24)), campana = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 24)); for (const m of [ocular, campana]) { m.rotation.z = Math.PI / 2; g.add(m); } ocular.position.x = 0.005; campana.position.x = 0.25; g.updateMatrixWorld(true);
    expect(radioOcular(g, [ocular, campana], 0, 0, 0)).toBeCloseTo(0.02, 3);
  });
});
