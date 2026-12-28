import { expect, it } from "vitest";
import * as T from "three";
import { gatillos } from "../src/game/gatillo";
import type { AssembledWeapon } from "../src/weapons/assembler";

it("conserva el guardamonte, la posición y la bisagra al reequipar", () => {
  const object = new T.Group(), hoja = new T.Mesh(new T.BoxGeometry(.004, .02, .006)), arco = new T.Mesh();
  hoja.name = "hoja_gatillo";
  hoja.position.set(.03, -.01, 0);
  object.add(hoja, arco);
  const m = { parts: [{ object, role: "trigger", from: { id: "pp-trigger" } }] } as unknown as AssembledWeapon;
  const [eje] = gatillos(m);
  expect(hoja.getWorldPosition(new T.Vector3()).x).toBeCloseTo(.03, 6);
  eje.rotation.z = -.16;
  expect(hoja.getWorldPosition(new T.Vector3()).x).toBeLessThan(.029);
  expect(arco.parent).toBe(object);
  expect(gatillos(m)[0]).toBe(eje);
});
