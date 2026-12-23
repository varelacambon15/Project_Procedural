// Three r160: un rayo que toca un triángulo casi sin área deja la interpolación en null y `Raycaster` lanza una excepción
// («Cannot read properties of null (reading 'dot')») en vez de seguir. Aquí devuelve el vector a cero que ya había rellenado.
import * as THREE from "three";

type Interpola = (...a: unknown[]) => unknown;
const T = THREE.Triangle as unknown as { getInterpolation: Interpola & { seguro?: boolean } };
if (!T.getInterpolation.seguro) {
  const real = T.getInterpolation;
  const segura: Interpola & { seguro?: boolean } = function (this: unknown, ...a: unknown[]) { return real.apply(T, a) ?? a[a.length - 1]; };
  segura.seguro = true;
  T.getInterpolation = segura;
}
