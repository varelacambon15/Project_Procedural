// Siluetas 2D de un color sacadas del propio modelo 3D (estilo selector de armas de Half-Life 2 / Garry's Mod):
// volumen en relleno tenue, bordes encendidos, resplandor y líneas de barrido. Sirve para cualquier categoría:
// quien llama orienta el objeto (las armas, de perfil) y elige el color (rareza). Todos los iconos salen de aquí, los pequeños y los
// grandes de las fichas (27/12, pedido del usuario: antes los grandes eran fotos con fondo de estudio).
import * as THREE from "three";
import { keepPrograms } from "./gpukeep";

/** Tamaño de los pequeños; los grandes (ficha) salen al doble, con el mismo trazo y más detalle dentro. */
const W0 = 640, H0 = 280;
let kit: { r: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.OrthographicCamera; normals: THREE.MeshNormalMaterial } | null = null;

function setup() {
  if (kit) return kit;
  const r = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
  r.setPixelRatio(1);
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight(0xffffff, 0x303030, 1.4));
  const k = new THREE.DirectionalLight(0xffffff, 2.4); k.position.set(-2, 3, 4); scene.add(k);
  return (kit = { r, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 40), normals: new THREE.MeshNormalMaterial({ side: THREE.DoubleSide }) });
}

const canvas2d = (W: number, H: number) => { const c = document.createElement("canvas"); c.width = W; c.height = H; return c.getContext("2d", { willReadFrequently: true })!; };

/** Devuelve un PNG (data URL) con la silueta de `obj`, tal como esté orientado. El objeto vuelve a su padre. */
export function silhouetteOf(obj: THREE.Object3D, color: string, o: { tight?: boolean; /** Ficha: el doble de resolución. */ grande?: boolean } = {}): string {
  const { r, scene, cam, normals } = setup(), prev = obj.parent, k = o.grande ? 2 : 1, W = W0 * k, H = H0 * k;
  r.setSize(W, H, false);
  const litSide: { m: THREE.Material; s: THREE.Side }[] = [];
  scene.add(obj); obj.updateMatrixWorld(true);
  // (el pase iluminado también ve las caras traseras: piezas planas como el rótulo de neón miran del revés)
  obj.traverse((n) => { const m = n as THREE.Mesh; if (m.isMesh && !Array.isArray(m.material)) { litSide.push({ m: m.material, s: m.material.side }); m.material.side = THREE.DoubleSide; } });
  const box = new THREE.Box3().setFromObject(obj), size = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
  const half = Math.max(size.x / 2 / (W / H), size.y / 2, 0.001) * 1.14;
  Object.assign(cam, { left: -half * (W / H), right: half * (W / H), top: half, bottom: -half });
  cam.position.set(c.x, c.y, box.max.z + 5); cam.lookAt(c.x, c.y, c.z); cam.updateProjectionMatrix();
  const grab = () => { r.render(scene, cam); keepPrograms(r); const x = canvas2d(W, H); x.drawImage(r.domElement, 0, 0); return x.getImageData(0, 0, W, H).data; };
  let lit: Uint8ClampedArray, nor: Uint8ClampedArray;
  // (E36: pase lo que pase se quita; si el dibujo fallaba a medias, la pieza se quedaba y salía encima en todos los iconos siguientes)
  try { lit = grab(); scene.overrideMaterial = normals; nor = grab(); }
  catch (e) { r.dispose(); kit = null; throw e; } // (el renderizador queda a medias: el siguiente icono empieza con uno limpio)
  finally { scene.overrideMaterial = null; for (const { m, s } of litSide) m.side = s; scene.remove(obj); prev?.add(obj); }

  const lum = (i: number) => lit[i] * 0.3 + lit[i + 1] * 0.6 + lit[i + 2] * 0.1;
  const vals: number[] = []; for (let i = 0; i < nor.length; i += 16) if (nor[i + 3] > 128) vals.push(lum(i));
  vals.sort((a, b) => a - b);
  const lo = vals[Math.floor(vals.length * 0.05)] ?? 0, hi = vals[Math.floor(vals.length * 0.95)] ?? 255, cut = Math.max(10, (hi - lo) * (o.grande ? 0.14 : 0.2));
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= W || y >= H ? -1 : (y * W + x) * 4);
  const edge = (i: number, j: number) => j < 0 || nor[j + 3] < 128
    || Math.abs(nor[i] - nor[j]) + Math.abs(nor[i + 1] - nor[j + 1]) + Math.abs(nor[i + 2] - nor[j + 2]) > (o.grande ? 40 : 55) || Math.abs(lum(i) - lum(j)) > cut;
  const shape = canvas2d(W, H), out = shape.createImageData(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4;
    out.data[i] = out.data[i + 1] = out.data[i + 2] = 255;
    if (nor[i + 3] < 8) continue;
    const e = edge(i, at(x + 2, y)) || edge(i, at(x - 1, y)) || edge(i, at(x, y + 2)) || edge(i, at(x, y - 1));
    const v = Math.min(1, Math.max(0, (lum(i) - lo) / Math.max(1, hi - lo)));
    out.data[i + 3] = e ? nor[i + 3] : nor[i + 3] * (0.1 + 0.55 * v * v);
  }
  shape.putImageData(out, 0, 0);
  shape.globalCompositeOperation = "source-in"; shape.fillStyle = color; shape.fillRect(0, 0, W, H);
  const end = canvas2d(W, H);
  end.shadowColor = color; end.shadowBlur = 14 * k; end.drawImage(shape.canvas, 0, 0); end.shadowBlur = 0;
  end.globalCompositeOperation = "destination-out"; end.fillStyle = "rgba(0,0,0,.3)";
  for (let y = 0; y < H; y += 5 * k) end.fillRect(0, y, W, 2 * k);
  if (!o.tight) return end.canvas.toDataURL("image/png");
  // Recorte al tamaño real de la pieza (con margen para el resplandor): iconos altos o anchos llenan su caja.
  const sd = shape.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (sd[(y * W + x) * 4 + 3] <= 8) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  if (x1 < x0) return end.canvas.toDataURL("image/png");
  const pad = 12 * k; x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(W - 1, x1 + pad); y1 = Math.min(H - 1, y1 + pad);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, crop = document.createElement("canvas"); crop.width = cw; crop.height = ch;
  crop.getContext("2d")!.drawImage(end.canvas, -x0, -y0);
  return crop.toDataURL("image/png");
}
