// Piezas comunes de los iconos de granadas, equipamiento y armaduras: materiales (metal oscuro + metal claro + un
// acento emisivo), primitivas con bisel y utilidades de montaje. Se usan para las fotos de la interfaz y para el
// modelo procedural del orbe; los demás modelos que se ven en el juego no pasan por aquí.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";

/** Metal oscuro de la base (casi negro, pero con reflejo). */
export const DARK = 0x262b32;
/** Metal medio de los herrajes. */
export const MID = 0x5b6570;
/** Metal claro de los filos y los tornillos. */
export const LIGHT = 0xaeb8c4;

export interface IconPalette {
  /** Acento emisivo del objeto (color del tipo o de la rareza). */
  accent: THREE.Color;
  dark: THREE.MeshStandardMaterial;
  mid: THREE.MeshStandardMaterial;
  light: THREE.MeshStandardMaterial;
  /** Acento emisivo fuerte (luz piloto, núcleo, grabado). */
  glow: THREE.MeshStandardMaterial;
  /** Vidrio/energía translúcida del acento. */
  glass: THREE.MeshStandardMaterial;
}

/** Paleta de un icono: metales comunes y el acento del objeto. */
export function palette(accentColor: THREE.ColorRepresentation, glowIntensity = 1.9): IconPalette {
  const accent = new THREE.Color(accentColor);
  return {
    accent,
    dark: new THREE.MeshStandardMaterial({ color: DARK, metalness: 0.82, roughness: 0.36 }),
    mid: new THREE.MeshStandardMaterial({ color: MID, metalness: 0.78, roughness: 0.34 }),
    light: new THREE.MeshStandardMaterial({ color: LIGHT, metalness: 0.9, roughness: 0.24 }),
    glow: new THREE.MeshStandardMaterial({
      color: accent.clone().multiplyScalar(0.28), emissive: accent.clone(), emissiveIntensity: glowIntensity,
      metalness: 0.25, roughness: 0.3,
    }),
    glass: new THREE.MeshStandardMaterial({
      color: accent.clone(), emissive: accent.clone(), emissiveIntensity: 0.55,
      metalness: 0.05, roughness: 0.2, transparent: true, opacity: 0.32, depthWrite: false,
    }),
  };
}

/** Caja con las aristas redondeadas (bisel). */
export const rbox = (w: number, h: number, d: number, r = Math.min(w, h, d) * 0.14) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, Math.min(w, h, d) * 0.45));

export const cyl = (r: number, h: number, seg = 28) => new THREE.CylinderGeometry(r, r, h, seg);
export const cyl2 = (rt: number, rb: number, h: number, seg = 28) => new THREE.CylinderGeometry(rt, rb, h, seg);
export const cone = (r: number, h: number, seg = 24) => new THREE.ConeGeometry(r, h, seg);
export const sph = (r: number, w = 26, h = 18) => new THREE.SphereGeometry(r, w, h);
export const torus = (r: number, tube: number, seg = 48, arc = Math.PI * 2) => new THREE.TorusGeometry(r, tube, 12, seg, arc);
export const disc = (r: number, h: number, seg = 32) => new THREE.CylinderGeometry(r, r, h, seg);

/** Extrusión con bisel a partir de un contorno 2D (silueta de cuchillas, grabados…). */
export function extrude(points: [number, number][], depth: number, bevel = 0.008, close = true): THREE.ExtrudeGeometry {
  const sh = new THREE.Shape();
  points.forEach(([x, y], i) => (i ? sh.lineTo(x, y) : sh.moveTo(x, y)));
  if (close) sh.closePath();
  return new THREE.ExtrudeGeometry(sh, {
    depth, bevelEnabled: bevel > 0, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel * 0.5,
    bevelSegments: 2, curveSegments: 8,
  });
}

/** Añade una pieza a un grupo con posición y giro. */
export function put<T extends THREE.Object3D>(parent: THREE.Object3D, obj: T, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0): T {
  obj.position.set(x, y, z); obj.rotation.set(rx, ry, rz); parent.add(obj); return obj;
}

/** Anillo de rareza como peana: se ajusta al ancho del objeto y se apoya bajo su base. */
export function rarityBase(g: THREE.Object3D, color: THREE.ColorRepresentation): void {
  g.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(g), size = box.getSize(new THREE.Vector3());
  const r = Math.max(size.x, size.z) * 0.6;
  const c = new THREE.Color(color);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r, 0.012, 8, 64), new THREE.MeshStandardMaterial({
    color: c, metalness: 0.4, roughness: 0.35, emissive: c, emissiveIntensity: 0.45,
  }));
  ring.name = "peana";
  ring.rotation.x = Math.PI / 2;
  ring.position.set((box.min.x + box.max.x) / 2, box.min.y - 0.015, (box.min.z + box.max.z) / 2);
  g.add(ring);
}

/** Roseta de tornillos en un plano horizontal/vertical (detalle de volumen). */
export function bolts(parent: THREE.Object3D, positions: [number, number, number][], r = 0.014, material?: THREE.Material) {
  const m = material ?? new THREE.MeshStandardMaterial({ color: LIGHT, metalness: 0.95, roughness: 0.2 });
  for (const [x, y, z] of positions) put(parent, new THREE.Mesh(sph(r, 10, 8), m), x, y, z);
}

/** Púa/gancho corto orientado hacia fuera. */
export function hook(parent: THREE.Object3D, material: THREE.Material, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0, len = 0.16): THREE.Object3D {
  const h = new THREE.Group();
  put(h, new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.022, len, 10), material), 0, -len / 2, 0);
  put(h, new THREE.Mesh(cone(0.045, 0.09, 12), material), 0, -len - 0.03, 0, Math.PI, 0, 0);
  put(h, new THREE.Mesh(torus(0.045, 0.014, 20, Math.PI * 0.9), material), 0.03, -len - 0.02, 0, 0, 0, -1.1);
  put(parent, h, x, y, z, rx, ry, rz);
  return h;
}

/** Remaches de una tira (correa) a lo largo de un eje. */
export function rivets(parent: THREE.Object3D, from: [number, number, number], to: [number, number, number], n = 6, r = 0.012): void {
  const a = new THREE.Vector3(...from), b = new THREE.Vector3(...to), p = new THREE.Vector3();
  const m = new THREE.MeshStandardMaterial({ color: LIGHT, metalness: 0.95, roughness: 0.2 });
  for (let i = 0; i < n; i++) { p.lerpVectors(a, b, n === 1 ? 0 : i / (n - 1)); put(parent, new THREE.Mesh(sph(r, 8, 6), m), p.x, p.y, p.z); }
}
