// Matrices solo cuando algo se mueve (24/12). Three recompone la matriz local de TODOS los objetos en cada fotograma (y con ella
// la de mundo de todos sus hijos) aunque nadie los haya tocado: un nivel tiene unos 4.000 y casi todos son paredes. Aquí
// se comparan antes posición, giro y escala con los de la última vez; si no han cambiado, no hay nada que recalcular.
// El resultado es el mismo que el de Three; lo que se ahorra es el trabajo.
import * as THREE from "three";

interface Nodo { matriz: Float64Array; padre: THREE.Object3D | null }
type O = THREE.Object3D & { __m?: Nodo };
const P = THREE.Object3D.prototype as unknown as { updateMatrix(): void; updateMatrixWorld(force?: boolean): void; ahorro?: boolean };

/** Para comparar en las pruebas. */ export const ahorro = { activo: true };

if (!P.ahorro) {
  P.ahorro = true; const real = P.updateMatrix;
  P.updateMatrixWorld = function (this: O, force?: boolean) {
    if (this.matrixAutoUpdate) {
      const p = this.position, q = this.quaternion as unknown as { _x: number; _y: number; _z: number; _w: number }, s = this.scale; let n = this.__m;
      if (!n) { n = this.__m = { matriz: new Float64Array(10).fill(NaN), padre: null }; }
      const m = n.matriz;
      if (!ahorro.activo || m[0] !== p.x || m[1] !== p.y || m[2] !== p.z || m[3] !== q._x || m[4] !== q._y || m[5] !== q._z || m[6] !== q._w || m[7] !== s.x || m[8] !== s.y || m[9] !== s.z || this.updateMatrix !== real || n.padre !== this.parent || tocada(this)) {
        m[0] = p.x; m[1] = p.y; m[2] = p.z; m[3] = q._x; m[4] = q._y; m[5] = q._z; m[6] = q._w; m[7] = s.x; m[8] = s.y; m[9] = s.z; n.padre = this.parent;
        this.updateMatrix(); // (marca `matrixWorldNeedsUpdate`)
      }
    } else if (this.__m) this.__m.padre = null; // (matriz puesta a mano: al volver a la automática, se recalcula)
    if (this.matrixWorldNeedsUpdate || force) {
      if (this.parent === null) this.matrixWorld.copy(this.matrix); else this.matrixWorld.multiplyMatrices(this.parent.matrixWorld, this.matrix);
      this.matrixWorldNeedsUpdate = false; force = true;
    }
    const h = this.children; for (let i = 0, l = h.length; i < l; i++) { const c = h[i]; if (c.matrixWorldAutoUpdate === true || force === true) c.updateMatrixWorld(force); }
  };
}
/** ¿Alguien ha escrito a mano en la matriz local? (la traslación basta: es lo que se toca al recolocar una pieza) */
function tocada(o: O) { const e = o.matrix.elements, p = o.position; return e[12] !== p.x || e[13] !== p.y || e[14] !== p.z; }
