import * as T from "three";
import type { AssembledWeapon } from "../weapons/assembler";

/** Crea una bisagra en el extremo superior, dejando el guardamonte en reposo. */
export function gatillos(m: AssembledWeapon) {
  const ejes: T.Object3D[] = [];
  for (const p of m.parts) {
    if (p.role !== "trigger" && p.object.name !== "gatillo") continue;
    const previo = p.object.getObjectByName("eje_gatillo");
    if (previo) {
      p.object.traverse(o => { if (o.name === "eje_gatillo") ejes.push(o); });
      continue;
    }
    const hojas: T.Mesh[] = [];
    p.object.traverse(o => {
      if (o instanceof T.Mesh && (o.name === "hoja_gatillo" || /^k-trigger-0[12]$/.test(p.from.id))) hojas.push(o);
    });
    for (const hoja of hojas) {
      if (!hoja.parent) continue;
      hoja.updateMatrix();
      hoja.geometry.computeBoundingBox();
      const b = hoja.geometry.boundingBox!.clone().applyMatrix4(hoja.matrix);
      const eje = new T.Group();
      eje.name = "eje_gatillo";
      b.getCenter(eje.position);
      eje.position.y = b.max.y;
      hoja.parent.add(eje);
      hoja.position.sub(eje.position);
      hoja.userData.noMerge = true;
      eje.add(hoja);
      ejes.push(eje);
    }
  }
  return ejes;
}
