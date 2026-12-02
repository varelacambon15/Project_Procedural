// Modelos GLB de la sala de mando (assets/sala/*.glb, encargo 75a): se cargan una vez y se clonan por uso
// (geometrías y materiales compartidos). Si un GLB falta o falla, el que llama conserva la primitiva de respaldo.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { mergeStatic } from "./merge";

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

/** Piezas que el juego cambia por copia (pantalla y franja de color de los puestos): material propio y sin fusionar. */
const LIVE = /pantalla_principal|franja_color/;
const _box = new THREE.Box3();
function cloneModel(base: THREE.Group): THREE.Group {
  const copy = base.clone(true), live = new Set<THREE.Object3D>();
  copy.updateMatrixWorld(true);
  copy.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    // (02/12: rendimiento) materiales compartidos entre copias salvo las piezas vivas; sombra solo en piezas grandes
    // (diagonal ≥ 0,6 m): antes cada copia clonaba sus materiales y todas las piezas proyectaban sombra, y los ~1.100
    // trozos de la sala costaban ~2.200 llamadas de dibujo por fotograma
    const isLive = LIVE.test(mesh.name) || LIVE.test(mesh.parent?.name ?? "");
    if (isLive) { live.add(mesh); mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone(); }
    mesh.castShadow = _box.setFromObject(mesh).getSize(new THREE.Vector3()).length() >= 0.6; mesh.receiveShadow = true;
  });
  mergeStatic(copy, live); // (una malla por material en cada copia)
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