// Muestrario de efectos para la pantalla de carga: un ejemplar diminuto de cada material que los súperes y aparatos crean
// sobre la marcha. Sin él, su sombreador se compila la primera vez que se usan, en pleno combate, y la imagen se para un
// instante con el sonido en marcha. Solo hace falta un material por variante de programa (el color y la opacidad no cuentan).
import * as THREE from "three";
import { colosoMuestra } from "./coloso";
import { DiscoCorte } from "./discocorte";
import { cupula, forja, holoSoldado } from "./energiamat";
import { plasma } from "./defensa3d";

/** Grupo con el muestrario (quien lo pide lo cuelga, compila y lo quita). */
export function muestrarioFx(): THREE.Group {
  const g = new THREE.Group(), geo = new THREE.PlaneGeometry(1, 1), col = geo.clone(); col.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(12).fill(1), 3));
  const add = (o: THREE.Object3D) => { o.traverse((x) => { x.frustumCulled = false; x.raycast = () => undefined; }); g.add(o); }, malla = (m: THREE.Material, q = geo) => add(new THREE.Mesh(q, m));
  for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide] as const) for (const fog of [true, false]) {
    malla(new THREE.MeshBasicMaterial({ side, fog })); malla(new THREE.MeshBasicMaterial({ side, fog, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); malla(new THREE.MeshBasicMaterial({ side, fog, transparent: true, vertexColors: true, depthWrite: false }), col);
  }
  add(cupula(0xffffff, 0.01)); add(holoSoldado(0xffffff, 0.01)); malla(forja(0xffffff)); add(plasma(0xffffff, 0.01));
  for (const f of [colosoMuestra, () => DiscoCorte.muestra()]) try { f().forEach(add); } catch { /* (una muestra que falle no importa) */ }
  g.scale.setScalar(1e-3); return g;
}
