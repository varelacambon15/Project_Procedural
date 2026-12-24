// El ahorro de matrices tiene que dar exactamente lo mismo que Three: un árbol que se mueve al azar, comparado con su gemelo.
import { expect, it } from "vitest";
import * as THREE from "three";
import { ahorro } from "../src/game/matrices";

const azar = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
/** Árbol de 60 nodos y una partida de cambios: mover, girar, escalar, cambiar de padre, matriz a mano y volver a la automática. */
function partida(activo: boolean) {
  ahorro.activo = activo; const r = azar(7), root = new THREE.Scene(), n: THREE.Object3D[] = [root], out: number[] = [];
  for (let i = 0; i < 60; i++) { const o = new THREE.Group(); o.position.set(r(), r(), r()); n[Math.floor(r() * n.length)].add(o); n.push(o); }
  for (let f = 0; f < 200; f++) {
    for (let k = 0; k < 3; k++) {
      const o = n[1 + Math.floor(r() * 60)], a = Math.floor(r() * 7), x = r(), p = n[Math.floor(r() * n.length)];
      if (a === 0) o.position.x += x; else if (a === 1) o.rotation.y += x; else if (a === 2) o.scale.setScalar(0.5 + x);
      else if (a === 3) { let q: THREE.Object3D | null = p; while (q && q !== o) q = q.parent; if (!q) p.attach(o); }
      else if (a === 4) { o.matrixAutoUpdate = false; o.matrix.makeRotationZ(x); o.matrixWorldNeedsUpdate = true; }
      else if (a === 5) { o.matrixAutoUpdate = true; } else o.updateWorldMatrix(true, false);
    }
    root.updateMatrixWorld(); for (const o of n) out.push(...o.matrixWorld.elements);
  }
  ahorro.activo = true; return out;
}
it("las matrices de mundo son idénticas con y sin ahorro", () => { expect(partida(true)).toEqual(partida(false)); });
