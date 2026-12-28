import * as T from "three";
import type { AssembledWeapon } from "../weapons/assembler";

const fondo = new T.MeshStandardMaterial({ color: 0x090b0e, roughness: .91 });
const acero = new T.MeshStandardMaterial({ color: 0x71777b, metalness: .56, roughness: .37 });
const plano = new T.PlaneGeometry(1, 1);

/** Ventana superficial en el costado derecho. No perfora el modelo importado. */
export function ventana(m: AssembledWeapon, corta: boolean) {
  const previa = m.group.getObjectByName("ventana_expulsion");
  if (previa) return previa;
  const ancho = corta ? .029 : .036;
  const x = m.handles.magwell.x + (corta ? ancho * .4 : -.026);
  const y = m.muzzle.y - (corta ? .002 : .009);
  m.group.updateWorldMatrix(true, true);
  const origen = m.group.localToWorld(new T.Vector3(x, y, .085));
  const dir = new T.Vector3(0, 0, -1).transformDirection(m.group.matrixWorld);
  const ray = new T.Raycaster(origen, dir);
  const objetos = m.parts.filter(p => ["receiver","slide","body","frame","front"].includes(p.role)).map(p => p.object);
  const hit = ray.intersectObjects(objetos, true).find(h => h.object.visible);
  if (!hit) return null;
  const z = m.group.worldToLocal(hit.point).z;
  if (z < .005 || z > .04) return null;
  const hueco = new T.Mesh(plano, fondo);
  hueco.name = "ventana_expulsion";
  hueco.position.set(x, y, z + .00045);
  hueco.scale.set(ancho, .012, 1);
  const tapa = new T.Mesh(plano, acero);
  tapa.position.z = .0002;
  tapa.scale.y = .8;
  hueco.add(tapa);
  m.group.add(hueco);
  return hueco;
}

export function abrirVentana(o: T.Object3D, recorrido: number) {
  const tapa = o.children[0];
  const k = T.MathUtils.clamp(recorrido, 0, 1);
  tapa.scale.x = .94 * (1 - k);
  tapa.position.x = -.47 * k;
  tapa.visible = k < .999;
}
