// Bota de la patada en primera persona (assets/equipo3d/bota_patada.glb, modelada en Blender con el estilo y los
// materiales de los guantes V2). Trae la cana hasta la rodilla, la bota con suela, cordones y ojetes, y un pivote
// `mov_tobillo` para flexionar el tobillo por código. Se carga una vez y se clona por uso; si falta o falla se
// devuelve null y gun.ts conserva la pierna procedural de respaldo.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

/** URL pública del GLB (los assets se sirven en la raíz). */
export const BOOT_MODEL_URL = "./equipo3d/bota_patada.glb";

let base: Promise<THREE.Group | null> | null = null;
let ready: THREE.Group | null = null;

function cloneBoot(src: THREE.Group): THREE.Group {
  const copy = src.clone(true);
  copy.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = false; mesh.receiveShadow = false;
    mesh.renderOrder = 9;
  });
  return copy;
}

function loadBase(): Promise<THREE.Group | null> {
  base ??= new GLTFLoader().loadAsync(BOOT_MODEL_URL).then((gltf) => {
    const scene = gltf.scene;
    scene.updateMatrixWorld(true);
    ready = scene;
    return scene;
  }).catch(() => null);
  return base;
}

/** Lanza la carga en segundo plano (al crear el arma, antes de la primera patada). */
export function preloadBootModel(): void { void loadBase(); }

/** Copia lista si el modelo ya está cargado (si no, null: se usa la pierna procedural de respaldo). */
export function bootModelNow(): THREE.Group | null { return ready ? cloneBoot(ready) : null; }

/** Copia del modelo, esperando la carga la primera vez; null si no se pudo cargar. */
export async function loadBootModel(): Promise<THREE.Group | null> {
  const src = await loadBase();
  return src ? cloneBoot(src) : null;
}
