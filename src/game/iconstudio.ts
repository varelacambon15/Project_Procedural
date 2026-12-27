import { silhouetteOf } from "./silhouette";
// Estudio fotográfico común de los iconos de la interfaz. Es el mismo que usan las miniaturas de armas: entorno de
// estudio, clave arriba a la izquierda, relleno frío desde abajo a la derecha, contorno por detrás y fondo gris azulado
// que se funde con los bordes. Un único encuadre ortográfico a 3/4 para que todos los iconos se lean igual.
import * as THREE from "three";
import { keepPrograms } from "./gpukeep";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

/** Textura del fondo de las miniaturas: degradado vertical que aclara el centro y se desvanece en los bordes. */
export function backdropTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas"); c.width = 256; c.height = 112;
  const g = c.getContext("2d")!, grd = g.createLinearGradient(0, 0, 0, c.height);
  grd.addColorStop(0, "rgba(74, 90, 110, 1)"); grd.addColorStop(0.5, "rgba(52, 64, 80, 1)"); grd.addColorStop(1, "rgba(38, 47, 59, 1)");
  g.fillStyle = grd; g.fillRect(0, 0, c.width, c.height);
  const fade = g.createLinearGradient(0, 0, c.width, 0);
  fade.addColorStop(0, "rgba(0, 0, 0, 1)"); fade.addColorStop(0.12, "rgba(0, 0, 0, 0)"); fade.addColorStop(0.88, "rgba(0, 0, 0, 0)"); fade.addColorStop(1, "rgba(0, 0, 0, 1)");
  g.globalCompositeOperation = "destination-out"; g.fillStyle = fade; g.fillRect(0, 0, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/** Luces y ambiente del estudio (idénticos a los de las miniaturas de armas). */
export function studioSetup(scene: THREE.Scene, renderer: THREE.WebGLRenderer) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
  scene.add(new THREE.HemisphereLight(0xdfe9f5, 0x2a3038, 0.9));
  const k = new THREE.DirectionalLight(0xfff4e2, 2.4); k.position.set(-2, 3, 4); scene.add(k);
  const fill = new THREE.DirectionalLight(0xaebfd6, 1.1); fill.position.set(3, -1, 3); scene.add(fill);
  const rim = new THREE.DirectionalLight(0xdff4ff, 1.8); rim.position.set(0, 2, -3); scene.add(rim);
}

interface IconRenderOptions {
  width?: number;
  height?: number;
  /** 1 = el objeto toca el borde; 1.22 deja ~82 % del recuadro. */
  fill?: number;
  yaw?: number;
  pitch?: number;
  roll?: number;
  /** Recorta la silueta al tamaño real de la pieza (deja margen para el resplandor). */
  tight?: boolean;
  /** Icono grande de la ficha: el doble de resolución. */
  grande?: boolean;
}

let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let backdrop: THREE.Mesh | null = null;
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 20);

/** Renderizador compartido de iconos y figuras de la interfaz (un solo contexto WebGL para todos). */
export const studioRenderer = (): THREE.WebGLRenderer => (renderer ??= new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true }));

/**
 * Foto de un icono con el estudio común: vista 3/4, encuadre ortográfico al 82 %, fondo degradado y PNG con alfa.
 * Devuelve la imagen como data URL (se cachea fuera, por tipo y rareza).
 */
export function renderIcon(object: THREE.Object3D, o: IconRenderOptions = {}): string {
  const W = o.width ?? 320, H = o.height ?? 140, aspect = W / H;
  studioRenderer();
  if (!scene) {
    scene = new THREE.Scene();
    studioSetup(scene, renderer!);
    backdrop = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({
      map: backdropTexture(), transparent: true, depthWrite: false, toneMapped: false,
    }));
    scene.add(backdrop);
  }
  const sc = scene!, r = renderer!, bd = backdrop!;
  r.setPixelRatio(1); r.setSize(W, H, false); r.setClearColor(0x000000, 0);

  const g = new THREE.Group(); g.add(object);
  g.rotation.set(o.pitch ?? 0.14, o.yaw ?? -0.52, o.roll ?? 0);
  sc.add(g); g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const half = Math.max(size.y / 2, size.x / (2 * aspect)) * (o.fill ?? 1.22);
  camera.left = -half * aspect; camera.right = half * aspect; camera.top = half; camera.bottom = -half;
  camera.position.set(c.x, c.y, c.z + 5); camera.lookAt(c); camera.updateProjectionMatrix();
  bd.position.set(c.x, c.y, c.z - 2); bd.scale.set(2 * half * aspect * 1.02, 2 * half * 1.02, 1);
  r.render(sc, camera); keepPrograms(r);
  const url = r.domElement.toDataURL("image/png");
  sc.remove(g);
  return url;
}

/** Icono holográfico (rejillas y, con `grande`, fichas): mismo giro que la foto y sin la peana de rareza. */
export function flatIcon(object: THREE.Object3D, color: string, o: IconRenderOptions = {}): string {
  object.getObjectByName("peana")?.removeFromParent();
  const g = new THREE.Group(); g.add(object); g.rotation.set(o.pitch ?? 0.14, o.yaw ?? -0.52, o.roll ?? 0);
  return silhouetteOf(g, color, { tight: o.tight, grande: o.grande });
}
