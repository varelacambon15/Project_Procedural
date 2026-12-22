// E33: apuntar y disparar en primera persona (notas WWT62 y 48V).
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { centerCoveredBefore, pickClear } from "../src/game/gun";
import { VM_BACK } from "../src/game/vmfit";

// Cámara mirando a −Z desde el origen; la del arma va VM_BACK detrás. Una caja de 2×2×2 cm a la distancia pedida.
const scene = (z: number, y = 0, visible = true) => {
  const cam = new THREE.Object3D(), root = new THREE.Group();
  const box = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.02, 0.02), new THREE.MeshBasicMaterial());
  box.position.set(0, y, z); box.visible = visible; root.add(box);
  return { cam, root };
};

describe("plano cercano al apuntar con miras de hierro (WWT62: «la cámara dentro del arma»)", () => {
  it("solo se corta si una pieza más cerca que el corte tapa el centro", () => {
    const far = 0.11; // (corte a 11 cm de la cámara del arma, como en x-k-krone-7)
    const a = scene(-0.05); expect(centerCoveredBefore(a.root, a.cam, far)).toBe(true);
    // culata o cajón bajo la línea de mira (4 cm por debajo): no tapa el blanco, el plano no avanza
    const b = scene(-0.05, -0.04); expect(centerCoveredBefore(b.root, b.cam, far)).toBe(false);
    // más allá del corte (el alza y el punto de mira): no cuenta
    const c = scene(-(far - VM_BACK) - 0.03); expect(centerCoveredBefore(c.root, c.cam, far)).toBe(false);
    // piezas ocultas (alza abatida al apuntar, culata escondida): no cuentan
    const d = scene(-0.05, 0, false); expect(centerCoveredBefore(d.root, d.cam, far)).toBe(false);
  });
});

describe("holgura de la mano de disparo al pasar el índice al gatillo (48V: «los dedos de abajo desaparecen»)", () => {
  const map = new Map([["7:R00", "cadera"], ["7:L0", "apoyo"]]);
  it("en cadera, al disparar (R01 aún sin medir) se queda la de R00 y el índice no se toma de ella", () => {
    expect(pickClear(map, "7:R01", 0, true)).toEqual({ c: "cadera", viaTrig: true });
  });
  it("la clave exacta manda; la mano de apoyo no cambia de criterio", () => {
    expect(pickClear(new Map([...map, ["7:R01", "gatillo"]]), "7:R01", 0, true)).toEqual({ c: "gatillo", viaTrig: false });
    expect(pickClear(map, "7:L1", 1, false)).toEqual({ c: "apoyo", viaTrig: false });
  });
  it("al apuntar sin medir, la de cadera con el índice en el gatillo, como antes", () => {
    expect(pickClear(new Map([["7:R01", "gatillo"]]), "7:R11", 1, true)).toEqual({ c: "gatillo", viaTrig: false });
  });
});
