// Compilación de shaders en segundo plano a prueba de materiales que desaparecen. La de three (r160) pregunta a cada material
// por su programa sin mirar si sigue vivo: si uno se libera mientras tanto (cadáver que se retira, arma que se cambia…) revienta
// dentro de un temporizador y la promesa no acaba nunca; la pantalla de carga se quedaba clavada al 50 %.
import type * as THREE from "three";
interface Renderer { compile(s: THREE.Object3D, c: THREE.Camera, t?: THREE.Scene | null): unknown; properties: { get(m: unknown): { currentProgram?: { isReady(): boolean } } } }
export function compilaSegura(r: Renderer, scene: THREE.Object3D, camera: THREE.Camera, target: THREE.Scene | null = null, tope = 8000): Promise<void> {
  const left = new Set(r.compile(scene, camera, target) as Set<unknown>), t0 = Date.now();
  return new Promise((ok) => { const mira = () => { for (const m of [...left]) { const p = r.properties.get(m).currentProgram; if (!p || p.isReady()) left.delete(m); } if (!left.size || Date.now() - t0 > tope) ok(); else setTimeout(mira, 10); }; mira(); });
}
