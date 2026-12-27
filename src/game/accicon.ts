// Siluetas 2D de los accesorios de arma (misma técnica que las armas, granadas, equipamiento y armaduras):
// se dibujan desde su modelo 3D real con `flatIcon`, no son iconos dibujados a mano. Las piezas hechas por
// código (ópticas, bocas y luces propias) se construyen aquí; las que tienen GLB propio (77a) se cargan del
// pack `misc/acc`. Los módulos internos no tienen malla: quien llama los deja con su punto de color.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { flatIcon } from "./iconstudio";
import { accessory, buildMuzzle, buildOptic } from "../weapons/accessories";
import { buildLight, PROC_LIGHTS } from "../weapons/lights";
import { XP_MODULE } from "../weapons/modules";

/** Color de la silueta: acero claro, como el resto de iconos neutros de la interfaz. */
export const ACC_ICON_COLOR = "#9fd3ea";

let baseUrl = "./weapons/";
/** Carpeta de los GLB de accesorios (`misc/acc/<glb>`), relativa a los modelos de armas. */
export function setAccIconBase(url: string) { baseUrl = url; }

const isProcLight = (id: string) => PROC_LIGHTS.some((p) => p.id === id);

/** ¿Esta pieza tiene modelo 3D del que sacar la silueta? (los módulos internos no). */
export function hasAccIcon(id: string): boolean {
  if (isProcLight(id) || id === XP_MODULE) return true;
  const def = accessory(id);
  if (!def) return false;
  if (def.glb) return true;
  return def.kind !== "device";
}

const loader = new GLTFLoader();
const cache = new Map<string, Promise<string>>();

/** Acumulador de experiencia: la caja con su marco, siete de los diez tramos llenos y las dos mordazas. */
function acumulador(): THREE.Group {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.6 });
  const caja = (w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); g.add(o); };
  caja(0.058, 0.026, 0.006, 0, 0, 0); for (const y of [-0.012, 0.012]) caja(0.058, 0.002, 0.003, 0, y, 0.0045); for (const x of [-0.028, 0.028]) caja(0.002, 0.026, 0.003, x, 0, 0.0045);
  for (let i = 0; i < 7; i++) caja(0.0036, 0.011, 0.002, -0.0232 + i * 0.0051, -0.002, 0.004);
  for (const x of [-0.018, 0.018]) caja(0.009, 0.006, 0.012, x, 0.015, -0.002);
  return g;
}

/** Modelo de la pieza por código (óptica, boca o luz propia), con medidas típicas de arma larga. */
function codeModel(id: string): THREE.Object3D | null {
  if (isProcLight(id)) return buildLight(id);
  if (id === XP_MODULE) return acumulador();
  const def = accessory(id); if (!def) return null;
  if (def.kind === "optic") return buildOptic(def.id, 0.2, 0.8).group;
  if (def.kind === "muzzle") return buildMuzzle(def.id, 0.03, 0.8).group;
  if (def.kind === "light") return buildLight(def.id);
  return null;
}

async function model(defId: string, glb?: string): Promise<THREE.Object3D | null> {
  if (glb) {
    try {
      const gltf = await loader.loadAsync(baseUrl + "misc/acc/" + glb);
      return gltf.scene.clone(true);
    } catch { return null; }
  }
  return codeModel(defId);
}

/** Silueta (data URL) de un accesorio; se dibuja una vez y se guarda. Cadena vacía si no hay modelo. */
function accIcon(id: string): Promise<string> {
  if (!cache.has(id)) {
    const def = accessory(id);
    const p = (!def && !hasAccIcon(id) ? Promise.resolve(null) : model(def?.id ?? id, def?.glb))
      .then((obj) => (obj ? flatIcon(obj, ACC_ICON_COLOR, { yaw: -0.7, pitch: 0.2 }) : ""))
      .catch(() => "");
    cache.set(id, p);
  }
  return cache.get(id)!;
}

/** Rellena las `<img data-accicon="id">` de un contenedor. */
export function fillAccIcons(root: HTMLElement): void {
  root.querySelectorAll<HTMLImageElement>("img[data-accicon]").forEach((img) => {
    const id = img.dataset.accicon; if (!id) return;
    void accIcon(id).then((url) => { if (url) { img.src = url; img.classList.add("ready"); } }).catch(() => undefined);
  });
}