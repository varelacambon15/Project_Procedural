// Zona marcada en el suelo: línea fina con cuatro soportes, marcas de medida cada 7,5° y un resplandor que se apaga hacia dentro.
// Una sola textura para todas (la geometría es un anillo, para no pintar el centro transparente); el color y la opacidad los pone el material.
import * as THREE from "three";

const N = 512; let tex: THREE.Texture | null = null;
/** Fuerza de la marca (0..1) a distancia `r` del centro (1 = borde de la zona) y ángulo `a` en radianes. */
export function trazo(r: number, a: number) {
  if (r > 1 || r < 0.72) return 0;
  const g = (a / (Math.PI * 2)) * 48, tic = Math.abs(g - Math.round(g)), gordo = Math.round(g) % 6 === 0, q = Math.abs(((a / (Math.PI / 2)) % 1 + 1) % 1 - 0.5);
  const linea = r > 0.982 ? 0.9 : 0, soporte = q < 0.16 && r > 0.955 ? 1 : 0, marca = tic < (gordo ? 0.07 : 0.045) && r > (gordo ? 0.915 : 0.94) && r < 0.972 ? (gordo ? 0.8 : 0.45) : 0;
  return Math.max(linea, soporte, marca, 0.26 * ((r - 0.72) / 0.28) ** 2);
}
function textura() {
  if (tex) return tex; const px = new Uint8Array(N * N * 4), M = 2;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let s = 0; for (let j = 0; j < M; j++) for (let i = 0; i < M; i++) { const u = ((x + (i + 0.5) / M) / N) * 2 - 1, v = ((y + (j + 0.5) / M) / N) * 2 - 1; s += trazo(Math.hypot(u, v), Math.atan2(v, u)); }
    const k = (y * N + x) * 4; px[k] = px[k + 1] = px[k + 2] = 255; px[k + 3] = Math.round((s / (M * M)) * 255);
  }
  tex = new THREE.DataTexture(px, N, N); tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter; tex.generateMipmaps = true; tex.anisotropy = 8; tex.needsUpdate = true; return tex;
}
/** Marca de zona de radio `r`, tumbada y a 4 cm del suelo. `material` se queda con su color, opacidad y mezcla; aquí solo recibe el dibujo. */
export function aroSuelo(r: number, material: THREE.MeshBasicMaterial) {
  material.map = textura(); material.side = THREE.DoubleSide; material.depthWrite = false; material.transparent = true;
  const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.72, r, 64), material); m.rotation.x = -Math.PI / 2; m.position.y = 0.04; return m;
}
