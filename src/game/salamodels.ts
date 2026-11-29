// Modelos GLB de la sala de mando (assets/sala/*.glb, encargo 75a): se cargan una vez y se clonan por uso
// (geometrías y materiales compartidos). Si un GLB falta o falla, el que llama conserva la primitiva de respaldo.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type SalaModelName = "mesa" | "banco" | "columna" | "puesto";

export const SALA_MODEL_URL: Record<SalaModelName, string> = {
  mesa: "./sala/mesa_holo.glb",
  banco: "./sala/banco_consolas.glb",
  columna: "./sala/columna_sala.glb",
  puesto: "./sala/puesto_modo.glb",
};

const bases = new Map<SalaModelName, Promise<THREE.Group | null>>();
const ready = new Map<SalaModelName, THREE.Group>();

function loadBase(name: SalaModelName): Promise<THREE.Group | null> {
  let p = bases.get(name);
  if (!p) {
    p = new GLTFLoader().loadAsync(SALA_MODEL_URL[name]).then((gltf) => {
      const scene = gltf.scene;
      scene.updateMatrixWorld(true);
      // El GLB ya viene en metros y con el origen en el suelo: se devuelve tal cual.
      const wrap = new THREE.Group();
      wrap.add(scene);
      ready.set(name, wrap);
      return wrap;
    }).catch(() => null);
    bases.set(name, p);
  }
  return p;
}

function cloneModel(base: THREE.Group): THREE.Group {
  const copy = base.clone(true), mats = new Map<THREE.Material, THREE.Material>();
  copy.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    mesh.castShadow = true; mesh.receiveShadow = true;
    const clone = (m: THREE.Material) => {
      let c = mats.get(m);
      if (!c) { c = m.clone(); mats.set(m, c); }
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(clone) : clone(mesh.material);
  });
  return copy;
}

export async function loadSalaModel(name: SalaModelName): Promise<THREE.Group | null> {
  const base = await loadBase(name);
  return base ? cloneModel(base) : null;
}

export function salaModelNow(name: SalaModelName): THREE.Group | null {
  const base = ready.get(name);
  return base ? cloneModel(base) : null;
}

export function preloadSalaModels(): void {
  (Object.keys(SALA_MODEL_URL) as SalaModelName[]).forEach((n) => void loadBase(n));
}