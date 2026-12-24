// Armas de los soldados cuerpo a cuerpo (cqc.ts): carga de los cuatro GLB, parte que brilla y estela del corte.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { shareGeometry } from "./dispose";
import { CQC, type CqcId } from "./cqc";

/** Punto del modelo (centrado en su caja, +X punta, +Y filo) que cae en la mano derecha. */
const MANO: Record<string, [number, number, number]> = { machete: [-0.185, 0, 0], porra: [-0.232, -0.008, 0], mazo: [-0.07, 0.003, 0], hacha: [-0.1, -0.046, 0] };
const base = new Map<string, Promise<THREE.Group | null>>();

/** Cinta que sigue el borde alto (+Y) de una pieza entre dos X (`P`: triángulos sueltos): el filo de luz del hacha. Pura, para poder probarla. */
export function bordeAlto(P: ArrayLike<number>, x0: number, x1: number, n = 14, ancho = 0.034, medio = 0.008): Float32Array {
  const alto = new Float32Array(n + 1).fill(-Infinity), z = new Float32Array(n + 1), paso = (x1 - x0) / n;
  for (let t = 0; t < P.length; t += 9) for (let e = 0; e < 3; e++) { // (cada arista de los triángulos, no solo los vértices: la hoja va simplificada)
    const i = t + e * 3, j = t + ((e + 1) % 3) * 3, a = Math.min(P[i], P[j]), b = Math.max(P[i], P[j]);
    for (let k = Math.max(0, Math.ceil((a - x0) / paso - 1e-6)); k <= n && x0 + k * paso <= b + 1e-6; k++) { const u = Math.abs(P[j] - P[i]) < 1e-7 ? 0 : (x0 + k * paso - P[i]) / (P[j] - P[i]), y = P[i + 1] + (P[j + 1] - P[i + 1]) * u; if (y > alto[k]) { alto[k] = y; z[k] = P[i + 2] + (P[j + 2] - P[i + 2]) * u; } }
  }
  const ok = [...alto.keys()].filter((k) => alto[k] > -Infinity), out: number[] = [];
  for (let j = 1; j < ok.length; j++) {
    const a = ok[j - 1], b = ok[j], A = [x0 + a * paso, alto[a], z[a]], B = [x0 + b * paso, alto[b], z[b]];
    // (sección en cuña: arista fuera y dos caras que mueren en la hoja)
    for (const s of [-1, 1]) { const q = (p: number[], up: boolean) => (up ? [p[0], p[1] + 0.01, p[2]] : [p[0], p[1] - ancho, p[2] + s * medio]); const T = [q(A, true), q(B, true), q(B, false), q(A, true), q(B, false), q(A, false)]; if (s < 0) T.reverse(); for (const v of T) out.push(...v); }
  }
  return Float32Array.from(out);
}
function cargar(arma: string, id: CqcId): Promise<THREE.Group | null> {
  let p = base.get(arma);
  if (!p) {
    p = new GLTFLoader().loadAsync(`./enemigos/armas/${arma}.glb`).then((g) => {
      const o = MANO[arma] ?? [0, 0, 0], r = new THREE.Group(); g.scene.position.set(-o[0], -o[1], -o[2]); r.add(g.scene); r.updateMatrixWorld(true);
      if (CQC[id].luz) {
        const luz = new THREE.MeshStandardMaterial({ name: "luz_arma", color: 0x120604, emissive: CQC[id].color, emissiveIntensity: 1.6, roughness: 0.4, side: THREE.DoubleSide }); let geo: THREE.BufferGeometry;
        if (arma === "hacha") {
          const P: number[] = [], v = new THREE.Vector3(); r.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; const a = m.geometry.attributes.position, ix = m.geometry.index, n = ix?.count ?? a.count; for (let i = 0; i < n; i += 3) { const T: number[] = []; for (let c = 0; c < 3; c++) { v.fromBufferAttribute(a, ix ? ix.getX(i + c) : i + c).applyMatrix4(m.matrixWorld); T.push(v.x, v.y, v.z); } if (Math.max(T[1], T[4], T[7]) > 0.12) P.push(...T); } });
          let x0 = 9, x1 = -9; for (let i = 0; i < P.length; i += 3) { x0 = Math.min(x0, P[i]); x1 = Math.max(x1, P[i]); }
          geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(bordeAlto(P, x0, x1, 30, 0.036, 0.011), 3)); geo.computeVertexNormals();
        } else { geo = new THREE.CylinderGeometry(0.0205, 0.0205, 0.15, 12, 1, true); geo.rotateZ(Math.PI / 2); geo.translate(0.415, -0.004, 0); } // (entre las espiras de la porra)
        const m = new THREE.Mesh(geo, luz); m.name = "luz_arma"; r.add(m);
      }
      shareGeometry(r); return r;
    }).catch(() => null);
    base.set(arma, p);
  }
  return p;
}
/** Copia del arma con su propio material de luz (se enciende con el amago); null si no carga. */
export async function cqcWeapon(id: CqcId): Promise<{ group: THREE.Group; luz: THREE.MeshStandardMaterial | null } | null> {
  const b = await cargar(CQC[id].arma, id); if (!b) return null;
  const group = b.clone(true); let luz: THREE.MeshStandardMaterial | null = null;
  group.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; m.castShadow = true; if (m.name === "luz_arma") { m.castShadow = false; m.material = luz = (m.material as THREE.MeshStandardMaterial).clone(); } });
  return { group, luz };
}

const N = 34;
/** Estela del corte: cinta aditiva entre dos puntos del arma, en el mundo. Sin memoria nueva por fotograma. */
/** A lo ancho de la estela, de la base a la punta: sitio y brillo (casi nada dentro, un filo caliente fino y se apaga fuera). */
const FRANJAS = [[0.35, 0], [0.78, 0.1], [0.95, 0.85], [1, 0]] as const, F = FRANJAS.length;
export class Estela {
  private pos = new Float32Array(N * F * 3); private col = new Float32Array(N * F * 3); private hist: Float32Array[] = []; private edad: number[] = []; readonly mesh: THREE.Mesh; private c: THREE.Color; private ant: Float32Array | null = null;
  constructor(color: number, private luz: number) {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(this.pos, 3)); g.setAttribute("color", new THREE.BufferAttribute(this.col, 3));
    const I: number[] = []; for (let i = 0; i < N - 1; i++) for (let j = 0; j < F - 1; j++) { const a = i * F + j, b = a + F; I.push(a, a + 1, b, b, a + 1, b + 1); } g.setIndex(I);
    this.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    this.mesh.frustumCulled = false; this.mesh.visible = false; this.mesh.userData.noHit = true; this.c = new THREE.Color(color);
  }
  /** `corta`: el arma está pasando (se añaden tramos); si no, la cinta se apaga sola en 0,16 s. */
  paso(dt: number, corta: boolean, a: THREE.Vector3, b: THREE.Vector3) {
    for (let i = this.edad.length - 1; i >= 0; i--) if ((this.edad[i] += dt) > 0.16) { this.edad.splice(i, 1); this.hist.splice(i, 1); }
    const h = Float32Array.of(a.x, a.y, a.z, b.x, b.y, b.z);
    if (corta) {
      // (entre dos fotogramas la punta recorre medio metro: se parte en tres tramos y se saca a su radio, para que sea un arco y no una esquina)
      const p = this.ant, L = Math.hypot(h[3] - h[0], h[4] - h[1], h[5] - h[2]);
      for (let q = p ? 1 : 3; q <= 3; q++) { const u = q / 3, t = h.slice(); if (p && q < 3) { for (let i = 0; i < 6; i++) t[i] = p[i] + (h[i] - p[i]) * u; const l = Math.hypot(t[3] - t[0], t[4] - t[1], t[5] - t[2]) || 1; for (let i = 0; i < 3; i++) t[3 + i] = t[i] + (t[3 + i] - t[i]) * L / l; } this.hist.unshift(t); this.edad.unshift(dt * (1 - u)); }
      while (this.hist.length > N) { this.hist.pop(); this.edad.pop(); }
    }
    this.ant = corta ? h : null;
    const n = this.hist.length; this.mesh.visible = n > 1; if (n < 2) return;
    for (let i = 0; i < N; i++) {
      const t = this.hist[Math.min(i, n - 1)], k = i < n ? Math.pow(1 - this.edad[i] / 0.16, 1.3) * this.luz : 0;
      for (let j = 0; j < F; j++) { const [x, w] = FRANJAS[j], o = (i * F + j) * 3; for (let e = 0; e < 3; e++) { this.pos[o + e] = t[e] + (t[3 + e] - t[e]) * x; this.col[o + e] = (e === 0 ? this.c.r : e === 1 ? this.c.g : this.c.b) * k * w; } }
    }
    this.mesh.geometry.attributes.position.needsUpdate = this.mesh.geometry.attributes.color.needsUpdate = true;
  }
  dispose() { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); (this.mesh.material as THREE.Material).dispose(); }
}
